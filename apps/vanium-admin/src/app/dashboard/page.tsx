"use client";

import { Activity, Database, FolderKanban, ShieldCheck, UsersRound } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";

import { MetricCard } from "@/components/cards/metric-card";
import { PageHeader } from "@/components/layout/page-header";
import { SectionCard } from "@/components/layout/section-card";
import { EmptyState, ErrorState, LoadingPanel } from "@/components/state/feedback-state";
import { Badge } from "@/components/ui/badge";
import { clearAuthToken, getLoginRedirectForAuthStatus } from "@/lib/auth";
import { formatBytes, formatRelativeTime } from "@/lib/format";
import {
  getFriendlyAuthError,
  getAdminSummary,
  isAuthApiError,
  getStorageOverview,
  getSystemReadiness,
  listActivity,
  listUsers,
  listWorkspaces,
} from "@/services/api-client";

export default function DashboardPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [users, setUsers] = useState(0);
  const [activeUsers, setActiveUsers] = useState(0);
  const [workspaces, setWorkspaces] = useState(0);
  const [activity, setActivity] = useState<Awaited<ReturnType<typeof listActivity>>>([]);
  const [storageUsedBytes, setStorageUsedBytes] = useState<number>(0);
  const [storageQuotaBytes, setStorageQuotaBytes] = useState<number>(0);
  const [systemReady, setSystemReady] = useState<"online" | "limited" | "offline">("limited");
  const [dataNotice, setDataNotice] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);

  useEffect(() => {
    let mounted = true;

    async function loadDashboard() {
      setLoading(true);
      setLoadError(null);
      try {
        const [usersResponse, workspaceResponse, activityResponse, storageOverview, readiness, summary] = await Promise.all([
          listUsers(),
          listWorkspaces(),
          listActivity(),
          getStorageOverview(),
          getSystemReadiness(),
          getAdminSummary(),
        ]);

        if (!mounted) {
          return;
        }

        const totalUsers = usersResponse?.length ?? summary?.users_count ?? 0;
        const totalActiveUsers = usersResponse
          ? usersResponse.filter((user) => `${user.status ?? ""}`.toLowerCase() === "active").length
          : 0;
        const totalWorkspaces = workspaceResponse?.length ?? summary?.rooms_count ?? 0;

        setUsers(totalUsers);
        setActiveUsers(totalActiveUsers);
        setWorkspaces(totalWorkspaces);
        setActivity(activityResponse ?? []);

        const usedFromSummary = summary?.storage_used_bytes ?? 0;
        const quotaFromSummary = summary?.storage_quota_bytes ?? 0;
        setStorageUsedBytes(storageOverview?.used_bytes ?? usedFromSummary);
        setStorageQuotaBytes(storageOverview?.total_bytes ?? quotaFromSummary);

        const endpointsMissing = [
          usersResponse === null,
          workspaceResponse === null,
          activityResponse === null,
          storageOverview === null,
          summary === null,
        ].some(Boolean);
        setDataNotice(
          endpointsMissing
            ? "Some dashboard modules are not available yet. Available sections are shown below."
            : null,
        );

        if (!readiness.live && !readiness.ready) {
          setSystemReady("offline");
        } else if (readiness.ready?.status === "ready") {
          setSystemReady("online");
        } else {
          setSystemReady("limited");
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

    void loadDashboard();
    return () => {
      mounted = false;
    };
  }, [reloadNonce, router]);

  const systemBadgeLabel = useMemo(() => {
    if (systemReady === "online") {
      return "System online";
    }
    if (systemReady === "offline") {
      return "System offline";
    }
    return "System limited";
  }, [systemReady]);

  if (loading) {
    return <LoadingPanel description="Loading current admin metrics and activity." title="Preparing dashboard" />;
  }

  if (loadError) {
    return (
      <ErrorState
        actionLabel="Try again"
        description={loadError}
        onAction={() => {
          setReloadNonce((value) => value + 1);
        }}
        title="Unable to load dashboard"
      />
    );
  }

  return (
    <>
      <PageHeader
        badges={[
          { label: "Operations overview", tone: "success" },
          { label: systemBadgeLabel, tone: systemReady === "online" ? "success" : "warning" },
        ]}
        description="Keep track of users, storage, workspaces, and service readiness from one admin workspace."
        meta={[
          { label: "Total users", value: String(users) },
          { label: "Workspaces", value: String(workspaces) },
          { label: "Storage used", value: formatBytes(storageUsedBytes) },
        ]}
        title="Admin Overview"
      />

      <div className="space-y-8">
        {dataNotice ? (
          <div className="rounded-xl border border-amber-400/24 bg-amber-500/12 px-4 py-3 text-sm text-amber-900 dark:text-amber-100">
            {dataNotice}
          </div>
        ) : null}

        <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-5">
          <MetricCard
            description="All accounts currently available in Vanium."
            icon={UsersRound}
            label="Total users"
            tone="orange"
            value={users}
          />
          <MetricCard
            description="Users with active access right now."
            icon={ShieldCheck}
            label="Active users"
            tone="emerald"
            value={activeUsers}
          />
          <MetricCard
            description="Storage currently tracked by backend usage counters."
            icon={Database}
            label="Storage used"
            tone="sky"
            value={formatBytes(storageUsedBytes)}
          />
          <MetricCard
            description="Team workspaces currently visible in operations."
            icon={FolderKanban}
            label="Workspaces"
            tone="amber"
            value={workspaces}
          />
          <MetricCard
            description="Current platform readiness snapshot."
            icon={Activity}
            label="System status"
            tone={systemReady === "online" ? "emerald" : systemReady === "limited" ? "amber" : "slate"}
            value={systemReady === "online" ? "Online" : systemReady === "limited" ? "Limited" : "Offline"}
          />
        </div>

        <div className="grid gap-6 xl:grid-cols-2">
          <SectionCard
            description="Latest operational events visible in the selected workspace context."
            title="Recent activity"
          >
            {!activity || activity.length === 0 ? (
              <EmptyState
                className="border-none bg-transparent p-0 shadow-none"
                description="No activity records are available yet."
                title="No activity yet"
              />
            ) : (
              <div className="space-y-3">
                {activity.slice(0, 6).map((item) => (
                  <div className="rounded-xl border border-white/10 bg-black/20 p-4" key={item.id}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-[var(--text-main)]">{item.label}</p>
                      <Badge variant="outline">{formatRelativeTime(item.created_at)}</Badge>
                    </div>
                    <p className="mt-1 text-sm text-[var(--text-muted)]">{item.description ?? "No additional details"}</p>
                  </div>
                ))}
              </div>
            )}
          </SectionCard>

          <SectionCard
            description="Quick operational summary for current service posture."
            title="System summary"
          >
            <div className="space-y-3">
              <div className="rounded-xl border border-white/10 bg-black/20 p-4">
                <p className="text-sm font-semibold text-[var(--text-main)]">Storage capacity</p>
                <p className="mt-1 text-sm text-[var(--text-muted)]">
                  {formatBytes(storageUsedBytes)} of {formatBytes(storageQuotaBytes)} used
                </p>
              </div>
              <div className="rounded-xl border border-white/10 bg-black/20 p-4">
                <p className="text-sm font-semibold text-[var(--text-main)]">Workspace coverage</p>
                <p className="mt-1 text-sm text-[var(--text-muted)]">
                  {workspaces} workspaces are currently visible in this panel.
                </p>
              </div>
              <div className="rounded-xl border border-white/10 bg-black/20 p-4">
                <p className="text-sm font-semibold text-[var(--text-main)]">Readiness</p>
                <p className="mt-1 text-sm text-[var(--text-muted)]">
                  {systemReady === "online"
                    ? "All core services are responding normally."
                    : systemReady === "limited"
                      ? "Some services are available with limited responses."
                      : "Core services are not responding right now."}
                </p>
              </div>
            </div>
          </SectionCard>
        </div>
      </div>
    </>
  );
}
