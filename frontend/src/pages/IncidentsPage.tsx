import { useEffect, useMemo, useState } from "react";
import { Search, ChevronRight } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { getIncidents } from "../api/incidents";
import type { IncidentSummary } from "../types/incident";
import { SeverityPill } from "../components/ui/SeverityPill";
import { StatusBadge } from "../components/ui/StatusBadge";
import { TableSkeleton } from "../components/ui/Skeleton";
import { EmptyState } from "../components/ui/EmptyState";
import { ErrorPanel } from "../components/ui/ErrorPanel";
import { formatIncidentDuration, getRcaLabel, getRcaState, getServiceName } from "../utils/incident";

const severities = ["ALL", "SEV-1", "SEV-2", "SEV-3", "SEV-4"];
const statuses = ["ALL", "DETECTED", "INVESTIGATING", "DIAGNOSED", "RCA_COMPLETE", "RCA_FAILED", "RESOLVED", "ERROR"];

export function IncidentsPage() {
  const [incidents, setIncidents] = useState<IncidentSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [search, setSearch] = useState("");
  const [severity, setSeverity] = useState("ALL");
  const [status, setStatus] = useState("ALL");
  const navigate = useNavigate();

  const loadIncidents = async () => {
    setLoading(true);
    setError(false);
    try { setIncidents(await getIncidents()); }
    catch { setError(true); }
    finally { setLoading(false); }
  };

  useEffect(() => { void loadIncidents(); }, []);

  const filteredIncidents = useMemo(() => {
    const term = search.trim().toLowerCase();
    return incidents.filter((incident) => {
      const matchesSearch = !term || incident.title.toLowerCase().includes(term) || getServiceName(incident).toLowerCase().includes(term);
      return matchesSearch && (severity === "ALL" || incident.severity === severity) && (status === "ALL" || incident.status === status);
    });
  }, [incidents, search, severity, status]);

  const filtersActive = Boolean(search || severity !== "ALL" || status !== "ALL");

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-6)" }}>
      <div>
        <div className="text-muted text-small" style={{ textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: "var(--space-2)" }}>Incident Management</div>
        <h1 style={{ fontSize: "1.5rem" }}>Incidents <span className="count-chip">{incidents.length}</span></h1>
        <p className="text-muted" style={{ margin: "var(--space-2) 0 0" }}>Monitor, investigate, and resolve active and historical incidents.</p>
      </div>
      <div className="surface" style={{ padding: 0 }}>
        <div className="incident-toolbar">
          <label className="search-field"><Search size={16} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search incident or service" aria-label="Search incidents" /></label>
          <label className="filter-field">Severity<select value={severity} onChange={(event) => setSeverity(event.target.value)}>{severities.map((value) => <option key={value}>{value}</option>)}</select></label>
          <label className="filter-field">Status<select value={status} onChange={(event) => setStatus(event.target.value)}>{statuses.map((value) => <option key={value}>{value.replace("_", " ")}</option>)}</select></label>
        </div>
        {loading ? <div style={{ padding: "var(--space-4)" }}><TableSkeleton rows={6} /></div> : error ? (
          <ErrorPanel title="Unable to load incidents" description="Check the platform API connection and try again." onRetry={() => void loadIncidents()} />
        ) : filteredIncidents.length === 0 ? (
          <EmptyState title="No incidents found" description={filtersActive ? "No incidents match the current search or filters." : "No incidents have been recorded yet."} />
        ) : (
          <div style={{ overflowX: "auto" }}><table className="data-table incident-table"><thead><tr><th>Severity</th><th>Incident</th><th>Service</th><th>Status</th><th>RCA</th><th>Created</th><th>Duration</th><th>Action</th></tr></thead><tbody>
            {filteredIncidents.map((incident) => <tr className="clickable" key={incident.id} onClick={() => navigate(`/incidents/${incident.id}`)}>
              <td><SeverityPill severity={incident.severity} /></td><td style={{ fontWeight: 600 }}>{incident.title}</td><td className="text-muted">{getServiceName(incident)}</td><td><StatusBadge status={incident.status} /></td><td><span className={`rca-state rca-${getRcaState(incident)}`}>{getRcaLabel(incident)}</span></td><td className="text-muted">{new Date(incident.created_at).toLocaleString()}</td><td className="text-muted">{formatIncidentDuration(incident.created_at, incident.resolved_at)}</td><td><span className="view-action">View <ChevronRight size={14} /></span></td>
            </tr>)}
          </tbody></table></div>
        )}
        </div>
    </div>
  );
}
