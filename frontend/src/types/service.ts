export type ServiceHealthStatus = "HEALTHY" | "DEGRADED" | "DOWN" | "UNKNOWN";

export type ServiceHealth = {
  service: string;
  status: ServiceHealthStatus;
  request_rate: number | null;
  error_rate: number | null;
  latency_p95_ms: number | null;
  last_updated: string | null;
};

export type MetricPoint = { timestamp: string; value: number };

export type ServiceMetrics = {
  service: string;
  range: "15m" | "1h" | "6h" | "24h";
  request_rate: MetricPoint[] | null;
  error_rate: MetricPoint[] | null;
  latency_p95_ms: MetricPoint[] | null;
};

export type ServiceLog = { timestamp: string; level: string | null; message: string };
