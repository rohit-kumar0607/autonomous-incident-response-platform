import { Box } from "lucide-react";
import type { IncidentSummary } from "../../types/incident";

export function SystemHealth({ incidents }: { incidents: IncidentSummary[] }) {
  // Derive services from incidents
  const allServices = ["payment-service", "inventory-service", "order-service", "user-service", "notification-service"];
  
  const activeIncidents = incidents.filter(i => i.status !== "RESOLVED" && i.status !== "ERROR");
  const affectedServices = new Set(
    activeIncidents.map(i => {
      const m = i.title.match(/on (.*)/);
      return m ? m[1] : "";
    }).filter(Boolean)
  );

  return (
    <div style={{ display: "flex", flexDirection: "column", width: "100%", padding: "var(--space-2) 0" }}>
      {allServices.map((service, index) => {
        const isAffected = affectedServices.has(service);
        const isCritical = isAffected && activeIncidents.some(i => i.title.includes(service) && i.severity === "SEV-1");

        let statusColor = "var(--success)";
        let statusText = "Healthy";

        if (isCritical) {
          statusColor = "var(--critical)";
          statusText = "Down";
        } else if (isAffected) {
          statusColor = "var(--high)";
          statusText = "Degraded";
        }

        return (
          <div key={service} style={{ 
            display: "grid", 
            gridTemplateColumns: "1fr 1fr 1fr", 
            padding: "var(--space-3) var(--space-5)",
            borderBottom: index < allServices.length - 1 ? "1px solid var(--border)" : "none",
            alignItems: "center"
          }}>
            <div className="flex-row gap-3">
              <Box size={14} className="text-muted" />
              <span style={{ fontSize: "0.85rem", color: "var(--text-0)" }}>{service}</span>
            </div>
            
            {/* Real sparklines go here later - showing empty state for now */}
            <div className="text-muted" style={{ fontSize: "0.75rem", textAlign: "center" }}>
              <span style={{ opacity: 0.3 }}>--</span>
            </div>

            <div className="flex-row gap-2" style={{ justifyContent: "flex-end" }}>
              <div className="severity-dot" style={{ color: statusColor, width: 4, height: 4 }} />
              <span style={{ color: statusColor, fontSize: "0.8rem", fontWeight: 500 }}>{statusText}</span>
            </div>
          </div>
        );
      })}
    </div>
  );
}
