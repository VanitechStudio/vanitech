"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  BadgeCheck,
  Building2,
  HardDrive,
  RefreshCw,
  Server,
  ShieldCheck,
  UsersRound,
} from "lucide-react";

import { PageHeader } from "@/components/layout/page-header";
import { StatCard } from "@/components/layout/stat-card";
import { EmptyState, ErrorState, MetricsSkeleton } from "@/components/state/feedback-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { getAdminAudit, getAdminSummary, getAdminTenants, getHealthStatus } from "@/lib/api";
import {
  formatAuditAction,
  formatBytes,
  formatDateTime,
  formatPlanLabel,
  formatRelativeTime,
  formatTenantStatus,
  getAuditActionClassName,
  getPlanBadgeClassName,
  getTenantStatusBadgeClassName,
} from "@/lib/format";
import type { AdminSummaryResponse, AuditLog, HealthStatus, TenantSummary } from "@/lib/types";

interface DashboardState {
  auditLogs: AuditLog[];
  health: HealthStatus | null;
  summary: AdminSummaryResponse | null;
  tenants: TenantSummary[];
}

const initialState: DashboardState = {
  auditLogs: [],
  health: null,
  summary: null,
  tenants: [],
};

function getProvisionEventTimestamp(logs: AuditLog[], tenantId: string) {
  const row = logs.find(
    (log) =>
      log.tenant_id === tenantId &&
      log.action.toLowerCase().includes("internal_tenant_provisioned"),
  );

  return row?.timestamp ?? null;
}

function renderStorageUsage(used: number, quota: number) {
  const safeQuota = Math.max(quota, 0);
  const safeUsed = Math.max(used, 0);
  const percent = safeQuota > 0 ? Math.min(100, Math.round((safeUsed / safeQuota) * 100)) : 0;

  return (
    <div className="min-w-[180px] space-y-2">
      <div className="h-2 overflow-hidden rounded-full bg-black/8">
        <div
          className="h-full rounded-full bg-[linear-gradient(90deg,#f97316,#fb923c)]"
          style={{ width: `${percent}%` }}
        />
      </div>
      <p className="text-xs text-muted-foreground">
        {formatBytes(safeUsed)} / {formatBytes(safeQuota)}
      </p>
    </div>
  );
}

export default function DashboardPage() {
  const [state, setState] = useState<DashboardState>(initialState);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  async function loadDashboard(options?: { preserveLoadingState?: boolean }) {
    if (!options?.preserveLoadingState) {
      setLoading(true);
    }

    setError(null);

    const [summaryResult, tenantsResult, auditResult, healthResult] = await Promise.allSettled([
      getAdminSummary(),
      getAdminTenants(),
      getAdminAudit({ limit: 30 }),
      getHealthStatus(),
    ]);

    const nextState: DashboardState = {
      auditLogs: auditResult.status === "fulfilled" ? auditResult.value : [],
      health: healthResult.status === "fulfilled" ? healthResult.value : null,
      summary: summaryResult.status === "fulfilled" ? summaryResult.value : null,
      tenants: tenantsResult.status === "fulfilled" ? tenantsResult.value : [],
    };

    const issues: string[] = [];
    for (const result of [summaryResult, tenantsResult, auditResult, healthResult]) {
      if (result.status === "rejected") {
        issues.push(result.reason instanceof Error ? result.reason.message : "Failed to load a dashboard source.");
      }
    }

    if (issues.length > 0) {
      setError(issues[0] ?? "Unable to load dashboard data.");
    }

    setState(nextState);
    setLoading(false);
  }

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      void loadDashboard({ preserveLoadingState: true });
    }, 0);

    return () => window.clearTimeout(timeoutId);
  }, []);

  const activeTenants = useMemo(
    () => state.tenants.filter((tenant) => tenant.status === "active").length,
    [state.tenants],
  );

  const connectedToVaniCore = useMemo(() => {
    const hasVanicoreMappedTenant = state.tenants.some((tenant) => Boolean(tenant.vanicore_tenant_id));
    const hasInternalAuditSignal = state.auditLogs.some((log) => log.action.toLowerCase().includes("internal_tenant_"));
    return hasVanicoreMappedTenant || hasInternalAuditSignal;
  }, [state.auditLogs, state.tenants]);

  const backendHealthLabel = state.health?.status.toUpperCase() ?? "DOWN";

  const dashboardReady =
    state.summary !== null || state.tenants.length > 0 || state.auditLogs.length > 0 || state.health !== null;

  return (
    <>
      <PageHeader
        actions={
          <Button onClick={() => void loadDashboard()} type="button" variant="outline">
            <RefreshCw className="size-4" />
            Refresh
          </Button>
        }
        badges={[
          {
            label: `Backend ${backendHealthLabel}`,
            tone:
              state.health?.status === "ready"
                ? "success"
                : state.health?.status === "ok"
                  ? "warning"
                  : "neutral",
          },
          {
            label: connectedToVaniCore ? "VaniCore connected" : "VaniCore signal unavailable",
            tone: connectedToVaniCore ? "success" : "warning",
          },
          { label: "Live operator telemetry", tone: "default" },
        ]}
        description="Tenant-aware operational command center for PECS provisioning, lifecycle tracking, quota posture, and platform activity."
        meta={[
          { label: "Tenants", value: String(state.tenants.length) },
          { label: "Users", value: String(state.summary?.users_count ?? "-") },
          {
            label: "Storage",
            value: `${formatBytes(state.summary?.storage_used_bytes ?? 0)} / ${formatBytes(state.summary?.storage_quota_bytes ?? 0)}`,
          },
        ]}
        title="PECS Operator Console"
      />

      {loading ? (
        <>
          <MetricsSkeleton />
          <div className="grid gap-6 xl:grid-cols-[1.2fr_0.8fr]">
            <div className="h-[30rem] animate-pulse rounded-[1.8rem] border border-white/70 bg-white/76" />
            <div className="h-[30rem] animate-pulse rounded-[1.8rem] border border-white/70 bg-white/76" />
          </div>
        </>
      ) : !dashboardReady ? (
        <ErrorState
          description={error ?? "No dashboard signal is currently available from the backend."}
          eyebrow="Operator dashboard"
          onAction={() => void loadDashboard()}
          title="Dashboard data unavailable"
        />
      ) : (
        <>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            <StatCard
              description="Total tenant mappings currently available from the live admin tenant endpoint."
              icon={Building2}
              label="Total Tenants"
              tone="orange"
              value={state.tenants.length}
            />
            <StatCard
              description="Tenants in active lifecycle status."
              icon={ShieldCheck}
              label="Active Tenants"
              tone="emerald"
              value={activeTenants}
            />
            <StatCard
              description="Global users visible through admin summary."
              icon={UsersRound}
              label="Total Users"
              tone="sky"
              value={state.summary?.users_count ?? "-"}
            />
            <StatCard
              description="Global storage usage against aggregated tenant quota."
              icon={HardDrive}
              label="Storage Used / Quota"
              tone="amber"
              value={`${formatBytes(state.summary?.storage_used_bytes ?? 0)} / ${formatBytes(state.summary?.storage_quota_bytes ?? 0)}`}
            />
            <StatCard
              description="Pending approval entities from the selected scope summary."
              icon={BadgeCheck}
              label="Pending Approvals"
              tone="orange"
              value={state.summary?.pending_approvals_count ?? "-"}
            />
            <StatCard
              description={state.health?.detail ?? "Backend readiness information is currently unavailable."}
              icon={Server}
              label="Backend Health"
              tone={state.health?.status === "ready" ? "emerald" : "slate"}
              value={backendHealthLabel}
            />
          </div>

          <div className="grid gap-6 xl:grid-cols-[1.2fr_0.8fr]">
            <Card>
              <CardHeader>
                <CardTitle>Tenant Health Overview</CardTitle>
                <CardDescription>
                  Live tenant posture including lifecycle state, plan, users, storage, and recent provisioning activity.
                </CardDescription>
              </CardHeader>
              <CardContent>
                {state.tenants.length === 0 ? (
                  <EmptyState
                    className="border-none bg-transparent px-0 py-8 shadow-none"
                    description="Provision tenants through VaniCore first. Once provisioned, they will appear here with lifecycle and usage context."
                    eyebrow="Tenants"
                    title="No tenants available"
                  />
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Tenant</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Plan</TableHead>
                        <TableHead>Users</TableHead>
                        <TableHead>Storage</TableHead>
                        <TableHead>Rooms</TableHead>
                        <TableHead>Last Provisioned</TableHead>
                        <TableHead className="w-[120px] text-right">Action</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {state.tenants.map((tenant) => {
                        const lastProvisioned =
                          getProvisionEventTimestamp(state.auditLogs, tenant.id) ?? tenant.updated_at;

                        return (
                          <TableRow key={tenant.id}>
                            <TableCell className="whitespace-normal">
                              <div className="space-y-1">
                                <p className="font-semibold text-foreground">{tenant.name}</p>
                                <p className="text-xs text-muted-foreground">
                                  {tenant.slug}
                                  {tenant.subdomain ? ` • ${tenant.subdomain}` : ""}
                                </p>
                              </div>
                            </TableCell>
                            <TableCell>
                              <Badge className={getTenantStatusBadgeClassName(tenant.status)}>
                                {formatTenantStatus(tenant.status)}
                              </Badge>
                            </TableCell>
                            <TableCell>
                              <Badge className={getPlanBadgeClassName(tenant.plan)}>
                                {formatPlanLabel(tenant.plan)}
                              </Badge>
                            </TableCell>
                            <TableCell>{tenant.users_count}</TableCell>
                            <TableCell>{renderStorageUsage(tenant.storage_used_bytes, tenant.storage_quota_bytes)}</TableCell>
                            <TableCell>{tenant.rooms_count}</TableCell>
                            <TableCell className="whitespace-normal text-sm text-muted-foreground">
                              {formatDateTime(lastProvisioned)}
                            </TableCell>
                            <TableCell className="text-right">
                              <Button asChild size="sm" type="button" variant="outline">
                                <Link href={`/dashboard/tenants/${tenant.id}`}>View detail</Link>
                              </Button>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Recent Provisioning Activity</CardTitle>
                <CardDescription>
                  Latest audit stream including provisioning lifecycle events and storage operations.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {state.auditLogs.length === 0 ? (
                  <EmptyState
                    className="border-none bg-transparent px-0 py-6 shadow-none"
                    description="As operators provision and manage tenants, lifecycle events will appear in this feed."
                    eyebrow="Audit stream"
                    title="No recent activity"
                  />
                ) : (
                  state.auditLogs.slice(0, 12).map((log) => (
                    <div
                      className="rounded-[1.35rem] border border-black/6 bg-white/72 px-4 py-3"
                      key={log.id}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <Badge className={getAuditActionClassName(log.action)}>
                          {formatAuditAction(log.action)}
                        </Badge>
                        <span className="text-xs text-muted-foreground">{formatRelativeTime(log.timestamp)}</span>
                      </div>
                      <p className="mt-2 text-sm font-medium text-foreground">
                        {log.entity_name ?? "Unknown entity"}
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {log.tenant_name ?? "Global"} • {formatDateTime(log.timestamp)}
                      </p>
                    </div>
                  ))
                )}

                {error ? (
                  <div className="rounded-[1.2rem] border border-amber-100 bg-amber-50/80 px-3 py-2 text-sm text-amber-900/85">
                    {error}
                  </div>
                ) : null}
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Operational Notes</CardTitle>
              <CardDescription>
                This console reports tenant mappings honestly. Full tenant isolation for all legacy entities is still in progress.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap gap-2">
                <Badge variant="outline">Users and audit are tenant-aware where mappings exist</Badge>
                <Badge variant="outline">Storage usage may remain 0 B until tenant_id propagation is complete</Badge>
                <Badge variant="outline">Unmapped users remain visible as Unassigned / Legacy</Badge>
              </div>
            </CardContent>
          </Card>
        </>
      )}

      {error && dashboardReady ? (
        <div className="rounded-[1.2rem] border border-amber-100 bg-amber-50/80 px-4 py-3 text-sm text-amber-900/85">
          Partial data loaded. {error}
        </div>
      ) : null}
    </>
  );
}
