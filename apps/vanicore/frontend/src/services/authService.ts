import { apiClient } from "../lib/api";

export interface ChangePasswordPayload {
  current_password: string;
  new_password: string;
  confirm_password: string;
}

export async function changePassword(payload: ChangePasswordPayload) {
  const response = await apiClient.post("/api/v1/auth/change-password", payload);
  return response.data;
}
