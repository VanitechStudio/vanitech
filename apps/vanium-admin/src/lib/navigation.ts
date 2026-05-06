import type { LucideIcon } from "lucide-react";
import {
  Activity,
  Database,
  FolderKanban,
  Gauge,
  House,
  ImageIcon,
  Link2,
  ScrollText,
  Settings2,
  ShieldCheck,
  UsersRound,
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

export const adminNavSections: NavSection[] = [
  {
    label: "Main",
    items: [
      {
        href: "/dashboard",
        icon: House,
        label: "Overview",
        description: "Snapshot of users, storage, workspaces, and health.",
      },
      {
        href: "/dashboard/users",
        icon: UsersRound,
        label: "Users",
        description: "Manage account access and user status.",
      },
      {
        href: "/dashboard/storage",
        icon: Database,
        label: "Storage",
        description: "Monitor usage and storage health.",
      },
      {
        href: "/dashboard/workspaces",
        icon: FolderKanban,
        label: "Workspaces",
        description: "Review team workspace visibility and status.",
      },
    ],
  },
  {
    label: "Governance",
    items: [
      {
        href: "/dashboard/activity",
        icon: Activity,
        label: "Activity",
        description: "Track recent admin-relevant activity.",
      },
      {
        href: "/dashboard/invites",
        icon: Link2,
        label: "Invites",
        description: "Create and manage closed beta invite links.",
      },
      {
        href: "/dashboard/landing",
        icon: ImageIcon,
        label: "Landing Assets",
        description: "Manage public landing preview assets.",
      },
      {
        href: "/dashboard/audit",
        icon: ScrollText,
        label: "Audit Logs",
        description: "Review administrative audit events.",
      },
    ],
  },
  {
    label: "System",
    items: [
      {
        href: "/dashboard/system",
        icon: ShieldCheck,
        label: "System Health",
        description: "View API and service readiness.",
      },
      {
        href: "/dashboard/settings",
        icon: Settings2,
        label: "Settings",
        description: "Theme and admin panel preferences.",
      },
    ],
  },
];

export const adminNavItems = adminNavSections.flatMap((section) => section.items);

const routeMeta: Record<string, RouteMeta> = {
  "/dashboard": {
    label: "Overview",
    description: "Monitor Vanium operations at a glance.",
  },
  "/dashboard/users": {
    label: "Users",
    description: "Search and manage user access across Vanium.",
  },
  "/dashboard/storage": {
    label: "Storage",
    description: "Track usage, top consumers, and storage readiness.",
  },
  "/dashboard/workspaces": {
    label: "Workspaces",
    description: "Review workspace ownership, membership, and status.",
  },
  "/dashboard/activity": {
    label: "Activity",
    description: "Review recent operational activity.",
  },
  "/dashboard/invites": {
    label: "Invites",
    description: "Create, monitor, and revoke closed beta invite links.",
  },
  "/dashboard/landing": {
    label: "Landing Assets",
    description: "Manage public landing visuals shown to anonymous visitors.",
  },
  "/dashboard/audit": {
    label: "Audit Logs",
    description: "Search audit history for governance and traceability.",
  },
  "/dashboard/system": {
    label: "System Health",
    description: "Check API connection and platform readiness.",
  },
  "/dashboard/settings": {
    label: "Settings",
    description: "Customize theme and panel preferences.",
  },
};

export function getRouteMeta(pathname: string): RouteMeta {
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

  return pathname === href || pathname.startsWith(`${href}/`);
}

export function getStatusTone(status: "online" | "limited" | "offline") {
  if (status === "online") {
    return "emerald";
  }

  if (status === "limited") {
    return "amber";
  }

  return "slate";
}

export const STATUS_ICON = Gauge;
