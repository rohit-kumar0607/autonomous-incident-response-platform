import asyncio
import unittest
from datetime import datetime
from unittest.mock import patch

try:
    from fastapi import BackgroundTasks, HTTPException
    from sre_platform.api.main import approve_remediation
    from sre_platform.remediation.workflow import run_approved_remediation
    FASTAPI_AVAILABLE = True
except ModuleNotFoundError:
    FASTAPI_AVAILABLE = False

from sre_platform.remediation.service import RemediationResult


class FakeQuery:
    def __init__(self, incident): self.incident = incident
    def filter(self, _condition): return self
    def first(self): return self.incident


class FakeDb:
    def __init__(self, incident): self.incident = incident; self.commits = 0
    def query(self, _model): return FakeQuery(self.incident)
    def commit(self): self.commits += 1
    def refresh(self, _incident): pass
    def rollback(self): pass
    def close(self): pass


class FakeIncident:
    def __init__(self, status="RCA_COMPLETE", remediation_status="WAITING_FOR_APPROVAL", service="payment-service"):
        self.id = 1
        self.status = status
        self.remediation_status = remediation_status
        self.remediation_action = "restart_service"
        self.requires_human_approval = True
        self.evidence = {"service": service}
        self.remediation_output = None
        self.remediation_error = None
        self.remediation_executed_at = None


@unittest.skipUnless(FASTAPI_AVAILABLE, "FastAPI dependencies are available in the platform container, not the host Python runtime")
class RemediationApiTests(unittest.TestCase):
    def assert_http(self, incident, expected_status):
        with self.assertRaises(HTTPException) as raised:
            asyncio.run(approve_remediation(1, BackgroundTasks(), FakeDb(incident)))
        self.assertEqual(raised.exception.status_code, expected_status)

    def test_approval_requires_rca_complete(self):
        self.assert_http(FakeIncident(status="DIAGNOSED"), 409)

    def test_resolved_incident_is_rejected(self):
        self.assert_http(FakeIncident(status="RESOLVED"), 409)

    def test_duplicate_approval_is_rejected(self):
        self.assert_http(FakeIncident(remediation_status="REMEDIATION_SUCCESS"), 409)

    def test_invalid_service_is_rejected_before_execution(self):
        tasks = BackgroundTasks()
        with self.assertRaises(HTTPException) as raised:
            asyncio.run(approve_remediation(1, tasks, FakeDb(FakeIncident(service="database-service"))))
        self.assertEqual(raised.exception.status_code, 422)
        self.assertEqual(tasks.tasks, [])

    def test_approval_persists_running_state_and_queues_task(self):
        incident = FakeIncident()
        db = FakeDb(incident)
        tasks = BackgroundTasks()
        response = asyncio.run(approve_remediation(1, tasks, db))
        self.assertTrue(response["success"])
        self.assertEqual(incident.remediation_status, "REMEDIATION_RUNNING")
        self.assertEqual(db.commits, 1)
        self.assertEqual(len(tasks.tasks), 1)

    def test_background_workflow_persists_success(self):
        incident = FakeIncident(remediation_status="REMEDIATION_RUNNING")
        db = FakeDb(incident)
        result = RemediationResult(True, "restart_service", "payment_service", output="restarted")
        with patch("sre_platform.remediation.workflow.get_db", return_value=iter([db])), patch(
            "sre_platform.remediation.workflow.execute_remediation", return_value=result
        ):
            run_approved_remediation(1)
        self.assertEqual(incident.remediation_status, "REMEDIATION_SUCCESS")
        self.assertEqual(incident.remediation_output, "restarted")
        self.assertIsNone(incident.remediation_error)
        self.assertIsNotNone(incident.remediation_executed_at)

    def test_background_workflow_persists_execution_failure(self):
        incident = FakeIncident(remediation_status="REMEDIATION_RUNNING")
        db = FakeDb(incident)
        result = RemediationResult(False, "restart_service", "payment_service", error="Remediation timed out")
        with patch("sre_platform.remediation.workflow.get_db", return_value=iter([db])), patch(
            "sre_platform.remediation.workflow.execute_remediation", return_value=result
        ):
            run_approved_remediation(1)
        self.assertEqual(incident.remediation_status, "REMEDIATION_FAILED")
        self.assertEqual(incident.remediation_error, "Remediation timed out")
        self.assertIsNotNone(incident.remediation_executed_at)


if __name__ == "__main__":
    unittest.main()
