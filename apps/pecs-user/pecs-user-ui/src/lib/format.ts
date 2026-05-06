import type { ApprovalStatus, AuditLog, BreadcrumbItem, EntityType, Plan, RoomRole } from "@/lib/types";

const planLabels: Record<string, string> = {
  free: "Free",
  free_personal: "Free",
  trial: "Free",
  trial_enterprise: "Free",
  starter: "Starter",
  starter_enterprise: "Starter",
  business: "Team",
  enterprise: "Team",
  growth_enterprise: "Team",
  scale_enterprise: "Team",
  team: "Team",
};

const planClasses: Record<string, string> = {
  free: "bg-slate-100 text-slate-700",
  free_personal: "bg-slate-100 text-slate-700",
  trial: "bg-amber-100 text-amber-800",
  trial_enterprise: "bg-amber-100 text-amber-800",
  starter: "bg-sky-100 text-sky-800",
  starter_enterprise: "bg-sky-100 text-sky-800",
  business: "bg-orange-100 text-orange-800",
  growth_enterprise: "bg-orange-100 text-orange-800",
  enterprise: "bg-orange-100 text-orange-800",
  scale_enterprise: "bg-orange-100 text-orange-800",
  team: "bg-orange-100 text-orange-800",
};

const actionClasses: Record<string, string> = {
  CREATE: "border border-orange-400/20 bg-orange-500/14 text-orange-100",
  UPLOAD: "border border-sky-400/20 bg-sky-500/14 text-sky-100",
  MOVE: "border border-violet-400/20 bg-violet-500/14 text-violet-100",
  RENAME: "border border-slate-400/20 bg-slate-500/14 text-slate-100",
  SOFT_DELETE: "border border-rose-400/20 bg-rose-500/14 text-rose-100",
  RESTORE: "border border-emerald-400/20 bg-emerald-500/14 text-emerald-100",
  APPROVE: "border border-emerald-400/20 bg-emerald-500/14 text-emerald-100",
  REJECT: "border border-amber-400/20 bg-amber-500/14 text-amber-100",
  AUTO_APPROVE_OWNER_POLICY: "border border-emerald-400/20 bg-emerald-500/14 text-emerald-100",
  AUTO_APPROVE_APPROVER_POLICY: "border border-emerald-400/20 bg-emerald-500/14 text-emerald-100",
  AUTO_APPROVE_EDITOR_POLICY: "border border-emerald-400/20 bg-emerald-500/14 text-emerald-100",
  AUTO_APPROVE_NO_REVIEW_POLICY: "border border-emerald-400/20 bg-emerald-500/14 text-emerald-100",
  PERMANENT_DELETE: "border border-red-400/20 bg-red-500/14 text-red-100",
  file_uploaded: "border border-sky-400/20 bg-sky-500/14 text-sky-100",
  folder_created: "border border-orange-400/20 bg-orange-500/14 text-orange-100",
  entity_moved: "border border-violet-400/20 bg-violet-500/14 text-violet-100",
  entity_renamed: "border border-slate-400/20 bg-slate-500/14 text-slate-100",
  entity_deleted: "border border-rose-400/20 bg-rose-500/14 text-rose-100",
  entity_restored: "border border-emerald-400/20 bg-emerald-500/14 text-emerald-100",
  entity_permanently_deleted: "border border-red-400/20 bg-red-500/14 text-red-100",
  team_space_created: "border border-orange-400/20 bg-orange-500/14 text-orange-100",
  team_space_deleted: "border border-amber-400/20 bg-amber-500/14 text-amber-100",
  approval_requested: "border border-amber-400/20 bg-amber-500/14 text-amber-100",
  approval_approved: "border border-emerald-400/20 bg-emerald-500/14 text-emerald-100",
  approval_rejected: "border border-rose-400/20 bg-rose-500/14 text-rose-100",
  file_downloaded: "border border-white/10 bg-white/6 text-white",
};

const approvalClasses: Record<string, string> = {
  approved: "border border-emerald-400/20 bg-emerald-500/14 text-emerald-100",
  pending: "border border-amber-400/20 bg-amber-500/14 text-amber-100",
  rejected: "border border-rose-400/20 bg-rose-500/14 text-rose-100",
};

const entityTypeClasses: Record<string, string> = {
  folder: "border border-white/10 bg-white/6 text-white",
  file: "border border-sky-400/20 bg-sky-500/14 text-sky-100",
};

const roomRoleClasses: Record<string, string> = {
  admin: "border border-orange-400/20 bg-orange-500/14 text-orange-100",
  owner: "border border-orange-400/20 bg-orange-500/14 text-orange-100",
  editor: "border border-sky-400/20 bg-sky-500/14 text-sky-100",
  approver: "border border-emerald-400/20 bg-emerald-500/14 text-emerald-100",
  viewer: "border border-slate-400/20 bg-slate-500/14 text-slate-100",
};

const tzSuffixPattern = /(z|[+-]\d{2}:\d{2})$/i;

export function formatBytes(bytes: number): string {
  if (bytes === 0) return "0 B";

  const kiloByte = 1024;
  const sizes = ["B", "KB", "MB", "GB", "TB"];
  const index = Math.floor(Math.log(bytes) / Math.log(kiloByte));

  return `${parseFloat((bytes / Math.pow(kiloByte, index)).toFixed(2))} ${sizes[index]}`;
}

export function formatDateTime(value?: string | null): string {
  const parsedDate = parseApiDate(value);
  if (!parsedDate) {
    return "Not available";
  }

  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(parsedDate);
}

export function formatRelativeTime(value?: string | null): string {
  const parsedDate = parseApiDate(value);
  if (!parsedDate) {
    return "No timestamp";
  }

  const diffInMinutes = Math.round((parsedDate.getTime() - Date.now()) / 60000);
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

export function parseApiDate(value?: string | null): Date | null {
  if (!value) {
    return null;
  }

  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }

  const normalized = trimmed.includes("T") ? trimmed : trimmed.replace(" ", "T");
  const withTimezone = tzSuffixPattern.test(normalized) ? normalized : `${normalized}Z`;
  const parsedDate = new Date(withTimezone);

  return Number.isNaN(parsedDate.getTime()) ? null : parsedDate;
}

export function formatPlanLabel(plan: Plan): string {
  return planLabels[plan] ?? plan.replaceAll("_", " ");
}

export function getPlanBadgeClassName(plan: Plan): string {
  return planClasses[plan] ?? "border border-white/10 bg-white/6 text-white";
}

export function formatAuditAction(action: AuditLog["action"]): string {
  return action.replaceAll("_", " ").toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function getAuditActionClassName(action: AuditLog["action"]): string {
  return actionClasses[action] ?? "border border-white/10 bg-white/6 text-white";
}

export function formatApprovalStatus(status?: ApprovalStatus | null): string {
  if (!status) {
    return "Not required";
  }

  return status.charAt(0).toUpperCase() + status.slice(1);
}

export function getApprovalBadgeClassName(status?: ApprovalStatus | null): string {
  if (!status) {
    return "border border-white/10 bg-white/6 text-slate-300";
  }

  return approvalClasses[status] ?? "border border-white/10 bg-white/6 text-white";
}

export function formatEntityType(type: EntityType): string {
  return type.charAt(0).toUpperCase() + type.slice(1);
}

export function getEntityTypeBadgeClassName(type: EntityType): string {
  return entityTypeClasses[type] ?? "border border-white/10 bg-white/6 text-white";
}

export function formatRoomRole(role?: RoomRole | null): string {
  if (!role) {
    return "Not assigned";
  }

  return role.charAt(0).toUpperCase() + role.slice(1);
}

export function getRoomRoleBadgeClassName(role?: RoomRole | null): string {
  if (!role) {
    return "border border-white/10 bg-white/6 text-slate-300";
  }

  return roomRoleClasses[role] ?? "border border-white/10 bg-white/6 text-white";
}

export function formatPath(path: BreadcrumbItem[] = []): string {
  if (path.length === 0) {
    return "My Storage";
  }

  return path.map((segment) => segment.name).join(" / ");
}

export function shortenId(value?: string | null, length = 8): string {
  if (!value) {
    return "Not exposed";
  }

  return value.length <= length ? value : `${value.slice(0, length)}...`;
}
