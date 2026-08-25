import { apiRequest } from "./client";
import type { ServiceHealth, ServiceLog, ServiceMetrics } from "../types/service";

export function getServicesHealth(signal?: AbortSignal) { return apiRequest<ServiceHealth[]>("/services/health", { signal }); }
export function getServiceMetrics(service: string, range: ServiceMetrics["range"] = "1h", signal?: AbortSignal) { return apiRequest<ServiceMetrics>(`/services/${encodeURIComponent(service)}/metrics?range=${range}`, { signal }); }
export function getServiceLogs(service: string, signal?: AbortSignal) { return apiRequest<ServiceLog[]>(`/services/${encodeURIComponent(service)}/logs`, { signal }); }
