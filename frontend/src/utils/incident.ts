import type { IncidentSummary } from "../types/incident";

export type RcaState = "complete" | "failed" | "investigating" | "pending";

/** Service is derived from the API evidence when present, otherwise from the engine's title convention. */
export function getServiceName(incident: Pick<IncidentSummary, "title">, evidenceService?: string): string {
  if (evidenceService?.trim()) return evidenceService;
  const match = incident.title.match(/\son\s(.+)$/i);
  return match?.[1]?.trim() || "Unknown service";
}

export function getAlertName(title: string): string {
  return title.replace(/\son\s.+$/i, "").trim() || title;
}

export function formatIncidentDuration(createdAt: string, resolvedAt: string | null): string {
  const started = new Date(createdAt).getTime();
  const ended = resolvedAt ? new Date(resolvedAt).getTime() : Date.now();
  if (!Number.isFinite(started) || !Number.isFinite(ended) || ended < started) return "—";

  const seconds = Math.floor((ended - started) / 1000);
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ${seconds % 60}s`;
  const hours = Math.floor(minutes / 60);
  if (hours < 48) return `${hours}h ${minutes % 60}m`;
  return `${Math.floor(hours / 24)}d ${hours % 24}h`;
}

export function getRcaState(incident: Pick<IncidentSummary, "status" | "ai_root_cause" | "confidence_score">): RcaState {
  const status = incident.status.toUpperCase();
  if (status === "RCA_FAILED") return "failed";
  if (status === "RCA_COMPLETE" || Boolean(incident.ai_root_cause) || incident.confidence_score !== null) return "complete";
  if (["DETECTED", "INVESTIGATING", "DIAGNOSED"].includes(status)) return "investigating";
  return "pending";
}

export function getRcaLabel(incident: Pick<IncidentSummary, "status" | "ai_root_cause" | "confidence_score">): string {
  const state = getRcaState(incident);
  return state === "complete" ? "RCA Complete" : state === "failed" ? "RCA Failed" : state === "investigating" ? "Investigating" : "Pending";
}
