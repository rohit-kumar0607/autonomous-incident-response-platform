import { format } from "date-fns";
import type { IncidentSummary } from "../../types/incident";

export function RecentAlerts({ incidents }: { incidents: IncidentSummary[] }) {
  const recent = incidents.slice(0, 5);

  if (recent.length === 0) {
    return <div className="text-muted text-small" style={{ padding: "var(--space-4)", textAlign: "center" }}>No recent alerts</div>;
  }

  return (
    <div style={{ display: "flex", flexDirection: "column" }}>
      {recent.map((inc, i) => {
        const match = inc.title.match(/on (.*)/);
        const service = match ? match[1] : "Unknown Service";
        const titleClean = inc.title.replace(/ on .*/, "");
        
        let sevColor = "var(--info)";
        let sevBg = "var(--info-bg)";
        if (inc.severity === "SEV-1") { sevColor = "var(--critical)"; sevBg = "var(--critical-bg)"; }
        if (inc.severity === "SEV-2") { sevColor = "var(--high)"; sevBg = "var(--high-bg)"; }
        if (inc.severity === "SEV-3") { sevColor = "var(--medium)"; sevBg = "var(--medium-bg)"; }

        return (
          <div key={inc.id} style={{ 
            display: "grid",
            gridTemplateColumns: "auto 1fr auto",
            gap: "var(--space-3)",
            padding: "var(--space-3) var(--space-4)", 
            borderBottom: i < recent.length - 1 ? "1px solid var(--border)" : "none",
            alignItems: "flex-start"
          }}>
            <div className="text-muted" style={{ fontSize: "0.75rem", marginTop: 2 }}>
              {format(new Date(inc.created_at), "HH:mm:ss")}
            </div>
            
            <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
              <span style={{ fontSize: "0.85rem", color: "var(--text-0)", fontWeight: 500 }}>{titleClean}</span>
              <span className="text-muted" style={{ fontSize: "0.75rem" }}>{service}</span>
            </div>

            <div style={{
              background: sevBg,
              color: sevColor,
              border: `1px solid ${sevColor.replace('var(--', 'rgba(var(--').replace(')', ', 0.4)')}`, // Approximate, but better to just use border
              borderColor: "transparent",
              padding: "2px 6px",
              borderRadius: "var(--radius-sm)",
              fontSize: "0.7rem",
              fontWeight: 700,
              letterSpacing: "0.05em"
            }}>
              {inc.severity.replace("SEV-1", "CRITICAL").replace("SEV-2", "HIGH").replace("SEV-3", "MEDIUM").replace("SEV-4", "INFO")}
            </div>
          </div>
        );
      })}
    </div>
  );
}
