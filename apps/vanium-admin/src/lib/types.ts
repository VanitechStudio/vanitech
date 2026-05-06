export interface AuthTokenResponse {
  access_token: string;
  token_type?: string;
}

export interface AdminUser {
  id: string;
  public_id?: string | null;
  name: string;
  email: string;
  is_admin?: boolean | null;
  email_verified_at?: string | null;
  email_verified?: boolean | null;
  plan?: string | null;
  account_type?: string | null;
  role?: string | null;
  status?: "active" | "suspended" | "inactive" | "deleted" | (string & {});
  is_active?: boolean | null;
  is_deleted?: boolean | null;
  deleted_at?: string | null;
  deleted_by?: string | null;
  permanently_deleted?: boolean | null;
  permanently_deleted_at?: string | null;
  permanently_deleted_by?: string | null;
  storage_used_bytes?: number | null;
  storage_used?: number | null;
  created_at?: string | null;
}

export interface UserListItem extends AdminUser {}

export interface WorkspaceListItem {
  id: string;
  name: string;
  owner_name?: string | null;
  member_count?: number | null;
  item_count?: number | null;
  status?: string | null;
  created_at?: string | null;
}

export interface ActivityListItem {
  id: string;
  action: string;
  label: string;
  description?: string | null;
  actor_name?: string | null;
  actor_email?: string | null;
  target_type?: string | null;
  target_id?: string | null;
  result?: string | null;
  tone?: "success" | "warning" | "danger" | "info" | "neutral";
  created_at?: string | null;
}

export interface AuditLogItem {
  id: string;
  action: string;
  actor_name?: string | null;
  actor_email?: string | null;
  target?: string | null;
  target_type?: string | null;
  target_id?: string | null;
  result?: string | null;
  tone?: "success" | "warning" | "danger" | "info" | "neutral";
  metadata?: Record<string, unknown> | null;
  created_at?: string | null;
}

export interface StorageOverview {
  total_bytes?: number | null;
  used_bytes?: number | null;
  healthy?: boolean | null;
}

export interface HealthStatus {
  status?: string;
  detail?: string;
}

export interface AdminSummaryResponse {
  users_count: number;
  rooms_count: number;
  entities_count: number;
  pending_approvals_count: number;
  trash_count: number;
  storage_used_bytes: number;
  storage_quota_bytes: number;
  workspace_counts?: Record<string, number>;
  backend_status?: string;
}

export interface AdminStorageFileSummary {
  id: string;
  name: string;
  room_id?: string | null;
  room_name?: string | null;
  object_name?: string | null;
  created_at?: string | null;
}

export interface AdminStorageResponse {
  storage_used_bytes: number;
  storage_quota_bytes: number;
  file_count: number;
  folder_count: number;
  notes?: string[];
  recent_uploads?: AdminStorageFileSummary[];
}

export interface StorageInfrastructureNode {
  id?: string | null;
  name: string;
  role: string;
  backend?: string | null;
  host?: string | null;
  enabled?: boolean | null;
  path_or_endpoint: string;
  total_bytes: number;
  used_bytes: number;
  available_bytes: number;
  status: "online" | "limited" | "offline" | "disabled" | (string & {});
  notes?: string | null;
}

export interface StorageInfrastructureResponse {
  health?: "healthy" | "limited" | "offline" | (string & {});
  status?: "healthy" | "limited" | "offline" | (string & {});
  total_capacity_bytes: number;
  used_bytes: number;
  available_bytes: number;
  usage_percent: number;
  backend_type: "minio" | "local" | "unknown" | (string & {});
  nodes: StorageInfrastructureNode[];
  notes?: string[];
}

export interface WorkspaceStorageUsage {
  workspace_id: string;
  storage_used_bytes: number;
  storage_quota_bytes: number;
  file_count: number;
  folder_count: number;
  computed_at?: string | null;
}

export interface ActivityFeedResponse {
  items: Array<{
    id: string;
    action: string;
    label: string;
    description?: string | null;
    actor?: {
      id?: string | null;
      name?: string | null;
      email?: string | null;
    } | null;
    created_at?: string | null;
  }>;
}

export interface AdminAuditEntry {
  id: string;
  action: string;
  entity_id?: string | null;
  entity_name?: string | null;
  user_id?: string | null;
  actor_display_name?: string | null;
  actor_email?: string | null;
  target_type?: string | null;
  target_id?: string | null;
  result?: string | null;
  metadata?: Record<string, unknown> | null;
  created_at?: string | null;
  timestamp?: string | null;
}

export interface AdminActivityEntry {
  id: string;
  action: string;
  actor_user_id: string;
  actor_display_name?: string | null;
  actor_email?: string | null;
  target_type: string;
  target_id?: string | null;
  metadata?: Record<string, unknown> | null;
  created_at?: string | null;
  result?: string | null;
}

export interface CreateAdminUserPayload {
  email: string;
  password: string;
  display_name: string;
  role: "user" | "admin" | "master_admin";
  plan?: string | null;
}

export interface AdminUserMutationResponse {
  message: string;
  user: UserListItem;
}

export interface AdminInvite {
  id: string;
  token_prefix?: string | null;
  target_email?: string | null;
  label?: string | null;
  max_uses: number;
  uses_count: number;
  remaining_uses: number;
  status: "unused" | "used" | "expired" | "revoked" | (string & {});
  state?: string | null;
  is_active?: boolean | null;
  expires_at?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
  used_at?: string | null;
  created_by_user_id?: string | null;
  used_by_user_id?: string | null;
  created_by_email?: string | null;
  created_by_name?: string | null;
  used_by_email?: string | null;
  used_by_name?: string | null;
}

export interface CreateAdminInvitePayload {
  target_email?: string | null;
  label?: string | null;
  expires_at?: string | null;
  max_uses?: number;
}

export interface CreateAdminInviteResponse extends AdminInvite {
  invite_url: string;
  token: string;
}

export interface LandingAssetItem {
  id: string;
  key: string;
  title?: string | null;
  description?: string | null;
  image_url?: string | null;
  content_type: string;
  size_bytes: number;
  is_active: boolean;
  sort_order: number;
  created_by_user_id?: string | null;
  updated_by_user_id?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
}

export interface UpdateLandingAssetPayload {
  title?: string | null;
  description?: string | null;
  is_active?: boolean;
  sort_order?: number;
}
