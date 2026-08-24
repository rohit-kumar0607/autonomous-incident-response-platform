"""Background persistence wrapper for controlled remediation execution."""

import logging
from datetime import datetime

from sre_platform.database.models import Incident
from sre_platform.database.session import get_db
from sre_platform.remediation.service import execute_remediation

logger = logging.getLogger("platform.remediation")


def run_approved_remediation(incident_id: int) -> None:
    """Runs after approval returns; every execution path persists a terminal state."""
    db = next(get_db())
    try:
        incident = db.query(Incident).filter(Incident.id == incident_id).first()
        if not incident or incident.remediation_status != "REMEDIATION_RUNNING":
            logger.warning("[Remediation] Incident #%s is no longer eligible for execution", incident_id)
            return
        service_name = (incident.evidence or {}).get("service")
        result = execute_remediation(incident.remediation_action or "", service_name if isinstance(service_name, str) else "")
        incident.remediation_status = "REMEDIATION_SUCCESS" if result.success else "REMEDIATION_FAILED"
        incident.remediation_output = result.output
        incident.remediation_error = result.error
        incident.remediation_executed_at = datetime.utcnow()
        db.commit()
        logger.info("[Remediation] Incident #%s finished with %s", incident_id, incident.remediation_status)
    except Exception as exc:
        logger.exception("[Remediation] Unexpected failure for incident #%s", incident_id)
        db.rollback()
        incident = db.query(Incident).filter(Incident.id == incident_id).first()
        if incident:
            incident.remediation_status = "REMEDIATION_FAILED"
            incident.remediation_error = f"Unexpected remediation execution failure: {exc}"
            incident.remediation_executed_at = datetime.utcnow()
            db.commit()
    finally:
        db.close()
