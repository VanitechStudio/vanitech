import {
  Activity,
  Boxes,
  FileText,
  KeyRound,
  LayoutDashboard,
  Plug,
  TerminalSquare,
  Settings,
  Users,
  Workflow,
  type LucideIcon,
} from "lucide-react";
import { NavLink } from "react-router-dom";

import {
  SIDEBAR_COMPACT_WIDTH,
  SIDEBAR_EXPANDED_WIDTH,
} from "../../constants/layout";
import { useUiPreferences } from "../../hooks/useUiPreferences";

interface SidebarItem {
  label: string;
  to: string;
  icon: LucideIcon;
}

const menuItems: SidebarItem[] = [
  { label: "Dashboard", to: "/dashboard", icon: LayoutDashboard },
  { label: "Monitoring", to: "/monitoring", icon: Activity },
  { label: "Command Center", to: "/command", icon: TerminalSquare },
  { label: "Products", to: "/products", icon: Boxes },
  { label: "Tenants", to: "/tenants", icon: Users },
  { label: "API Keys", to: "/api-keys", icon: KeyRound },
  { label: "Connectors", to: "/connectors", icon: Plug },
  { label: "Orchestration", to: "/orchestration", icon: Workflow },
  { label: "Audit Logs", to: "/audit", icon: FileText },
  { label: "Settings", to: "/settings", icon: Settings },
];

export default function Sidebar() {
  const { preferences } = useUiPreferences();
  const isCompact = preferences.sidebarMode === "compact";

  return (
    <aside
      className="fixed inset-y-0 left-0 z-40 border-r border-[color:var(--color-border)] bg-[color:var(--color-bg-sidebar)] px-3 py-4 transition-[width] duration-200"
      style={{
        width: isCompact ? SIDEBAR_COMPACT_WIDTH : SIDEBAR_EXPANDED_WIDTH,
      }}
    >
      <div className="border-b border-[color:var(--color-border)] pb-5">
        {isCompact ? (
          <div className="flex justify-center">
            <img
              src="/assets/vanicore-icon.png"
              alt="VaniCore"
              className="h-9 w-9 rounded-lg"
            />
          </div>
        ) : (
          <>
            <img
              src="/assets/vanicore-logo-horizontal.png"
              alt="VaniCore"
              className="h-10 w-auto"
            />
            <p className="mt-3 text-xs uppercase tracking-[0.2em] text-[color:var(--color-text-secondary)]">
              Control Plane
            </p>
          </>
        )}
      </div>

      <nav className="mt-4 flex flex-col gap-[var(--sidebar-item-gap)]">
        {menuItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            title={isCompact ? item.label : undefined}
            className={({ isActive }) =>
              [
                "group flex items-center rounded-xl text-sm font-medium transition-colors",
                isCompact
                  ? "justify-center py-[var(--sidebar-item-padding-y)]"
                  : "gap-3 px-[var(--sidebar-item-padding-x)] py-[var(--sidebar-item-padding-y)]",
                isActive
                  ? "bg-[color:var(--accent)] text-white"
                  : "text-[color:var(--color-text-secondary)] hover:bg-[color:var(--color-bg-hover)] hover:text-[color:var(--color-text-primary)]",
              ].join(" ")
            }
          >
            {({ isActive }) => {
              const Icon = item.icon;

              return (
                <>
                  <span
                    className={[
                      "inline-flex items-center justify-center rounded-lg",
                      "h-[var(--sidebar-icon-size)] w-[var(--sidebar-icon-size)]",
                      isActive
                        ? "bg-white/20 text-white"
                        : "bg-[color:var(--color-bg-hover)] text-[color:var(--color-text-secondary)] group-hover:text-[color:var(--color-text-primary)]",
                    ].join(" ")}
                  >
                    <Icon className="h-[18px] w-[18px]" strokeWidth={2.15} />
                  </span>

                  {!isCompact ? <span>{item.label}</span> : null}
                </>
              );
            }}
          </NavLink>
        ))}
      </nav>
    </aside>
  );
}
