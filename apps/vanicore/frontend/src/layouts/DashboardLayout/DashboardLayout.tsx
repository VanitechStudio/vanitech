import type { ReactNode } from "react";
import { useLocation } from "react-router-dom";

import Sidebar from "../../components/common/Sidebar";
import {
  SIDEBAR_COMPACT_WIDTH,
  SIDEBAR_EXPANDED_WIDTH,
} from "../../constants/layout";
import Topbar from "../../components/common/Topbar";
import { getContainerMaxWidth } from "../../components/ui/Container";
import { useUiPreferences } from "../../hooks/useUiPreferences";

const pageTitles: Record<string, string> = {
  "/dashboard": "Dashboard",
  "/monitoring": "Monitoring",
  "/command": "Command Center",
  "/products": "Products",
  "/tenants": "Tenants",
  "/api-keys": "API Keys",
  "/connectors": "Connectors",
  "/orchestration": "Orchestration",
  "/audit": "Audit Logs",
  "/settings": "Settings",
};

interface DashboardLayoutProps {
  children: ReactNode;
}

function resolvePageTitle(pathname: string) {
  return pageTitles[pathname] ?? "Control Plane";
}

export default function DashboardLayout({ children }: DashboardLayoutProps) {
  const location = useLocation();
  const { preferences } = useUiPreferences();
  const sidebarOffset =
    preferences.sidebarMode === "compact"
      ? SIDEBAR_COMPACT_WIDTH
      : SIDEBAR_EXPANDED_WIDTH;

  return (
    <div className="min-h-screen bg-[color:var(--color-bg-main)] text-[color:var(--color-text-primary)]">
      <Sidebar />

      <div
        className="flex min-h-screen flex-col transition-[margin-left] duration-200"
        style={{ marginLeft: sidebarOffset }}
      >
        <Topbar title={resolvePageTitle(location.pathname)} />
        <main className="flex-1 bg-[color:var(--color-bg-main)]">
          <div className="mx-auto w-full" style={{ maxWidth: getContainerMaxWidth("ultra") }}>
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
