import { useMemo } from "react";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from "recharts";
import type { IncidentSummary } from "../../types/incident";

export function TopAffectedServices({ incidents }: { incidents: IncidentSummary[] }) {
  const data = useMemo(() => {
    const serviceCounts: Record<string, number> = {};
    incidents.forEach(inc => {
      const match = inc.title.match(/on (.*)/);
      if (match) {
        serviceCounts[match[1]] = (serviceCounts[match[1]] || 0) + 1;
      }
    });

    return Object.entries(serviceCounts)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 4); // Top 4
  }, [incidents]);

  const COLORS = ["var(--critical)", "var(--high)", "var(--medium)", "var(--info)"];

  const total = data.reduce((sum, item) => sum + item.value, 0);

  if (total === 0) {
    return <div className="text-muted text-small">No incidents</div>;
  }

  return (
    <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center" }}>
      <div style={{ width: "50%", height: "100%", position: "relative" }}>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              cx="50%"
              cy="50%"
              innerRadius={50}
              outerRadius={70}
              paddingAngle={2}
              dataKey="value"
              stroke="none"
            >
              {data.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
              ))}
            </Pie>
            <Tooltip 
              contentStyle={{ backgroundColor: "var(--bg-2)", border: "1px solid var(--border)", borderRadius: "var(--radius-sm)" }}
              itemStyle={{ color: "var(--text-0)" }}
            />
          </PieChart>
        </ResponsiveContainer>
        <div style={{ position: "absolute", top: "50%", left: "50%", transform: "translate(-50%, -50%)", textAlign: "center" }}>
          <div style={{ fontSize: "0.75rem", color: "var(--text-1)" }}>Total</div>
          <div style={{ fontSize: "1.2rem", fontWeight: 600 }}>{total}</div>
        </div>
      </div>
      
      <div style={{ width: "50%", display: "flex", flexDirection: "column", gap: "var(--space-2)", paddingLeft: "var(--space-3)" }}>
        {data.map((entry, index) => (
          <div key={entry.name} className="flex-row" style={{ justifyContent: "space-between", fontSize: "0.8rem" }}>
            <div className="flex-row gap-2">
              <div className="severity-dot" style={{ background: COLORS[index % COLORS.length], width: 6, height: 6 }} />
              <span style={{ color: "var(--text-0)" }}>{entry.name}</span>
            </div>
            <span style={{ color: "var(--text-1)", fontWeight: 500 }}>
              {Math.round((entry.value / total) * 100)}%
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
