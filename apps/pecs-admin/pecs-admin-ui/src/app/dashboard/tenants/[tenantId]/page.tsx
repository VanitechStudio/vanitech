"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  Building2,
  HardDrive,
  RefreshCw,
  ShieldCheck,
  UsersRound,
  Waypoints,
} from "lucide-react";

import { PageHeader } from "@/components/layout/page-header";
import { StatCard } from "@/components/layout/stat-card";
import { EmptyState, ErrorState, TableSkeleton } from "@/components/state/feedback-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { getAdminStorage, getAdminTenantDetail, getAdminUsers } from "@/lib/api";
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
  shortenId,
} from "@/lib/format";
import type { AdminStorageResponse, AdminUser, TenantDetailResponse } from "@/lib/types";

interface TenantDetailState {
  detail: TenantDetailResponse | null;
  storage: AdminStorageResponse | null;
  users: AdminUser[];
}

const initialState: TenantDetailState = {
  detail: null,
  storage: null,
  users: [],
};

function renderStorageUsage(used: number, quota: number) {
  const safeQuota = Math.max(quota, 0);
  const safeUsed = Math.max(used, 0);
  const percent = safeQuota > 0 ? Math.min(100, Math.round((safeUsed / safeQuota) * 100)) : 0;

  return (
    <div className="space-y-2">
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

export default function TenantDetailPage() {
  const params = useParams<{ tenantId: string }>();
  const tenantId = params?.tenantId;

  const [state, setState] = useState<TenantDetailState>(initialState);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  async function loadTenantDetail() {
    if (!tenantId) {
      setError("Tenant ID is missing in route params.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    const [detailResult, usersResult, storageResult] = await Promise.allSettled([
      getAdminTenantDetail(tenantId),
      getAdminUsers({ tenantId }),
      getAdminStorage({ tenantId }),
    ]);

    const nextState: TenantDetailState = {
      detail: detailResult.status === "fulfilled" ? detailResult.value : null,
      storage: storageResult.status === "fulfilled" ? storageResult.value : null,
      users: usersResult.status === "fulfilled" ? usersResult.value : [],
    };

    const issues: string[] = [];
    for (const result of [detailResult, usersResult, storageResult]) {
      if (result.status === "rejected") {
        issues.push(result.reason instanceof Error ? result.reason.message : "Failed to load tenant detail data.");
      }
    }

    if (issues.length > 0) {
      setError(issues.join(" "));
    }

    setState(nextState);
    setLoading(false);
  }

  useEffect(() => {
    void loadTenantDetail();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tenantId]);

  const tenant = state.detail?.tenant;

  const ownerLabel = useMemo(() => {
    if (!state.detail?.owner_user) {
      return "Owner not mapped";
    }

    return state.detail.owner_user.email ?? state.detail.owner_user.name ?? state.detail.owner_user.id;
  }, [state.detail?.owner_user]);

  if (!loading && !tenant) {
    return (
      <ErrorState
        description={error ?? "Tenant detail could not be loaded."}
        eyebrow="Tenant detail"
        onAction={() => void loadTenantDetail()}
        title="Tenant not found"
      />
    );
  }

  return (
    <>
      <PageHeader
        actions={
          <div className="flex items-center gap-2">
            <Button asChild type="button" variant="outline">
              <Link href="/dashboard/tenants">
                <ArrowLeft className="size-4" />
                Back to tenants
              </Link>
            </Button>
            <Button onClick={() => void loadTenantDetail()} type="button" variant="outline">
              <RefreshCw className="size-4" />
              Refresh
            </Button>
          </div>
        }
        badges={
          tenant
            ? [
                { label: formatTenantStatus(tenant.status), tone: tenant.status === "active" ? "success" : "warning" },
                { label: `Plan ${formatPlanLabel(tenant.plan)}`, tone: "default" },
                { label: "Tenant-aware view", tone: "neutral" },
              ]
            : [{ label: "Loading tenant", tone: "neutral" }]
        }
        description="Detailed tenant operational context across lifecycle, quota, users, workspace, and recent activity."
        meta={
          tenant
            ? [
                { label: "Tenant", value: tenant.name },
                { label: "Slug", value: tenant.slug },
                { label: "Subdomain", value: tenant.subdomain ?? "-" },
              ]
            : undefined
        }
        title={tenant ? `${tenant.name} Tenant Detail` : "Tenant Detail"}
      />

      {loading ? (
        <TableSkeleton rows={6} />
      ) : (
        <>
          {tenant ? (
            <Card>
              <CardHeader>
                <CardTitle>Tenant Header</CardTitle>
                <CardDescription>Lifecycle and identity references across VaniCore and PECS.</CardDescription>
              </CardHeader>
              <CardContent className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                <div className="rounded-[1.3rem] border border-black/6 bg-white/74 p-4">
                  <p className="text-xs uppercase tracking-[0.15em] text-muted-foreground">Tenant Name</p>
                  <p className="mt-2 text-sm font-semibold text-foreground">{tenant.name}</p>
                  <p className="mt-1 text-xs text-muted-foreground">{tenant.slug}</p>
                </div>
                <div className="rounded-[1.3rem] border border-black/6 bg-white/74 p-4">
                  <p className="text-xs uppercase tracking-[0.15em] text-muted-foreground">Status</p>
                  <div className="mt-2">
                    <Badge className={getTenantStatusBadgeClassName(tenant.status)}>
                      {formatTenantStatus(tenant.status)}
                    </Badge>
                  </div>
                  <p className="mt-2 text-xs text-muted-foreground">Updated {formatDateTime(tenant.updated_at)}</p>
                </div>
                <div className="rounded-[1.3rem] border border-black/6 bg-white/74 p-4">
                  <p className="text-xs uppercase tracking-[0.15em] text-muted-foreground">Plan</p>
                  <div className="mt-2">
                    <Badge className={getPlanBadgeClassName(tenant.plan)}>{formatPlanLabel(tenant.plan)}</Badge>
                  </div>
                  <p className="mt-2 text-xs text-muted-foreground">Created {formatDateTime(tenant.created_at)}</p>
                </div>
                <div className="rounded-[1.3rem] border border-black/6 bg-white/74 p-4">
                  <p className="text-xs uppercase tracking-[0.15em] text-muted-foreground">IDs</p>
                  <p className="mt-2 text-xs text-muted-foreground">VaniCore {shortenId(tenant.vanicore_tenant_id, 14)}</p>
                  <p className="mt-1 text-xs text-muted-foreground">PECS {shortenId(tenant.id, 14)}</p>
                </div>
              </CardContent>
            </Card>
          ) : null}

          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
            <StatCard
              description="Usage against tenant storage quota."
              icon={HardDrive}
              label="Storage"
              tone="orange"
              value={`${formatBytes(state.detail?.usage.storage_used_bytes ?? 0)} / ${formatBytes(state.detail?.quota.storage_quota_bytes ?? 0)}`}
            />
            <StatCard
              description="Mapped users within this tenant context."
              icon={UsersRound}
              label="Users"
              tone="sky"
              value={state.detail?.usage.users_count ?? 0}
            />
            <StatCard
              description="Team spaces currently mapped to tenant users."
              icon={Waypoints}
              label="Rooms"
              tone="amber"
              value={state.detail?.usage.rooms_count ?? 0}
            />
            <StatCard
              description="Non-deleted entities under the tenant workspace."
              icon={Building2}
              label="Entities"
              tone="slate"
              value={state.detail?.usage.entities_count ?? 0}
            />
            <StatCard
              description="Pending approvals in this tenant scope."
              icon={ShieldCheck}
              label="Pending Approvals"
              tone="emerald"
              value={state.detail?.usage.pending_approvals_count ?? 0}
            />
          </div>

          <div className="grid gap-6 xl:grid-cols-[1fr_1fr]">
            <Card>
              <CardHeader>
                <CardTitle>Owner and Workspace</CardTitle>
                <CardDescription>Provisioned owner user and workspace references.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="rounded-[1.3rem] border border-black/6 bg-white/74 p-4">
                  <p className="text-xs uppercase tracking-[0.15em] text-muted-foreground">Owner</p>
                  <p className="mt-2 text-sm font-semibold text-foreground">{ownerLabel}</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Owner ID {state.detail?.owner_user ? shortenId(state.detail.owner_user.id, 14) : "Not mapped"}
                  </p>
                </div>
                <div className="rounded-[1.3rem] border border-black/6 bg-white/74 p-4">
                  <p className="text-xs uppercase tracking-[0.15em] text-muted-foreground">Workspace</p>
                  <p className="mt-2 text-sm font-semibold text-foreground">
                    {state.detail?.workspace?.name ?? "Workspace not mapped"}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Workspace ID {state.detail?.workspace ? shortenId(state.detail.workspace.id, 14) : "Not mapped"}
                  </p>
                  <p className="mt-2 text-xs text-muted-foreground">
                    Root folder {state.detail?.root_entity?.name ?? "Not available"}
                  </p>
                </div>
                <div className="rounded-[1.3rem] border border-black/6 bg-white/74 p-4">
                  <p className="text-xs uppercase tracking-[0.15em] text-muted-foreground">Quota</p>
                  <div className="mt-2 space-y-1 text-sm text-foreground">
                    <p>Max users: {state.detail?.quota.max_users ?? 0}</p>
                    <p>Max rooms: {state.detail?.quota.max_rooms ?? 0}</p>
                    <p>Storage quota: {formatBytes(state.detail?.quota.storage_quota_bytes ?? 0)}</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Tenant Storage Snapshot</CardTitle>
                <CardDescription>
                  File and folder totals with the latest upload visibility for this tenant scope.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {renderStorageUsage(
                  state.storage?.storage_used_bytes ?? state.detail?.usage.storage_used_bytes ?? 0,
                  state.storage?.storage_quota_bytes ?? state.detail?.quota.storage_quota_bytes ?? 0,
                )}

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-[1.2rem] border border-black/6 bg-white/72 p-3">
                    <p className="text-xs uppercase tracking-[0.14em] text-muted-foreground">Files</p>
                    <p className="mt-1 text-lg font-semibold text-foreground">{state.storage?.file_count ?? 0}</p>
                  </div>
                  <div className="rounded-[1.2rem] border border-black/6 bg-white/72 p-3">
                    <p className="text-xs uppercase tracking-[0.14em] text-muted-foreground">Folders</p>
                    <p className="mt-1 text-lg font-semibold text-foreground">{state.storage?.folder_count ?? 0}</p>
                  </div>
                </div>

                {state.storage?.recent_uploads.length ? (
                  <div className="space-y-2">
                    <p className="text-xs uppercase tracking-[0.14em] text-muted-foreground">Recent Uploads</p>
                    {state.storage.recent_uploads.slice(0, 6).map((upload) => (
                      <div
                        className="rounded-[1.1rem] border border-black/6 bg-white/72 px-3 py-2"
                        key={upload.id}
                      >
                        <p className="text-sm font-medium text-foreground">{upload.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {upload.room_name ?? "Unknown room"} • {formatDateTime(upload.created_at)}
                        </p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <EmptyState
                    className="border-none bg-transparent px-0 py-4 shadow-none"
                    description="No recent uploads were returned for this tenant scope."
                    eyebrow="Storage"
                    title="Recent uploads unavailable"
                  />
                )}

                {(state.storage?.notes ?? state.detail?.notes ?? []).length > 0 ? (
                  <div className="rounded-[1.2rem] border border-amber-100 bg-amber-50/80 px-3 py-2 text-sm text-amber-900/85">
                    {(state.storage?.notes ?? state.detail?.notes ?? []).join(" ")}
                  </div>
                ) : null}
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
            <Card>
              <CardHeader>
                <CardTitle>Tenant Users</CardTitle>
                <CardDescription>
                  Users resolved in this tenant context. Legacy unmapped users are intentionally excluded here.
                </CardDescription>
              </CardHeader>
              <CardContent>
                {state.users.length === 0 ? (
                  <EmptyState
                    className="border-none bg-transparent px-0 py-6 shadow-none"
                    description="No users were resolved for this tenant mapping yet."
                    eyebrow="Users"
                    title="No tenant users"
                  />
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>User</TableHead>
                        <TableHead>Role</TableHead>
                        <TableHead>Account Type</TableHead>
                        <TableHead>Plan</TableHead>
                        <TableHead>Storage</TableHead>
                        <TableHead>Created</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {state.users.map((user) => (
                        <TableRow key={user.id}>
                          <TableCell className="whitespace-normal">
                            <div className="space-y-1">
                              <p className="font-semibold text-foreground">{user.email}</p>
                              <p className="text-xs text-muted-foreground">{user.name ?? "No display name"}</p>
                            </div>
                          </TableCell>
                          <TableCell>{user.role ?? "user"}</TableCell>
                          <TableCell>{user.account_type ?? "-"}</TableCell>
                          <TableCell>
                            <Badge className={getPlanBadgeClassName(user.plan)}>{formatPlanLabel(user.plan)}</Badge>
                          </TableCell>
                          <TableCell>{formatBytes(user.storage_used_bytes ?? 0)}</TableCell>
                          <TableCell className="text-sm text-muted-foreground">{formatDateTime(user.created_at)}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Recent Activity</CardTitle>
                <CardDescription>Latest tenant-scoped audit events from admin tenant detail.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {state.detail?.recent_audit.length ? (
                  state.detail.recent_audit.slice(0, 12).map((log) => (
                    <div
                      className="rounded-[1.2rem] border border-black/6 bg-white/72 px-3 py-2"
                      key={log.id}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <Badge className={getAuditActionClassName(log.action)}>
                          {formatAuditAction(log.action)}
                        </Badge>
                        <span className="text-xs text-muted-foreground">{formatRelativeTime(log.timestamp)}</span>
                      </div>
                      <p className="mt-2 text-sm font-medium text-foreground">
                        {log.entity_name ?? "Unknown entity"}
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">{formatDateTime(log.timestamp)}</p>
                    </div>
                  ))
                ) : (
                  <EmptyState
                    className="border-none bg-transparent px-0 py-6 shadow-none"
                    description="No tenant-scoped audit events were returned yet."
                    eyebrow="Audit"
                    title="No recent tenant activity"
                  />
                )}
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Recent Team Spaces and Entities</CardTitle>
              <CardDescription>
                Operational quick-look for workspace growth and newly visible entity activity.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-6 xl:grid-cols-2">
              <div className="space-y-2">
                <p className="text-xs uppercase tracking-[0.14em] text-muted-foreground">Recent Team Spaces</p>
                {state.detail?.recent_rooms.length ? (
                  state.detail.recent_rooms.map((room) => (
                    <div className="rounded-[1.1rem] border border-black/6 bg-white/72 px-3 py-2" key={room.id}>
                      <p className="text-sm font-medium text-foreground">{room.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {room.member_count} members • {room.entity_count} entities
                      </p>
                    </div>
                  ))
                ) : (
                  <p className="text-sm text-muted-foreground">No tenant room activity yet.</p>
                )}
              </div>
              <div className="space-y-2">
                <p className="text-xs uppercase tracking-[0.14em] text-muted-foreground">Recent Files / Entities</p>
                {state.detail?.recent_entities.length ? (
                  state.detail.recent_entities.map((entity) => (
                    <div className="rounded-[1.1rem] border border-black/6 bg-white/72 px-3 py-2" key={entity.id}>
                      <p className="text-sm font-medium text-foreground">{entity.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {entity.type} • {entity.created_by_user?.email ?? entity.created_by ?? "Unknown creator"}
                      </p>
                    </div>
                  ))
                ) : (
                  <p className="text-sm text-muted-foreground">No recent tenant entity activity yet.</p>
                )}
              </div>
            </CardContent>
          </Card>

          {error ? (
            <div className="rounded-[1.2rem] border border-amber-100 bg-amber-50/80 px-4 py-3 text-sm text-amber-900/85">
              Partial tenant view loaded. {error}
            </div>
          ) : null}
        </>
      )}
    </>
  );
}
