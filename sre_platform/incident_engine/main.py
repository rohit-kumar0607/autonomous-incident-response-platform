import os
import json
import logging
import time
from datetime import datetime
from confluent_kafka import Consumer, KafkaError
from pydantic import BaseModel, ConfigDict, Field, StrictStr, ValidationError, field_validator

from sre_platform.database.session import init_db, get_db
from sre_platform.database.models import Incident
from sre_platform.cache.redis_client import acquire_lock
from sre_platform.incident_engine.collector import collect_evidence
from sre_platform.ai_rca.rca_engine import analyze_incident

# Configure structured logging
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger("incident_engine")

# ─────────────────────────────────────────────────────
# Kafka/Redpanda Consumer Configuration
# ─────────────────────────────────────────────────────
# `bootstrap.servers` → Address of the Redpanda broker
# `group.id`          → Consumer group name. Kafka tracks which messages
#                       each group has read. If we restart the engine, it
#                       resumes from where it left off within this group.
# `auto.offset.reset` → If this group has never consumed before (first run),
#                       start from the beginning of the topic.
KAFKA_CONFIG = {
    "bootstrap.servers": os.getenv("KAFKA_BOOTSTRAP_SERVERS", "localhost:9092"),
    "group.id": "incident-engine-group",
    "auto.offset.reset": "earliest",
}

# The Kafka topic we listen on for incoming alert events
ALERT_TOPIC = "platform.alerts"
MONITORED_SERVICES = {"payment-service", "order-service", "inventory-service", "user-service"}


class AlertEvent(BaseModel):
    # Alert events are a public ingestion boundary: reject unknown fields and
    # type coercion before a Redis lock or database work can happen.
    model_config = ConfigDict(extra="forbid")

    service_name: StrictStr
    alert_name: StrictStr = Field(min_length=1, max_length=120)
    severity: StrictStr
    message: StrictStr = Field(min_length=1, max_length=2000)
    timestamp: datetime

    @field_validator("service_name")
    @classmethod
    def validate_service(cls, value: str) -> str:
        if value not in MONITORED_SERVICES:
            raise ValueError("service_name is not a monitored service")
        return value

    @field_validator("severity")
    @classmethod
    def validate_severity(cls, value: str) -> str:
        if value not in {"SEV-1", "SEV-2", "SEV-3", "SEV-4"}:
            raise ValueError("severity must be one of SEV-1 through SEV-4")
        return value

    @field_validator("timestamp", mode="before")
    @classmethod
    def validate_timestamp_format(cls, value: object) -> object:
        if not isinstance(value, str):
            raise ValueError("timestamp must be an ISO-8601 string")
        return value


def validate_alert(alert: dict) -> AlertEvent | None:
    try:
        return AlertEvent.model_validate(alert)
    except ValidationError as exc:
        logger.error("[Engine] Rejected malformed alert: %s", exc.errors(include_url=False))
        return None


def process_alert(alert: dict):
    """
    Core logic to handle a single incoming alert event from Kafka.

    This function implements the full state machine transition:
    RECEIVED → DEDUPLICATE → DETECTED → INVESTIGATING → EVIDENCE_COLLECTED

    The alert dict is expected to have this shape:
    {
        "service_name": "payment-service",
        "alert_name":   "HighErrorRate",
        "severity":     "SEV-1",
        "message":      "Payment error rate exceeded 20%",
        "timestamp":    "2026-08-20T10:00:00Z"
    }
    """
    validated_alert = validate_alert(alert)
    if not validated_alert:
        return
    service_name = validated_alert.service_name
    alert_name = validated_alert.alert_name
    severity = validated_alert.severity
    message = validated_alert.message

    logger.info(f"[Engine] Processing alert: {alert_name} for service: {service_name}")

    # ── STEP 1: DEDUPLICATION VIA REDIS ──────────────────────────────────────
    # Try to acquire a lock for this service in Redis.
    # If another incident is already active for this service, `acquire_lock`
    # returns False and we skip creating a duplicate incident.
    lock_acquired = acquire_lock(service_name, ttl_seconds=600)
    if not lock_acquired:
        logger.warning(f"[Engine] Duplicate alert suppressed for {service_name}. Incident already active.")
        return

    logger.info(f"[Engine] Lock acquired for {service_name}. Creating new incident...")

    # ── STEP 2: CREATE INCIDENT IN POSTGRESQL ────────────────────────────────
    # Get a database session, create a new Incident row with status DETECTED,
    # then immediately commit it so it's visible to the React frontend.
    db = next(get_db())
    incident = None
    try:
        incident = Incident(
            title=f"{alert_name} on {service_name}",
            status="DETECTED",
            severity=severity,
            created_at=datetime.utcnow(),
        )
        db.add(incident)
        db.commit()
        db.refresh(incident)  # Reload to get the auto-generated `id` from PostgreSQL
        logger.info(f"[Engine] Incident #{incident.id} created with status DETECTED")

        # ── STEP 3: TRANSITION TO INVESTIGATING ──────────────────────────────
        incident.status = "INVESTIGATING"
        db.commit()
        logger.info(f"[Engine] Incident #{incident.id} → INVESTIGATING")

        # ── STEP 4: RUN EVIDENCE COLLECTOR ───────────────────────────────────
        # This queries Prometheus for metrics and Loki for error logs.
        # The result is a structured dict containing real telemetry data.
        evidence = collect_evidence(service_name)

        # ── STEP 5: SAVE EVIDENCE & TRANSITION TO DIAGNOSED ──────────────────
        # Store the raw evidence in the JSON column.
        incident.evidence = evidence
        incident.status = "DIAGNOSED"
        db.commit()
        logger.info(f"[Engine] Incident #{incident.id} → DIAGNOSED. Evidence saved.")

        # ── STEP 6: TRIGGER AI ROOT CAUSE ANALYSIS ───────────────────────────
        # We close the DB session first (in finally block) before RCA runs,
        # because rca_engine opens its own session internally.
        incident_id_for_rca = incident.id
        db.close()
        logger.info(f"[Engine] Triggering AI RCA for Incident #{incident_id_for_rca}...")
        analyze_incident(incident_id_for_rca)

    except Exception as e:
        logger.error(f"[Engine] Failed to process alert: {e}", exc_info=True)
        db.rollback()
        if incident and incident.id:
            incident.status = "ERROR"
            db.commit()
    finally:
        db.close()


def run():
    """
    Main loop of the Incident Engine.

    Initializes the database, then continuously polls the Kafka topic
    for new alert messages. For each message received, it calls
    `process_alert()` to execute the full pipeline.
    """
    logger.info("[Engine] Incident Engine starting...")

    # Verify migrations have prepared PostgreSQL before we start.
    init_db()
    logger.info("[Engine] Database initialized.")

    # Create the Kafka consumer
    consumer = Consumer(KAFKA_CONFIG)
    consumer.subscribe([ALERT_TOPIC])
    logger.info(f"[Engine] Subscribed to Kafka topic: {ALERT_TOPIC}")
    logger.info("[Engine] Waiting for alerts...")

    try:
        while True:
            # Poll Kafka for a new message. Wait up to 1 second.
            # Returns None if no message is available in that window.
            msg = consumer.poll(timeout=1.0)

            if msg is None:
                # No message yet — just keep waiting silently
                continue

            if msg.error():
                # Kafka signaled end-of-partition (normal) or a real error
                if msg.error().code() == KafkaError._PARTITION_EOF:
                    logger.debug("[Engine] Reached end of partition, waiting for new messages...")
                else:
                    logger.error(f"[Engine] Kafka error: {msg.error()}")
                continue

            # Decode the message bytes to a Python dict
            try:
                alert = json.loads(msg.value().decode("utf-8"))
                logger.info(f"[Engine] Received alert from Kafka: {alert}")
                process_alert(alert)
            except json.JSONDecodeError as e:
                logger.error(f"[Engine] Failed to decode Kafka message: {e}")

    except KeyboardInterrupt:
        logger.info("[Engine] Shutting down gracefully...")
    finally:
        consumer.close()
        logger.info("[Engine] Kafka consumer closed.")


if __name__ == "__main__":
    run()
