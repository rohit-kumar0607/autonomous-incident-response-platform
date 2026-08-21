import os
import httpx
import logging
from datetime import datetime, timedelta

logger = logging.getLogger("incident_engine")

# URLs to our observability services
# These are configurable via environment variables for Docker
PROMETHEUS_URL = os.getenv("PROMETHEUS_URL", "http://localhost:9090")
LOKI_URL = os.getenv("LOKI_URL", "http://localhost:3100")

# How far back to look for evidence (in minutes)
EVIDENCE_WINDOW_MINUTES = 5


def _get_time_range():
    """
    Returns a start and end time for evidence queries.
    We look back EVIDENCE_WINDOW_MINUTES before now.
    Prometheus and Loki both use Unix timestamps (seconds since 1970).
    """
    now = datetime.utcnow()
    start = now - timedelta(minutes=EVIDENCE_WINDOW_MINUTES)
    return int(start.timestamp()), int(now.timestamp())


def collect_prometheus_metrics(service_name: str) -> dict:
    """
    Queries Prometheus for key metrics of a given service in the evidence window.

    We query three critical 'golden signals':
    1. HTTP Request Rate      → How many requests per second?
    2. HTTP Error Rate (5xx)  → How many requests are failing?
    3. Request Latency (p95)  → How slow are requests?

    Prometheus uses a query language called PromQL.
    `rate(metric[5m])` calculates the per-second average rate over 5 minutes.
    """
    start_ts, end_ts = _get_time_range()
    step = "15s"  # Data point resolution

    # PromQL queries for our FastAPI microservices
    # `job` label matches what we named the service in prometheus.yml
    queries = {
        "request_rate": f'rate(http_requests_total{{job="{service_name}"}}[5m])',
        "error_rate": f'rate(http_requests_total{{job="{service_name}",status=~"5.."}}[5m])',
        "latency_p95": f'histogram_quantile(0.95, rate(http_request_duration_seconds_bucket{{job="{service_name}"}}[5m]))',
    }

    results = {}
    with httpx.Client(timeout=10) as client:
        for metric_name, query in queries.items():
            try:
                response = client.get(
                    f"{PROMETHEUS_URL}/api/v1/query_range",
                    params={
                        "query": query,
                        "start": start_ts,
                        "end": end_ts,
                        "step": step,
                    },
                )
                data = response.json()
                if data.get("status") == "success":
                    results[metric_name] = data.get("data", {}).get("result", [])
                    logger.info(f"[Collector] Fetched {metric_name} for {service_name}: {len(results[metric_name])} series")
                else:
                    results[metric_name] = []
                    logger.warning(f"[Collector] Prometheus query failed for {metric_name}: {data}")
            except Exception as e:
                logger.error(f"[Collector] Error querying Prometheus for {metric_name}: {e}")
                results[metric_name] = []

    return results


def collect_loki_logs(service_name: str) -> list:
    """
    Queries Loki for ERROR logs from a given service within the evidence window.

    Loki uses LogQL (similar to PromQL).
    `{container=~".*service_name.*"} |= "ERROR"` means:
    - Find all log streams from containers whose name contains `service_name`
    - Filter lines that contain the word "ERROR"

    Loki timestamps are in nanoseconds (not seconds!), so we multiply by 1e9.
    """
    start_ts, end_ts = _get_time_range()
    log_query = f'{{job="{service_name}"}} |= "ERROR"'

    logs = []
    try:
        with httpx.Client(timeout=10) as client:
            response = client.get(
                f"{LOKI_URL}/loki/api/v1/query_range",
                params={
                    "query": log_query,
                    "start": int(start_ts * 1e9),  # Loki needs nanoseconds
                    "end": int(end_ts * 1e9),
                    "limit": 100,  # Max 100 log lines
                    "direction": "backward",  # Most recent first
                },
            )
            data = response.json()
            streams = data.get("data", {}).get("result", [])

            # Extract just the log line text from each stream result
            for stream in streams:
                for ts, line in stream.get("values", []):
                    logs.append({"timestamp": ts, "line": line})

            logger.info(f"[Collector] Fetched {len(logs)} error logs for {service_name} from Loki")
    except Exception as e:
        logger.error(f"[Collector] Error querying Loki for {service_name}: {e}")

    return logs


def collect_evidence(service_name: str) -> dict:
    """
    Main entry point: runs both Prometheus and Loki collectors
    and returns a combined evidence package that will be saved
    in the PostgreSQL `evidence` JSON column.
    """
    logger.info(f"[Collector] Starting evidence collection for service: {service_name}")

    evidence = {
        "service": service_name,
        "collected_at": datetime.utcnow().isoformat(),
        "prometheus_metrics": collect_prometheus_metrics(service_name),
        "loki_error_logs": collect_loki_logs(service_name),
    }

    logger.info(f"[Collector] Evidence collection complete for {service_name}")
    return evidence
