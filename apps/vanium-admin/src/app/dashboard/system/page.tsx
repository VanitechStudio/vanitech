"use client";

import { Activity, Database, HeartPulse, Server } from "lucide-react";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import { MetricCard } from "@/components/cards/metric-card";
import { PageHeader } from "@/components/layout/page-header";
import { SectionCard } from "@/components/layout/section-card";
import { ErrorState, LoadingPanel } from "@/components/state/feedback-state";
import { Badge } from "@/components/ui/badge";
import { clearAuthToken, getLoginRedirectForAuthStatus } from "@/lib/auth";
import { getAdminSummary, getFriendlyAuthError, getSystemReadiness, isAuthApiError } from "@/services/api-client";

interface ServiceCard {
  description: string;
  name: string;
  status: "online" | "limited" | "offline";
}

function toneForStatus(status: ServiceCard["status"]) {
  if (status === "online") {
    return "emerald" as const;
  }

  if (status === "limited") {
    return "amber" as const;
  }

  return "slate" as const;
}

function statusLabel(status: ServiceCard["status"]) {
  if (status === "online") {
    return "Online";
  }

  if (status === "limited") {
    return "Limited";
  }

  return "Offline";
}

export default function SystemPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [services, setServices] = useState<ServiceCard[]>([
    {
      name: "API connection",
      status: "limited",
      description: "Checking API health.",
    },
    {
      name: "Storage service",
      status: "limited",
      description: "Checking storage service status.",
    },
    {
      name: "Background jobs",
      status: "limited",
      description: "Background job visibility will appear here when available.",
    },
    {
      name: "System readiness",
      status: "limited",
      description: "Readiness status is being checked.",
    },
  ]);

  useEffect(() => {
    let mounted = true;

    async function loadSystem() {
      setLoading(true);
      setLoadError(null);
      try {
        const [readiness, summary] = await Promise.all([
          getSystemReadiness(),
          getAdminSummary(),
        ]);

        if (!mounted) {
          return;
        }

        const apiConnection: ServiceCard["status"] = readiness.live ? "online" : "offline";
        const systemReadiness: ServiceCard["status"] =
          readiness.ready?.status === "ready" ? "online" : readiness.ready ? "limited" : "offline";
        const storageStatus: ServiceCard["status"] = summary ? "online" : "limited";
        const jobsStatus: ServiceCard["status"] = summary ? "limited" : "limited";

        setServices([
          {
            name: "API connection",
            status: apiConnection,
            description:
              apiConnection === "online"
                ? "API connection is responding."
                : "API connection is currently unavailable.",
          },
          {
            name: "Storage service",
            status: storageStatus,
            description:
              storageStatus === "online"
                ? "Storage counters are available."
                : "Storage status is limited right now.",
          },
          {
            name: "Background jobs",
            status: jobsStatus,
            description: "Background job visibility will appear here when available.",
          },
          {
            name: "System readiness",
            status: systemReadiness,
            description:
              systemReadiness === "online"
                ? "System readiness checks passed."
                : systemReadiness === "limited"
                  ? "System readiness is available with limited details."
                  : "System readiness is currently unavailable.",
          },
        ]);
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

    void loadSystem();

    return () => {
      mounted = false;
    };
  }, [reloadNonce, router]);

  const onlineCount = services.filter((service) => service.status === "online").length;

  if (loading) {
    return <LoadingPanel description="Checking system services and readiness." title="Preparing system health" />;
  }

  if (loadError) {
    return (
      <ErrorState
        actionLabel="Try again"
        description={loadError}
        onAction={() => setReloadNonce((value) => value + 1)}
        title="Unable to load system health"
      />
    );
  }

  return (
    <>
      <PageHeader
        badges={[
          { label: "System visibility", tone: "success" },
          { label: `${onlineCount}/${services.length} online`, tone: "neutral" },
        ]}
        description="Monitor the core services required for Vanium operations and readiness."
        meta={[
          { label: "API connection", value: statusLabel(services[0]?.status ?? "offline") },
          { label: "System readiness", value: statusLabel(services[3]?.status ?? "offline") },
          { label: "Services tracked", value: String(services.length) },
        ]}
        title="System Health"
      />

      <div className="space-y-8">
        <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-4">
          <MetricCard description="Current API availability." icon={Server} label="API connection" tone={toneForStatus(services[0]?.status ?? "offline")} value={statusLabel(services[0]?.status ?? "offline")} />
          <MetricCard description="Storage service visibility." icon={Database} label="Storage service" tone={toneForStatus(services[1]?.status ?? "offline")} value={statusLabel(services[1]?.status ?? "offline")} />
          <MetricCard description="Background workload visibility." icon={Activity} label="Background jobs" tone={toneForStatus(services[2]?.status ?? "offline")} value={statusLabel(services[2]?.status ?? "offline")} />
          <MetricCard description="Overall readiness signal." icon={HeartPulse} label="System readiness" tone={toneForStatus(services[3]?.status ?? "offline")} value={statusLabel(services[3]?.status ?? "offline")} />
        </div>

        <SectionCard description="Status cards for core services in this admin panel." title="Service status">
          <div className="grid gap-4 sm:grid-cols-2">
            {services.map((service) => (
              <article className="rounded-xl border border-white/10 bg-black/20 p-4" key={service.name}>
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-[var(--text-main)]">{service.name}</p>
                  <Badge tone={service.status === "online" ? "success" : service.status === "limited" ? "warning" : "neutral"}>
                    {statusLabel(service.status)}
                  </Badge>
                </div>
                <p className="mt-2 text-sm text-[var(--text-muted)]">{service.description}</p>
              </article>
            ))}
          </div>
        </SectionCard>
      </div>
    </>
  );
}
