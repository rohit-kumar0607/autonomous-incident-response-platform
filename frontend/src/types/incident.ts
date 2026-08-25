import type { IncidentEvidence } from "./evidence";

export type Severity = "SEV-1" | "SEV-2" | "SEV-3" | "SEV-4";

export type IncidentStatus =
  | "DETECTED"
  | "INVESTIGATING"
  | "DIAGNOSED"
  | "RCA_COMPLETE"
  | "RCA_FAILED"
  | "REMEDIATING"
  | "RESOLVED"
  | "ERROR";

export type RemediationStatus =
  | "NONE"
  | "WAITING_FOR_APPROVAL"
  | "REMEDIATION_RUNNING"
  | "REMEDIATION_SUCCESS"
  | "REMEDIATION_FAILED";

export type IncidentSummary = {
  id: number;
  title: string;
  status: IncidentStatus | string;
  severity: Severity | string;
  created_at: string;
  resolved_at: string | null;
  ai_root_cause: string | null;
  confidence_score: number | null;
};

export type IncidentDetail = IncidentSummary & {
  evidence: IncidentEvidence | null;
  remediation_action: string | null;
  requires_human_approval: boolean;
  remediation_status: RemediationStatus | string;
  remediation_output: string | null;
  remediation_error: string | null;
  remediation_executed_at: string | null;
};

export type ResolveIncidentResponse = {
  message: string;
};

export type ApproveRemediationResponse = ResolveIncidentResponse & {
  remediation_status: RemediationStatus | string;
  success: boolean;
};
