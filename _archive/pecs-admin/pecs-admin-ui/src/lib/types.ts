export type Plan =
  | "free_personal"
  | "trial"
  | "trial_enterprise"
  | "starter"
  | "starter_enterprise"
  | "growth"
  | "growth_enterprise"
  | "business"
  | "enterprise"
  | "scale_enterprise"
  | (string & {});

export type ApprovalStatus = "pending" | "approved" | "rejected" | (string & {});
export type EntityType = "file" | "folder" | (string & {});
export type RoomRole = "owner" | "editor" | "approver" | "viewer" | "admin" | (string & {});
export type TenantLifecycleStatus = "active" | "suspended" | "deprovisioned" | "unknown" | (string & {});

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
  is_active?: boolean | null;
  status?: string | null;
  storage_used?: number | null;
  storage_used_bytes?: number | null;
  tenant_id?: string | null;
  tenant_name?: string | null;
}

export interface AdminCreateUserRequest {
  email: string;
  name: string;
  password: string;
  role?: "user" | "admin";
  plan?: Plan;
  account_type?: "personal" | "enterprise";
}

export interface AuditLog {
  id: string;
  action: string;
  entity_id?: string | null;
  entity_name?: string | null;
  user_id: string;
  timestamp: string;
  tenant_id?: string | null;
  tenant_name?: string | null;
}

export interface HealthStatus {
  detail: string;
  status: "ready" | "ok" | "down";
}

export interface RoomReference {
  id: string;
  name: string;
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
  parent_id?: string | null;
  room_id?: string | null;
  approval_status?: ApprovalStatus | null;
  deleted_at?: string | null;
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
  owner?: AdminUser | null;
  created_at: string;
  approval_policy?: string;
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

export interface TenantReference {
  id: string;
  vanicore_tenant_id: string;
  name: string;
  slug: string;
  subdomain?: string | null;
  status: TenantLifecycleStatus;
  plan: Plan;
}

export interface TenantSummary {
  id: string;
  vanicore_tenant_id: string;
  name: string;
  slug: string;
  subdomain?: string | null;
  plan: Plan;
  status: TenantLifecycleStatus;
  storage_quota_bytes: number;
  storage_used_bytes: number;
  max_users: number;
  max_rooms: number;
  users_count: number;
  rooms_count: number;
  entities_count: number;
  owner_user_id?: string | null;
  workspace_id?: string | null;
  created_at: string;
  updated_at: string;
}

export interface TenantQuotaSummary {
  storage_quota_bytes: number;
  max_users: number;
  max_rooms: number;
}

export interface TenantUsageSummary {
  storage_used_bytes: number;
  users_count: number;
  rooms_count: number;
  entities_count: number;
  pending_approvals_count: number;
  trash_count: number;
}

export interface TenantDetailResponse {
  tenant: TenantSummary;
  quota: TenantQuotaSummary;
  usage: TenantUsageSummary;
  owner_user?: AdminUser | null;
  workspace?: RoomSummary | null;
  root_entity?: EntitySummary | null;
  recent_audit: AuditLog[];
  recent_rooms: RoomSummary[];
  recent_entities: EntitySummary[];
  lifecycle_status: TenantLifecycleStatus;
  notes?: string[];
}

export interface AdminSummaryResponse {
  scope: "global" | "tenant";
  tenant?: TenantReference | null;
  users_count: number;
  rooms_count: number;
  entities_count: number;
  pending_approvals_count: number;
  trash_count: number;
  storage_used_bytes: number;
  storage_quota_bytes: number;
  backend_status: string;
}

export interface StorageFileSummary {
  id: string;
  name: string;
  room_id?: string | null;
  room_name?: string | null;
  object_name?: string | null;
  created_at?: string | null;
}

export interface AdminStorageResponse {
  scope: "global" | "tenant";
  tenant?: TenantReference | null;
  storage_used_bytes: number;
  storage_quota_bytes: number;
  file_count: number;
  folder_count: number;
  largest_files: StorageFileSummary[];
  recent_uploads: StorageFileSummary[];
  notes?: string[];
}

export interface ApiErrorPayload {
  detail?: string;
  error?: string;
  message?: string;
}
