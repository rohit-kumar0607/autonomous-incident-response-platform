import { useCallback, useEffect, useMemo, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { Activity, AlertTriangle, ArrowLeft, BrainCircuit, CheckCircle2, LoaderCircle, Server, Wrench } from "lucide-react";
import { Area, AreaChart, ResponsiveContainer, Tooltip } from "recharts";
import { formatDistanceToNow } from "date-fns";
import { ApiError } from "../api/client";
import { approveRemediation, getIncident, resolveIncident } from "../api/incidents";
import type { IncidentDetail, IncidentStatus } from "../types/incident";
import type { PrometheusSeries } from "../types/evidence";
import { SeverityPill } from "../components/ui/SeverityPill";
import { StatusBadge } from "../components/ui/StatusBadge";
import { Skeleton } from "../components/ui/Skeleton";
import { ErrorPanel } from "../components/ui/ErrorPanel";
import { formatIncidentDuration, getAlertName, getServiceName } from "../utils/incident";

type LoadState = "loading" | "ready" | "not-found" | "error";

function MetricChart({ label, series }: { label: string; series?: PrometheusSeries[] }) {
  const data = useMemo(() => series?.[0]?.values.map(([timestamp, value]) => ({ time: new Date(timestamp * 1000).toLocaleTimeString(), value: Number(value) })).filter((point) => Number.isFinite(point.value)) ?? [], [series]);
  return <div className="metric-chart"><div className="metric-label">{label}</div>{data.length ? <ResponsiveContainer width="100%" height={112}><AreaChart data={data}><Tooltip contentStyle={{ background: "var(--bg-3)", border: "1px solid var(--border)", borderRadius: "var(--radius-sm)" }} labelStyle={{ color: "var(--text-1)" }} itemStyle={{ color: "var(--text-0)" }} /><Area type="monotone" dataKey="value" stroke="var(--info)" fill="var(--info-bg)" strokeWidth={1.5} /></AreaChart></ResponsiveContainer> : <div className="metric-empty">No Prometheus metrics available for this incident.</div>}</div>;
}

function RcaPanel({ incident }: { incident: IncidentDetail }) {
  const status = incident.status.toUpperCase() as IncidentStatus;
  if (status === "RCA_FAILED") return <div className="state-panel state-warning"><AlertTriangle size={18} /><div><strong>Automated RCA was unsuccessful.</strong><p>The incident can still be investigated manually using the captured evidence below.</p></div></div>;
  if (status === "DETECTED") return <div className="state-panel"><Activity size={18} /><div><strong>Incident detected.</strong><p>Investigation has not completed yet.</p></div></div>;
  if (status === "INVESTIGATING") return <div className="state-panel"><LoaderCircle size={18} /><div><strong>Evidence is being collected and analyzed.</strong><p>RCA will appear once the analysis is complete.</p></div></div>;
  if (status === "ERROR") return <div className="state-panel state-warning"><AlertTriangle size={18} /><div><strong>Incident processing encountered an error.</strong><p>Review the available evidence and platform logs for manual investigation.</p></div></div>;
  if (!incident.ai_root_cause) return <div className="state-panel"><BrainCircuit size={18} /><div><strong>{status === "DIAGNOSED" ? "Evidence has been collected and diagnosis is available." : "Root cause analysis is pending."}</strong><p>No automated root-cause result is available yet.</p></div></div>;
  const confidence = incident.confidence_score ?? 0;
  return <div className="rca-content"><div className="rca-main"><div><div className="detail-label">Root Cause</div><div className="root-cause">{incident.ai_root_cause}</div></div><div><div className="detail-label">Reasoning</div><p className="detail-copy">{incident.evidence?.ai_reasoning ?? "Reasoning was not included in the available RCA result."}</p></div></div><div className="rca-side"><div><div className="detail-label">Confidence</div><div className="confidence-value">{confidence}%</div><div className="confidence-track"><span style={{ width: `${confidence}%` }} /></div></div><div><div className="detail-label">Recommended Action</div><div className="recommended-action">{incident.evidence?.ai_recommended_action ?? "No recommended action was included in the available RCA result."}</div></div></div></div>;
}

function RemediationPanel({ incident, approving, confirming, error, onConfirm, onApprove, onCancel }: { incident: IncidentDetail; approving: boolean; confirming: boolean; error: string; onConfirm: () => void; onApprove: () => void; onCancel: () => void }) {
  const status = incident.remediation_status || "NONE";
  const canApprove = incident.status === "RCA_COMPLETE" && incident.requires_human_approval && incident.remediation_action && status === "WAITING_FOR_APPROVAL";
  return <section className="surface"><div className="section-header"><div className="flex-row gap-2"><Wrench size={17} className="text-info" /><span className="section-title">Remediation</span></div><span className={`remediation-status remediation-${status.toLowerCase()}`}>{status.replace(/_/g, " ")}</span></div><div className="remediation-grid"><div><div className="detail-label">Recommended Action</div><p className="detail-copy">{incident.evidence?.ai_recommended_action ?? "No recommended action is available."}</p></div><div><div className="detail-label">Remediation Action</div><strong>{incident.remediation_action ?? "No controlled action available"}</strong></div><div><div className="detail-label">Approval Required</div><strong>{incident.requires_human_approval ? "Yes" : "No"}</strong></div><div><div className="detail-label">Execution</div><span>{incident.remediation_executed_at ? new Date(incident.remediation_executed_at).toLocaleString() : "Not executed"}</span></div>{incident.remediation_output && <div className="remediation-result"><div className="detail-label">Execution Result</div>{incident.remediation_output}</div>}{incident.remediation_error && <div className="remediation-result remediation-error"><div className="detail-label">Execution Error</div>{incident.remediation_error}</div>}{status === "WAITING_FOR_APPROVAL" && <div className="state-panel"><AlertTriangle size={17} /><div><strong>Awaiting approval</strong><p>The approved remediation will restart only the affected allowlisted Compose service.</p></div></div>}{status === "REMEDIATION_RUNNING" && <div className="state-panel"><LoaderCircle size={17} /><div><strong>Remediation in progress…</strong><p>The execution result will appear when the controlled operation finishes.</p></div></div>}{status === "REMEDIATION_SUCCESS" && <div className="state-panel"><CheckCircle2 size={17} /><div><strong>Remediation completed</strong><p>Review service telemetry before resolving the incident.</p></div></div>}{canApprove && (confirming ? <div className="resolve-confirm"><span>Approve and execute this controlled remediation?</span><button className="button-secondary" onClick={onCancel} disabled={approving}>Cancel</button><button className="button-resolve" onClick={onApprove} disabled={approving}>{approving ? "Executing…" : "Confirm Execute"}</button></div> : <button className="button-resolve" onClick={onConfirm}><Wrench size={16} /> Approve &amp; Execute</button>)}{error && <div className="resolve-error">{error}</div>}</div></section>;
}

export function IncidentDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [incident, setIncident] = useState<IncidentDetail | null>(null);
  const [loadState, setLoadState] = useState<LoadState>("loading");
  const [confirmingResolve, setConfirmingResolve] = useState(false);
  const [resolving, setResolving] = useState(false);
  const [resolveError, setResolveError] = useState("");
  const [confirmingRemediation, setConfirmingRemediation] = useState(false);
  const [approvingRemediation, setApprovingRemediation] = useState(false);
  const [remediationError, setRemediationError] = useState("");
  const loadIncident = useCallback(async () => {
    const incidentId = Number(id);
    if (!Number.isInteger(incidentId) || incidentId <= 0) { setLoadState("not-found"); return; }
    setLoadState("loading");
    try { setIncident(await getIncident(incidentId)); setLoadState("ready"); }
    catch (error) { setLoadState(error instanceof ApiError && error.status === 404 ? "not-found" : "error"); }
  }, [id]);
  useEffect(() => { void loadIncident(); }, [loadIncident]);
  useEffect(() => { const remediationStatus = incident?.remediation_status || "NONE"; if (!incident || ["RESOLVED", "RCA_FAILED", "ERROR"].includes(incident.status) || (incident.status === "RCA_COMPLETE" && ["NONE", "REMEDIATION_SUCCESS", "REMEDIATION_FAILED"].includes(remediationStatus))) return; const interval = window.setInterval(() => void loadIncident(), 5000); return () => window.clearInterval(interval); }, [incident, loadIncident]);
  const handleResolve = async () => { if (!incident) return; setResolving(true); setResolveError(""); try { await resolveIncident(incident.id); setConfirmingResolve(false); await loadIncident(); } catch { setResolveError("Unable to resolve this incident. Please try again."); } finally { setResolving(false); } };
  const handleApproveRemediation = async () => { if (!incident) return; setApprovingRemediation(true); setRemediationError(""); try { await approveRemediation(incident.id); setConfirmingRemediation(false); await loadIncident(); } catch { setRemediationError("Unable to execute remediation. The incident was not changed."); } finally { setApprovingRemediation(false); } };
  if (loadState === "loading") return <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-6)" }}><Skeleton style={{ height: 24, width: 180 }} /><Skeleton style={{ height: 180 }} /><Skeleton style={{ height: 360 }} /></div>;
  if (loadState === "not-found") return <div className="surface"><div className="state-panel"><AlertTriangle size={20} /><div><strong>Incident not found</strong><p>This incident may have been removed or the link is invalid.</p><Link className="button-secondary" to="/incidents">Back to Incidents</Link></div></div></div>;
  if (loadState === "error" || !incident) return <ErrorPanel title="Unable to load incident" description="Check the platform API connection and try again." onRetry={() => void loadIncident()} />;
  const service = getServiceName(incident, incident.evidence?.service);
  const isResolved = incident.status === "RESOLVED";
  const metrics = incident.evidence?.prometheus_metrics;
  return <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-6)" }}>
    <Link to="/incidents" className="back-link"><ArrowLeft size={16} /> Back to Incidents</Link>
    <section className="surface incident-header"><div><div className="detail-label">Incident</div><h1>{getAlertName(incident.title)} <span className="text-muted">on</span> {service}</h1><div className="flex-row gap-3" style={{ flexWrap: "wrap", marginTop: "var(--space-3)" }}><SeverityPill severity={incident.severity} /><StatusBadge status={incident.status} /><span className="text-muted text-small">Created {formatDistanceToNow(new Date(incident.created_at), { addSuffix: true })}</span></div></div><div className="service-meta"><Server size={16} /><span>Service</span><strong>{service}</strong><Link to={`/services/${encodeURIComponent(service)}`} className="view-action">View service telemetry</Link></div></section>
    <section className="surface"><div className="section-header"><span className="section-title">Incident Overview</span></div><div className="overview-grid"><div><div className="detail-label">Status</div><StatusBadge status={incident.status} /></div><div><div className="detail-label">Severity</div><SeverityPill severity={incident.severity} /></div><div><div className="detail-label">Service</div><strong>{service}</strong></div><div><div className="detail-label">Duration</div><strong>{formatIncidentDuration(incident.created_at, incident.resolved_at)}</strong></div><div><div className="detail-label">Created</div><span>{new Date(incident.created_at).toLocaleString()}</span></div>{isResolved && <div><div className="detail-label">Resolved</div><span>{incident.resolved_at ? new Date(incident.resolved_at).toLocaleString() : "—"}</span></div>}</div></section>
    <section className="surface rca-panel"><div className="section-header"><div className="flex-row gap-2"><BrainCircuit size={17} className="text-info" /><span className="section-title">AI Root Cause Analysis</span></div><StatusBadge status={incident.status} /></div><RcaPanel incident={incident} /></section>
    <RemediationPanel incident={incident} confirming={confirmingRemediation} approving={approvingRemediation} error={remediationError} onConfirm={() => setConfirmingRemediation(true)} onApprove={() => void handleApproveRemediation()} onCancel={() => setConfirmingRemediation(false)} />
    <section className="surface"><div className="section-header"><div className="flex-row gap-2"><Activity size={17} className="text-muted" /><span className="section-title">Evidence</span></div>{incident.evidence?.collected_at && <span className="text-muted text-small">Collected {new Date(incident.evidence.collected_at).toLocaleString()}</span>}</div><div className="evidence-grid"><div><div className="detail-label" style={{ marginBottom: "var(--space-3)" }}>Prometheus Metrics</div><MetricChart label="Request Rate" series={metrics?.request_rate} /><MetricChart label="Error Rate" series={metrics?.error_rate} /><MetricChart label="P95 Latency" series={metrics?.latency_p95} /></div><div><div className="detail-label" style={{ marginBottom: "var(--space-3)" }}>Loki Error Logs</div><div className="log-viewer">{incident.evidence?.loki_error_logs?.length ? incident.evidence.loki_error_logs.map((log, index) => <div className="log-line" key={`${log.timestamp}-${index}`}><time>{Number.isFinite(Number(log.timestamp)) ? new Date(Number(log.timestamp) / 1_000_000).toLocaleTimeString() : "—"}</time><span>{log.line}</span></div>) : <div className="metric-empty">No error logs captured during incident window.</div>}</div></div></div></section>
    <section className="surface resolution-panel"><div><div className="section-title">Resolution</div><p className="text-muted text-small" style={{ margin: "var(--space-1) 0 0" }}>{isResolved ? "Incident resolved" : "Resolve after reviewing the evidence and RCA."}</p></div>{isResolved ? <span className="resolved-label"><CheckCircle2 size={16} /> Resolved</span> : <div>{confirmingResolve ? <div className="resolve-confirm"><span>Mark this incident as resolved?</span><button className="button-secondary" onClick={() => setConfirmingResolve(false)} disabled={resolving}>Cancel</button><button className="button-resolve" onClick={() => void handleResolve()} disabled={resolving}>{resolving ? "Resolving…" : "Confirm Resolve"}</button></div> : <button className="button-resolve" onClick={() => setConfirmingResolve(true)}><CheckCircle2 size={16} /> Resolve Incident</button>}{resolveError && <div className="resolve-error">{resolveError}</div>}</div>}</section>
  </div>;
}
