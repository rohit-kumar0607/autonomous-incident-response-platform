import { useNavigate } from "react-router-dom";
import { formatDistanceToNow } from "date-fns";
import type { IncidentSummary } from "../../types/incident";
import { SeverityPill } from "../ui/SeverityPill";
import { StatusBadge } from "../ui/StatusBadge";
import { EmptyState } from "../ui/EmptyState";
import { CheckCircle2, ChevronRight } from "lucide-react";

export function ActiveIncidentsTable({ incidents }: { incidents: IncidentSummary[] }) {
  const navigate = useNavigate();

  if (incidents.length === 0) {
    return (
      <EmptyState 
        title="No active incidents"
        description="All monitored systems are currently operating normally."
        icon={<CheckCircle2 size={32} className="text-success" />}
      />
    );
  }

  return (
    <div style={{ overflowX: "auto" }}>
      <table className="data-table">
        <thead>
          <tr>
            <th style={{ width: "15%" }}>Severity</th>
            <th style={{ width: "35%" }}>Title</th>
            <th style={{ width: "20%" }}>Affected Service</th>
            <th style={{ width: "15%" }}>Status</th>
            <th style={{ width: "10%" }}>Duration</th>
            <th style={{ width: "5%" }}></th>
          </tr>
        </thead>
        <tbody>
          {incidents.slice(0, 7).map((incident) => {
            const serviceMatch = incident.title.match(/on (.*)/);
            const service = serviceMatch ? serviceMatch[1] : "Unknown";
            
            return (
              <tr 
                key={incident.id} 
                className="clickable"
                onClick={() => navigate(`/incidents/${incident.id}`)}
              >
                <td><SeverityPill severity={incident.severity as any} /></td>
                <td style={{ fontWeight: 500, fontSize: "0.85rem" }}>{incident.title}</td>
                <td style={{ color: "var(--text-1)", fontSize: "0.85rem" }}>{service}</td>
                <td><StatusBadge status={incident.status as any} /></td>
                <td className="text-muted" style={{ fontSize: "0.8rem" }}>{formatDistanceToNow(new Date(incident.created_at))}</td>
                <td style={{ textAlign: "right", color: "var(--text-2)" }}><ChevronRight size={14} /></td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
