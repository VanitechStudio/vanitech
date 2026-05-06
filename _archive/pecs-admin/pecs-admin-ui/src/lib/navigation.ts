import type { LucideIcon } from "lucide-react";
import {
  ActivitySquare,
  BadgeCheck,
  FolderTree,
  HeartPulse,
  LayoutDashboard,
  ScrollText,
  Settings2,
  Trash2,
  UsersRound,
  Waypoints,
  Building2,
} from "lucide-react";

export interface NavItem {
  description: string;
  href: string;
  icon: LucideIcon;
  label: string;
}

export interface NavSection {
  items: NavItem[];
  label: string;
}

interface RouteMeta {
  description: string;
  label: string;
}

const tenantDetailMeta: RouteMeta = {
  description:
    "Tenant-level operational context, quota, usage, owner/workspace linkage, and scoped activity.",
  label: "Tenant Detail",
};

export const dashboardNavSections: NavSection[] = [
  {
    items: [
      {
        description: "Global PECS operational posture across tenants, usage, and lifecycle events.",
        href: "/dashboard",
        icon: LayoutDashboard,
        label: "Dashboard",
      },
    ],
    label: "Overview",
  },
  {
    items: [
      {
        description: "Search and filter provisioned tenants with plan, status, quota, and usage context.",
        href: "/dashboard/tenants",
        icon: Building2,
        label: "Tenants",
      },
      {
        description: "Tenant-level deep dive across users, workspace, audit activity, and storage snapshot.",
        href: "/dashboard/tenants/detail",
        icon: ActivitySquare,
        label: "Tenant Detail",
      },
    ],
    label: "Tenants",
  },
  {
    items: [
      {
        description: "User directory with tenant-aware filtering, lifecycle state, and plan operations.",
        href: "/dashboard/users",
        icon: UsersRound,
        label: "Users",
      },
      {
        description: "Room operations and collaboration controls for PECS team spaces.",
        href: "/dashboard/rooms",
        icon: Waypoints,
        label: "Team Spaces",
      },
      {
        description: "Tenant-scoped storage metrics and upload visibility with operational fallbacks.",
        href: "/dashboard/storage",
        icon: FolderTree,
        label: "Storage",
      },
      {
        description: "Approval queue management for pending entities and review decisions.",
        href: "/dashboard/approvals",
        icon: BadgeCheck,
        label: "Approvals",
      },
      {
        description: "Deleted entities with restore and permanent-delete controls.",
        href: "/dashboard/trash",
        icon: Trash2,
        label: "Trash",
      },
      {
        description: "Recent activity stream with tenant-aware audit context where available.",
        href: "/dashboard/audit",
        icon: ScrollText,
        label: "Audit Logs",
      },
    ],
    label: "Operations",
  },
  {
    items: [
      {
        description:
          "Readiness and integration posture for backend, storage/database checks, and internal provisioning signals.",
        href: "/dashboard/health",
        icon: HeartPulse,
        label: "Health",
      },
      {
        description: "Environment and connection configuration context for this admin workspace.",
        href: "/dashboard/settings",
        icon: Settings2,
        label: "Settings",
      },
    ],
    label: "System",
  },
];

export const dashboardNavItems: NavItem[] = dashboardNavSections.flatMap((section) => section.items);

const routeMeta: Record<string, RouteMeta> = {
  "/dashboard": {
    description:
      "High-level PECS Operator Console with live tenant, usage, and backend readiness signals.",
    label: "Dashboard",
  },
  "/dashboard/approvals": {
    description: "Review pending entities and execute approval decisions from the live backend queue.",
    label: "Approvals",
  },
  "/dashboard/audit": {
    description: "Operational audit stream across uploads, lifecycle actions, and storage changes.",
    label: "Audit Logs",
  },
  "/dashboard/health": {
    description: "System readiness and VaniCore integration health without exposing secret material.",
    label: "Health",
  },
  "/dashboard/rooms": {
    description: "Manage PECS team spaces, memberships, and room-scoped collaboration activity.",
    label: "Team Spaces",
  },
  "/dashboard/settings": {
    description: "Environment-level settings and connection metadata for the admin workspace.",
    label: "Settings",
  },
  "/dashboard/storage": {
    description: "Tenant-aware storage snapshot with usage, quotas, and recent upload visibility.",
    label: "Storage",
  },
  "/dashboard/tenants": {
    description: "Catalog of provisioned tenants with status, plan, quota, and usage context.",
    label: "Tenants",
  },
  "/dashboard/tenants/detail": tenantDetailMeta,
  "/dashboard/trash": {
    description: "Recover or permanently delete trashed entities with full operational context.",
    label: "Trash",
  },
  "/dashboard/users": {
    description: "Tenant-aware user operations across plan, account type, role, and lifecycle state.",
    label: "Users",
  },
};

export function getRouteMeta(pathname: string): RouteMeta {
  if (pathname.startsWith("/dashboard/tenants/") && pathname !== "/dashboard/tenants/detail") {
    return tenantDetailMeta;
  }

  return routeMeta[pathname] ?? routeMeta["/dashboard"];
}

export function getBreadcrumbs(pathname: string) {
  const parts = pathname.split("/").filter(Boolean);

  if (parts.length === 0) {
    return [];
  }

  return parts.map((segment, index) => {
    const href = `/${parts.slice(0, index + 1).join("/")}`;
    const meta = routeMeta[href];

    if (parts[0] === "dashboard" && parts[1] === "tenants" && index === 2 && segment !== "detail") {
      return {
        href,
        label: "Tenant Detail",
      };
    }

    return {
      href,
      label:
        meta?.label ??
        segment
          .split("-")
          .map((piece) => piece.charAt(0).toUpperCase() + piece.slice(1))
          .join(" "),
    };
  });
}

export function isActivePath(pathname: string, href: string) {
  if (href === "/dashboard") {
    return pathname === href;
  }

  if (href === "/dashboard/tenants") {
    return pathname === href;
  }

  if (href === "/dashboard/tenants/detail") {
    return pathname.startsWith("/dashboard/tenants/") && pathname !== "/dashboard/tenants";
  }

  return pathname === href || pathname.startsWith(`${href}/`);
}
