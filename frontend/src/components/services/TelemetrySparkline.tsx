import { ResponsiveContainer, LineChart, Line } from "recharts";
import type { MetricPoint } from "../../types/service";

export function TelemetrySparkline({ points }: { points: MetricPoint[] | null }) {
  if (!points?.length) return <span className="telemetry-unavailable">No telemetry</span>;
  return <div className="sparkline"><ResponsiveContainer width="100%" height={28}><LineChart data={points}><Line type="monotone" dataKey="value" stroke="var(--info)" strokeWidth={1.5} dot={false} isAnimationActive={false} /></LineChart></ResponsiveContainer></div>;
}
