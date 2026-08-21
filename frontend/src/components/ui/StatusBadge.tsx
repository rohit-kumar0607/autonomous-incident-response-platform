import type { IncidentStatus } from "../../types/incident";

type StatusBadgeProps = {
  status: IncidentStatus | string;
};

export function StatusBadge({ status }: StatusBadgeProps) {
  const normalized = status.toUpperCase();
  const label = normalized.replace(/_/g, " ");

  return <span className={`status-badge status-${normalized.toLowerCase()}`}>{label}</span>;
}
