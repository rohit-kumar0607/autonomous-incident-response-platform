import { useEffect, useState } from "react";
import { AlertCircle, Server, Activity, Clock, ShieldAlert, BarChart } from "lucide-react";
import { getIncidents } from "../api/incidents";
import type { IncidentSummary } from "../types/incident";
import { StatTile } from "../components/ui/StatTile";
import { SectionHeader } from "../components/ui/SectionHeader";
import { ActiveIncidentsTable } from "../components/overview/ActiveIncidentsTable";
import { SystemHealth } from "../components/overview/SystemHealth";
import { TrendChart } from "../components/overview/TrendChart";
import { TopAffectedServices } from "../components/overview/TopAffectedServices";
import { RecentAlerts } from "../components/overview/RecentAlerts";
import { getServicesHealth } from "../api/services";
import type { ServiceHealth } from "../types/service";

/**
 * Extracts service name from an incident title.
 *
 * The backend constructs titles as `"{alert_name} on {service_name}"`
 * (see sre_platform/incident_engine/main.py:81).
 * The IncidentSummary schema and DB model do not expose service_name
 * as a dedicated field, so title parsing is the only available method.
 */
function extractService(title: string): string {
  const m = title.match(/on (.*)/);
  return m ? m[1] : "unknown";
}

export function OverviewPage() {
  const [incidents, setIncidents] = useState<IncidentSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [services, setServices] = useState<ServiceHealth[]>([]);
  const [servicesLoading, setServicesLoading] = useState(true);
  const [servicesUnavailable, setServicesUnavailable] = useState(false);

  useEffect(() => {
    const fetchIncidents = async () => {
      try {
        const data = await getIncidents();
        setIncidents(data);
      } catch (error) {
        console.error("Failed to load incidents", error);
      } finally {
        setLoading(false);
      }
    };
    const fetchServices = async () => {
      setServicesUnavailable(false);
      try { setServices(await getServicesHealth()); }
      catch { setServicesUnavailable(true); }
      finally { setServicesLoading(false); }
    };
    fetchIncidents();
    fetchServices();
    const interval = setInterval(fetchIncidents, 10000);
    const servicesInterval = setInterval(fetchServices, 10000);
    return () => { clearInterval(interval); clearInterval(servicesInterval); };
  }, []);

  // --- Derived metrics (all from real API data) ---

  const now = Date.now();
  const twentyFourHoursAgo = now - 24 * 60 * 60 * 1000;

  const activeIncidents = incidents.filter(i => i.status !== "RESOLVED" && i.status !== "ERROR");
  const criticalIncidents = activeIncidents.filter(i => i.severity === "SEV-1");

  const incidents24h = incidents.filter(i => new Date(i.created_at).getTime() >= twentyFourHoursAgo);

  // MTTR: only include resolved incidents that have a valid resolved_at timestamp
  const resolvedWithTimestamp = incidents.filter(
    i => i.status === "RESOLVED" && i.resolved_at !== null
  );

  let mttrFormatted = "—";
  if (resolvedWithTimestamp.length > 0) {
    const totalTimeMs = resolvedWithTimestamp.reduce((sum, inc) => {
      const detected = new Date(inc.created_at).getTime();
      const resolved = new Date(inc.resolved_at!).getTime();
      return sum + (resolved - detected);
    }, 0);
    const avgMs = totalTimeMs / resolvedWithTimestamp.length;
    const mins = Math.floor(avgMs / 60000);
    const secs = Math.floor((avgMs % 60000) / 1000);
    mttrFormatted = `${mins}m ${secs}s`;
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-6)" }}>
      {/* Header Section */}
      <div>
        <div className="text-muted" style={{ fontSize: "0.85rem", marginBottom: "var(--space-2)" }}>Welcome back, SRE Operator</div>
        <h1 style={{ fontSize: "1.75rem", marginBottom: "var(--space-1)" }}>Command Center</h1>
        <div className="text-muted" style={{ fontSize: "0.85rem" }}>Real-time overview of your system's health and incidents</div>
      </div>

      {/* 6 Stats Row */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(6, 1fr)", gap: "var(--space-4)" }}>
        <StatTile 
          label="Active Incidents" 
          value={activeIncidents.length}
          icon={<AlertCircle size={14} />} 
          iconBg="var(--critical-bg)"
          iconColor="var(--critical)"
        />
        <StatTile 
          label="Critical Incidents" 
          value={criticalIncidents.length}
          icon={<ShieldAlert size={14} />} 
          iconBg="var(--high-bg)"
          iconColor="var(--high)"
        />
        <StatTile 
          label="Unresolved" 
          value={activeIncidents.length}
          icon={<Clock size={14} />} 
          iconBg="rgba(227, 179, 65, 0.12)"
          iconColor="#e3b341"
        />
        <StatTile 
          label="Monitored Services"
          value={servicesLoading ? "—" : services.length}
          icon={<Server size={14} />} 
          iconBg="var(--success-bg)"
          iconColor="var(--success)"
        />
        <StatTile 
          label="MTTR (AVG)" 
          value={mttrFormatted}
          icon={<Activity size={14} />} 
          iconBg="var(--info-bg)"
          iconColor="var(--info)"
        />
        <StatTile 
          label="Incidents (24H)" 
          value={incidents24h.length}
          icon={<BarChart size={14} />} 
          iconBg="rgba(168, 85, 247, 0.12)"
          iconColor="#a855f7"
        />
      </div>

      {/* Main Content Grid 1: Active Incidents (65%) & System Health (35%) */}
      <div style={{ display: "grid", gridTemplateColumns: "65% 1fr", gap: "var(--space-6)" }}>
        <div className="surface" style={{ padding: 0 }}>
          <SectionHeader title={
            <div className="flex-row gap-2">
              Active Incidents <span style={{ background: "var(--critical-bg)", color: "var(--critical)", padding: "2px 6px", borderRadius: 10, fontSize: "0.75rem" }}>{activeIncidents.length}</span>
            </div>
          } actionLabel="View all incidents" actionTo="/incidents" />
          <div style={{ padding: "var(--space-4)" }}>
            {loading ? (
              <div style={{ color: "var(--text-1)", padding: "var(--space-4)", textAlign: "center" }}>Loading...</div>
            ) : (
              <ActiveIncidentsTable incidents={activeIncidents} />
            )}
          </div>
        </div>

        <div className="surface" style={{ padding: 0 }}>
          <SectionHeader title="System Health" actionLabel="View all" actionTo="/services" />
          <SystemHealth services={services} loading={servicesLoading} unavailable={servicesUnavailable} />
        </div>
      </div>

      {/* Main Content Grid 2: Trend, Top Affected, Recent Alerts */}
      <div style={{ display: "grid", gridTemplateColumns: "2fr 1.5fr 1.5fr", gap: "var(--space-6)" }}>
        <div className="surface" style={{ padding: 0 }}>
          <SectionHeader title="Incidents Over Time" actionLabel="Last 7 days" actionTo="#" />
          <div style={{ padding: "var(--space-4)" }}>
            <TrendChart incidents={incidents} />
          </div>
        </div>
        
        <div className="surface" style={{ padding: 0 }}>
          <SectionHeader title="Top Affected Services" actionLabel="Last 7 days" actionTo="#" />
          <div style={{ padding: "var(--space-4)", display: "flex", alignItems: "center", justifyContent: "center", height: 200 }}>
            <TopAffectedServices incidents={incidents} />
          </div>
        </div>

        <div className="surface" style={{ padding: 0, overflow: "hidden" }}>
          <SectionHeader title="Recent Alerts" actionLabel="View all" actionTo="/alerts" />
          <div style={{ display: "flex", flexDirection: "column" }}>
            <RecentAlerts incidents={incidents} />
          </div>
        </div>
      </div>

    </div>
  );
}
