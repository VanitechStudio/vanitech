import { authFetch } from "@/lib/authFetch";
import type {
  AdminUser,
  ActivityFeedItem,
  AuthTokenResponse,
  ApiErrorPayload,
  ApprovalStatus,
  AuditLog,
  EntityDetailResponse,
  EntitySummary,
  HealthStatus,
  NotificationItem,
  RegisterResponse,
  InviteValidationResponse,
  RecentWorkspaceItem,
  ResendVerificationResponse,
  StorageUsageResponse,
  PublicLandingResponse,
  RoomDetail,
  RoomApprovalPolicy,
  RoomMember,
  RoomRole,
  RoomSummary,
  SharedPermissionRole,
  SharedWithMeItem,
  UserLookupItem,
  VerifyEmailResponse,
  WorkspaceItem,
  WorkspaceSummaryResponse,
} from "@/lib/types";

const PRODUCTION_API_BASE_URL = "https://api.vanium.cloud";
const VANIUM_PUBLIC_FRONTEND_HOSTS = new Set(["vanium.cloud", "www.vanium.cloud"]);

function parseHostname(rawUrl: string | null | undefined) {
  if (!rawUrl) {
    return null;
  }

  try {
    return new URL(rawUrl).hostname.toLowerCase();
  } catch {
    return null;
  }
}

function isPrivateOrLocalHostname(hostname: string | null) {
  if (!hostname) {
    return false;
  }

  if (hostname === "localhost" || hostname.endsWith(".local")) {
    return true;
  }

  if (/^127\./.test(hostname) || /^10\./.test(hostname) || /^192\.168\./.test(hostname)) {
    return true;
  }

  const octets = hostname.split(".");
  if (octets.length !== 4 || octets.some((octet) => !/^\d+$/.test(octet))) {
    return false;
  }

  const first = Number(octets[0]);
  const second = Number(octets[1]);
  return first === 172 && second >= 16 && second <= 31;
}

function shouldForcePublicApiBase(configuredApiBaseUrl: string) {
  const configuredApiHostname = parseHostname(configuredApiBaseUrl);
  if (!isPrivateOrLocalHostname(configuredApiHostname)) {
    return false;
  }

  if (typeof window !== "undefined") {
    return VANIUM_PUBLIC_FRONTEND_HOSTS.has(window.location.hostname.toLowerCase());
  }

  const configuredAppHostname = parseHostname(process.env.NEXT_PUBLIC_APP_URL);
  return configuredAppHostname !== null && VANIUM_PUBLIC_FRONTEND_HOSTS.has(configuredAppHostname);
}

function resolveApiBaseUrl() {
  const configuredApiBaseUrl = (process.env.NEXT_PUBLIC_API_URL ?? PRODUCTION_API_BASE_URL).replace(/\/+$/, "");
  if (shouldForcePublicApiBase(configuredApiBaseUrl)) {
    return PRODUCTION_API_BASE_URL;
  }
  return configuredApiBaseUrl;
}

const API_BASE_URL = resolveApiBaseUrl();

export const apiBaseUrl = API_BASE_URL;

function isLikelyNetworkFetchError(cause: unknown) {
  if (cause instanceof TypeError) {
    return true;
  }

  if (cause instanceof Error) {
    return /failed to fetch|networkerror|load failed/i.test(cause.message);
  }

  return false;
}

export class ApiError extends Error {
  code?: string;
  payload?: ApiErrorPayload;
  status: number;

  constructor(
    message: string,
    status: number,
    options: { code?: string; payload?: ApiErrorPayload } = {},
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = options.code;
    this.payload = options.payload;
  }
}

async function parseErrorPayload(response: Response) {
  try {
    const payload = (await response.json()) as ApiErrorPayload;
    const detailValue = payload.detail;
    const detailMessage =
      typeof detailValue === "string"
        ? detailValue
        : detailValue && typeof detailValue === "object" && "message" in detailValue
          ? String((detailValue as { message?: unknown }).message ?? "")
          : "";

    return {
      code: typeof payload.error === "string" ? payload.error : undefined,
      message: detailMessage || payload.error || payload.message || `Request failed with status ${response.status}`,
      payload,
    };
  } catch {
    return {
      code: undefined,
      message: `Request failed with status ${response.status}`,
      payload: undefined,
    };
  }
}

function buildPath(path: string, params: Record<string, string | null | undefined> = {}) {
  const searchParams = new URLSearchParams();

  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") {
      searchParams.set(key, value);
    }
  }

  const query = searchParams.toString();
  return query ? `${path}?${query}` : path;
}

function parseFilenameFromContentDisposition(contentDisposition: string | null) {
  if (!contentDisposition) {
    return null;
  }

  const utf8Match = contentDisposition.match(/filename\*=UTF-8''([^;]+)/i);
  if (utf8Match?.[1]) {
    const encodedFilename = utf8Match[1].trim().replace(/^"(.*)"$/, "$1");
    try {
      return decodeURIComponent(encodedFilename);
    } catch {
      return encodedFilename;
    }
  }

  const plainMatch = contentDisposition.match(/filename="?([^";]+)"?/i);
  if (plainMatch?.[1]) {
    return plainMatch[1].trim();
  }

  return null;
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
    const parsed = await parseErrorPayload(response);
    throw new ApiError(parsed.message, response.status, {
      code: parsed.code,
      payload: parsed.payload,
    });
  }

  return (await response.json()) as T;
}

export async function login(email: string, password: string) {
  const loginPath = "/api/v1/auth/login";
  const loginUrl = `${API_BASE_URL}${loginPath}`;

  try {
    return await request<AuthTokenResponse>(
      loginPath,
      {
        body: JSON.stringify({ email, password }),
        headers: {
          "Content-Type": "application/json",
        },
        method: "POST",
      },
      { auth: false },
    );
  } catch (cause) {
    if (isLikelyNetworkFetchError(cause)) {
      if (process.env.NODE_ENV !== "production") {
        console.error("[vanium][login] API request failed", {
          message: cause instanceof Error ? cause.message : String(cause),
          requestUrl: loginUrl,
        });
      }

      throw new ApiError(
        "Unable to reach Vanium right now. Please check your connection and try again.",
        0,
        { code: "api_unreachable" },
      );
    }

    throw cause;
  }
}

export async function registerUser(params: {
  email: string;
  name: string;
  password: string;
  inviteToken?: string;
  acceptedTerms: boolean;
  acceptedPrivacy: boolean;
  termsVersion?: string;
  privacyVersion?: string;
}) {
  return request<RegisterResponse>(
    "/api/v1/auth/register",
    {
      body: JSON.stringify({
        email: params.email,
        name: params.name,
        password: params.password,
        invite_token: params.inviteToken,
        accepted_terms: params.acceptedTerms,
        accepted_privacy: params.acceptedPrivacy,
        terms_version: params.termsVersion,
        privacy_version: params.privacyVersion,
      }),
      headers: {
        "Content-Type": "application/json",
      },
      method: "POST",
    },
    { auth: false },
  );
}

export async function validateInviteToken(token: string) {
  return request<InviteValidationResponse>(
    `/api/v1/invites/validate/${encodeURIComponent(token)}`,
    {},
    { auth: false },
  );
}

export async function getPublicLandingAssets() {
  return request<PublicLandingResponse>(
    "/api/v1/public/landing",
    {},
    { auth: false },
  );
}

export async function resendVerificationEmail(email: string) {
  return request<ResendVerificationResponse>(
    "/api/v1/auth/verify-email/resend",
    {
      body: JSON.stringify({ email }),
      headers: {
        "Content-Type": "application/json",
      },
      method: "POST",
    },
    { auth: false },
  );
}

export async function verifyEmailToken(token: string) {
  return request<VerifyEmailResponse>(
    buildPath("/api/v1/auth/verify-email", { token }),
    {},
    { auth: false },
  );
}

export async function getAuditLogs() {
  return request<AuditLog[]>("/api/v1/audit");
}

export async function getActivityFeed(params: {
  workspaceId?: string | null;
  limit?: number;
} = {}) {
  return request<{ items: ActivityFeedItem[] }>(
    buildPath("/api/v1/activity/feed", {
      workspace_id: params.workspaceId ?? undefined,
      limit: params.limit !== undefined ? String(params.limit) : undefined,
    }),
  );
}

export async function getRecentWorkspaceFiles(params: {
  workspaceId?: string | null;
  limit?: number;
} = {}) {
  return request<{ items: RecentWorkspaceItem[] }>(
    buildPath("/api/v1/activity/recent-files", {
      workspace_id: params.workspaceId ?? undefined,
      limit: params.limit !== undefined ? String(params.limit) : undefined,
    }),
  );
}

export async function getNotifications() {
  return request<NotificationItem[]>("/api/v1/notifications");
}

export async function getMe() {
  return request<AdminUser>("/api/v1/me");
}

export async function getSharedWithMe() {
  return request<SharedWithMeItem[]>("/api/v1/me/shared");
}

export async function lookupUsers(query: string, limit = 10) {
  return request<UserLookupItem[]>(
    buildPath("/api/v1/users/lookup", {
      q: query,
      limit: String(limit),
    }),
  );
}

export async function updateMe(name: string) {
  return request<{ message: string; user: AdminUser }>(
    "/api/v1/me",
    {
      body: JSON.stringify({ name }),
      headers: {
        "Content-Type": "application/json",
      },
      method: "PATCH",
    },
  );
}

export async function getRooms(params: { q?: string } = {}) {
  return request<RoomSummary[]>(buildPath("/api/v1/rooms", { q: params.q }));
}

export async function getMyWorkspaces() {
  return request<{ workspaces: WorkspaceItem[] }>("/api/v1/workspaces/me");
}

export async function getWorkspaceSummary(workspaceId: string) {
  return request<WorkspaceSummaryResponse>(`/api/v1/workspaces/${workspaceId}/summary`);
}

export async function getStorageUsage(params: {
  workspaceId?: string | null;
} = {}) {
  return request<StorageUsageResponse>(
    buildPath("/api/v1/storage/usage", {
      workspace_id: params.workspaceId ?? undefined,
    }),
  );
}

export async function getRoomDetail(roomId: string) {
  return request<RoomDetail>(`/api/v1/rooms/${roomId}`);
}

export async function getRoomMembers(roomId: string) {
  return request<RoomMember[]>(`/api/v1/rooms/${roomId}/members`);
}

export async function createRoom(name: string, approvalPolicy?: RoomApprovalPolicy) {
  return request<{ message: string; room: RoomSummary }>(
    buildPath("/api/v1/rooms", {
      approval_policy: approvalPolicy,
      name,
    }),
    { method: "POST" },
  );
}

export async function deleteRoom(roomId: string) {
  return request<{
    message: string;
    room: {
      id: string;
      name: string;
      deleted_entity_count: number;
      deleted_member_count: number;
    };
  }>(`/api/v1/rooms/${roomId}`, {
    method: "DELETE",
  });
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
  workspaceId?: string | null;
} = {}) {
  return request<EntitySummary[]>(
    buildPath("/api/v1/entities", {
      approval_status: params.approvalStatus,
      parent_id: params.parentId,
      q: params.q,
      room_id: params.roomId,
      workspace_id: params.workspaceId ?? undefined,
    }),
  );
}

export async function getEntityDetail(entityId: string) {
  return request<EntityDetailResponse>(`/api/v1/entities/${entityId}`);
}

export async function shareEntity(params: {
  entityId: string;
  role: SharedPermissionRole;
  userId: string;
}) {
  return request<{ message: string; share: { entity_id: string; role: SharedPermissionRole; user_id: string } }>(
    `/api/v1/entities/${params.entityId}/share`,
    {
      body: JSON.stringify({
        role: params.role,
        user_id: params.userId,
      }),
      headers: {
        "Content-Type": "application/json",
      },
      method: "POST",
    },
  );
}

export async function createFolder(params: {
  name: string;
  parentId?: string | null;
  roomId?: string | null;
  workspaceId?: string | null;
}) {
  return request<{ message: string; entity: EntitySummary }>(
    buildPath("/api/v1/entities", {
      name: params.name,
      parent_id: params.parentId ?? undefined,
      room_id: params.roomId ?? undefined,
      workspace_id: params.workspaceId ?? undefined,
      type: "folder",
    }),
    { method: "POST" },
  );
}

export async function uploadEntityFile(params: {
  file: File;
  parentId?: string | null;
  roomId?: string | null;
  workspaceId?: string | null;
}) {
  const body = new FormData();
  body.append("file", params.file);

  if (params.parentId) {
    body.append("parent_id", params.parentId);
  }

  if (params.roomId) {
    body.append("room_id", params.roomId);
  }

  if (params.workspaceId) {
    body.append("workspace_id", params.workspaceId);
  }

  return request<{ message: string; object_name: string; entity: EntitySummary }>(
    "/api/v1/upload",
    {
      body,
      method: "POST",
    },
  );
}

export async function downloadEntityFile(entityId: string) {
  const response = await authFetch(`${API_BASE_URL}/api/v1/entities/${entityId}/download`, {
    method: "GET",
  });

  if (!response.ok) {
    const parsed = await parseErrorPayload(response);
    throw new ApiError(parsed.message, response.status, {
      code: parsed.code,
      payload: parsed.payload,
    });
  }

  const blob = await response.blob();
  const filename = parseFilenameFromContentDisposition(response.headers.get("Content-Disposition"));

  return {
    blob,
    contentType: response.headers.get("Content-Type"),
    filename,
  };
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

export async function getHealthStatus() {
  const [liveResult, readyResult] = await Promise.allSettled([
    request<{ status: "ok" }>(`${API_BASE_URL}/health/live`, {}, { auth: false }),
    request<{ status: "ready" }>(`${API_BASE_URL}/health/ready`, {}, { auth: false }),
  ]);

  if (readyResult.status === "fulfilled") {
    return {
      detail: "Workspace is active.",
      status: "ready",
    } satisfies HealthStatus;
  }

  if (liveResult.status === "fulfilled") {
    return {
      detail: "Workspace is online. Some features are still starting.",
      status: "ok",
    } satisfies HealthStatus;
  }

  throw readyResult.status === "rejected"
    ? readyResult.reason
    : liveResult.status === "rejected"
      ? liveResult.reason
      : new ApiError("Health status could not be determined.", 503);
}

export function getUploadErrorMessage(cause: unknown) {
  const fallback = cause instanceof Error ? cause.message : "Unable to upload this file.";
  const normalized = fallback.toLowerCase().replaceAll(".", "");

  if (normalized.includes("file exceeds maximum allowed size")) {
    return "This file is too large for upload. Choose a smaller file and try again.";
  }

  if (normalized.includes("file type not allowed")) {
    return "This file type is not supported. Upload a different file type and try again.";
  }

  if (normalized.includes("storage quota exceeded")) {
    return "This workspace is out of storage space. Delete old files or upgrade storage to continue.";
  }

  return fallback;
}
