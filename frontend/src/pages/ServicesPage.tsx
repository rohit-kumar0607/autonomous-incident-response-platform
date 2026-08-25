import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Box, ChevronRight } from "lucide-react";
import { getServicesHealth } from "../api/services";
import type { ServiceHealth } from "../types/service";
import { ErrorPanel } from "../components/ui/ErrorPanel";
import { EmptyState } from "../components/ui/EmptyState";
import { TableSkeleton } from "../components/ui/Skeleton";

const statusClass = (status: string) => `service-status service-status-${status.toLowerCase()}`;
export function ServicesPage() {
  const [services, setServices] = useState<ServiceHealth[]>([]); const [loading, setLoading] = useState(true); const [error, setError] = useState(false); const navigate = useNavigate();
  const load = async () => { setLoading(true); setError(false); try { setServices(await getServicesHealth()); } catch { setError(true); } finally { setLoading(false); } };
  useEffect(() => { void load(); const interval = window.setInterval(() => void load(), 10_000); return () => window.clearInterval(interval); }, []);
  return <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-6)" }}><div><div className="text-muted text-small" style={{ textTransform: "uppercase", letterSpacing: ".08em", marginBottom: "var(--space-2)" }}>Observability</div><h1 style={{ fontSize: "1.5rem" }}>Services</h1><p className="text-muted" style={{ margin: "var(--space-2) 0 0" }}>Live service health from Prometheus.</p></div><section className="surface">{loading ? <div style={{ padding: "var(--space-4)" }}><TableSkeleton rows={4} /></div> : error ? <ErrorPanel title="Metrics temporarily unavailable" description="Prometheus could not be reached." onRetry={() => void load()} /> : !services.length ? <EmptyState title="No telemetry available" description="Prometheus has not reported any monitored services." /> : <table className="data-table"><thead><tr><th>Service</th><th>Status</th><th>Request rate</th><th>Error rate</th><th>P95 latency</th><th>Last telemetry</th><th /></tr></thead><tbody>{services.map((service) => <tr key={service.service} className="clickable" onClick={() => navigate(`/services/${service.service}`)}><td><span className="flex-row gap-2"><Box size={15} className="text-muted" />{service.service}</span></td><td><span className={statusClass(service.status)}><i />{service.status}</span></td><td>{service.request_rate === null ? "—" : `${service.request_rate.toFixed(2)} req/s`}</td><td>{service.error_rate === null ? "—" : `${service.error_rate.toFixed(2)} err/s`}</td><td>{service.latency_p95_ms === null ? "—" : `${service.latency_p95_ms.toFixed(0)} ms`}</td><td className="text-muted">{service.last_updated ? new Date(service.last_updated).toLocaleTimeString() : "—"}</td><td><ChevronRight size={15} className="text-muted" /></td></tr>)}</tbody></table>}</section></div>;
}
