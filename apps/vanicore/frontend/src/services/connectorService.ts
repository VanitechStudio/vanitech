import { apiClient } from "../lib/api";

export interface ConnectorHealthCheckResponse {
  tenant_id: string;
  product_id: string;
  product_code: string;
  connector_type: string;
  result: unknown;
}

export async function runTenantConnectorHealthCheck(tenantId: string) {
  const response = await apiClient.post<ConnectorHealthCheckResponse>(
    `/api/v1/tenants/${tenantId}/connector/health-check`
  );
  return response.data;
}
