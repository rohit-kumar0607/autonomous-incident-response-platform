import { apiRequest } from "./client";
import type { IncidentDetail, IncidentSummary, ResolveIncidentResponse } from "../types/incident";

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
