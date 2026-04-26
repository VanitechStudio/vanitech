"use client";

import { Copy, RefreshCw, ServerCog } from "lucide-react";
import { useEffect, useState } from "react";

import { PageHeader } from "@/components/layout/page-header";
import { ErrorState, LoadingPanel } from "@/components/state/feedback-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { apiBaseUrl, getHealthStatus } from "@/lib/api";
import type { HealthStatus } from "@/lib/types";

const APP_VERSION = "0.1.0";

function getStatusBadgeClassName(status: HealthStatus["status"]) {
  if (status === "ready") {
    return "bg-emerald-100 text-emerald-800";
  }

  if (status === "ok") {
    return "bg-amber-100 text-amber-800";
  }

  return "bg-red-100 text-red-800";
}

export default function SettingsPage() {
  const { toast } = useToast();
  const [healthStatus, setHealthStatus] = useState<HealthStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function loadHealthStatus() {
    setLoading(true);
    setError(null);

    try {
      const response = await getHealthStatus();
      setHealthStatus(response);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to load system settings.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadHealthStatus();
  }, []);

  return (
    <>
      <PageHeader
        actions={
          <Button onClick={() => void loadHealthStatus()} type="button" variant="outline">
            <RefreshCw className="size-4" />
            Refresh health
          </Button>
        }
        badges={[
          { label: "System diagnostics", tone: "default" },
          { label: "Health checks live", tone: "success" },
          { label: "Connection details visible", tone: "neutral" },
        ]}
        description="Settings stays intentionally practical: connection info, environment details, and backend readiness for the current PECS workspace."
        meta={[
          { label: "Environment", value: process.env.NODE_ENV === "production" ? "Production" : "Development" },
          { label: "API URL", value: apiBaseUrl.replace(/^https?:\/\//, "") },
          { label: "Health", value: healthStatus?.status.toUpperCase() ?? "DOWN" },
        ]}
        title="Settings"
      />

      {loading ? (
        <LoadingPanel
          description="Checking backend readiness and PECS environment details."
          title="Loading system details"
        />
      ) : error ? (
        <ErrorState
          description={error}
          eyebrow="System status"
          onAction={() => void loadHealthStatus()}
          title="System details could not be loaded"
        />
      ) : (
        <div className="grid gap-6 xl:grid-cols-[1fr_1fr]">
          <Card>
            <CardHeader>
              <CardTitle>System summary</CardTitle>
              <CardDescription>Operational details for this frontend workspace.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="rounded-[1.35rem] border border-black/6 bg-white/72 p-4">
                <p className="text-sm font-medium text-muted-foreground">Backend API URL</p>
                <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <code className="break-all rounded-2xl bg-black/5 px-3 py-2 text-sm text-foreground">
                    {apiBaseUrl}
                  </code>
                  <Button
                    onClick={async () => {
                      await navigator.clipboard.writeText(apiBaseUrl);
                      toast({
                        description: "The backend API URL was copied for environment checks.",
                        title: "API URL copied",
                        tone: "success",
                      });
                    }}
                    type="button"
                    variant="outline"
                  >
                    <Copy className="size-4" />
                    Copy
                  </Button>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-[1.35rem] border border-black/6 bg-white/72 p-4">
                  <p className="text-sm font-medium text-muted-foreground">Environment</p>
                  <p className="mt-2 text-xl font-semibold text-foreground">
                    {process.env.NODE_ENV === "production" ? "Production" : "Development"}
                  </p>
                </div>
                <div className="rounded-[1.35rem] border border-black/6 bg-white/72 p-4">
                  <p className="text-sm font-medium text-muted-foreground">App version</p>
                  <p className="mt-2 text-xl font-semibold text-foreground">{APP_VERSION}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Health check</CardTitle>
              <CardDescription>Readiness uses the backend live and ready endpoints directly.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between rounded-[1.35rem] border border-black/6 bg-white/72 p-4">
                <div className="space-y-1">
                  <p className="text-sm font-medium text-muted-foreground">Current health</p>
                  <p className="text-xl font-semibold text-foreground">{healthStatus?.status.toUpperCase()}</p>
                </div>
                <div className="rounded-2xl bg-orange-100 p-3 text-orange-700">
                  <ServerCog className="size-5" />
                </div>
              </div>

              <Badge className={getStatusBadgeClassName(healthStatus?.status ?? "down")}>
                {healthStatus?.status ?? "down"}
              </Badge>

              <p className="text-sm leading-7 text-muted-foreground">
                {healthStatus?.detail ?? "No health detail is currently available."}
              </p>

              <div className="rounded-[1.35rem] border border-black/6 bg-white/72 p-4">
                <p className="text-sm font-medium text-foreground">Live routes in this shell</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Badge variant="outline">/api/v1/auth/login</Badge>
                  <Badge variant="outline">/api/v1/admin/dashboard</Badge>
                  <Badge variant="outline">/api/v1/admin/users</Badge>
                  <Badge variant="outline">/api/v1/admin/users/:id/set-plan</Badge>
                  <Badge variant="outline">/api/v1/rooms</Badge>
                  <Badge variant="outline">/api/v1/rooms/:id</Badge>
                  <Badge variant="outline">/api/v1/rooms/:id/members</Badge>
                  <Badge variant="outline">/api/v1/rooms/:id/invite</Badge>
                  <Badge variant="outline">/api/v1/approvals</Badge>
                  <Badge variant="outline">/api/v1/entities</Badge>
                  <Badge variant="outline">/api/v1/entities/:id</Badge>
                  <Badge variant="outline">/api/v1/upload</Badge>
                  <Badge variant="outline">/api/v1/trash</Badge>
                  <Badge variant="outline">/api/v1/audit</Badge>
                  <Badge variant="outline">/health/live</Badge>
                  <Badge variant="outline">/health/ready</Badge>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </>
  );
}
