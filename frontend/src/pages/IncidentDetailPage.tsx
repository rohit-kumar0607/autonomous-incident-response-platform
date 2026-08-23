import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { ArrowLeft, BrainCircuit, Activity, FileText, CheckCircle2 } from "lucide-react";
import { getIncident, resolveIncident } from "../api/incidents";
import type { IncidentDetail } from "../types/incident";
import { SeverityPill } from "../components/ui/SeverityPill";
import { StatusBadge } from "../components/ui/StatusBadge";
import { Skeleton } from "../components/ui/Skeleton";
import { formatDistanceToNow } from "date-fns";
import { AreaChart, Area, ResponsiveContainer, Tooltip } from "recharts";

export function IncidentDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [incident, setIncident] = useState<IncidentDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [resolving, setResolving] = useState(false);

  useEffect(() => {
    const fetchIncident = async () => {
      if (!id) return;
      try {
        const data = await getIncident(parseInt(id, 10));
        setIncident(data);
      } catch (error) {
        console.error("Failed to load incident", error);
      } finally {
        setLoading(false);
      }
    };
    fetchIncident();
    // Poll for updates while investigating
    const interval = setInterval(() => {
      if (incident?.status !== "RESOLVED" && incident?.status !== "RCA_COMPLETE" && incident?.status !== "ERROR") {
        fetchIncident();
      }
    }, 5000);
    return () => clearInterval(interval);
  }, [id, incident?.status]);

  const handleResolve = async () => {
    if (!incident) return;
    setResolving(true);
    try {
      await resolveIncident(incident.id);
      const data = await getIncident(incident.id);
      setIncident(data);
    } catch (e) {
      console.error(e);
    } finally {
      setResolving(false);
    }
  };

  if (loading || !incident) {
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-6)" }}>
        <Skeleton style={{ height: 40, width: 200 }} />
        <Skeleton style={{ height: 200 }} />
        <Skeleton style={{ height: 400 }} />
      </div>
    );
  }

  const m = incident.title.match(/on (.*)/);
  const serviceName = m ? m[1] : "Unknown Service";
  
  // Transform Prometheus metrics for chart
  const requestRateData = incident.evidence?.prometheus_metrics?.request_rate?.[0]?.values?.map((v: any) => ({
    time: new Date(v[0] * 1000).toLocaleTimeString(),
    value: parseFloat(v[1])
  })) || [];

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-6)" }}>
      <Link to="/incidents" className="flex-row gap-2 text-muted" style={{ fontWeight: 500 }}>
        <ArrowLeft size={16} /> Back to Incidents
      </Link>

      {/* Header Panel */}
      <div className="surface" style={{ padding: "var(--space-6)", display: "flex", flexDirection: "column", gap: "var(--space-4)" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
          <div>
            <div className="text-muted text-small" style={{ marginBottom: "var(--space-2)", textTransform: "uppercase", letterSpacing: "1px" }}>
              Incident #{incident.id}
            </div>
            <h1 style={{ fontSize: "1.5rem", marginBottom: "var(--space-3)" }}>
              {serviceName} — {incident.title.replace(/ on .*/, "")}
            </h1>
            <div className="flex-row gap-4">
              <SeverityPill severity={incident.severity as any} />
              <StatusBadge status={incident.status as any} />
              <span className="text-muted text-small">
                {formatDistanceToNow(new Date(incident.created_at), { addSuffix: true })}
              </span>
            </div>
          </div>
          
          {incident.status !== "RESOLVED" && (
            <button 
              onClick={handleResolve}
              disabled={resolving}
              style={{
                background: "var(--success-bg)",
                color: "var(--success)",
                border: "1px solid rgba(46, 160, 67, 0.4)",
                padding: "8px 16px",
                borderRadius: "var(--radius-sm)",
                cursor: "pointer",
                fontWeight: 600,
                display: "flex",
                alignItems: "center",
                gap: "8px"
              }}
            >
              <CheckCircle2 size={16} />
              {resolving ? "Resolving..." : "Resolve Incident"}
            </button>
          )}
        </div>
      </div>

      {/* RCA Panel */}
      {incident.ai_root_cause && (
        <div className="surface" style={{ padding: 0, border: "1px solid rgba(88, 166, 255, 0.4)" }}>
          <div style={{ padding: "var(--space-4) var(--space-5)", borderBottom: "1px solid var(--border)", background: "var(--info-bg)", display: "flex", alignItems: "center", gap: "var(--space-3)" }}>
            <BrainCircuit size={18} className="text-info" />
            <span style={{ fontWeight: 600, color: "var(--info)", letterSpacing: "1px", textTransform: "uppercase", fontSize: "0.8rem" }}>Root Cause Analysis</span>
          </div>
          
          <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: "var(--space-6)", padding: "var(--space-5)" }}>
            <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-5)" }}>
              <div>
                <div className="text-muted text-small" style={{ textTransform: "uppercase", marginBottom: "var(--space-2)", fontWeight: 600 }}>Probable Root Cause</div>
                <div style={{ fontSize: "1.1rem", fontWeight: 500, lineHeight: 1.5 }}>
                  {incident.ai_root_cause}
                </div>
              </div>
              <div>
                <div className="text-muted text-small" style={{ textTransform: "uppercase", marginBottom: "var(--space-2)", fontWeight: 600 }}>Reasoning</div>
                <div style={{ lineHeight: 1.6, color: "var(--text-1)" }}>
                  {incident.evidence?.ai_reasoning || "Analysis not available."}
                </div>
              </div>
            </div>
            
            <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-5)", paddingLeft: "var(--space-6)", borderLeft: "1px solid var(--border)" }}>
              <div>
                <div className="text-muted text-small" style={{ textTransform: "uppercase", marginBottom: "var(--space-2)", fontWeight: 600 }}>Confidence</div>
                <div style={{ fontSize: "2rem", fontWeight: 600, color: "var(--info)" }}>
                  {incident.confidence_score}%
                </div>
                <div style={{ width: "100%", height: "4px", background: "var(--bg-2)", borderRadius: "2px", marginTop: "8px", overflow: "hidden" }}>
                  <div style={{ width: `${incident.confidence_score}%`, height: "100%", background: "var(--info)" }} />
                </div>
              </div>
              
              <div>
                <div className="text-muted text-small" style={{ textTransform: "uppercase", marginBottom: "var(--space-2)", fontWeight: 600 }}>Recommended Action</div>
                <div style={{ lineHeight: 1.5, background: "var(--bg-2)", padding: "var(--space-3)", borderRadius: "var(--radius-sm)", border: "1px solid var(--border)", fontFamily: "monospace", fontSize: "0.85rem" }}>
                  {incident.evidence?.ai_recommended_action || "Investigate service logs."}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Metrics & Logs Panel */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "var(--space-6)" }}>
        <div className="surface" style={{ padding: 0 }}>
          <div className="section-header" style={{ padding: "var(--space-4) var(--space-5)", background: "var(--bg-2)" }}>
            <div className="flex-row gap-2">
              <Activity size={16} className="text-muted" />
              <span style={{ fontWeight: 600, fontSize: "0.85rem", textTransform: "uppercase" }}>Metrics Evidence</span>
            </div>
          </div>
          <div style={{ padding: "var(--space-5)" }}>
            {requestRateData.length > 0 ? (
              <div style={{ height: 200, width: "100%" }}>
                <div className="text-muted text-small" style={{ marginBottom: "var(--space-3)" }}>Request Rate (last 5m)</div>
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={requestRateData}>
                    <defs>
                      <linearGradient id="colorRate" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="var(--info)" stopOpacity={0.3}/>
                        <stop offset="95%" stopColor="var(--info)" stopOpacity={0}/>
                      </linearGradient>
                    </defs>
                    <Tooltip 
                      contentStyle={{ backgroundColor: "var(--bg-3)", border: "1px solid var(--border)", borderRadius: "var(--radius-sm)" }}
                      itemStyle={{ color: "var(--text-0)" }}
                    />
                    <Area type="monotone" dataKey="value" stroke="var(--info)" fill="url(#colorRate)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="text-muted text-small" style={{ textAlign: "center", padding: "var(--space-6)" }}>
                No metric anomalies captured during incident window.
              </div>
            )}
          </div>
        </div>

        <div className="surface" style={{ padding: 0 }}>
          <div className="section-header" style={{ padding: "var(--space-4) var(--space-5)", background: "var(--bg-2)" }}>
            <div className="flex-row gap-2">
              <FileText size={16} className="text-muted" />
              <span style={{ fontWeight: 600, fontSize: "0.85rem", textTransform: "uppercase" }}>Log Evidence</span>
            </div>
          </div>
          <div style={{ padding: 0, maxHeight: 270, overflowY: "auto" }}>
            {incident.evidence?.loki_error_logs && incident.evidence.loki_error_logs.length > 0 ? (
              <div style={{ display: "flex", flexDirection: "column" }}>
                {incident.evidence.loki_error_logs.map((log: any, i: number) => (
                  <div key={i} style={{ 
                    padding: "var(--space-3) var(--space-4)", 
                    borderBottom: "1px solid var(--border)",
                    fontFamily: "monospace",
                    fontSize: "0.8rem",
                    lineHeight: 1.4,
                    wordBreak: "break-all"
                  }}>
                    <span style={{ color: "var(--text-2)", marginRight: "8px" }}>
                      {new Date(parseInt(log.timestamp) / 1000000).toLocaleTimeString()}
                    </span>
                    <span style={{ color: "var(--critical)" }}>{log.line}</span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-muted text-small" style={{ textAlign: "center", padding: "var(--space-6)" }}>
                No error logs captured during incident window.
              </div>
            )}
          </div>
        </div>
      </div>

    </div>
  );
}
