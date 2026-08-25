import { apiRequest } from "./client";
import type { ApproveRemediationResponse, IncidentDetail, IncidentSummary, ResolveIncidentResponse } from "../types/incident";

export function getIncidents(signal?: AbortSignal) {
  return apiRequest<IncidentSummary[]>("/incidents", { signal });
}

export function getIncident(incidentId: number, signal?: AbortSignal) {
  return apiRequest<IncidentDetail>(`/incidents/${incidentId}`, { signal });
}

export function resolveIncident(incidentId: number) {
  return apiRequest<ResolveIncidentResponse>(`/incidents/${incidentId}/resolve`, {
    method: "POST",
  });
}

export function approveRemediation(incidentId: number) {
  return apiRequest<ApproveRemediationResponse>(`/incidents/${incidentId}/approve-remediation`, { method: "POST" });
}
