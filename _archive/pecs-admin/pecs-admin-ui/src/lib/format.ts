import type {
  ApprovalStatus,
  AuditLog,
  BreadcrumbItem,
  EntityType,
  Plan,
  RoomRole,
  TenantLifecycleStatus,
} from "@/lib/types";

const planLabels: Record<string, string> = {
  free_personal: "Free Personal",
  trial: "Trial",
  trial_enterprise: "Trial Enterprise",
  starter: "Starter",
  starter_enterprise: "Starter Enterprise",
  growth: "Growth",
  growth_enterprise: "Growth Enterprise",
  business: "Business",
  enterprise: "Enterprise",
  scale_enterprise: "Scale Enterprise",
};

const planClasses: Record<string, string> = {
  free_personal: "bg-slate-100 text-slate-700",
  trial: "bg-amber-100 text-amber-800",
  trial_enterprise: "bg-amber-100 text-amber-800",
  starter: "bg-sky-100 text-sky-800",
  starter_enterprise: "bg-sky-100 text-sky-800",
  growth: "bg-violet-100 text-violet-800",
  growth_enterprise: "bg-violet-100 text-violet-800",
  business: "bg-orange-100 text-orange-800",
  enterprise: "bg-emerald-100 text-emerald-800",
  scale_enterprise: "bg-emerald-100 text-emerald-800",
};

const actionClasses: Record<string, string> = {
  CREATE: "bg-orange-100 text-orange-800",
  UPLOAD: "bg-sky-100 text-sky-800",
  MOVE: "bg-violet-100 text-violet-800",
  RENAME: "bg-stone-200 text-stone-800",
  SOFT_DELETE: "bg-rose-100 text-rose-800",
  RESTORE: "bg-emerald-100 text-emerald-800",
  APPROVE: "bg-emerald-100 text-emerald-800",
  REJECT: "bg-amber-100 text-amber-800",
  AUTO_APPROVE_OWNER_POLICY: "bg-emerald-100 text-emerald-800",
  AUTO_APPROVE_APPROVER_POLICY: "bg-emerald-100 text-emerald-800",
  AUTO_APPROVE_EDITOR_POLICY: "bg-emerald-100 text-emerald-800",
  AUTO_APPROVE_NO_REVIEW_POLICY: "bg-emerald-100 text-emerald-800",
  PERMANENT_DELETE: "bg-red-100 text-red-800",
};

const approvalClasses: Record<string, string> = {
  approved: "bg-emerald-100 text-emerald-800",
  pending: "bg-amber-100 text-amber-800",
  rejected: "bg-rose-100 text-rose-800",
};

const entityTypeClasses: Record<string, string> = {
  folder: "bg-black/7 text-foreground",
  file: "bg-sky-100 text-sky-800",
};

const roomRoleClasses: Record<string, string> = {
  admin: "bg-orange-100 text-orange-800",
  owner: "bg-orange-100 text-orange-800",
  editor: "bg-sky-100 text-sky-800",
  approver: "bg-emerald-100 text-emerald-800",
  viewer: "bg-slate-100 text-slate-700",
};

const tenantStatusLabels: Record<string, string> = {
  active: "Active",
  suspended: "Suspended",
  deprovisioned: "Deprovisioned",
  unknown: "Unknown",
};

const tenantStatusClasses: Record<string, string> = {
  active: "bg-emerald-100 text-emerald-800",
  suspended: "bg-amber-100 text-amber-800",
  deprovisioned: "bg-slate-200 text-slate-800",
  unknown: "bg-black/8 text-muted-foreground",
};

export function formatBytes(bytes: number): string {
  if (bytes === 0) return "0 B";

  const kiloByte = 1024;
  const sizes = ["B", "KB", "MB", "GB", "TB"];
  const index = Math.floor(Math.log(bytes) / Math.log(kiloByte));

  return `${parseFloat((bytes / Math.pow(kiloByte, index)).toFixed(2))} ${sizes[index]}`;
}

export function formatDateTime(value?: string | null): string {
  if (!value) {
    return "Not available";
  }

  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

export function formatRelativeTime(value?: string | null): string {
  if (!value) {
    return "No timestamp";
  }

  const diffInMinutes = Math.round((new Date(value).getTime() - Date.now()) / 60000);
  const formatter = new Intl.RelativeTimeFormat("en", { numeric: "auto" });

  if (Math.abs(diffInMinutes) < 60) {
    return formatter.format(diffInMinutes, "minute");
  }

  const diffInHours = Math.round(diffInMinutes / 60);
  if (Math.abs(diffInHours) < 24) {
    return formatter.format(diffInHours, "hour");
  }

  return formatter.format(Math.round(diffInHours / 24), "day");
}

export function formatPlanLabel(plan: Plan): string {
  return planLabels[plan] ?? plan.replaceAll("_", " ");
}

export function getPlanBadgeClassName(plan: Plan): string {
  return planClasses[plan] ?? "bg-stone-100 text-stone-700";
}

export function formatAuditAction(action: AuditLog["action"]): string {
  return action.replaceAll("_", " ").toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function getAuditActionClassName(action: AuditLog["action"]): string {
  return actionClasses[action] ?? "bg-stone-100 text-stone-700";
}

export function formatApprovalStatus(status?: ApprovalStatus | null): string {
  if (!status) {
    return "Not required";
  }

  return status.charAt(0).toUpperCase() + status.slice(1);
}

export function getApprovalBadgeClassName(status?: ApprovalStatus | null): string {
  if (!status) {
    return "bg-black/6 text-muted-foreground";
  }

  return approvalClasses[status] ?? "bg-stone-100 text-stone-700";
}

export function formatEntityType(type: EntityType): string {
  return type.charAt(0).toUpperCase() + type.slice(1);
}

export function getEntityTypeBadgeClassName(type: EntityType): string {
  return entityTypeClasses[type] ?? "bg-stone-100 text-stone-700";
}

export function formatRoomRole(role?: RoomRole | null): string {
  if (!role) {
    return "Not assigned";
  }

  return role.charAt(0).toUpperCase() + role.slice(1);
}

export function getRoomRoleBadgeClassName(role?: RoomRole | null): string {
  if (!role) {
    return "bg-black/6 text-muted-foreground";
  }

  return roomRoleClasses[role] ?? "bg-stone-100 text-stone-700";
}

export function formatPath(path: BreadcrumbItem[] = []): string {
  if (path.length === 0) {
    return "Root";
  }

  return path.map((segment) => segment.name).join(" / ");
}

export function formatTenantStatus(status?: TenantLifecycleStatus | null): string {
  if (!status) {
    return "Unknown";
  }

  return tenantStatusLabels[status] ?? status.charAt(0).toUpperCase() + status.slice(1);
}

export function getTenantStatusBadgeClassName(status?: TenantLifecycleStatus | null): string {
  if (!status) {
    return tenantStatusClasses.unknown;
  }

  return tenantStatusClasses[status] ?? tenantStatusClasses.unknown;
}

export function shortenId(value?: string | null, length = 8): string {
  if (!value) {
    return "Not exposed";
  }

  return value.length <= length ? value : `${value.slice(0, length)}...`;
}
