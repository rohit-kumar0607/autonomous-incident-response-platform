import unittest

try:
    from sre_platform.incident_engine.main import validate_alert
    ENGINE_DEPENDENCIES_AVAILABLE = True
except ModuleNotFoundError:
    ENGINE_DEPENDENCIES_AVAILABLE = False


@unittest.skipUnless(ENGINE_DEPENDENCIES_AVAILABLE, "Incident engine dependencies are available in the platform container, not the host Python runtime")
class AlertValidationTests(unittest.TestCase):
    def valid_alert(self):
        return {"service_name": "payment-service", "alert_name": "HighErrorRate", "severity": "SEV-1", "message": "rate exceeded", "timestamp": "2026-08-23T12:00:00Z"}

    def test_valid_alert_is_accepted(self):
        self.assertIsNotNone(validate_alert(self.valid_alert()))

    def test_missing_required_field_is_rejected(self):
        alert = self.valid_alert(); del alert["message"]
        self.assertIsNone(validate_alert(alert))

    def test_unknown_service_is_rejected(self):
        alert = self.valid_alert(); alert["service_name"] = "unknown-service"
        self.assertIsNone(validate_alert(alert))

    def test_invalid_severity_is_rejected(self):
        alert = self.valid_alert(); alert["severity"] = "CRITICAL"
        self.assertIsNone(validate_alert(alert))

    def test_undeclared_field_is_rejected(self):
        alert = self.valid_alert(); alert["command"] = "rm -rf /"
        self.assertIsNone(validate_alert(alert))

    def test_non_iso_timestamp_is_rejected(self):
        alert = self.valid_alert(); alert["timestamp"] = 1724414400
        self.assertIsNone(validate_alert(alert))
