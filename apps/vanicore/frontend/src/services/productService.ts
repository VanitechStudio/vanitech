import { apiClient } from "../lib/api";

export interface ProductRecord {
  id: string;
  name: string;
  code: string;
  connector_type: string;
  base_url: string;
  public_url: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface CreateProductPayload {
  name: string;
  code: string;
  base_url: string;
  public_url?: string | null;
  connector_type: string;
}

export async function getProducts() {
  const response = await apiClient.get<ProductRecord[]>("/api/v1/products");
  return response.data;
}

export async function createProduct(payload: CreateProductPayload) {
  const response = await apiClient.post<ProductRecord>("/api/v1/products", payload);
  return response.data;
}

export async function deleteProduct(productId: string) {
  const response = await apiClient.delete<{ product_id: string; message: string }>(
    `/api/v1/products/${productId}`
  );
  return response.data;
}
