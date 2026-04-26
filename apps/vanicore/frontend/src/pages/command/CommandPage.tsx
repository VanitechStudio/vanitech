import axios from "axios";
import { AlertTriangle, Power, RefreshCw, ShieldCheck } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

import Card from "../../components/ui/Card";
import Container from "../../components/ui/Container";
import EmptyState from "../../components/ui/EmptyState";
import LoadingState from "../../components/ui/LoadingState";
import SectionHeader from "../../components/ui/SectionHeader";
import {
  getCommandStatus,
  restartBackend,
  type CommandStatusResponse,
} from "../../services/commandService";

function resolveFriendlyError(error: unknown, fallback: string) {
  if (axios.isAxiosError(error)) {
    const responseData = error.response?.data;

    if (responseData && typeof responseData === "object") {
      const detail = (responseData as Record<string, unknown>).detail;
      if (typeof detail === "string" && detail.trim()) {
        return detail;
      }

      const message = (responseData as Record<string, unknown>).message;
      if (typeof message === "string" && message.trim()) {
        return message;
      }
    }
  }

  return fallback;
}

function serviceStatusBadgeClass(status: string) {
  const normalized = status.trim().toLowerCase();

  const baseClass =
    "inline-flex rounded-full border px-2.5 py-1 text-xs font-semibold uppercase tracking-[0.08em]";

  if (normalized === "active") {
    return `${baseClass} border-emerald-500/35 bg-emerald-500/15 text-emerald-300`;
  }

  if (normalized === "inactive" || normalized === "failed") {
    return `${baseClass} border-rose-500/35 bg-rose-500/15 text-rose-300`;
  }

  return `${baseClass} border-amber-500/35 bg-amber-500/15 text-amber-300`;
}

export default function CommandPage() {
  const [statusData, setStatusData] = useState<CommandStatusResponse | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [isLoadingStatus, setIsLoadingStatus] = useState(true);
  const [isRestarting, setIsRestarting] = useState(false);

  const loadStatus = useCallback(
    async (showErrorToast: boolean) => {
      setIsLoadingStatus(true);
      setStatusError(null);

      try {
        const response = await getCommandStatus();
        setStatusData(response);
      } catch (error) {
        const message = resolveFriendlyError(
          error,
          "Could not load command status."
        );
        setStatusError(message);
        setStatusData(null);

        if (showErrorToast) {
          toast.error(message);
        }
      } finally {
        setIsLoadingStatus(false);
      }
    },
    []
  );

  useEffect(() => {
    loadStatus(true);
  }, [loadStatus]);

  const handleRestart = async () => {
    const confirmed = window.confirm(
      "This will restart the VaniCore backend service. Continue?"
    );

    if (!confirmed) {
      return;
    }

    setIsRestarting(true);

    try {
      const result = await restartBackend();
      toast.success(result.message || "Backend restarted.");
      await loadStatus(false);
    } catch (error) {
      toast.error(
        resolveFriendlyError(error, "Could not restart backend service.")
      );
    } finally {
      setIsRestarting(false);
    }
  };

  return (
    <Container size="large">
      <div className="space-y-[var(--section-gap)]">
        <SectionHeader
          title="Command Center"
          description="Controlled operational actions for the VaniCore backend service."
          action={
            <span className="inline-flex items-center gap-2 rounded-full border border-[color:var(--color-border)] bg-[color:var(--color-bg-card)] px-3 py-1 text-xs font-semibold uppercase tracking-[0.08em] text-[color:var(--color-text-secondary)]">
              <ShieldCheck className="h-3.5 w-3.5 text-[color:var(--accent)]" />
              Super_Admin Only
            </span>
          }
        />

        <div className="grid gap-[var(--card-gap)] xl:grid-cols-[1.15fr_1fr]">
          <Card className="p-[var(--card-padding)]">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold text-[color:var(--color-text-primary)]">
                  Service Status
                </h2>
                <p className="mt-1 text-sm text-[color:var(--color-text-secondary)]">
                  Current backend service health and command availability.
                </p>
              </div>

              <button
                type="button"
                onClick={() => loadStatus(true)}
                disabled={isLoadingStatus || isRestarting}
                className="inline-flex items-center gap-2 rounded-lg border border-[color:var(--color-border)] bg-[color:var(--color-bg-card)] px-3 py-2 text-sm font-medium text-[color:var(--color-text-primary)] transition-colors hover:bg-[color:var(--color-bg-hover)] disabled:cursor-not-allowed disabled:opacity-60"
              >
                <RefreshCw className="h-4 w-4" />
                Refresh
              </button>
            </div>

            <div className="mt-6">
              {isLoadingStatus ? (
                <LoadingState rows={3} />
              ) : statusError ? (
                <EmptyState
                  title="Status unavailable"
                  description={statusError}
                  actionLabel="Try Again"
                  onAction={() => loadStatus(true)}
                />
              ) : statusData ? (
                <div className="space-y-4">
                  <div className="rounded-xl border border-[color:var(--color-border)] bg-[color:var(--color-bg-hover)] p-4">
                    <p className="text-xs uppercase tracking-[0.1em] text-[color:var(--color-text-secondary)]">
                      Backend Service
                    </p>
                    <div className="mt-3 flex items-center gap-3">
                      <span
                        className={serviceStatusBadgeClass(
                          statusData.service_status ?? "unknown"
                        )}
                      >
                        {statusData.service_status ?? "unknown"}
                      </span>
                      <span className="text-sm text-[color:var(--color-text-secondary)]">
                        {statusData.message}
                      </span>
                    </div>
                  </div>

                  <div className="rounded-xl border border-[color:var(--color-border)] bg-[color:var(--color-bg-hover)] p-4">
                    <p className="text-xs uppercase tracking-[0.1em] text-[color:var(--color-text-secondary)]">
                      Command Availability
                    </p>
                    <p className="mt-2 text-lg font-bold text-[color:var(--color-text-primary)]">
                      Available
                    </p>
                    <p className="mt-1 text-sm text-[color:var(--color-text-secondary)]">
                      Restart command endpoint is reachable.
                    </p>
                  </div>
                </div>
              ) : (
                <EmptyState
                  title="No status data"
                  description="Service status has not been loaded yet."
                />
              )}
            </div>
          </Card>

          <Card className="p-[var(--card-padding)]">
            <h2 className="text-lg font-semibold text-[color:var(--color-text-primary)]">
              Safe Actions
            </h2>
            <p className="mt-1 text-sm text-[color:var(--color-text-secondary)]">
              Controlled operation endpoints with strict server-side authorization.
            </p>

            <div className="mt-5 rounded-xl border border-amber-500/35 bg-amber-500/10 p-4">
              <p className="inline-flex items-center gap-2 text-sm font-semibold text-amber-300">
                <AlertTriangle className="h-4 w-4" />
                This action restarts the VaniCore backend service.
              </p>
            </div>

            <button
              type="button"
              onClick={handleRestart}
              disabled={isRestarting || isLoadingStatus}
              className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[color:var(--accent)] px-4 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Power className="h-4 w-4" />
              {isRestarting ? "Restarting..." : "Restart Backend"}
            </button>
          </Card>
        </div>
      </div>
    </Container>
  );
}
