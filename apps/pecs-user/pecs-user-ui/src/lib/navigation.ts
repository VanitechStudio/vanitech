import type { LucideIcon } from "lucide-react";
import { Clock3, FolderKanban, House, Layers3, Settings2, Trash2, UsersRound } from "lucide-react";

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
        description: "Your Vanium home with quick actions and recents.",
        href: "/dashboard",
        icon: House,
        label: "Home",
      },
      {
        description: "Browse files and folders in My Storage.",
        href: "/dashboard/storage",
        icon: FolderKanban,
        label: "My Storage",
      },
    ],
    label: "Main",
  },
  {
    items: [
      {
        description: "Team workspaces for collaboration and shared files.",
        href: "/dashboard/rooms",
        icon: UsersRound,
        label: "Team Workspaces",
      },
      {
        description: "Files and folders that others shared with you.",
        href: "/dashboard/shared",
        icon: Layers3,
        label: "Shared with me",
      },
    ],
    label: "Work",
  },
  {
    items: [
      {
        description: "Recently opened and recently edited files.",
        href: "/dashboard/recent",
        icon: Clock3,
        label: "Recent",
      },
      {
        description: "Restore or permanently remove deleted files.",
        href: "/dashboard/trash",
        icon: Trash2,
        label: "Trash",
      },
    ],
    label: "History",
  },
  {
    items: [
      {
        description: "Profile, preferences, and account options.",
        href: "/dashboard/settings",
        icon: Settings2,
        label: "Settings",
      },
    ],
    label: "Account",
  },
];

export const dashboardNavItems: NavItem[] = dashboardNavSections.flatMap((section) => section.items);

const routeMeta: Record<string, RouteMeta> = {
  "/dashboard": {
    description: "Welcome to Vanium. Jump into files, teams, and shared work.",
    label: "Home",
  },
  "/dashboard/activity": {
    description: "Recent actions from your files and team workspaces.",
    label: "Activity",
  },
  "/dashboard/recent": {
    description: "Quick access to the files and actions you opened recently.",
    label: "Recent",
  },
  "/dashboard/plan": {
    description: "Your plan, quota, and storage usage.",
    label: "Storage Plan",
  },
  "/dashboard/rooms": {
    description: "Open team workspaces, pin favorites, and collaborate.",
    label: "Team Workspaces",
  },
  "/dashboard/settings": {
    description: "Profile, preferences, and account details.",
    label: "Settings",
  },
  "/dashboard/shared": {
    description: "Shared files and folders from teams you can access.",
    label: "Shared with me",
  },
  "/dashboard/storage": {
    description: "Browse and manage your files.",
    label: "My Storage",
  },
  "/dashboard/trash": {
    description: "Restore or permanently remove deleted files.",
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
