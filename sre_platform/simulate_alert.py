"""
simulate_alert.py - A developer utility to manually inject a fake alert
into Redpanda/Kafka to test the Incident Engine locally.

Usage (from project root):
    python sre_platform/simulate_alert.py

This simulates what Prometheus AlertManager would do in production.
"""

import json
import os
import time
from confluent_kafka import Producer

KAFKA_BOOTSTRAP_SERVERS = os.getenv("KAFKA_BOOTSTRAP_SERVERS", "localhost:9092")
ALERT_TOPIC = "platform.alerts"


def delivery_report(err, msg):
    """Callback fired when Kafka confirms message delivery."""
    if err is not None:
        print(f"❌ Message delivery failed: {err}")
    else:
        print(f"✅ Alert delivered to Kafka topic '{msg.topic()}' partition [{msg.partition()}]")


def send_fake_alert():
    producer = Producer({"bootstrap.servers": KAFKA_BOOTSTRAP_SERVERS})

    # This is what a real Prometheus alert would look like
    alert = {
        "service_name": "payment-service",
        "alert_name": "HighErrorRate",
        "severity": "SEV-1",
        "message": "Payment service error rate exceeded 20% threshold",
        "timestamp": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
    }

    print(f"\n🚨 Sending fake alert to Kafka topic '{ALERT_TOPIC}'...")
    print(f"   Payload: {json.dumps(alert, indent=2)}\n")

    producer.produce(
        ALERT_TOPIC,
        key="payment-service",
        value=json.dumps(alert).encode("utf-8"),
        callback=delivery_report,
    )

    # Block until all messages are delivered
    producer.flush()


if __name__ == "__main__":
    send_fake_alert()
