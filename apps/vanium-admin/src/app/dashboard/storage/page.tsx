"use client";

import { Database, Gauge, HardDrive } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";

import { MetricCard } from "@/components/cards/metric-card";
import { PageHeader } from "@/components/layout/page-header";
import { SectionCard } from "@/components/layout/section-card";
import { EmptyState, ErrorState, LoadingPanel } from "@/components/state/feedback-state";
import { AdminDataTable, AdminTableCell, AdminTableHead, AdminTableRow } from "@/components/tables/admin-data-table";
import { Badge } from "@/components/ui/badge";
import { clearAuthToken, getLoginRedirectForAuthStatus } from "@/lib/auth";
import { formatBytes } from "@/lib/format";
import type { StorageInfrastructureResponse, UserListItem, WorkspaceStorageUsage } from "@/lib/types";
import { getFriendlyAuthError, getStorageInfrastructure, getWorkspaceStorageUsage, isAuthApiError, listTopStorageUsers } from "@/services/api-client";

function nodeStatusTone(status: string) {
  const normalized = status.toLowerCase();
  if (normalized === "online") {
    return "success" as const;
  }
  if (normalized === "disabled") {
    return "neutral" as const;
  }
  if (normalized === "offline") {
    return "danger" as const;
  }
  return "warning" as const;
}

function nodeStatusLabel(status: string) {
  const normalized = status.toLowerCase();
  if (!normalized) {
    return "Unknown";
  }
  if (normalized === "disabled") {
    return "Disabled";
  }
  return normalized[0].toUpperCase() + normalized.slice(1);
}

function normalizeUserStorageUsed(user: UserListItem) {
  return user.storage_used_bytes ?? user.storage_used ?? 0;
}

function resolveBackendHealth(storageInfrastructure: StorageInfrastructureResponse | null) {
  if (!storageInfrastructure) {
    return {
      tone: "slate" as const,
      value: "Unavailable",
    };
  }

  const reportedHealth = `${storageInfrastructure.health || storageInfrastructure.status || ""}`.toLowerCase();
  if (reportedHealth === "healthy") {
    return {
      tone: "emerald" as const,
      value: "Healthy",
    };
  }
  if (reportedHealth === "offline") {
    return {
      tone: "amber" as const,
      value: "Offline",
    };
  }
  if (reportedHealth === "limited") {
    return {
      tone: "amber" as const,
      value: "Limited",
    };
  }

  const statuses = storageInfrastructure.nodes.map((node) => `${node.status ?? ""}`.toLowerCase());
  if (statuses.some((status) => status === "offline")) {
    return {
      tone: "amber" as const,
      value: "Limited",
    };
  }

  if (statuses.some((status) => status === "limited")) {
    return {
      tone: "amber" as const,
      value: "Limited",
    };
  }

  if (statuses.some((status) => status === "online")) {
    return {
      tone: "emerald" as const,
      value: "Healthy",
    };
  }

  return {
    tone: "amber" as const,
    value: "Limited",
  };
}

export default function StoragePage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [storageInfrastructure, setStorageInfrastructure] = useState<StorageInfrastructureResponse | null>(null);
  const [workspaceUsage, setWorkspaceUsage] = useState<WorkspaceStorageUsage | null>(null);
  const [topUsers, setTopUsers] = useState<UserListItem[]>([]);
  const [dataNotice, setDataNotice] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);

  useEffect(() => {
    let mounted = true;

    async function loadStorage() {
      setLoading(true);
      setLoadError(null);
      try {
        const [infrastructure, workspaceStorageUsage, users] = await Promise.all([
          getStorageInfrastructure(),
          getWorkspaceStorageUsage(),
          listTopStorageUsers(),
        ]);

        if (!mounted) {
          return;
        }

        setStorageInfrastructure(infrastructure);
        setWorkspaceUsage(workspaceStorageUsage);
        setTopUsers(users ?? []);

        if (!infrastructure) {
          setDataNotice("Storage infrastructure metrics are not available right now.");
        } else if ((infrastructure.notes || []).length > 0) {
          setDataNotice((infrastructure.notes || []).join(" "));
        } else {
          setDataNotice(null);
        }
      } catch (cause) {
        if (!mounted) {
          return;
        }
        if (isAuthApiError(cause)) {
          clearAuthToken();
          router.replace(getLoginRedirectForAuthStatus(cause.status));
          return;
        }
        setLoadError(getFriendlyAuthError(cause));
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    }

    void loadStorage();
    return () => {
      mounted = false;
    };
  }, [reloadNonce, router]);

  const totalCapacityBytes = storageInfrastructure?.total_capacity_bytes ?? 0;
  const usedBytes = storageInfrastructure?.used_bytes ?? 0;
  const availableBytes = storageInfrastructure?.available_bytes ?? 0;
  const usagePercent = useMemo(() => {
    if (!storageInfrastructure) {
      return 0;
    }
    return Math.max(0, Math.min(100, Math.round(storageInfrastructure.usage_percent)));
  }, [storageInfrastructure]);
  const backendHealth = resolveBackendHealth(storageInfrastructure);

  if (loading) {
    return <LoadingPanel description="Loading storage infrastructure metrics and user usage details." title="Preparing storage view" />;
  }

  if (loadError) {
    return (
      <ErrorState
        actionLabel="Try again"
        description={loadError}
        onAction={() => setReloadNonce((value) => value + 1)}
        title="Unable to load storage"
      />
    );
  }

  return (
    <>
      <PageHeader
        badges={[
          { label: "Storage operations", tone: "success" },
          {
            label: backendHealth.value,
            tone: backendHealth.value === "Healthy" ? "success" : "warning",
          },
        ]}
        description="Monitor storage infrastructure capacity and user-level consumption from one page."
        meta={[
          { label: "Infrastructure capacity", value: formatBytes(totalCapacityBytes) },
          { label: "Physical storage used", value: formatBytes(usedBytes) },
          { label: "Available capacity", value: formatBytes(availableBytes) },
          { label: "Usage %", value: `${usagePercent}%` },
        ]}
        title="Storage"
      />

      <div className="space-y-8">
        {dataNotice ? (
          <div className="rounded-xl border border-amber-400/24 bg-amber-500/12 px-4 py-3 text-sm text-amber-900 dark:text-amber-100">
            {dataNotice}
          </div>
        ) : null}

        <div className="grid gap-6 md:grid-cols-3">
          <MetricCard description="Physical storage capacity detected from infrastructure nodes." icon={Database} label="Infrastructure capacity" tone="sky" value={formatBytes(totalCapacityBytes)} />
          <MetricCard description="Physical storage currently consumed across detected nodes." icon={Gauge} label="Physical storage used" tone="orange" value={formatBytes(usedBytes)} />
          <MetricCard description="Infrastructure reachability and node-level capacity visibility." icon={HardDrive} label="Storage backend health" tone={backendHealth.tone} value={backendHealth.value} />
        </div>

        <SectionCard
          description="Infrastructure storage nodes and physical capacity metrics."
          title="Storage nodes"
        >
          {!storageInfrastructure || storageInfrastructure.nodes.length === 0 ? (
            <EmptyState description="No storage node metrics are available yet." title="No storage nodes detected" />
          ) : (
            <AdminDataTable caption={`Showing ${storageInfrastructure.nodes.length} node${storageInfrastructure.nodes.length === 1 ? "" : "s"}`}>
              <thead>
                <tr>
                  <AdminTableHead>Node</AdminTableHead>
                  <AdminTableHead>Role</AdminTableHead>
                  <AdminTableHead>Status</AdminTableHead>
                  <AdminTableHead>Capacity</AdminTableHead>
                  <AdminTableHead>Used</AdminTableHead>
                  <AdminTableHead>Available</AdminTableHead>
                </tr>
              </thead>
              <tbody>
                {storageInfrastructure.nodes.map((node) => (
                  <AdminTableRow key={`${node.name}-${node.role}-${node.path_or_endpoint}`}>
                    <AdminTableCell>
                      <div className="space-y-1">
                        <p className="font-medium text-[var(--text-main)]">{node.name || "Node"}</p>
                        <p className="text-xs text-[var(--text-soft)]">
                          {[node.backend, node.host].filter(Boolean).join(" · ") || "Storage node"}
                        </p>
                        <p className="text-xs text-[var(--text-soft)] break-all">{node.path_or_endpoint || "Not configured"}</p>
                        {node.notes ? <p className="text-xs text-[var(--text-soft)]">{node.notes}</p> : null}
                      </div>
                    </AdminTableCell>
                    <AdminTableCell>{node.role || "storage-node"}</AdminTableCell>
                    <AdminTableCell>
                      <Badge tone={nodeStatusTone(node.status)}>{nodeStatusLabel(node.status)}</Badge>
                    </AdminTableCell>
                    <AdminTableCell>{formatBytes(node.total_bytes ?? 0)}</AdminTableCell>
                    <AdminTableCell>{formatBytes(node.used_bytes ?? 0)}</AdminTableCell>
                    <AdminTableCell>{formatBytes(node.available_bytes ?? 0)}</AdminTableCell>
                  </AdminTableRow>
                ))}
              </tbody>
            </AdminDataTable>
          )}
        </SectionCard>

        <SectionCard
          description="User-level consumption insights from account usage counters."
          title="User storage usage"
        >
          <div className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-white/10 bg-black/20 p-4">
                <p className="text-[0.72rem] font-semibold uppercase tracking-[0.18em] text-[var(--text-soft)]">Workspace files</p>
                <p className="mt-2 text-2xl font-semibold text-[var(--text-strong)]">{workspaceUsage?.file_count ?? 0}</p>
              </div>
              <div className="rounded-xl border border-white/10 bg-black/20 p-4">
                <p className="text-[0.72rem] font-semibold uppercase tracking-[0.18em] text-[var(--text-soft)]">Workspace folders</p>
                <p className="mt-2 text-2xl font-semibold text-[var(--text-strong)]">{workspaceUsage?.folder_count ?? 0}</p>
              </div>
            </div>

            {topUsers.length === 0 ? (
              <EmptyState description="No user storage records are available yet." title="No user usage available" />
            ) : (
              <AdminDataTable caption={`Showing ${topUsers.length} users`}>
                <thead>
                  <tr>
                    <AdminTableHead>User</AdminTableHead>
                    <AdminTableHead>Email</AdminTableHead>
                    <AdminTableHead>Role</AdminTableHead>
                    <AdminTableHead>Storage used</AdminTableHead>
                    <AdminTableHead>Status</AdminTableHead>
                  </tr>
                </thead>
                <tbody>
                  {topUsers.map((user) => (
                    <AdminTableRow key={user.id}>
                      <AdminTableCell className="font-medium">{user.name || "Not available"}</AdminTableCell>
                      <AdminTableCell className="text-[var(--text-muted)] break-all">{user.email}</AdminTableCell>
                      <AdminTableCell>{user.role ?? "user"}</AdminTableCell>
                      <AdminTableCell>{formatBytes(normalizeUserStorageUsed(user))}</AdminTableCell>
                      <AdminTableCell>
                        <Badge tone={`${user.status ?? ""}`.toLowerCase() === "active" ? "success" : "warning"}>
                          {user.status ?? "active"}
                        </Badge>
                      </AdminTableCell>
                    </AdminTableRow>
                  ))}
                </tbody>
              </AdminDataTable>
            )}
          </div>
        </SectionCard>

        <SectionCard
          description="Aggregate infrastructure usage across all detected storage nodes."
          title="Infrastructure summary"
        >
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-white/10 bg-black/20 p-4">
              <p className="text-[0.72rem] font-semibold uppercase tracking-[0.18em] text-[var(--text-soft)]">Infrastructure capacity</p>
              <p className="mt-2 text-2xl font-semibold text-[var(--text-strong)]">{formatBytes(totalCapacityBytes)}</p>
            </div>
            <div className="rounded-xl border border-white/10 bg-black/20 p-4">
              <p className="text-[0.72rem] font-semibold uppercase tracking-[0.18em] text-[var(--text-soft)]">Physical storage used</p>
              <p className="mt-2 text-2xl font-semibold text-[var(--text-strong)]">{formatBytes(usedBytes)}</p>
            </div>
            <div className="rounded-xl border border-white/10 bg-black/20 p-4">
              <p className="text-[0.72rem] font-semibold uppercase tracking-[0.18em] text-[var(--text-soft)]">Available capacity</p>
              <p className="mt-2 text-2xl font-semibold text-[var(--text-strong)]">{formatBytes(availableBytes)}</p>
            </div>
          </div>
        </SectionCard>
      </div>
    </>
  );
}
