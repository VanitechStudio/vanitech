import { apiClient } from "../lib/api";

export interface ProductApiKeyRecord {
  id: string;
  product_id: string;
  name: string;
  key_prefix: string;
  is_active: boolean;
  created_at: string;
  last_used_at: string | null;
  revoked_at: string | null;
}

export interface CreateApiKeyPayload {
  name: string;
}

export interface CreateApiKeyResponse {
  raw_key: string;
  api_key: ProductApiKeyRecord;
}

export async function listApiKeys(productId: string) {
  const response = await apiClient.get<ProductApiKeyRecord[]>(
    `/api/v1/products/${productId}/api-keys`
  );
  return response.data;
}

export async function createApiKey(
  productId: string,
  payload: CreateApiKeyPayload
) {
  const response = await apiClient.post<CreateApiKeyResponse>(
    `/api/v1/products/${productId}/api-keys`,
    payload
  );
  return response.data;
}

export async function revokeApiKey(keyId: string) {
  const response = await apiClient.post<ProductApiKeyRecord>(
    `/api/v1/product-api-keys/${keyId}/revoke`
  );
  return response.data;
}
