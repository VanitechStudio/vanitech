"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Building2, RefreshCw, Search, ShieldCheck, UsersRound } from "lucide-react";

import { PageHeader } from "@/components/layout/page-header";
import { StatCard } from "@/components/layout/stat-card";
import { EmptyState, ErrorState, TableSkeleton } from "@/components/state/feedback-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { getAdminTenants } from "@/lib/api";
import {
  formatBytes,
  formatDateTime,
  formatPlanLabel,
  formatTenantStatus,
  getPlanBadgeClassName,
  getTenantStatusBadgeClassName,
} from "@/lib/format";
import type { TenantSummary } from "@/lib/types";

const statusOptions = ["all", "active", "suspended", "deprovisioned"] as const;
const planOptions = ["all", "trial", "starter", "business", "enterprise"] as const;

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

export default function TenantsPage() {
  const [tenants, setTenants] = useState<TenantSummary[]>([]);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<(typeof statusOptions)[number]>("all");
  const [planFilter, setPlanFilter] = useState<(typeof planOptions)[number]>("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function loadTenants(overrides?: {
    plan?: (typeof planOptions)[number];
    q?: string;
    status?: (typeof statusOptions)[number];
  }) {
    setLoading(true);
    setError(null);

    const nextQuery = overrides?.q ?? query;
    const nextStatus = overrides?.status ?? statusFilter;
    const nextPlan = overrides?.plan ?? planFilter;

    try {
      const response = await getAdminTenants({
        plan: nextPlan === "all" ? undefined : nextPlan,
        q: nextQuery || undefined,
        status: nextStatus === "all" ? undefined : nextStatus,
      });
      setTenants(response);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to load tenants.");
      setTenants([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadTenants();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const activeTenants = useMemo(
    () => tenants.filter((tenant) => tenant.status === "active").length,
    [tenants],
  );

  return (
    <>
      <PageHeader
        actions={
          <Button onClick={() => void loadTenants()} type="button" variant="outline">
            <RefreshCw className="size-4" />
            Refresh tenants
          </Button>
        }
        badges={[
          { label: "Tenant catalog live", tone: "success" },
          { label: "Plan and status filters", tone: "default" },
          { label: "Provisioning-aware", tone: "neutral" },
        ]}
        description="Search and operate across provisioned PECS tenants with lifecycle state, quota posture, and usage visibility."
        meta={[
          { label: "Visible tenants", value: String(tenants.length) },
          { label: "Active", value: String(activeTenants) },
          { label: "Source", value: "/api/v1/admin/tenants" },
        ]}
        title="Tenants"
      />

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <StatCard
          description="Tenant records currently visible in this scope."
          icon={Building2}
          label="Total Tenants"
          tone="orange"
          value={tenants.length}
        />
        <StatCard
          description="Tenants in active lifecycle status."
          icon={ShieldCheck}
          label="Active Tenants"
          tone="emerald"
          value={activeTenants}
        />
        <StatCard
          description="Aggregate users reported by visible tenants."
          icon={UsersRound}
          label="Tenant Users"
          tone="sky"
          value={tenants.reduce((count, tenant) => count + tenant.users_count, 0)}
        />
        <StatCard
          description="Aggregate rooms reported by visible tenants."
          icon={ShieldCheck}
          label="Team Spaces"
          tone="amber"
          value={tenants.reduce((count, tenant) => count + tenant.rooms_count, 0)}
        />
      </div>

      <Card>
        <CardHeader className="gap-4">
          <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
            <div>
              <CardTitle>Tenant Directory</CardTitle>
              <CardDescription>
                Search by name, slug, or subdomain. Filter by lifecycle status and plan.
              </CardDescription>
            </div>
            <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_180px_180px_auto]">
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground" />
                <Input
                  className="pl-10"
                  onChange={(event) => setQuery(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      void loadTenants({ q: event.currentTarget.value });
                    }
                  }}
                  placeholder="Search tenants"
                  value={query}
                />
              </div>
              <Select
                onValueChange={(value) => {
                  const nextStatus = value as (typeof statusOptions)[number];
                  setStatusFilter(nextStatus);
                  void loadTenants({ status: nextStatus });
                }}
                value={statusFilter}
              >
                <SelectTrigger className="h-10 rounded-2xl bg-white/78">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {statusOptions.map((status) => (
                    <SelectItem key={status} value={status}>
                      {status === "all" ? "All Statuses" : formatTenantStatus(status)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select
                onValueChange={(value) => {
                  const nextPlan = value as (typeof planOptions)[number];
                  setPlanFilter(nextPlan);
                  void loadTenants({ plan: nextPlan });
                }}
                value={planFilter}
              >
                <SelectTrigger className="h-10 rounded-2xl bg-white/78">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {planOptions.map((plan) => (
                    <SelectItem key={plan} value={plan}>
                      {plan === "all" ? "All Plans" : formatPlanLabel(plan)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button onClick={() => void loadTenants()} type="button" variant="outline">
                <RefreshCw className="size-4" />
                Apply
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <TableSkeleton rows={6} />
          ) : error ? (
            <ErrorState
              description={error}
              eyebrow="Tenants"
              onAction={() => void loadTenants()}
              title="Unable to load tenants"
            />
          ) : tenants.length === 0 ? (
            <EmptyState
              description="No tenants match your current filters. Try broadening search, status, or plan filters."
              eyebrow="Tenants"
              onAction={() => {
                setQuery("");
                setStatusFilter("all");
                setPlanFilter("all");
                void loadTenants({ plan: "all", q: "", status: "all" });
              }}
              actionLabel="Clear filters"
              title="No tenants in this view"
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
                  <TableHead>Created</TableHead>
                  <TableHead className="w-[130px] text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {tenants.map((tenant) => (
                  <TableRow key={tenant.id}>
                    <TableCell className="whitespace-normal">
                      <div className="space-y-1">
                        <p className="font-semibold text-foreground">{tenant.name}</p>
                        <p className="text-sm text-muted-foreground">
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
                    <TableCell className="text-sm text-muted-foreground">{formatDateTime(tenant.created_at)}</TableCell>
                    <TableCell className="text-right">
                      <Button asChild size="sm" type="button" variant="outline">
                        <Link href={`/dashboard/tenants/${tenant.id}`}>View detail</Link>
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </>
  );
}
