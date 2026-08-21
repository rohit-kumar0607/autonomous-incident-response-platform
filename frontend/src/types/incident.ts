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
};

export type ResolveIncidentResponse = {
  message: string;
};
