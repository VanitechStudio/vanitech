export type Plan =
  | "free_personal"
  | "trial_enterprise"
  | "starter_enterprise"
  | "growth_enterprise"
  | "scale_enterprise"
  | (string & {});
export type WorkspaceType = "personal" | "team" | "tenant" | (string & {});
export type WorkspaceStatus = "active" | "archived" | "disabled" | (string & {});

export type ApprovalStatus = "pending" | "approved" | "rejected" | (string & {});
export type EntityType = "file" | "folder" | (string & {});
export type RoomRole = "owner" | "editor" | "approver" | "viewer" | "admin" | (string & {});
export type RoomApprovalPolicy = "owner_auto_approve" | "strict_review" | "no_approval" | (string & {});
export type SharedPermissionRole = "viewer" | "editor" | (string & {});

export interface AdminUser {
  id: string;
  public_id?: string | null;
  email: string;
  name?: string | null;
  role?: string | null;
  plan: Plan;
  account_type?: string | null;
  created_at?: string | null;
  email_verified_at?: string | null;
  is_admin?: boolean | null;
  storage_used?: number | null;
}

export interface AuditLog {
  id: string;
  action: string;
  entity_id?: string | null;
  entity_name?: string | null;
  user_id: string;
  timestamp: string;
}

export interface HealthStatus {
  detail?: string;
  status: "ready" | "ok" | "down";
}

export interface NotificationItem {
  is_read: boolean;
  message: string;
  type: string;
  created_at?: string | null;
}

export interface RoomReference {
  id: string;
  name: string;
}

export interface WorkspaceSummary {
  id: string;
  name: string;
  type: WorkspaceType;
  status: WorkspaceStatus;
  slug?: string | null;
  tenant_id?: string | null;
  room_id?: string | null;
}

export interface WorkspaceItem extends WorkspaceSummary {
  created_at?: string | null;
  updated_at?: string | null;
  files_count?: number | null;
  folders_count?: number | null;
  is_default?: boolean;
  max_rooms?: number | null;
  max_users?: number | null;
  plan?: Plan | null;
  rooms_count?: number | null;
  storage_quota_bytes?: number | null;
  storage_used_bytes?: number | null;
}

export interface WorkspaceSummaryResponse {
  files_count: number;
  folders_count: number;
  max_rooms?: number | null;
  max_users?: number | null;
  plan?: Plan | null;
  rooms_count: number;
  storage_quota_bytes?: number | null;
  storage_used_bytes?: number | null;
  computed_at?: string | null;
  usage_warning?: string | null;
  workspace: WorkspaceSummary;
}

export interface ActivityFeedActor {
  id: string;
  name?: string | null;
  email?: string | null;
}

export interface ActivityFeedTarget {
  type: "file" | "folder" | "room" | "workspace" | "tenant" | "unknown" | (string & {});
  id?: string | null;
  name?: string | null;
  workspace_id?: string | null;
  route?: string | null;
}

export interface ActivityFeedItem {
  id: string;
  action: string;
  label: string;
  description: string;
  workspace_id: string;
  workspace_name: string;
  actor: ActivityFeedActor;
  target: ActivityFeedTarget;
  created_at?: string | null;
  severity: "info" | "success" | "warning" | "danger" | (string & {});
}

export interface RecentWorkspaceItem {
  id: string;
  name: string;
  type: EntityType;
  mime_type?: string | null;
  size_bytes?: number | null;
  workspace_id?: string | null;
  parent_id?: string | null;
  updated_at?: string | null;
  created_at?: string | null;
  preview_available: boolean;
}

export interface SharedWithMeItem {
  id: string;
  name: string;
  type: EntityType;
  owner: string;
  updated_at?: string | null;
  permission: SharedPermissionRole;
}

export interface UserLookupItem {
  id: string;
  display_name: string;
  email: string;
}

export interface StorageUsageResponse {
  workspace_id: string;
  storage_used_bytes: number;
  storage_quota_bytes: number;
  file_count: number;
  folder_count: number;
  computed_at?: string | null;
}

export interface BreadcrumbItem {
  id: string;
  name: string;
  kind: "room" | "entity";
}

export interface EntitySummary {
  id: string;
  name: string;
  type: EntityType;
  object_name?: string | null;
  mime_type?: string | null;
  size_bytes?: number | null;
  parent_id?: string | null;
  room_id?: string | null;
  workspace_id?: string | null;
  approval_status?: ApprovalStatus | null;
  deleted_at?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
  created_by?: string | null;
  created_by_user?: AdminUser | null;
  room?: RoomReference | null;
  child_count: number;
  has_children: boolean;
  access_role?: RoomRole | null;
  path: BreadcrumbItem[];
}

export interface EntityDetailResponse {
  entity: EntitySummary;
  path: BreadcrumbItem[];
}

export interface RoomMember {
  id: string;
  role: RoomRole;
  user: AdminUser;
}

export interface RoomSummary {
  id: string;
  name: string;
  owner_id: string;
  approval_policy: RoomApprovalPolicy;
  owner?: AdminUser | null;
  created_at: string;
  member_count: number;
  entity_count: number;
  pending_approvals: number;
  current_user_role?: RoomRole | null;
}

export interface RoomDetail extends RoomSummary {
  members: RoomMember[];
}

export interface DashboardSummary {
  total_users: number;
  total_rooms: number;
  total_entities: number;
  pending_approvals: number;
  trash_count: number;
  recent_audit: AuditLog[];
}

export interface WorkspaceSnapshot {
  approvals: EntitySummary[];
  notifications: NotificationItem[];
  rooms: RoomSummary[];
  rootEntities: EntitySummary[];
  trash: EntitySummary[];
  userActivity: AuditLog[];
}

export interface ApiErrorPayload {
  detail?: string | Record<string, unknown>;
  error?: string;
  message?: string;
  email?: string;
  retry_after_seconds?: number;
}

export interface AuthTokenResponse {
  access_token: string;
  token_type: string;
}

export interface RegisterResponse {
  message: string;
  email: string;
  verification_email_sent: boolean;
}

export interface InviteValidationResponse {
  valid: boolean;
  status: "valid" | "invalid" | "unused" | "used" | "expired" | "revoked" | (string & {});
  message: string;
  label?: string | null;
  target_email?: string | null;
  max_uses?: number | null;
  uses_count?: number | null;
  remaining_uses?: number | null;
  expires_at?: string | null;
}

export interface PublicLandingAssetItem {
  key: string;
  title?: string | null;
  description?: string | null;
  image_url?: string | null;
}

export interface PublicLandingResponse {
  assets: Record<string, PublicLandingAssetItem>;
}

export interface VerifyEmailResponse {
  message: string;
  email?: string;
  already_verified?: boolean;
  verified?: boolean;
}

export interface ResendVerificationResponse {
  message: string;
  email: string;
  verification_email_sent: boolean;
  already_verified?: boolean;
}
