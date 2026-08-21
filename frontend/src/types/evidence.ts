export type PrometheusSample = [number, string];

export type PrometheusSeries = {
  metric: Record<string, string>;
  values: PrometheusSample[];
};

export type PrometheusMetrics = {
  request_rate?: PrometheusSeries[];
  error_rate?: PrometheusSeries[];
  latency_p95?: PrometheusSeries[];
};

export type LokiLogEntry = {
  timestamp: string;
  line: string;
};

export type IncidentEvidence = {
  service?: string;
  collected_at?: string;
  prometheus_metrics?: PrometheusMetrics;
  loki_error_logs?: LokiLogEntry[];
  ai_reasoning?: string;
  ai_recommended_action?: string;
};
