import { getAuthToken } from "@/lib/auth";
import type {
  AdminActivityEntry,
  ActivityListItem,
  AdminAuditEntry,
  AdminSummaryResponse,
  AdminUserMutationResponse,
  AdminUser,
  AdminInvite,
  AuditLogItem,
  CreateAdminInvitePayload,
  CreateAdminInviteResponse,
  AuthTokenResponse,
  CreateAdminUserPayload,
  HealthStatus,
  LandingAssetItem,
  StorageInfrastructureResponse,
  StorageOverview,
  UpdateLandingAssetPayload,
  UserListItem,
  WorkspaceListItem,
  WorkspaceStorageUsage,
} from "@/lib/types";

const DEFAULT_API_BASE_URL = "https://api.vanium.cloud";
const LOCAL_API_BASE_URL = "http://127.0.0.1:8001";
const REQUEST_TIMEOUT_MS = 15000;
const ADMIN_API_UNREACHABLE_MESSAGE = "Admin API is unreachable. Please check the backend connection.";
export const ADMIN_SERVICE_UNAVAILABLE_MESSAGE = "The admin service is currently unavailable.";

function resolveApiBaseUrl() {
  const configured =
    process.env.NEXT_PUBLIC_API_BASE_URL ||
    process.env.NEXT_PUBLIC_API_URL ||
    DEFAULT_API_BASE_URL;

  const normalized = configured.trim().replace(/\/+$/, "").replace(/\/api\/v1$/i, "");
  return normalized || LOCAL_API_BASE_URL;
}

export const API_BASE_URL = resolveApiBaseUrl();
type TrustTone = "success" | "warning" | "danger" | "info" | "neutral";

interface ApiErrorPayload {
  detail?: string;
  error?: string;
  message?: string;
}

interface RequestOptions {
  auth?: boolean;
  token?: string;
}

export type ApiErrorCategory =
  | "auth"
  | "network"
  | "timeout"
  | "service_unavailable"
  | "unexpected_response"
  | "http";

interface AdminWorkspaceApiItem {
  id: string;
  name: string;
  created_at?: string | null;
  member_count?: number | null;
  entity_count?: number | null;
  owner?: {
    name?: string | null;
  } | null;
  owner_id?: string | null;
  pending_approvals?: number | null;
}

export class ApiError extends Error {
  status: number;
  category: ApiErrorCategory;
  endpointPath: string;

  constructor(message: string, status: number, category: ApiErrorCategory, endpointPath: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.category = category;
    this.endpointPath = endpointPath;
  }
}

export function isAuthApiError(cause: unknown): cause is ApiError {
  return cause instanceof ApiError && (cause.status === 401 || cause.status === 403);
}

export function getFriendlyAuthError(cause: unknown): string {
  if (!(cause instanceof ApiError)) {
    return ADMIN_API_UNREACHABLE_MESSAGE;
  }

  if (cause.status === 401) {
    return "Your session expired. Please sign in again.";
  }

  if (cause.status === 403) {
    return "You do not have permission to access this panel.";
  }

  if (
    cause.category === "network" ||
    cause.category === "timeout" ||
    cause.category === "service_unavailable" ||
    cause.category === "unexpected_response" ||
    cause.status === 0 ||
    cause.status >= 500
  ) {
    return ADMIN_API_UNREACHABLE_MESSAGE;
  }

  return cause.message || ADMIN_API_UNREACHABLE_MESSAGE;
}

async function parseErrorPayload(response: Response) {
  const contentType = (response.headers.get("content-type") || "").toLowerCase();
  if (!contentType.includes("application/json")) {
    return response.status >= 500 ? ADMIN_API_UNREACHABLE_MESSAGE : `Request failed with status ${response.status}`;
  }

  try {
    const payload = (await response.json()) as ApiErrorPayload;
    return payload.detail || payload.message || payload.error || `Request failed with status ${response.status}`;
  } catch {
    return `Request failed with status ${response.status}`;
  }
}

function detectCategory(status: number): ApiErrorCategory {
  if (status === 401 || status === 403) {
    return "auth";
  }
  if (status >= 500) {
    return "service_unavailable";
  }
  return "http";
}

function buildRequestUrl(path: string) {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  return `${API_BASE_URL}${normalizedPath}`.replace(/\/api\/v1\/api\/v1\//i, "/api/v1/");
}

async function parseSuccessPayload<T>(response: Response, path: string): Promise<T> {
  const contentType = (response.headers.get("content-type") || "").toLowerCase();
  if (!contentType.includes("application/json")) {
    throw new ApiError(ADMIN_API_UNREACHABLE_MESSAGE, response.status || 0, "unexpected_response", path);
  }

  try {
    return (await response.json()) as T;
  } catch {
    throw new ApiError(ADMIN_API_UNREACHABLE_MESSAGE, response.status || 0, "unexpected_response", path);
  }
}

function withQuery(path: string, params: Record<string, string | number | undefined>) {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value === undefined) {
      return;
    }
    search.set(key, String(value));
  });
  const suffix = search.toString();
  return suffix ? `${path}?${suffix}` : path;
}

function humanizeToken(value: string) {
  return value
    .replaceAll("_", " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^\w/, (letter) => letter.toUpperCase());
}

function getMetadataString(metadata: Record<string, unknown> | null | undefined, key: string) {
  const value = metadata?.[key];
  if (typeof value === "string") {
    return value;
  }
  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  return "";
}

function resolveAuditResult(
  action: string,
  rawResult?: string | null,
  metadata?: Record<string, unknown> | null,
) {
  if (rawResult && rawResult.trim()) {
    return rawResult.trim().toLowerCase();
  }

  const normalizedAction = action.toLowerCase();
  const reason = getMetadataString(metadata, "reason").toLowerCase();
  const statusValue = getMetadataString(metadata, "status").toLowerCase();

  if (normalizedAction.includes("blocked") || normalizedAction.includes("rejected")) {
    return "blocked";
  }
  if (statusValue === "blocked" || reason === "rate_limited" || reason === "actor_not_owner") {
    return "blocked";
  }
  if (normalizedAction.includes("failed")) {
    return "failed";
  }
  if (statusValue === "failed" || reason === "invalid_credentials" || reason === "account_unavailable") {
    return "failed";
  }
  if (normalizedAction.includes("success")) {
    return "success";
  }

  return "completed";
}

function resolveTrustTone(action: string, result: string): TrustTone {
  const normalizedAction = action.toLowerCase();
  if (normalizedAction === "user_suspended") {
    return "warning";
  }
  if (normalizedAction === "admin_storage_infra_viewed") {
    return "info";
  }
  if (
    normalizedAction === "login_failed" ||
    normalizedAction === "entity_share_rejected" ||
    normalizedAction === "entity_unshare_blocked" ||
    normalizedAction === "user_hard_deleted_by_admin"
  ) {
    return "danger";
  }
  if (
    normalizedAction === "login_success" ||
    normalizedAction === "user_reactivated"
  ) {
    return "success";
  }

  if (result === "failed" || result === "blocked") {
    return "danger";
  }
  if (result === "success") {
    return "success";
  }
  return "info";
}

function resolveActorDisplay(
  actorDisplayName?: string | null,
  actorEmail?: string | null,
  actorId?: string | null,
) {
  if (actorDisplayName?.trim()) {
    return actorDisplayName.trim();
  }
  if (actorEmail?.trim()) {
    return actorEmail.trim();
  }
  if ((actorId || "").toLowerCase().startsWith("system:")) {
    return "System";
  }
  return "Unknown user";
}

function resolveTargetLabel(
  targetType?: string | null,
  targetId?: string | null,
  fallback?: string | null,
) {
  if (fallback?.trim()) {
    return fallback.trim();
  }
  if (targetType && targetId) {
    return `${humanizeToken(targetType)} ${targetId}`;
  }
  if (targetType) {
    return humanizeToken(targetType);
  }
  if (targetId) {
    return targetId;
  }
  return "Data is not available";
}

async function request<T>(
  path: string,
  init: RequestInit = {},
  options: RequestOptions = {},
): Promise<T> {
  const auth = options.auth ?? true;
  const headers = new Headers(init.headers);

  if (auth) {
    const token = options.token ?? getAuthToken();
    if (token) {
      headers.set("Authorization", `Bearer ${token}`);
    }
  }

  const requestUrl = buildRequestUrl(path);
  const abortController = new AbortController();
  const timeoutId = setTimeout(() => abortController.abort(), REQUEST_TIMEOUT_MS);

  let response: Response;
  try {
    response = await fetch(requestUrl, {
      ...init,
      cache: "no-store",
      // Native JWT is the application auth layer; do not depend on cross-site cookies.
      credentials: init.credentials ?? "omit",
      headers,
      signal: abortController.signal,
    });
  } catch (cause) {
    if (cause instanceof DOMException && cause.name === "AbortError") {
      throw new ApiError(ADMIN_API_UNREACHABLE_MESSAGE, 0, "timeout", path);
    }

    if (process.env.NODE_ENV !== "production") {
      console.error("[vanium-admin] API request failed:", requestUrl);
    }
    throw new ApiError(ADMIN_API_UNREACHABLE_MESSAGE, 0, "network", path);
  } finally {
    clearTimeout(timeoutId);
  }

  if (!response.ok) {
    const contentType = (response.headers.get("content-type") || "").toLowerCase();
    const category = contentType.includes("application/json")
      ? detectCategory(response.status)
      : "unexpected_response";
    const message = await parseErrorPayload(response);
    throw new ApiError(message, response.status, category, path);
  }

  return parseSuccessPayload<T>(response, path);
}

async function requestOrNull<T>(work: () => Promise<T>): Promise<T | null> {
  try {
    return await work();
  } catch (cause) {
    if (isAuthApiError(cause)) {
      throw cause;
    }
    if (
      cause instanceof ApiError &&
      (cause.category === "network" ||
        cause.category === "timeout" ||
        cause.category === "service_unavailable" ||
        cause.category === "unexpected_response" ||
        cause.status === 0 ||
        cause.status >= 500)
    ) {
      throw cause;
    }
    return null;
  }
}

function mapStorageUsed(user: UserListItem) {
  return user.storage_used_bytes ?? user.storage_used ?? 0;
}

export async function login(email: string, password: string) {
  return request<AuthTokenResponse>(
    "/api/v1/auth/login",
    {
      body: JSON.stringify({ email, password }),
      headers: {
        "Content-Type": "application/json",
        "X-Vanium-Client": "admin-panel",
      },
      method: "POST",
    },
    { auth: false },
  );
}

export async function getMe() {
  return request<AdminUser>("/api/v1/me");
}

export async function getMeWithToken(token: string) {
  return request<AdminUser>("/api/v1/me", {}, { token });
}

export async function listUsers(params: { q?: string; status?: string; includeDeleted?: boolean } = {}) {
  const path = withQuery("/api/v1/admin/users", {
    q: params.q?.trim() || undefined,
    status: params.status?.trim() || undefined,
    include_deleted: params.includeDeleted ? "true" : undefined,
  });
  return requestOrNull<UserListItem[]>(() => request<UserListItem[]>(path));
}

export async function createAdminUser(payload: CreateAdminUserPayload) {
  return request<UserListItem>(
    "/api/v1/admin/users",
    {
      body: JSON.stringify(payload),
      headers: {
        "Content-Type": "application/json",
      },
      method: "POST",
    },
    { auth: true },
  );
}

export async function listAdminInvites() {
  return requestOrNull<AdminInvite[]>(() => request<AdminInvite[]>("/api/v1/admin/invites"));
}

export async function createAdminInvite(payload: CreateAdminInvitePayload) {
  return request<CreateAdminInviteResponse>(
    "/api/v1/admin/invites",
    {
      body: JSON.stringify(payload),
      headers: {
        "Content-Type": "application/json",
      },
      method: "POST",
    },
    { auth: true },
  );
}

export async function revokeAdminInvite(inviteId: string) {
  return request<AdminInvite>(
    `/api/v1/admin/invites/${encodeURIComponent(inviteId)}/revoke`,
    {
      method: "POST",
    },
    { auth: true },
  );
}

export async function listLandingAssets() {
  return request<LandingAssetItem[]>("/api/v1/admin/landing-assets");
}

export async function uploadLandingAsset(payload: {
  key: string;
  title?: string;
  description?: string;
  is_active?: boolean;
  sort_order?: number;
  image: File;
}) {
  const formData = new FormData();
  formData.set("key", payload.key.trim());
  if (payload.title !== undefined) {
    formData.set("title", payload.title);
  }
  if (payload.description !== undefined) {
    formData.set("description", payload.description);
  }
  formData.set("is_active", String(payload.is_active ?? true));
  formData.set("sort_order", String(payload.sort_order ?? 0));
  formData.set("image", payload.image);

  return request<LandingAssetItem>(
    "/api/v1/admin/landing-assets",
    {
      body: formData,
      method: "POST",
    },
    { auth: true },
  );
}

export async function updateLandingAsset(assetId: string, payload: UpdateLandingAssetPayload) {
  return request<LandingAssetItem>(
    `/api/v1/admin/landing-assets/${encodeURIComponent(assetId)}`,
    {
      body: JSON.stringify(payload),
      headers: {
        "Content-Type": "application/json",
      },
      method: "PATCH",
    },
    { auth: true },
  );
}

export async function deleteLandingAsset(assetId: string) {
  return request<LandingAssetItem>(
    `/api/v1/admin/landing-assets/${encodeURIComponent(assetId)}`,
    {
      method: "DELETE",
    },
    { auth: true },
  );
}

export async function suspendAdminUser(userId: string) {
  return request<AdminUserMutationResponse>(
    `/api/v1/admin/users/${encodeURIComponent(userId)}/suspend`,
    {
      method: "POST",
    },
    { auth: true },
  );
}

export async function reactivateAdminUser(userId: string) {
  return request<AdminUserMutationResponse>(
    `/api/v1/admin/users/${encodeURIComponent(userId)}/reactivate`,
    {
      method: "POST",
    },
    { auth: true },
  );
}

export async function resetAdminUserPassword(userId: string, newPassword: string) {
  return request<AdminUserMutationResponse>(
    `/api/v1/admin/users/${encodeURIComponent(userId)}/reset-password`,
    {
      body: JSON.stringify({ new_password: newPassword }),
      headers: {
        "Content-Type": "application/json",
      },
      method: "POST",
    },
    { auth: true },
  );
}

export async function changeAdminUserRole(userId: string, role: "user" | "admin" | "master_admin") {
  return request<AdminUserMutationResponse>(
    `/api/v1/admin/users/${encodeURIComponent(userId)}/role`,
    {
      body: JSON.stringify({ role }),
      headers: {
        "Content-Type": "application/json",
      },
      method: "PATCH",
    },
    { auth: true },
  );
}

export async function deleteAdminUser(userId: string) {
  return request<AdminUserMutationResponse>(
    `/api/v1/admin/users/${encodeURIComponent(userId)}`,
    {
      method: "DELETE",
    },
    { auth: true },
  );
}

export async function restoreAdminUser(userId: string) {
  return request<AdminUserMutationResponse>(
    `/api/v1/admin/users/${encodeURIComponent(userId)}/restore`,
    {
      method: "POST",
    },
    { auth: true },
  );
}

export async function hardDeleteAdminUser(userId: string) {
  return request<AdminUserMutationResponse>(
    `/api/v1/admin/users/${encodeURIComponent(userId)}/hard-delete`,
    {
      method: "DELETE",
    },
    { auth: true },
  );
}

export async function listWorkspaces(params: { q?: string } = {}) {
  const path = withQuery("/api/v1/admin/workspaces", {
    q: params.q?.trim() || undefined,
    limit: 200,
  });

  const response = await requestOrNull<AdminWorkspaceApiItem[]>(() => request<AdminWorkspaceApiItem[]>(path));
  if (!response) {
    return null;
  }

  return response.map((workspace) => ({
    id: workspace.id,
    name: workspace.name,
    owner_name: workspace.owner?.name || workspace.owner_id || "Not available",
    member_count: workspace.member_count ?? 0,
    item_count: workspace.entity_count ?? 0,
    status: (workspace.pending_approvals ?? 0) > 0 ? "review needed" : "active",
    created_at: workspace.created_at ?? null,
  }));
}

export async function getAdminSummary() {
  return requestOrNull<AdminSummaryResponse>(() => request<AdminSummaryResponse>("/api/v1/admin/summary"));
}

export async function getWorkspaceStorageUsage() {
  return requestOrNull<WorkspaceStorageUsage>(() => request<WorkspaceStorageUsage>("/api/v1/storage/usage"));
}

export async function getStorageInfrastructure() {
  return requestOrNull<StorageInfrastructureResponse>(() =>
    request<StorageInfrastructureResponse>("/api/v1/admin/storage/infrastructure"),
  );
}

export async function getStorageOverview() {
  const [adminSummary, workspaceUsage] = await Promise.all([
    getAdminSummary(),
    getWorkspaceStorageUsage(),
  ]);

  if (adminSummary) {
    return {
      total_bytes: adminSummary.storage_quota_bytes,
      used_bytes: adminSummary.storage_used_bytes,
      healthy: adminSummary.backend_status === "ready",
    } satisfies StorageOverview;
  }

  if (workspaceUsage) {
    return {
      total_bytes: workspaceUsage.storage_quota_bytes,
      used_bytes: workspaceUsage.storage_used_bytes,
      healthy: true,
    } satisfies StorageOverview;
  }

  return null;
}

export async function listTopStorageUsers() {
  const users = await listUsers();
  if (!users) {
    return null;
  }

  return [...users]
    .sort((left, right) => mapStorageUsed(right) - mapStorageUsed(left))
    .slice(0, 10);
}

export async function listActivity(params: { q?: string } = {}) {
  const path = withQuery("/api/v1/admin/activity", {
    limit: 250,
    offset: 0,
  });
  const response = await requestOrNull<AdminActivityEntry[]>(() => request<AdminActivityEntry[]>(path));
  if (!response) {
    return null;
  }

  const query = params.q?.trim().toLowerCase();
  const mapped: ActivityListItem[] = response.map((item) => {
    const metadata = item.metadata || null;
    const result = resolveAuditResult(item.action, item.result, metadata);
    const reason = getMetadataString(metadata, "reason").trim();
    return {
      id: item.id,
      action: item.action,
      label: humanizeToken(item.action),
      description: reason
        ? `Reason: ${humanizeToken(reason)}`
        : `${humanizeToken(item.target_type || "system")} action`,
      actor_name: resolveActorDisplay(item.actor_display_name, item.actor_email, item.actor_user_id),
      actor_email: item.actor_email ?? null,
      target_type: item.target_type ?? null,
      target_id: item.target_id ?? null,
      result,
      tone: resolveTrustTone(item.action, result),
      created_at: item.created_at ?? null,
    };
  });

  if (!query) {
    return mapped;
  }

  return mapped.filter((item) => {
    return (
      item.label.toLowerCase().includes(query) ||
      `${item.description ?? ""}`.toLowerCase().includes(query) ||
      `${item.actor_name ?? ""}`.toLowerCase().includes(query) ||
      `${item.actor_email ?? ""}`.toLowerCase().includes(query) ||
      `${item.action ?? ""}`.toLowerCase().includes(query)
    );
  });
}

export async function listAuditLogs(params: { q?: string } = {}) {
  const response = await requestOrNull<AdminAuditEntry[]>(() => request<AdminAuditEntry[]>("/api/v1/admin/audit"));
  if (!response) {
    return null;
  }

  const mapped: AuditLogItem[] = response.map((item) => ({
    id: item.id,
    action: item.action,
    actor_name: resolveActorDisplay(item.actor_display_name, item.actor_email, item.user_id),
    actor_email: item.actor_email ?? null,
    target: resolveTargetLabel(item.target_type, item.target_id || item.entity_id, item.entity_name),
    target_type: item.target_type ?? null,
    target_id: item.target_id ?? item.entity_id ?? null,
    metadata: item.metadata ?? null,
    result: resolveAuditResult(item.action, item.result, item.metadata ?? null),
    tone: resolveTrustTone(item.action, resolveAuditResult(item.action, item.result, item.metadata ?? null)),
    created_at: item.created_at ?? item.timestamp ?? null,
  }));

  const query = params.q?.trim().toLowerCase();
  if (!query) {
    return mapped;
  }

  return mapped.filter((item) => {
    return (
      item.action.toLowerCase().includes(query) ||
      `${item.actor_name ?? ""}`.toLowerCase().includes(query) ||
      `${item.target ?? ""}`.toLowerCase().includes(query)
    );
  });
}

async function probeHealth(path: string): Promise<HealthStatus | null> {
  return requestOrNull<HealthStatus>(() => request<HealthStatus>(path, {}, { auth: false }));
}

export async function getSystemReadiness() {
  const [live, ready] = await Promise.all([
    probeHealth("/health/live"),
    probeHealth("/health/ready"),
  ]);

  return {
    live,
    ready,
  };
}
