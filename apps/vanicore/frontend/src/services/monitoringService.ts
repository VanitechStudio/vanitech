import { apiClient } from "../lib/api";

export interface SystemMetrics {
  cpu: {
    percent: number;
    cores: number;
  };
  memory: {
    total: number;
    used: number;
    percent: number;
  };
  disk: {
    total: number;
    used: number;
    percent: number;
  };
  uptime_seconds: number;
}

export async function getSystemMetrics() {
  const response = await apiClient.get<SystemMetrics>("/api/v1/monitoring/system");
  return response.data;
}
