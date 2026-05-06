"use client";

import { useEffect, useMemo, useState } from "react";
import { Copy, RefreshCw, Search, UsersRound } from "lucide-react";

import { PageHeader } from "@/components/layout/page-header";
import { StatCard } from "@/components/layout/stat-card";
import { EmptyState, ErrorState, TableSkeleton } from "@/components/state/feedback-state";
import { ActionMenu } from "@/components/ui/action-menu";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { createAdminUser, getAdminTenants, getAdminUsers, setUserPlan } from "@/lib/api";
import {
  formatBytes,
  formatDateTime,
  formatPlanLabel,
  getPlanBadgeClassName,
  shortenId,
} from "@/lib/format";
import type { AdminUser, Plan, TenantSummary } from "@/lib/types";

const planOptions: Plan[] = [
  "free_personal",
  "trial",
  "trial_enterprise",
  "starter",
  "starter_enterprise",
  "growth",
  "growth_enterprise",
  "business",
  "enterprise",
  "scale_enterprise",
];

type UserStatusFilter = "all" | "active" | "pending_verification";

type AdminRoleOption = "user" | "admin";
type AccountTypeOption = "personal" | "enterprise";

interface CreateUserDraft {
  accountType: AccountTypeOption;
  email: string;
  name: string;
  password: string;
  plan: Plan;
  role: AdminRoleOption;
}

const initialCreateDraft: CreateUserDraft = {
  accountType: "personal",
  email: "",
  name: "",
  password: "",
  plan: "free_personal",
  role: "user",
};

function getUserStatusBadgeClassName(status?: string | null) {
  if (status === "active") {
    return "bg-emerald-100 text-emerald-800";
  }

  if (status === "pending_verification") {
    return "bg-amber-100 text-amber-800";
  }

  return "bg-black/8 text-muted-foreground";
}

function formatUserStatus(status?: string | null) {
  if (!status) {
    return "Unknown";
  }

  return status.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function formatTenantLabel(user: AdminUser) {
  if (user.tenant_name) {
    return user.tenant_name;
  }

  return "Unassigned / Legacy";
}

export default function UsersPage() {
  const { toast } = useToast();

  const [createDraft, setCreateDraft] = useState<CreateUserDraft>(initialCreateDraft);
  const [creatingUser, setCreatingUser] = useState(false);

  const [users, setUsers] = useState<AdminUser[]>([]);
  const [tenants, setTenants] = useState<TenantSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [query, setQuery] = useState("");
  const [tenantIdFilter, setTenantIdFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<UserStatusFilter>("all");
  const [planFilter, setPlanFilter] = useState<Plan | "all">("all");

  const [planDrafts, setPlanDrafts] = useState<Record<string, Plan>>({});
  const [updatingUserId, setUpdatingUserId] = useState<string | null>(null);

  async function loadTenants() {
    try {
      const response = await getAdminTenants();
      setTenants(response);
    } catch {
      setTenants([]);
    }
  }

  async function loadUsers(overrides?: {
    plan?: Plan | "all";
    q?: string;
    status?: UserStatusFilter;
    tenantId?: string;
  }) {
    setLoading(true);
    setError(null);

    const nextQuery = overrides?.q ?? query;
    const nextTenantId = overrides?.tenantId ?? tenantIdFilter;
    const nextStatus = overrides?.status ?? statusFilter;
    const nextPlan = overrides?.plan ?? planFilter;

    try {
      const response = await getAdminUsers({
        plan: nextPlan === "all" ? undefined : nextPlan,
        q: nextQuery || undefined,
        status: nextStatus === "all" ? undefined : nextStatus,
        tenantId: nextTenantId === "all" ? undefined : nextTenantId,
      });
      setUsers(response);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to load users.");
      setUsers([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void Promise.all([loadTenants(), loadUsers()]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleCreateUser() {
    if (!createDraft.name.trim() || !createDraft.email.trim() || !createDraft.password.trim()) {
      toast({
        description: "Name, email, and password are required.",
        title: "Missing fields",
        tone: "error",
      });
      return;
    }

    setCreatingUser(true);

    try {
      const created = await createAdminUser({
        account_type: createDraft.accountType,
        email: createDraft.email.trim(),
        name: createDraft.name.trim(),
        password: createDraft.password,
        plan: createDraft.plan,
        role: createDraft.role,
      });

      toast({
        description: `${created.email} can now access PECS.`,
        title: "User created",
        tone: "success",
      });

      setCreateDraft(initialCreateDraft);
      await loadUsers();
    } catch (cause) {
      toast({
        description: cause instanceof Error ? cause.message : "Unable to create that account.",
        title: "Create user failed",
        tone: "error",
      });
    } finally {
      setCreatingUser(false);
    }
  }

  async function handleUpdatePlan(userId: string) {
    const user = users.find((item) => item.id === userId);
    const nextPlan = planDrafts[userId] ?? user?.plan;

    if (!nextPlan || !user) {
      return;
    }

    setUpdatingUserId(userId);

    try {
      await setUserPlan(userId, nextPlan);
      toast({
        description: `${user.email} is now on ${formatPlanLabel(nextPlan)}.`,
        title: "Plan updated",
        tone: "success",
      });
      await loadUsers();
    } catch (cause) {
      toast({
        description: cause instanceof Error ? cause.message : "Unable to update user plan.",
        title: "Plan update failed",
        tone: "error",
      });
    } finally {
      setUpdatingUserId(null);
    }
  }

  const tenantScopedUsers = useMemo(
    () => users.filter((user) => Boolean(user.tenant_id)).length,
    [users],
  );

  return (
    <>
      <PageHeader
        actions={
          <Button onClick={() => void loadUsers()} type="button" variant="outline">
            <RefreshCw className="size-4" />
            Refresh users
          </Button>
        }
        badges={[
          { label: "Tenant-aware filters", tone: "success" },
          { label: "Global legacy users retained", tone: "default" },
          { label: "Plan updates enabled", tone: "neutral" },
        ]}
        description="Manage users with tenant context where available. Legacy users remain visible and are marked as Unassigned / Legacy."
        meta={[
          { label: "Visible users", value: String(users.length) },
          { label: "Tenant scoped", value: String(tenantScopedUsers) },
          { label: "Source", value: "/api/v1/admin/users" },
        ]}
        title="Users"
      />

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <StatCard
          description="Users currently visible after tenant/filter selection."
          icon={UsersRound}
          label="Visible Users"
          tone="orange"
          value={users.length}
        />
        <StatCard
          description="Users currently mapped to a tenant context."
          icon={UsersRound}
          label="Tenant-Mapped"
          tone="sky"
          value={tenantScopedUsers}
        />
        <StatCard
          description="Users not yet mapped to any tenant context."
          icon={UsersRound}
          label="Unassigned / Legacy"
          tone="amber"
          value={users.length - tenantScopedUsers}
        />
        <StatCard
          description="Distinct tenants represented in this filtered user set."
          icon={UsersRound}
          label="Tenant Coverage"
          tone="emerald"
          value={new Set(users.map((user) => user.tenant_id).filter(Boolean)).size}
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Create user</CardTitle>
          <CardDescription>Create an account directly from the operator console.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 lg:grid-cols-2">
          <div className="space-y-2">
            <label className="text-sm font-medium text-muted-foreground" htmlFor="create-user-name">
              Name
            </label>
            <Input
              id="create-user-name"
              onChange={(event) => setCreateDraft((current) => ({ ...current, name: event.target.value }))}
              placeholder="Operator user"
              value={createDraft.name}
            />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium text-muted-foreground" htmlFor="create-user-email">
              Email
            </label>
            <Input
              id="create-user-email"
              onChange={(event) => setCreateDraft((current) => ({ ...current, email: event.target.value }))}
              placeholder="user@company.com"
              type="email"
              value={createDraft.email}
            />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium text-muted-foreground" htmlFor="create-user-password">
              Password
            </label>
            <Input
              id="create-user-password"
              onChange={(event) => setCreateDraft((current) => ({ ...current, password: event.target.value }))}
              placeholder="At least 8 chars with letters and numbers"
              type="password"
              value={createDraft.password}
            />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium text-muted-foreground">Role</label>
            <Select
              onValueChange={(value) => setCreateDraft((current) => ({ ...current, role: value as AdminRoleOption }))}
              value={createDraft.role}
            >
              <SelectTrigger className="h-10 rounded-2xl bg-white/78">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="user">User</SelectItem>
                <SelectItem value="admin">Admin</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium text-muted-foreground">Plan</label>
            <Select
              onValueChange={(value) => setCreateDraft((current) => ({ ...current, plan: value as Plan }))}
              value={createDraft.plan}
            >
              <SelectTrigger className="h-10 rounded-2xl bg-white/78">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {planOptions.map((plan) => (
                  <SelectItem key={plan} value={plan}>
                    {formatPlanLabel(plan)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium text-muted-foreground">Account Type</label>
            <Select
              onValueChange={(value) =>
                setCreateDraft((current) => ({ ...current, accountType: value as AccountTypeOption }))
              }
              value={createDraft.accountType}
            >
              <SelectTrigger className="h-10 rounded-2xl bg-white/78">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="personal">Personal</SelectItem>
                <SelectItem value="enterprise">Enterprise</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="lg:col-span-2">
            <Button disabled={creatingUser} onClick={() => void handleCreateUser()} type="button">
              {creatingUser ? "Creating..." : "Create user"}
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="gap-4">
          <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
            <div>
              <CardTitle>User Directory</CardTitle>
              <CardDescription>
                Filter by tenant, status, plan, or query. Legacy users remain visible globally.
              </CardDescription>
            </div>
            <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_220px_180px_180px_auto]">
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground" />
                <Input
                  className="pl-10"
                  onChange={(event) => setQuery(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      void loadUsers({ q: event.currentTarget.value });
                    }
                  }}
                  placeholder="Search users"
                  value={query}
                />
              </div>
              <Select
                onValueChange={(value) => {
                  setTenantIdFilter(value);
                  void loadUsers({ tenantId: value });
                }}
                value={tenantIdFilter}
              >
                <SelectTrigger className="h-10 rounded-2xl bg-white/78">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All tenants</SelectItem>
                  {tenants.map((tenant) => (
                    <SelectItem key={tenant.id} value={tenant.id}>
                      {tenant.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select
                onValueChange={(value) => {
                  const nextStatus = value as UserStatusFilter;
                  setStatusFilter(nextStatus);
                  void loadUsers({ status: nextStatus });
                }}
                value={statusFilter}
              >
                <SelectTrigger className="h-10 rounded-2xl bg-white/78">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All statuses</SelectItem>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="pending_verification">Pending verification</SelectItem>
                </SelectContent>
              </Select>
              <Select
                onValueChange={(value) => {
                  const nextPlan = value as Plan | "all";
                  setPlanFilter(nextPlan);
                  void loadUsers({ plan: nextPlan });
                }}
                value={planFilter}
              >
                <SelectTrigger className="h-10 rounded-2xl bg-white/78">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All plans</SelectItem>
                  {planOptions.map((plan) => (
                    <SelectItem key={plan} value={plan}>
                      {formatPlanLabel(plan)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button onClick={() => void loadUsers()} type="button" variant="outline">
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
              eyebrow="Users"
              onAction={() => void loadUsers()}
              title="Unable to load users"
            />
          ) : users.length === 0 ? (
            <EmptyState
              actionLabel="Clear filters"
              description="No users match current tenant/status/plan/search filters."
              eyebrow="Users"
              onAction={() => {
                setQuery("");
                setPlanFilter("all");
                setStatusFilter("all");
                setTenantIdFilter("all");
                void loadUsers({ plan: "all", q: "", status: "all", tenantId: "all" });
              }}
              title="No users in this view"
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>User</TableHead>
                  <TableHead>Tenant</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Account Type</TableHead>
                  <TableHead>Plan</TableHead>
                  <TableHead>Storage</TableHead>
                  <TableHead>Created At</TableHead>
                  <TableHead className="w-[240px]">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {users.map((user) => {
                  const draftPlan = planDrafts[user.id] ?? user.plan;
                  const changed = draftPlan !== user.plan;

                  return (
                    <TableRow key={user.id}>
                      <TableCell className="whitespace-normal">
                        <div className="space-y-1">
                          <p className="font-semibold text-foreground">{user.email}</p>
                          <p className="text-xs text-muted-foreground">{user.name ?? "No display name"}</p>
                          <div className="flex flex-wrap gap-2">
                            <Badge className={getUserStatusBadgeClassName(user.status)}>
                              {formatUserStatus(user.status)}
                            </Badge>
                            <Badge variant="outline">ID {shortenId(user.id, 10)}</Badge>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant={user.tenant_id ? "outline" : "secondary"}>
                          {formatTenantLabel(user)}
                        </Badge>
                      </TableCell>
                      <TableCell>{user.role ?? "user"}</TableCell>
                      <TableCell>{user.account_type ?? "-"}</TableCell>
                      <TableCell>
                        <Badge className={getPlanBadgeClassName(user.plan)}>{formatPlanLabel(user.plan)}</Badge>
                      </TableCell>
                      <TableCell>{formatBytes(user.storage_used_bytes ?? user.storage_used ?? 0)}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">{formatDateTime(user.created_at)}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Select
                            disabled={updatingUserId === user.id}
                            onValueChange={(value) =>
                              setPlanDrafts((current) => ({ ...current, [user.id]: value as Plan }))
                            }
                            value={draftPlan}
                          >
                            <SelectTrigger className="h-9 min-w-[140px] rounded-2xl bg-white/78">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {planOptions.map((plan) => (
                                <SelectItem key={plan} value={plan}>
                                  {formatPlanLabel(plan)}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <Button
                            disabled={!changed || updatingUserId === user.id}
                            onClick={() => void handleUpdatePlan(user.id)}
                            size="sm"
                            type="button"
                            variant={changed ? "default" : "secondary"}
                          >
                            Save
                          </Button>
                          <ActionMenu
                            label="User actions"
                            items={[
                              {
                                icon: Copy,
                                label: "Copy user ID",
                                onSelect: async () => {
                                  await navigator.clipboard.writeText(user.id);
                                  toast({
                                    description: `${user.id} copied to clipboard.`,
                                    title: "User ID copied",
                                    tone: "success",
                                  });
                                },
                              },
                            ]}
                          />
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </>
  );
}
