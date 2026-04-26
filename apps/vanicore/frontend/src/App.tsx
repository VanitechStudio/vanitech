import type { ReactElement, ReactNode } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { Toaster } from "sonner";

import { isAuthenticated } from "./lib/auth";
import { useUiPreferences, UiPreferencesProvider } from "./hooks/useUiPreferences";
import DashboardLayout from "./layouts/DashboardLayout/DashboardLayout";
import LoginPage from "./pages/auth/LoginPage";
import DashboardPage from "./pages/dashboard/DashboardPage";
import ProductsPage from "./pages/products/ProductsPage";
import TenantsPage from "./pages/tenants/TenantsPage";
import ApiKeysPage from "./pages/api-keys/ApiKeysPage";
import AuditLogsPage from "./pages/audit/AuditLogsPage";
import ConnectorsPage from "./pages/connectors/ConnectorsPage";
import MonitoringPage from "./pages/monitoring/MonitoringPage";
import CommandPage from "./pages/command/CommandPage";
import OrchestrationPage from "./pages/orchestration/OrchestrationPage";
import SettingsPage from "./pages/settings/SettingsPage";

function ProtectedRoute({ children }: { children: ReactNode }) {
  if (!isAuthenticated()) {
    return <Navigate to="/login" replace />;
  }

  return children;
}

function PublicOnlyRoute({ children }: { children: ReactNode }) {
  if (isAuthenticated()) {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
}

function withDashboardLayout(page: ReactElement) {
  return (
    <ProtectedRoute>
      <DashboardLayout>{page}</DashboardLayout>
    </ProtectedRoute>
  );
}

function AppShell() {
  const { preferences } = useUiPreferences();

  return (
    <>
      <BrowserRouter>
        <Routes>
          <Route
            path="/"
            element={
              <Navigate
                to={isAuthenticated() ? "/dashboard" : "/login"}
                replace
              />
            }
          />
          <Route
            path="/login"
            element={
              <PublicOnlyRoute>
                <LoginPage />
              </PublicOnlyRoute>
            }
          />
          <Route
            path="/dashboard"
            element={withDashboardLayout(<DashboardPage />)}
          />
          <Route
            path="/monitoring"
            element={withDashboardLayout(<MonitoringPage />)}
          />
          <Route
            path="/command"
            element={withDashboardLayout(<CommandPage />)}
          />
          <Route
            path="/products"
            element={withDashboardLayout(<ProductsPage />)}
          />
          <Route path="/tenants" element={withDashboardLayout(<TenantsPage />)} />
          <Route
            path="/api-keys"
            element={withDashboardLayout(<ApiKeysPage />)}
          />
          <Route path="/audit" element={withDashboardLayout(<AuditLogsPage />)} />
          <Route
            path="/connectors"
            element={withDashboardLayout(<ConnectorsPage />)}
          />
          <Route
            path="/orchestration"
            element={withDashboardLayout(<OrchestrationPage />)}
          />
          <Route
            path="/settings"
            element={withDashboardLayout(<SettingsPage />)}
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>

      <Toaster
        richColors
        position="top-right"
        theme={preferences.theme}
        closeButton
      />
    </>
  );
}

export default function App() {
  return (
    <UiPreferencesProvider>
      <AppShell />
    </UiPreferencesProvider>
  );
}
