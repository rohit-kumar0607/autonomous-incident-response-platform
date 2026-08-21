"""
sre_platform/api/main.py

The REST API for our SRE Platform. Built with FastAPI.

This is the backend that the React dashboard will communicate with.
It exposes our PostgreSQL incident data via clean HTTP endpoints.

Endpoints:
  GET  /health              → Health check
  GET  /incidents           → List all incidents (paginated)
  GET  /incidents/{id}      → Single incident with full evidence and RCA result
  POST /incidents/{id}/resolve → Manually resolve an incident
"""

import os
from fastapi import FastAPI, HTTPException, Depends
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from pydantic import BaseModel
from typing import Optional
from datetime import datetime

from sre_platform.database.session import init_db, get_db
from sre_platform.database.models import Incident

app = FastAPI(
    title="SRE Incident Response Platform API",
    description="REST API for the Autonomous Incident Response Platform",
    version="1.0.0",
)

# ─────────────────────────────────────────────────────────────────
# CORS Middleware
# ─────────────────────────────────────────────────────────────────
# CORS (Cross-Origin Resource Sharing) is a browser security rule.
# Our React frontend runs on http://localhost:5173 (Vite dev server).
# Our API runs on http://localhost:8080.
# Without CORS headers, the browser will BLOCK the React app from
# calling our API because they are on different ports.
# This middleware adds the necessary headers to allow the request.
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:3001"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ─────────────────────────────────────────────────────────────────
# Pydantic Response Schemas
# ─────────────────────────────────────────────────────────────────
# These define the shape of the data we return from our API.
# Pydantic automatically serializes SQLAlchemy model instances into JSON.

class IncidentSummary(BaseModel):
    id: int
    title: str
    status: str
    severity: str
    created_at: datetime
    resolved_at: Optional[datetime]
    ai_root_cause: Optional[str]
    confidence_score: Optional[int]

    class Config:
        from_attributes = True   # Enable reading from SQLAlchemy ORM objects


class IncidentDetail(IncidentSummary):
    evidence: Optional[dict]  # Full evidence JSON including AI reasoning

    class Config:
        from_attributes = True


# ─────────────────────────────────────────────────────────────────
# Startup Event
# ─────────────────────────────────────────────────────────────────

@app.on_event("startup")
async def startup_event():
    """Initialize database tables when the API server starts."""
    init_db()


# ─────────────────────────────────────────────────────────────────
# Endpoints
# ─────────────────────────────────────────────────────────────────

@app.get("/health")
async def health_check():
    """Simple health check for Docker and load balancer probes."""
    return {"status": "healthy", "service": "sre-platform-api"}


@app.get("/incidents", response_model=list[IncidentSummary])
async def list_incidents(
    skip: int = 0,
    limit: int = 50,
    db: Session = Depends(get_db),
):
    """
    Returns a paginated list of all incidents, most recent first.

    Query params:
      skip  - Number of records to skip (for pagination)
      limit - Max number of records to return (default 50)
    """
    incidents = (
        db.query(Incident)
        .order_by(Incident.created_at.desc())
        .offset(skip)
        .limit(limit)
        .all()
    )
    return incidents


@app.get("/incidents/{incident_id}", response_model=IncidentDetail)
async def get_incident(incident_id: int, db: Session = Depends(get_db)):
    """
    Returns the full detail of a single incident including:
    - All metadata (status, severity, timestamps)
    - The full evidence JSON (Prometheus metrics + Loki logs)
    - The AI RCA result (root cause, confidence, reasoning, recommended action)
    """
    incident = db.query(Incident).filter(Incident.id == incident_id).first()
    if not incident:
        raise HTTPException(status_code=404, detail="Incident not found")
    return incident


@app.post("/incidents/{incident_id}/resolve")
async def resolve_incident(incident_id: int, db: Session = Depends(get_db)):
    """
    Manually marks an incident as RESOLVED.
    Used by the SRE engineer from the React dashboard after reviewing the AI analysis.
    """
    incident = db.query(Incident).filter(Incident.id == incident_id).first()
    if not incident:
        raise HTTPException(status_code=404, detail="Incident not found")
    if incident.status == "RESOLVED":
        return {"message": f"Incident #{incident_id} is already resolved."}

    incident.status = "RESOLVED"
    incident.resolved_at = datetime.utcnow()
    db.commit()
    return {"message": f"Incident #{incident_id} marked as RESOLVED."}
