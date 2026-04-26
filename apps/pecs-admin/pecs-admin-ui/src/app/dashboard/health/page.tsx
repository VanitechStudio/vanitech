"use client";

import { useEffect, useMemo, useState } from "react";
import { Database, HardDrive, RefreshCw, Server, ShieldCheck, ShieldQuestion } from "lucide-react";

import { PageHeader } from "@/components/layout/page-header";
import { EmptyState, ErrorState, LoadingPanel } from "@/components/state/feedback-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getAdminAudit, getHealthStatus } from "@/lib/api";
import {
  formatAuditAction,
  formatDateTime,
  formatRelativeTime,
  getAuditActionClassName,
} from "@/lib/format";
import type { AuditLog, HealthStatus } from "@/lib/types";

interface HealthPageState {
  auditLogs: AuditLog[];
  health: HealthStatus | null;
}

const initialState: HealthPageState = {
  auditLogs: [],
  health: null,
};

function getStatusBadge(status: "ready" | "ok" | "down" | "unknown") {
  if (status === "ready") {
    return "bg-emerald-100 text-emerald-800";
  }

  if (status === "ok") {
    return "bg-amber-100 text-amber-800";
  }

  if (status === "down") {
    return "bg-red-100 text-red-800";
  }

  return "bg-black/8 text-muted-foreground";
}

export default function HealthPage() {
  const [state, setState] = useState<HealthPageState>(initialState);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  async function loadHealthPage() {
    setLoading(true);
    setError(null);

    const [healthResult, auditResult] = await Promise.allSettled([
      getHealthStatus(),
      getAdminAudit({ limit: 80 }),
    ]);

    const nextState: HealthPageState = {
      auditLogs: auditResult.status === "fulfilled" ? auditResult.value : [],
      health: healthResult.status === "fulfilled" ? healthResult.value : null,
    };

    const issues: string[] = [];
    for (const result of [healthResult, auditResult]) {
      if (result.status === "rejected") {
        issues.push(result.reason instanceof Error ? result.reason.message : "Failed to load one health source.");
      }
    }

    if (issues.length > 0) {
      setError(issues.join(" "));
    }

    setState(nextState);
    setLoading(false);
  }

  useEffect(() => {
    void loadHealthPage();
  }, []);

  const lastInternalProvisionEvent = useMemo(
    () =>
      state.auditLogs.find((log) =>
        log.action.toLowerCase().includes("internal_tenant_provisioned"),
      ) ?? null,
    [state.auditLogs],
  );

  const latestInternalEvent = useMemo(
    () => state.auditLogs.find((log) => log.action.toLowerCase().includes("internal_")) ?? null,
    [state.auditLogs],
  );

  const dbStatus: "ready" | "ok" | "down" | "unknown" =
    state.health?.status === "ready"
      ? "ready"
      : state.health?.status === "ok"
        ? "unknown"
        : state.health?.status === "down"
          ? "down"
          : "unknown";

  const storageStatus: "ready" | "ok" | "down" | "unknown" = dbStatus;

  const vanicoreSignalStatus: "ready" | "unknown" = latestInternalEvent ? "ready" : "unknown";

  return (
    <>
      <PageHeader
        actions={
          <Button onClick={() => void loadHealthPage()} type="button" variant="outline">
            <RefreshCw className="size-4" />
            Refresh health
          </Button>
        }
        badges={[
          {
            label: `Backend ${state.health?.status.toUpperCase() ?? "DOWN"}`,
            tone:
              state.health?.status === "ready"
                ? "success"
                : state.health?.status === "ok"
                  ? "warning"
                  : "neutral",
          },
          {
            label: latestInternalEvent ? "VaniCore internal events observed" : "No internal events observed",
            tone: latestInternalEvent ? "success" : "warning",
          },
          { label: "No secrets exposed", tone: "neutral" },
        ]}
        description="System readiness and integration diagnostics for backend, storage/database checks, and internal provisioning flow visibility."
        meta={[
          { label: "Backend", value: state.health?.status.toUpperCase() ?? "DOWN" },
          { label: "DB", value: dbStatus.toUpperCase() },
          { label: "Storage", value: storageStatus.toUpperCase() },
        ]}
        title="Health"
      />

      {loading ? (
        <LoadingPanel
          description="Loading backend readiness, internal audit signals, and integration status."
          title="Inspecting system health"
        />
      ) : !state.health && !state.auditLogs.length ? (
        <ErrorState
          description={error ?? "No health signals are currently available."}
          eyebrow="System health"
          onAction={() => void loadHealthPage()}
          title="Health view unavailable"
        />
      ) : (
        <>
          <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-4">
            <Card>
              <CardHeader>
                <CardTitle>Backend API</CardTitle>
                <CardDescription>Derived from /health/ready and /health/live checks.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex items-center justify-between">
                  <Badge className={getStatusBadge(state.health?.status ?? "down")}>
                    {(state.health?.status ?? "down").toUpperCase()}
                  </Badge>
                  <Server className="size-5 text-orange-700" />
                </div>
                <p className="text-sm leading-6 text-muted-foreground">
                  {state.health?.detail ?? "Backend readiness could not be verified."}
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Database</CardTitle>
                <CardDescription>
                  Current readiness endpoint includes DB connectivity. No standalone DB endpoint is exposed.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex items-center justify-between">
                  <Badge className={getStatusBadge(dbStatus)}>{dbStatus.toUpperCase()}</Badge>
                  <Database className="size-5 text-orange-700" />
                </div>
                <p className="text-sm leading-6 text-muted-foreground">
                  {dbStatus === "ready"
                    ? "Database check passed as part of readiness."
                    : "Database-specific health is inferred from overall readiness signal."}
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Object Storage</CardTitle>
                <CardDescription>
                  MinIO/storage readiness is validated indirectly through the backend readiness path.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex items-center justify-between">
                  <Badge className={getStatusBadge(storageStatus)}>{storageStatus.toUpperCase()}</Badge>
                  <HardDrive className="size-5 text-orange-700" />
                </div>
                <p className="text-sm leading-6 text-muted-foreground">
                  {storageStatus === "ready"
                    ? "Storage bucket health is currently passing readiness checks."
                    : "Storage-specific detail is not exposed as a separate endpoint yet."}
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>VaniCore Internal Signal</CardTitle>
                <CardDescription>
                  Presence of internal provisioning lifecycle events without exposing API key values.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex items-center justify-between">
                  <Badge className={getStatusBadge(vanicoreSignalStatus)}>
                    {vanicoreSignalStatus.toUpperCase()}
                  </Badge>
                  {latestInternalEvent ? (
                    <ShieldCheck className="size-5 text-orange-700" />
                  ) : (
                    <ShieldQuestion className="size-5 text-orange-700" />
                  )}
                </div>
                <p className="text-sm leading-6 text-muted-foreground">
                  {latestInternalEvent
                    ? `Latest internal event: ${formatAuditAction(latestInternalEvent.action)}.`
                    : "No internal events detected yet. Validate provisioning traffic from VaniCore."}
                </p>
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
            <Card>
              <CardHeader>
                <CardTitle>Last Internal Provisioning Event</CardTitle>
                <CardDescription>
                  Most recent tenant provisioning event seen from the internal integration path.
                </CardDescription>
              </CardHeader>
              <CardContent>
                {lastInternalProvisionEvent ? (
                  <div className="rounded-[1.35rem] border border-black/6 bg-white/72 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Badge className={getAuditActionClassName(lastInternalProvisionEvent.action)}>
                        {formatAuditAction(lastInternalProvisionEvent.action)}
                      </Badge>
                      <span className="text-xs text-muted-foreground">
                        {formatRelativeTime(lastInternalProvisionEvent.timestamp)}
                      </span>
                    </div>
                    <p className="mt-3 text-sm font-semibold text-foreground">
                      {lastInternalProvisionEvent.entity_name ?? "Unknown tenant"}
                    </p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {lastInternalProvisionEvent.tenant_name ?? "Tenant mapping unavailable"}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {formatDateTime(lastInternalProvisionEvent.timestamp)}
                    </p>
                  </div>
                ) : (
                  <EmptyState
                    className="border-none bg-transparent px-0 py-6 shadow-none"
                    description="No internal provisioning events have been observed yet from audit logs."
                    eyebrow="Provisioning"
                    title="No internal provisioning signal"
                  />
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Internal Event Feed</CardTitle>
                <CardDescription>
                  Latest internal lifecycle records (provision/suspend/reactivate/plan/deprovision).
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2">
                {state.auditLogs.filter((log) => log.action.toLowerCase().includes("internal_")).length ? (
                  state.auditLogs
                    .filter((log) => log.action.toLowerCase().includes("internal_"))
                    .slice(0, 12)
                    .map((log) => (
                      <div className="rounded-[1.1rem] border border-black/6 bg-white/72 px-3 py-2" key={log.id}>
                        <div className="flex items-center justify-between gap-2">
                          <Badge className={getAuditActionClassName(log.action)}>
                            {formatAuditAction(log.action)}
                          </Badge>
                          <span className="text-xs text-muted-foreground">{formatRelativeTime(log.timestamp)}</span>
                        </div>
                        <p className="mt-1 text-sm text-foreground">{log.tenant_name ?? log.entity_name ?? "Unknown"}</p>
                      </div>
                    ))
                ) : (
                  <EmptyState
                    className="border-none bg-transparent px-0 py-6 shadow-none"
                    description="Internal audit actions are not present yet in the current environment."
                    eyebrow="Internal audit"
                    title="No internal events"
                  />
                )}
              </CardContent>
            </Card>
          </div>

          {error ? (
            <div className="rounded-[1.2rem] border border-amber-100 bg-amber-50/80 px-4 py-3 text-sm text-amber-900/85">
              Partial system health loaded. {error}
            </div>
          ) : null}
        </>
      )}
    </>
  );
}
