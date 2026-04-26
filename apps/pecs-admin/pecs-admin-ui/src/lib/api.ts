import { authFetch } from "@/lib/authFetch";
import type {
  AdminCreateUserRequest,
  AdminStorageResponse,
  AdminSummaryResponse,
  AdminUser,
  ApiErrorPayload,
  ApprovalStatus,
  AuditLog,
  DashboardSummary,
  EntityDetailResponse,
  EntitySummary,
  HealthStatus,
  Plan,
  RoomDetail,
  RoomMember,
  RoomRole,
  RoomSummary,
  TenantDetailResponse,
  TenantSummary,
} from "@/lib/types";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? "https://api.vanitech.pro";

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

async function getErrorMessage(response: Response) {
  try {
    const payload = (await response.json()) as ApiErrorPayload;
    return payload.detail ?? payload.error ?? payload.message ?? `Request failed with status ${response.status}`;
  } catch {
    return `Request failed with status ${response.status}`;
  }
}

function buildPath(
  path: string,
  params: Record<string, string | number | boolean | null | undefined> = {},
) {
  const searchParams = new URLSearchParams();

  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") {
      searchParams.set(key, String(value));
    }
  }

  const query = searchParams.toString();
  return query ? `${path}?${query}` : path;
}

async function request<T>(
  path: string,
  init: RequestInit = {},
  options: { auth?: boolean } = {},
): Promise<T> {
  const url = path.startsWith("http") ? path : `${API_BASE_URL}${path}`;
  const auth = options.auth ?? true;

  const response = auth
    ? await authFetch(url, init)
    : await fetch(url, { ...init, cache: "no-store" });

  if (!response.ok) {
    throw new ApiError(await getErrorMessage(response), response.status);
  }

  return (await response.json()) as T;
}

export async function login(email: string, password: string) {
  return request<{ access_token: string; token_type: string }>(
    "/api/v1/auth/login",
    {
      body: JSON.stringify({ email, password }),
      headers: {
        "Content-Type": "application/json",
      },
      method: "POST",
    },
    { auth: false },
  );
}

export async function getAdminUsers(params: {
  plan?: string;
  q?: string;
  status?: string;
  tenantId?: string;
} = {}) {
  return request<AdminUser[]>(
    buildPath("/api/v1/admin/users", {
      plan: params.plan,
      q: params.q,
      status: params.status,
      tenant_id: params.tenantId,
    }),
  );
}

export async function createAdminUser(payload: AdminCreateUserRequest) {
  return request<AdminUser>(
    "/api/v1/admin/users",
    {
      body: JSON.stringify(payload),
      headers: {
        "Content-Type": "application/json",
      },
      method: "POST",
    },
  );
}

export async function setUserPlan(userId: string, plan: Plan) {
  return request<{ message: string; plan: Plan; user_id: string }>(
    `/api/v1/admin/users/${userId}/set-plan`,
    {
      body: JSON.stringify({ plan }),
      headers: {
        "Content-Type": "application/json",
      },
      method: "POST",
    },
  );
}

export async function getAdminDashboard() {
  return request<DashboardSummary>("/api/v1/admin/dashboard");
}

export async function getAdminSummary(params: { tenantId?: string } = {}) {
  return request<AdminSummaryResponse>(
    buildPath("/api/v1/admin/summary", {
      tenant_id: params.tenantId,
    }),
  );
}

export async function getAdminTenants(params: {
  plan?: string;
  q?: string;
  status?: string;
} = {}) {
  return request<TenantSummary[]>(
    buildPath("/api/v1/admin/tenants", {
      plan: params.plan,
      q: params.q,
      status: params.status,
    }),
  );
}

export async function getAdminTenantDetail(tenantId: string) {
  return request<TenantDetailResponse>(`/api/v1/admin/tenants/${tenantId}`);
}

export async function getAdminAudit(params: { limit?: number; tenantId?: string } = {}) {
  return request<AuditLog[]>(
    buildPath("/api/v1/admin/audit", {
      limit: params.limit,
      tenant_id: params.tenantId,
    }),
  );
}

export async function getAdminStorage(params: { limit?: number; tenantId?: string } = {}) {
  return request<AdminStorageResponse>(
    buildPath("/api/v1/admin/storage", {
      limit: params.limit,
      tenant_id: params.tenantId,
    }),
  );
}

export async function getAuditLogs() {
  return request<AuditLog[]>("/api/v1/audit");
}

export async function getRooms(params: { q?: string } = {}) {
  return request<RoomSummary[]>(buildPath("/api/v1/rooms", { q: params.q }));
}

export async function getRoomDetail(roomId: string) {
  return request<RoomDetail>(`/api/v1/rooms/${roomId}`);
}

export async function getRoomMembers(roomId: string) {
  return request<RoomMember[]>(`/api/v1/rooms/${roomId}/members`);
}

export async function createRoom(name: string) {
  return request<{ message: string; room: RoomSummary }>(
    buildPath("/api/v1/rooms", { name }),
    { method: "POST" },
  );
}

export async function inviteRoomMember(roomId: string, targetUserId: string, role: RoomRole) {
  return request<{ message: string; member: RoomMember }>(
    buildPath(`/api/v1/rooms/${roomId}/invite`, {
      role,
      target_user_id: targetUserId,
    }),
    { method: "POST" },
  );
}

export async function getApprovals(params: {
  q?: string;
  roomId?: string;
  status?: ApprovalStatus | "all";
} = {}) {
  return request<EntitySummary[]>(
    buildPath("/api/v1/approvals", {
      q: params.q,
      room_id: params.roomId,
      status: params.status === "all" ? undefined : params.status,
    }),
  );
}

export async function getEntities(params: {
  approvalStatus?: ApprovalStatus;
  parentId?: string;
  q?: string;
  roomId?: string;
} = {}) {
  return request<EntitySummary[]>(
    buildPath("/api/v1/entities", {
      approval_status: params.approvalStatus,
      parent_id: params.parentId,
      q: params.q,
      room_id: params.roomId,
    }),
  );
}

export async function getEntityDetail(entityId: string) {
  return request<EntityDetailResponse>(`/api/v1/entities/${entityId}`);
}

export async function createFolder(params: {
  name: string;
  parentId?: string | null;
  roomId?: string | null;
}) {
  return request<{ message: string; entity: EntitySummary }>(
    buildPath("/api/v1/entities", {
      name: params.name,
      parent_id: params.parentId ?? undefined,
      room_id: params.roomId ?? undefined,
      type: "folder",
    }),
    { method: "POST" },
  );
}

export async function uploadEntityFile(params: {
  file: File;
  parentId?: string | null;
  roomId?: string | null;
}) {
  const body = new FormData();
  body.append("file", params.file);
  if (params.parentId) {
    body.append("parent_id", params.parentId);
  }
  if (params.roomId) {
    body.append("room_id", params.roomId);
  }

  return request<{ message: string; object_name: string; entity: EntitySummary }>(
    "/api/v1/upload",
    {
      body,
      method: "POST",
    },
  );
}

export async function renameEntity(entityId: string, newName: string) {
  return request<{ message: string; entity: EntitySummary }>(
    buildPath(`/api/v1/entities/${entityId}/rename`, { new_name: newName }),
    { method: "PUT" },
  );
}

export async function moveEntity(entityId: string, newParentId: string) {
  return request<{ message: string; entity: EntitySummary }>(
    buildPath(`/api/v1/entities/${entityId}/move`, { new_parent_id: newParentId }),
    { method: "PUT" },
  );
}

export async function deleteEntity(entityId: string) {
  return request<{ message: string; entity: EntitySummary }>(`/api/v1/entities/${entityId}`, {
    method: "DELETE",
  });
}

export async function approveEntity(entityId: string) {
  return request<{ message: string; entity: EntitySummary }>(`/api/v1/entities/${entityId}/approve`, {
    method: "PUT",
  });
}

export async function rejectEntity(entityId: string) {
  return request<{ message: string; entity: EntitySummary }>(`/api/v1/entities/${entityId}/reject`, {
    method: "PUT",
  });
}

export async function getTrash(params: { q?: string; roomId?: string } = {}) {
  return request<EntitySummary[]>(
    buildPath("/api/v1/trash", {
      q: params.q,
      room_id: params.roomId,
    }),
  );
}

export async function restoreEntity(entityId: string) {
  return request<{ message: string; entity: EntitySummary }>(`/api/v1/entities/${entityId}/restore`, {
    method: "PUT",
  });
}

export async function forceDeleteEntity(entityId: string) {
  return request<{
    entity: {
      approval_status?: ApprovalStatus | null;
      deleted_at?: string | null;
      id: string;
      name: string;
      object_name?: string | null;
      parent_id?: string | null;
      room_id?: string | null;
      type: string;
    };
    message: string;
  }>(`/api/v1/entities/${entityId}/force`, {
    method: "DELETE",
  });
}

async function checkReady() {
  return request<{ status: string }>("/health/ready", {}, { auth: false });
}

async function checkLive() {
  return request<{ status: string }>("/health/live", {}, { auth: false });
}

export async function getHealthStatus(): Promise<HealthStatus> {
  try {
    const readyResponse = await checkReady();
    return {
      detail: `Backend and storage are ready: ${readyResponse.status}`,
      status: "ready",
    };
  } catch (error) {
    if (!(error instanceof ApiError)) {
      return {
        detail: "Unable to reach the backend readiness endpoint.",
        status: "down",
      };
    }

    try {
      const liveResponse = await checkLive();
      return {
        detail: `API is reachable, but readiness failed: ${liveResponse.status}`,
        status: "ok",
      };
    } catch {
      return {
        detail: error.message,
        status: "down",
      };
    }
  }
}

export const apiBaseUrl = API_BASE_URL;
