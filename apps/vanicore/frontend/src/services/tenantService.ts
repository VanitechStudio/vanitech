import { apiClient } from "../lib/api";

export interface TenantRecord {
  id: string;
  product_id: string;
  name: string;
  slug: string;
  subdomain: string | null;
  status: string;
  plan: string;
  provision_status: string;
  created_at: string;
  updated_at: string;
}

export interface CreateTenantPayload {
  name: string;
  product_id: string;
  slug: string;
  subdomain?: string | null;
  plan: string;
}

export async function getTenants() {
  const response = await apiClient.get<TenantRecord[]>("/api/v1/tenants");
  return response.data;
}

export async function createTenant(payload: CreateTenantPayload) {
  const response = await apiClient.post<TenantRecord>("/api/v1/tenants", payload);
  return response.data;
}

export async function deleteTenant(tenantId: string) {
  const response = await apiClient.delete<{ tenant_id: string; message: string }>(
    `/api/v1/tenants/${tenantId}`
  );
  return response.data;
}
