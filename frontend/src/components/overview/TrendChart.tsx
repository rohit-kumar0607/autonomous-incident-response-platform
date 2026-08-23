import { useMemo } from "react";
import { BarChart, Bar, ResponsiveContainer, XAxis, Tooltip, CartesianGrid } from "recharts";
import type { IncidentSummary } from "../../types/incident";
import { format, subDays, startOfDay, isSameDay } from "date-fns";

export function TrendChart({ incidents }: { incidents: IncidentSummary[] }) {
  const data = useMemo(() => {
    const today = startOfDay(new Date());
    const days = Array.from({ length: 7 }).map((_, i) => subDays(today, 6 - i));
    
    return days.map(day => {
      const dayIncidents = incidents.filter(inc => isSameDay(new Date(inc.created_at), day));
      return {
        date: format(day, "EEE"), // Mon, Tue, Wed
        critical: dayIncidents.filter(i => i.severity === "SEV-1").length,
        high: dayIncidents.filter(i => i.severity === "SEV-2").length,
        medium: dayIncidents.filter(i => i.severity === "SEV-3").length,
        low: dayIncidents.filter(i => i.severity === "SEV-4").length,
      };
    });
  }, [incidents]);

  return (
    <div style={{ width: "100%", height: 180, paddingTop: "var(--space-2)" }}>
      {/* Legend */}
      <div className="flex-row gap-4" style={{ marginBottom: "var(--space-4)", justifyContent: "center" }}>
        <div className="flex-row gap-2"><div className="severity-dot" style={{ background: "var(--critical)" }} /><span className="text-muted text-small">Critical</span></div>
        <div className="flex-row gap-2"><div className="severity-dot" style={{ background: "var(--high)" }} /><span className="text-muted text-small">High</span></div>
        <div className="flex-row gap-2"><div className="severity-dot" style={{ background: "var(--medium)" }} /><span className="text-muted text-small">Medium</span></div>
        <div className="flex-row gap-2"><div className="severity-dot" style={{ background: "var(--low)" }} /><span className="text-muted text-small">Low</span></div>
      </div>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 0, right: 0, left: 0, bottom: 0 }} barSize={16}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
          <XAxis 
            dataKey="date" 
            axisLine={false} 
            tickLine={false} 
            tick={{ fill: "var(--text-2)", fontSize: 11 }} 
            dy={10}
          />
          <Tooltip 
            contentStyle={{ backgroundColor: "var(--bg-2)", border: "1px solid var(--border)", borderRadius: "var(--radius-sm)" }}
            itemStyle={{ color: "var(--text-0)" }}
            cursor={{ fill: "var(--bg-2)", opacity: 0.4 }}
          />
          <Bar dataKey="critical" stackId="a" fill="var(--critical)" radius={[0, 0, 0, 0]} />
          <Bar dataKey="high" stackId="a" fill="var(--high)" />
          <Bar dataKey="medium" stackId="a" fill="var(--medium)" />
          <Bar dataKey="low" stackId="a" fill="var(--low)" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
