"use client";

import { Activity } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { getSystemReadiness } from "@/services/api-client";

type SystemStatus = "online" | "limited" | "offline";

function mapStatus(status: SystemStatus) {
  if (status === "online") {
    return {
      description: "All services responding",
      label: "System online",
      tone: "success" as const,
    };
  }

  if (status === "limited") {
    return {
      description: "Some services limited",
      label: "System limited",
      tone: "warning" as const,
    };
  }

  return {
    description: "Service checks unavailable",
    label: "System offline",
    tone: "neutral" as const,
  };
}

function resolveStatus(liveReady: Awaited<ReturnType<typeof getSystemReadiness>>) {
  if (!liveReady.live && !liveReady.ready) {
    return "offline" as const;
  }

  if (liveReady.live?.status === "ok" && liveReady.ready?.status === "ready") {
    return "online" as const;
  }

  return "limited" as const;
}

export function SystemIndicator() {
  const [status, setStatus] = useState<SystemStatus>("limited");
  const statusDisplay = useMemo(() => mapStatus(status), [status]);

  useEffect(() => {
    let mounted = true;

    async function checkSystem() {
      try {
        const readiness = await getSystemReadiness();
        if (!mounted) {
          return;
        }

        setStatus(resolveStatus(readiness));
      } catch {
        if (!mounted) {
          return;
        }
        setStatus("limited");
      } finally {
        // Polling continues; this ensures each cycle always completes safely.
      }
    }

    void checkSystem();
    const interval = window.setInterval(() => {
      void checkSystem();
    }, 60_000);

    return () => {
      mounted = false;
      window.clearInterval(interval);
    };
  }, []);

  return (
    <div className="hidden items-center gap-2 rounded-xl border border-white/12 bg-white/6 px-3 py-1.5 shadow-sm shadow-black/12 md:flex">
      <Activity className="size-3.5 text-orange-500 dark:text-orange-300" />
      <div className="min-w-0">
        <p className="truncate text-xs font-semibold text-[var(--text-strong)]">{statusDisplay.label}</p>
        <p className="truncate text-[0.68rem] text-[var(--text-soft)]">{statusDisplay.description}</p>
      </div>
      <Badge tone={statusDisplay.tone} variant="outline">
        {status === "online" ? "Online" : status === "limited" ? "Limited" : "Offline"}
      </Badge>
    </div>
  );
}
