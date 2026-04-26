import type { LucideIcon } from "lucide-react";
import { FolderKanban, History, House, Layers3, Settings2, Trash2, Waypoints } from "lucide-react";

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

export const dashboardNavSections: NavSection[] = [
  {
    items: [
      {
        description: "Your workspace home with quick actions and recents.",
        href: "/dashboard",
        icon: House,
        label: "Home",
      },
    ],
    label: "Home",
  },
  {
    items: [
      {
        description: "Your files, folders, and uploads.",
        href: "/dashboard/storage",
        icon: FolderKanban,
        label: "My Storage",
      },
      {
        description: "Shared work from your team memberships.",
        href: "/dashboard/shared",
        icon: Layers3,
        label: "Shared With Me",
      },
      {
        description: "Team spaces, members, and collaboration.",
        href: "/dashboard/rooms",
        icon: Waypoints,
        label: "Team Spaces",
      },
    ],
    label: "Workspaces",
  },
  {
    items: [
      {
        description: "Your recent workspace activity.",
        href: "/dashboard/activity",
        icon: History,
        label: "Recent Activity",
      },
      {
        description: "Restore or permanently delete items.",
        href: "/dashboard/trash",
        icon: Trash2,
        label: "Trash",
      },
    ],
    label: "Operations",
  },
  {
    items: [
      {
        description: "Profile and workspace preferences.",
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
    description: "Workspace home with quick actions and recent work.",
    label: "Home",
  },
  "/dashboard/activity": {
    description: "Recent actions from your workspace.",
    label: "Recent Activity",
  },
  "/dashboard/rooms": {
    description: "Browse team spaces, pin spaces, and open details.",
    label: "Team Spaces",
  },
  "/dashboard/settings": {
    description: "Profile, preferences, and workspace details.",
    label: "Settings",
  },
  "/dashboard/shared": {
    description: "Room-based shared workspaces.",
    label: "Shared With Me",
  },
  "/dashboard/storage": {
    description: "Storage root, folders, and uploads.",
    label: "My Storage",
  },
  "/dashboard/trash": {
    description: "Restore or permanently delete trashed items.",
    label: "Trash",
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
