"""Read-only observability API backed by the local Prometheus and Loki services."""

import math
import os
import re
from datetime import datetime, timedelta, timezone
from typing import Optional

import httpx
from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel

router = APIRouter(prefix="/services", tags=["observability"])

PROMETHEUS_URL = os.getenv("PROMETHEUS_URL", "http://localhost:9090")
LOKI_URL = os.getenv("LOKI_URL", "http://localhost:3100")
SERVICE_NAME_RE = re.compile(r"^[a-z0-9-]+$")
RANGES = {"15m": 15 * 60, "1h": 60 * 60, "6h": 6 * 60 * 60, "24h": 24 * 60 * 60}


class ObservabilityUnavailable(Exception):
    pass


class MetricPoint(BaseModel):
    timestamp: datetime
    value: float


class ServiceHealth(BaseModel):
    service: str
    status: str
    request_rate: Optional[float]
    error_rate: Optional[float]
    latency_p95_ms: Optional[float]
    last_updated: Optional[datetime]


class ServiceMetrics(BaseModel):
    service: str
    range: str
    request_rate: Optional[list[MetricPoint]]
    error_rate: Optional[list[MetricPoint]]
    latency_p95_ms: Optional[list[MetricPoint]]


class ServiceLog(BaseModel):
    timestamp: datetime
    level: Optional[str] = None
    message: str


def _prometheus_query(query: str, params: dict | None = None) -> list[dict]:
    try:
        with httpx.Client(timeout=10) as client:
            response = client.get(f"{PROMETHEUS_URL}/api/v1/query", params={"query": query, **(params or {})})
            response.raise_for_status()
            body = response.json()
    except (httpx.HTTPError, ValueError) as exc:
        raise ObservabilityUnavailable("Prometheus is temporarily unavailable") from exc
    if body.get("status") != "success":
        raise ObservabilityUnavailable("Prometheus did not return a successful response")
    return body.get("data", {}).get("result", [])


def _prometheus_range(query: str, start: datetime, end: datetime, step: str) -> list[dict]:
    try:
        with httpx.Client(timeout=10) as client:
            response = client.get(
                f"{PROMETHEUS_URL}/api/v1/query_range",
                params={"query": query, "start": start.timestamp(), "end": end.timestamp(), "step": step},
            )
            response.raise_for_status()
            body = response.json()
    except (httpx.HTTPError, ValueError) as exc:
        raise ObservabilityUnavailable("Prometheus is temporarily unavailable") from exc
    if body.get("status") != "success":
        raise ObservabilityUnavailable("Prometheus did not return a successful response")
    return body.get("data", {}).get("result", [])


def _latest_value(result: list[dict]) -> tuple[Optional[float], Optional[datetime]]:
    if not result or not result[0].get("value"):
        return None, None
    timestamp, raw_value = result[0]["value"]
    try:
        value = float(raw_value)
        if not math.isfinite(value):
            return None, None
        return value, datetime.fromtimestamp(float(timestamp), tz=timezone.utc)
    except (TypeError, ValueError, OSError):
        return None, None


def _points(result: list[dict]) -> Optional[list[MetricPoint]]:
    if not result:
        return None
    points: list[MetricPoint] = []
    for timestamp, raw_value in result[0].get("values", []):
        try:
            value = float(raw_value)
            if math.isfinite(value):
                points.append(MetricPoint(timestamp=datetime.fromtimestamp(float(timestamp), tz=timezone.utc), value=value))
        except (TypeError, ValueError, OSError):
            continue
    return points or None


def _metric_queries(service: str) -> dict[str, str]:
    return {
        "request_rate": f'sum(rate(http_requests_total{{job="{service}"}}[5m]))',
        "error_rate": f'sum(rate(http_requests_total{{job="{service}",status=~"5.."}}[5m]))',
        "latency_p95_ms": f'histogram_quantile(0.95, sum by (le) (rate(http_request_duration_seconds_bucket{{job="{service}"}}[5m]))) * 1000',
    }


def _validate_service(service: str) -> str:
    if not SERVICE_NAME_RE.fullmatch(service):
        raise HTTPException(status_code=404, detail="Service not found")
    return service


@router.get("/health", response_model=list[ServiceHealth])
def get_services_health():
    """Returns real scrape and golden-signal values for every scraped microservice."""
    try:
        up_results = _prometheus_query('up{job=~".+-service"}')
        health: list[ServiceHealth] = []
        for target in up_results:
            service = target.get("metric", {}).get("job")
            up, scraped_at = _latest_value([target])
            if not service:
                continue
            queries = _metric_queries(service)
            request_rate, request_at = _latest_value(_prometheus_query(queries["request_rate"]))
            error_rate, error_at = _latest_value(_prometheus_query(queries["error_rate"]))
            latency, latency_at = _latest_value(_prometheus_query(queries["latency_p95_ms"]))
            if up is None:
                status = "UNKNOWN"
            elif up == 0:
                status = "DOWN"
            elif request_rate is None and error_rate is None and latency is None:
                status = "UNKNOWN"
            elif error_rate is not None and error_rate > 0:
                status = "DEGRADED"
            else:
                status = "HEALTHY"
            last_updated = max((value for value in [scraped_at, request_at, error_at, latency_at] if value), default=None)
            health.append(ServiceHealth(service=service, status=status, request_rate=request_rate, error_rate=error_rate, latency_p95_ms=latency, last_updated=last_updated))
        return sorted(health, key=lambda item: item.service)
    except ObservabilityUnavailable as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc


@router.get("/{service}/metrics", response_model=ServiceMetrics)
def get_service_metrics(service: str, range_: str = Query("1h", alias="range", pattern="^(15m|1h|6h|24h)$")):
    """Returns actual Prometheus time-series points for one scraped service."""
    service = _validate_service(service)
    now = datetime.now(timezone.utc)
    start = now - timedelta(seconds=RANGES[range_])
    step = "15s" if RANGES[range_] <= RANGES["1h"] else "60s"
    try:
        queries = _metric_queries(service)
        return ServiceMetrics(
            service=service,
            range=range_,
            request_rate=_points(_prometheus_range(queries["request_rate"], start, now, step)),
            error_rate=_points(_prometheus_range(queries["error_rate"], start, now, step)),
            latency_p95_ms=_points(_prometheus_range(queries["latency_p95_ms"], start, now, step)),
        )
    except ObservabilityUnavailable as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc


@router.get("/{service}/logs", response_model=list[ServiceLog])
def get_service_logs(service: str, limit: int = Query(100, ge=1, le=200)):
    """Returns recent real Docker logs as indexed by the existing Promtail job label."""
    service = _validate_service(service)
    # Promtail copies Docker's `logging_job` label, whose compose values use underscores.
    loki_job = service.replace("-", "_")
    end = datetime.now(timezone.utc)
    start = end - timedelta(hours=1)
    try:
        with httpx.Client(timeout=10) as client:
            response = client.get(
                f"{LOKI_URL}/loki/api/v1/query_range",
                params={"query": f'{{job="{loki_job}"}}', "start": int(start.timestamp() * 1_000_000_000), "end": int(end.timestamp() * 1_000_000_000), "limit": limit, "direction": "backward"},
            )
            response.raise_for_status()
            body = response.json()
    except (httpx.HTTPError, ValueError) as exc:
        raise HTTPException(status_code=503, detail="Loki is temporarily unavailable") from exc
    logs: list[ServiceLog] = []
    for stream in body.get("data", {}).get("result", []):
        for timestamp, line in stream.get("values", []):
            try:
                logs.append(ServiceLog(timestamp=datetime.fromtimestamp(int(timestamp) / 1_000_000_000, tz=timezone.utc), message=str(line)))
            except (TypeError, ValueError, OSError):
                continue
    return logs
