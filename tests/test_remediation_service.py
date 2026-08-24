import subprocess
import unittest
from unittest.mock import patch

from sre_platform.remediation.service import COMPOSE_FILE, execute_remediation


class RemediationServiceTests(unittest.TestCase):
    def test_unsupported_action_never_reaches_subprocess(self):
        with patch("sre_platform.remediation.service.subprocess.run") as run:
            result = execute_remediation("delete_everything", "payment-service")
        self.assertFalse(result.success)
        self.assertEqual(result.error, "Unsupported remediation action")
        run.assert_not_called()

    def test_unallowlisted_service_never_reaches_subprocess(self):
        with patch("sre_platform.remediation.service.subprocess.run") as run:
            result = execute_remediation("restart_service", "database-service")
        self.assertFalse(result.success)
        self.assertEqual(result.error, "Service is not eligible for remediation")
        run.assert_not_called()

    def test_allowed_service_uses_fixed_argument_list(self):
        completed = subprocess.CompletedProcess(args=[], returncode=0, stdout="restarted", stderr="")
        with patch("sre_platform.remediation.service.subprocess.run", return_value=completed) as run:
            result = execute_remediation("restart_service", "payment-service")
        self.assertTrue(result.success)
        run.assert_called_once_with(
            ["docker-compose", "-f", COMPOSE_FILE, "restart", "payment_service"],
            check=False,
            capture_output=True,
            text=True,
            timeout=45,
        )

    def test_timeout_is_recorded_as_failure(self):
        with patch("sre_platform.remediation.service.subprocess.run", side_effect=subprocess.TimeoutExpired("docker-compose", 45)):
            result = execute_remediation("restart_service", "payment-service")
        self.assertFalse(result.success)
        self.assertEqual(result.error, "Remediation timed out")


if __name__ == "__main__":
    unittest.main()
