import type { Severity } from "../../types/incident";

type SeverityPillProps = {
  severity: Severity | string;
};

const severityLabels: Record<string, string> = {
  "SEV-1": "Critical",
  "SEV-2": "High",
  "SEV-3": "Medium",
  "SEV-4": "Low",
};

export function SeverityPill({ severity }: SeverityPillProps) {
  const normalized = severity.toUpperCase();
  const label = severityLabels[normalized] ?? normalized;

  return (
    <span className={`severity-pill severity-${normalized.toLowerCase()}`}>
      <span className="severity-dot" />
      {label}
    </span>
  );
}
