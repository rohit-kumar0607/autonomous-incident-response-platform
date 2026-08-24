from sqlalchemy import Column, Integer, String, DateTime, JSON, Boolean
from sqlalchemy.ext.declarative import declarative_base
from datetime import datetime

Base = declarative_base()

class Incident(Base):
    __tablename__ = 'incidents'

    id = Column(Integer, primary_key=True, index=True)
    
    # Core Incident Data
    title = Column(String, index=True)
    status = Column(String, default="DETECTED")  # DETECTED, INVESTIGATING, DIAGNOSED, REMEDIATING, RESOLVED
    severity = Column(String, default="SEV-3")
    
    # Timing
    created_at = Column(DateTime, default=datetime.utcnow)
    resolved_at = Column(DateTime, nullable=True)
    
    # Evidence & AI Reasoning
    evidence = Column(JSON, nullable=True)     # Raw metrics/logs gathered
    ai_root_cause = Column(String, nullable=True) # What the AI thinks happened
    confidence_score = Column(Integer, nullable=True)
    
    # Remediation
    remediation_action = Column(String, nullable=True)
    requires_human_approval = Column(Boolean, default=False)
    remediation_status = Column(String, default="NONE")
    remediation_output = Column(String, nullable=True)
    remediation_error = Column(String, nullable=True)
    remediation_executed_at = Column(DateTime, nullable=True)
