import { useEffect, useState } from "react";
import { Box } from "lucide-react";
import { getServiceMetrics } from "../../api/services";
import type { MetricPoint, ServiceHealth } from "../../types/service";
import { TelemetrySparkline } from "../services/TelemetrySparkline";

export function SystemHealth({ services, loading, unavailable }: { services: ServiceHealth[]; loading: boolean; unavailable: boolean }) {
  const [trends, setTrends] = useState<Record<string, MetricPoint[] | null>>({});
  useEffect(() => {
    if (!services.length) return;
    let active = true;
    const loadTrends = async () => {
      const data = await Promise.all(services.map(async (service) => {
        try { const metrics = await getServiceMetrics(service.service, "15m"); return [service.service, metrics.request_rate] as const; }
        catch { return [service.service, null] as const; }
      }));
      if (active) setTrends(Object.fromEntries(data));
    };
    void loadTrends();
    const interval = window.setInterval(() => void loadTrends(), 30_000);
    return () => { active = false; window.clearInterval(interval); };
  }, [services]);
  if (loading) return <div className="telemetry-empty">Loading service telemetry…</div>;
  if (unavailable) return <div className="telemetry-empty">Metrics temporarily unavailable.</div>;
  if (!services.length) return <div className="telemetry-empty">No telemetry available.</div>;
  return <div style={{ display: "flex", flexDirection: "column", width: "100%", padding: "var(--space-2) 0" }}>{services.map((service, index) => <div key={service.service} className="system-health-row" style={{ borderBottom: index < services.length - 1 ? "1px solid var(--border)" : "none" }}><div className="flex-row gap-2"><Box size={14} className="text-muted" /><span>{service.service}</span></div><TelemetrySparkline points={trends[service.service] ?? null} /><div className={`service-status service-status-${service.status.toLowerCase()}`}><i />{service.status}</div></div>)}</div>;
}
