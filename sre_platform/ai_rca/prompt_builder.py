"""
prompt_builder.py

Responsible for converting raw evidence (metrics + logs) into a
clean, structured prompt string for the LLM.

This is pure Python — no AI libraries here. The quality of this prompt
directly determines the quality of the LLM's root cause analysis.
Good prompt engineering is a core engineering skill, not an AI skill.
"""

from typing import Any


def _summarize_metrics(prometheus_metrics: dict) -> str:
    """
    Converts raw Prometheus time-series data into a readable summary.

    Raw Prometheus data looks like:
        [{"metric": {"job": "payment-service"}, "values": [[1234567890, "0.22"], ...]}]

    We extract the latest value from each series and format it for the LLM.
    """
    lines = []

    # Error rate
    error_series = prometheus_metrics.get("error_rate", [])
    if error_series:
        # Each series has "values" = list of [timestamp, value_string]
        latest_value = error_series[0].get("values", [])
        if latest_value:
            rate = float(latest_value[-1][1])
            lines.append(f"  - HTTP Error Rate (5xx): {rate:.4f} requests/sec")
        else:
            lines.append("  - HTTP Error Rate (5xx): No data")
    else:
        lines.append("  - HTTP Error Rate (5xx): No data available")

    # Request rate
    req_series = prometheus_metrics.get("request_rate", [])
    if req_series:
        latest_value = req_series[0].get("values", [])
        if latest_value:
            rate = float(latest_value[-1][1])
            lines.append(f"  - HTTP Request Rate: {rate:.4f} requests/sec")
        else:
            lines.append("  - HTTP Request Rate: No data")
    else:
        lines.append("  - HTTP Request Rate: No data available")

    # P95 Latency
    lat_series = prometheus_metrics.get("latency_p95", [])
    if lat_series:
        latest_value = lat_series[0].get("values", [])
        if latest_value:
            latency = float(latest_value[-1][1])
            lines.append(f"  - P95 Request Latency: {latency:.3f} seconds")
        else:
            lines.append("  - P95 Request Latency: No data")
    else:
        lines.append("  - P95 Request Latency: No data available")

    return "\n".join(lines) if lines else "  - No metric data available"


def _summarize_logs(loki_logs: list) -> str:
    """
    Converts raw Loki log entries into a readable list for the LLM.

    Loki returns log entries as: [{"timestamp": "...", "line": "..."}]
    We take the 20 most recent error lines to keep the prompt concise.
    """
    if not loki_logs:
        return "  - No error logs found in the evidence window"

    # Limit to 20 most recent log lines to stay within LLM token budget
    recent_logs = loki_logs[:20]
    lines = [f"  - {log.get('line', '').strip()}" for log in recent_logs]
    return "\n".join(lines)


def build_rca_prompt(service_name: str, evidence: dict[str, Any]) -> str:
    """
    Main entry point. Assembles the full structured prompt.

    The prompt is carefully structured to:
    1. Give the LLM a role (expert SRE).
    2. Provide structured, labelled evidence sections.
    3. Request a JSON response with strict field names.
    4. Constrain the response format to prevent hallucination.

    Args:
        service_name: The name of the failing service.
        evidence:     The evidence dict from collector.collect_evidence().

    Returns:
        A formatted string ready to be sent to the LLM.
    """
    prometheus_metrics = evidence.get("prometheus_metrics", {})
    loki_logs = evidence.get("loki_error_logs", [])
    collected_at = evidence.get("collected_at", "unknown time")

    metrics_summary = _summarize_metrics(prometheus_metrics)
    logs_summary = _summarize_logs(loki_logs)

    prompt = f"""You are an expert Site Reliability Engineer (SRE) performing root cause analysis.

A service named "{service_name}" is experiencing issues. Evidence was collected at {collected_at}.

=== METRICS (from Prometheus) ===
{metrics_summary}

=== ERROR LOGS (from Loki, last 5 minutes) ===
{logs_summary}

=== TASK ===
Based on the above evidence, perform a root cause analysis.
Be specific and practical. Consider the relationship between the metrics and logs.

Respond with ONLY a valid JSON object — no markdown, no extra text — in this exact format:
{{
  "probable_root_cause": "A concise, specific statement of the most likely root cause",
  "confidence_score": <integer from 0 to 100>,
  "reasoning": "A 2-4 sentence explanation linking the evidence to the root cause",
  "recommended_action": "A specific, actionable remediation step an SRE can execute immediately",
  "remediation_action": "restart_service" or null,
  "requires_human_approval": true
}}"""

    return prompt
