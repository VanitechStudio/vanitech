import { apiClient } from "../lib/api";

export interface OrchestrationActionResponse {
  detail?: string;
  message?: string;
  tenant_id?: string;
  status?: string;
  provision_status?: string;
}

export async function provisionTenant(tenantId: string) {
  const response = await apiClient.post<OrchestrationActionResponse>(
    `/api/v1/tenants/${tenantId}/provision`
  );
  return response.data;
}

export async function failTenant(tenantId: string) {
  const response = await apiClient.post<OrchestrationActionResponse>(
    `/api/v1/tenants/${tenantId}/fail`
  );
  return response.data;
}
