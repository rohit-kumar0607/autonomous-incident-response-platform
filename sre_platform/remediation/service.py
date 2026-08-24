"""Allowlisted Docker Compose remediation. Never accepts or executes arbitrary commands."""

import os
import subprocess
from dataclasses import dataclass

ALLOWED_SERVICE_MAP = {
    "payment-service": "payment_service",
    "order-service": "order_service",
    "inventory-service": "inventory_service",
    "user-service": "user_service",
}
SUPPORTED_ACTIONS = {"restart_service"}
COMPOSE_FILE = os.getenv("COMPOSE_FILE", "/app/infrastructure/docker-compose.yml")
REMEDIATION_TIMEOUT_SECONDS = 45


@dataclass(frozen=True)
class RemediationResult:
    success: bool
    action: str
    service: str | None
    output: str | None = None
    error: str | None = None


def is_supported_action(action: str | None) -> bool:
    return action in SUPPORTED_ACTIONS


def is_allowed_service(logical_service: str) -> bool:
    return logical_service in ALLOWED_SERVICE_MAP


def execute_remediation(action: str, logical_service: str) -> RemediationResult:
    """Executes a fixed, allowlisted Compose operation for an allowlisted service only."""
    if not is_supported_action(action):
        return RemediationResult(False, action, None, error="Unsupported remediation action")
    compose_service = ALLOWED_SERVICE_MAP.get(logical_service)
    if not compose_service:
        return RemediationResult(False, action, None, error="Service is not eligible for remediation")

    command = ["docker-compose", "-f", COMPOSE_FILE, "restart", compose_service]
    try:
        completed = subprocess.run(
            command,
            check=False,
            capture_output=True,
            text=True,
            timeout=REMEDIATION_TIMEOUT_SECONDS,
        )
    except subprocess.TimeoutExpired:
        return RemediationResult(False, action, compose_service, error="Remediation timed out")
    except OSError as exc:
        return RemediationResult(False, action, compose_service, error=f"Docker Compose could not start: {exc}")

    output = completed.stdout.strip() or None
    error = completed.stderr.strip() or None
    if completed.returncode != 0:
        return RemediationResult(False, action, compose_service, output=output, error=error or f"Docker Compose exited with code {completed.returncode}")
    return RemediationResult(True, action, compose_service, output=output)
