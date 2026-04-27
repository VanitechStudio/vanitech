import type { LucideIcon } from "lucide-react";
import { FolderKanban, HardDrive, History, House, Layers3, Trash2, UsersRound } from "lucide-react";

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
        description: "Your files, folders, and uploads.",
        href: "/dashboard/storage",
        icon: FolderKanban,
        label: "My Files",
      },
      {
        description: "Shared files and folders from your teams.",
        href: "/dashboard/shared",
        icon: Layers3,
        label: "Shared",
      },
      {
        description: "Team spaces, members, and collaboration.",
        href: "/dashboard/rooms",
        icon: UsersRound,
        label: "Teams",
      },
      {
        description: "Your latest activity across files and teams.",
        href: "/dashboard/activity",
        icon: History,
        label: "Activity",
      },
      {
        description: "Restore or permanently delete items.",
        href: "/dashboard/trash",
        icon: Trash2,
        label: "Trash",
      },
      {
        description: "Plan and storage quota details.",
        href: "/dashboard/plan",
        icon: HardDrive,
        label: "Storage / Plan",
      },
    ],
    label: "Main",
  },
];

export const dashboardNavItems: NavItem[] = dashboardNavSections.flatMap((section) => section.items);

const routeMeta: Record<string, RouteMeta> = {
  "/dashboard": {
    description: "Welcome to Vanium. Jump into files, teams, and shared work.",
    label: "Home",
  },
  "/dashboard/activity": {
    description: "Recent actions from your files and teams.",
    label: "Activity",
  },
  "/dashboard/plan": {
    description: "Your plan, quota, and storage usage.",
    label: "Storage / Plan",
  },
  "/dashboard/rooms": {
    description: "Open team spaces, pin favorites, and collaborate.",
    label: "Teams",
  },
  "/dashboard/settings": {
    description: "Profile, preferences, and account details.",
    label: "Settings",
  },
  "/dashboard/shared": {
    description: "Shared files and folders from teams you can access.",
    label: "Shared",
  },
  "/dashboard/storage": {
    description: "Browse and manage your files.",
    label: "My Files",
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
