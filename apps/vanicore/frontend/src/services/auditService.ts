import { apiClient } from "../lib/api";

export interface AuditLogRecord {
  id: string;
  actor_user_id: string | null;
  action: string;
  resource_type: string | null;
  resource_id: string | null;
  metadata_json: Record<string, unknown> | null;
  ip_address: string | null;
  user_agent: string | null;
  created_at: string;
}

export async function getAuditLogs() {
  const response = await apiClient.get<AuditLogRecord[]>("/api/v1/audit");
  return response.data;
}
