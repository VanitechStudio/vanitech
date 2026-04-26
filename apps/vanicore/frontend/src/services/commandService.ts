import { apiClient } from "../lib/api";

const COMMAND_ENDPOINT = "/api/v1/command";

export interface CommandStatusResponse {
  status: string;
  message: string;
  service_status?: string;
}

export interface CommandActionResponse {
  status: string;
  message: string;
}

export async function getCommandStatus() {
  const response = await apiClient.get<CommandStatusResponse>(
    `${COMMAND_ENDPOINT}/status`
  );
  return response.data;
}

export async function restartBackend() {
  const response = await apiClient.post<CommandActionResponse>(
    `${COMMAND_ENDPOINT}/restart-backend`
  );
  return response.data;
}
