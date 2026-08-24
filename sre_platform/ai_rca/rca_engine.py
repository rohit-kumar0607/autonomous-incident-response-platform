"""
rca_engine.py

The orchestrator for the AI Root Cause Analysis pipeline.

This module sits between the Incident Engine and the LLM client.
It takes an incident ID, fetches the evidence from PostgreSQL,
builds the prompt, calls the LLM, validates the response,
and saves the result back to PostgreSQL.
"""

import logging
from sre_platform.database.session import get_db
from sre_platform.database.models import Incident
from sre_platform.ai_rca.prompt_builder import build_rca_prompt
from sre_platform.ai_rca.llm_client import call_llm
from sre_platform.remediation.service import is_supported_action

logger = logging.getLogger("incident_engine.rca")


def analyze_incident(incident_id: int) -> bool:
    """
    Runs the full AI RCA pipeline for a given incident.

    Steps:
      1. Load the Incident from PostgreSQL.
      2. Verify it has evidence and is in "DIAGNOSED" state.
      3. Build the LLM prompt from the evidence.
      4. Call the LLM via llm_client.
      5. Save the result back to PostgreSQL.
      6. Update the Incident status to "RCA_COMPLETE".

    Args:
        incident_id: The PostgreSQL primary key of the Incident row.

    Returns:
        True if RCA succeeded, False if anything failed.
    """
    logger.info(f"[RCA] Starting AI analysis for Incident #{incident_id}")

    db = next(get_db())
    try:
        # ── STEP 1: Load the Incident from PostgreSQL ─────────────────────────
        incident = db.query(Incident).filter(Incident.id == incident_id).first()
        if not incident:
            logger.error(f"[RCA] Incident #{incident_id} not found in database.")
            return False

        # ── STEP 2: Validate preconditions ───────────────────────────────────
        if not incident.evidence:
            logger.warning(
                f"[RCA] Incident #{incident_id} has no evidence. Skipping AI analysis."
            )
            return False

        if incident.status != "DIAGNOSED":
            logger.warning(
                f"[RCA] Incident #{incident_id} is in status '{incident.status}', "
                f"expected 'DIAGNOSED'. Skipping."
            )
            return False

        # ── STEP 3: Build the structured prompt ──────────────────────────────
        service_name = incident.evidence.get("service", "unknown-service")
        prompt = build_rca_prompt(service_name, incident.evidence)
        logger.info(f"[RCA] Prompt built for service: {service_name}")

        # ── STEP 4: Call the LLM ─────────────────────────────────────────────
        result = call_llm(prompt)

        if result is None:
            # LLM call failed. Log it, update status so it's visible on dashboard.
            logger.error(
                f"[RCA] AI analysis failed for Incident #{incident_id}. "
                f"Marking as RCA_FAILED."
            )
            incident.status = "RCA_FAILED"
            db.commit()
            return False

        # ── STEP 5: Save the RCA result to PostgreSQL ────────────────────────
        incident.ai_root_cause = result.probable_root_cause
        incident.confidence_score = result.confidence_score
        controlled_action = result.remediation_action if is_supported_action(result.remediation_action) else None
        incident.remediation_action = controlled_action
        incident.requires_human_approval = bool(controlled_action and result.requires_human_approval)
        incident.remediation_status = "WAITING_FOR_APPROVAL" if incident.requires_human_approval else "NONE"
        # Store full LLM reasoning in the evidence JSON field
        # so the frontend can display it without a schema change
        existing_evidence = dict(incident.evidence)
        existing_evidence["ai_reasoning"] = result.reasoning
        existing_evidence["ai_recommended_action"] = result.recommended_action
        incident.evidence = existing_evidence

        # ── STEP 6: Transition to RCA_COMPLETE ───────────────────────────────
        incident.status = "RCA_COMPLETE"
        db.commit()

        logger.info(
            f"[RCA] Incident #{incident_id} → RCA_COMPLETE\n"
            f"      Root Cause: {result.probable_root_cause}\n"
            f"      Confidence: {result.confidence_score}%\n"
            f"      Action:     {result.recommended_action}"
        )
        return True

    except Exception as e:
        logger.error(
            f"[RCA] Unexpected error during analysis of Incident #{incident_id}: {e}",
            exc_info=True,
        )
        db.rollback()
        return False
    finally:
        db.close()
