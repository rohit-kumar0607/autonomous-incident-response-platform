"""
llm_client.py

Handles all communication with the LLM API (Gemini).
This module is intentionally isolated — if we ever want to swap Gemini
for another provider, we only change this one file.

Responsibilities:
  - Initialize the Gemini client with the API key from environment.
  - Send the prompt to the LLM.
  - Parse and return the JSON response.
  - Handle API errors, timeouts, and malformed responses gracefully.
"""

import os
import json
import logging
from google import genai
from google.genai import types
from google.genai.errors import APIError
from pydantic import BaseModel, Field, ValidationError

logger = logging.getLogger("incident_engine.llm_client")

# ─────────────────────────────────────────────────────
# Pydantic schema for the LLM's response
# ─────────────────────────────────────────────────────
# Pydantic will validate the parsed JSON from the LLM.
# If the LLM forgets to include `confidence_score` or sends a string
# instead of an integer, Pydantic will raise a ValidationError
# instead of silently saving bad data to PostgreSQL.

class RCAResult(BaseModel):
    probable_root_cause: str = Field(
        ..., description="The most likely root cause of the incident"
    )
    confidence_score: int = Field(
        ..., ge=0, le=100, description="Confidence score from 0 to 100"
    )
    reasoning: str = Field(
        ..., description="Explanation linking evidence to root cause"
    )
    recommended_action: str = Field(
        ..., description="Actionable remediation step"
    )
    remediation_action: str | None = Field(
        None, description="Allowlisted remediation identifier such as restart_service, or null"
    )
    requires_human_approval: bool = Field(
        True, description="Whether a human must approve the remediation before execution"
    )


# ─────────────────────────────────────────────────────
# LLM Client
# ─────────────────────────────────────────────────────

# Read the API key from environment variable.
# NEVER hardcode API keys in source code.
# In docker-compose, we will pass it as:  GEMINI_API_KEY=AIza...
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "")
LLM_MODEL = os.getenv("LLM_MODEL", "gemini-2.5-flash")  # Cost-effective and capable

# Create a single shared client instance
_client = genai.Client(api_key=GEMINI_API_KEY) if GEMINI_API_KEY else None


def call_llm(prompt: str) -> RCAResult | None:
    """
    Sends the formatted prompt to the LLM and returns a validated RCAResult.

    Flow:
      1. Check API key is configured.
      2. Call Gemini Generate Content API.
      3. Extract the text content from the response.
      4. Parse the text as JSON.
      5. Validate JSON fields using Pydantic RCAResult model.
      6. Return the RCAResult object, or None if anything fails.

    The function NEVER raises an exception — it always returns None on failure
    so the Incident Engine can continue processing other alerts even if the
    LLM call fails.

    Args:
        prompt: The formatted string from prompt_builder.build_rca_prompt()

    Returns:
        RCAResult on success, None on any failure.
    """
    if not _client:
        logger.error(
            "[LLM] GEMINI_API_KEY is not set. Skipping AI analysis. "
            "Set it in your .env file or docker-compose environment."
        )
        return None

    try:
        logger.info(f"[LLM] Sending prompt to {LLM_MODEL}...")

        response = _client.models.generate_content(
            model=LLM_MODEL,
            contents=prompt,
            config=types.GenerateContentConfig(
                system_instruction=(
                    "You are an expert SRE engineer. "
                    "Always respond with valid JSON only. "
                    "Never include markdown, code fences, or extra text."
                ),
                response_mime_type="application/json",
                temperature=0.2,   # Low temperature = more deterministic, factual answers
                max_output_tokens=500,    # RCA should be concise, not a novel
            )
        )

        # Extract the text from the API response
        if not response.text:
             logger.error("[LLM] Received empty text from Gemini.")
             return None
        
        raw_content = response.text
        logger.info(f"[LLM] Raw response received: {raw_content}")

        # Parse the JSON string into a Python dict
        parsed = json.loads(raw_content)

        # Validate the dict fields using our Pydantic model
        result = RCAResult(**parsed)
        logger.info(
            f"[LLM] RCA complete. Root cause: '{result.probable_root_cause}' "
            f"(confidence: {result.confidence_score}%)"
        )
        return result

    except APIError as e:
        logger.error(f"[LLM] Gemini API error: {e}")
        return None
    except json.JSONDecodeError as e:
        logger.error(f"[LLM] Failed to parse LLM response as JSON: {e}")
        return None
    except ValidationError as e:
        logger.error(f"[LLM] LLM response failed Pydantic validation: {e}")
        return None
    except Exception as e:
        logger.error(f"[LLM] Unexpected error during LLM call: {e}", exc_info=True)
        return None
