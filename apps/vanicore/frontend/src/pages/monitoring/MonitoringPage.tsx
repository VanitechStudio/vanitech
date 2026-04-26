import {
  ActivitySquare,
  Cpu,
  HardDrive,
  MemoryStick,
  Timer,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import Card from "../../components/ui/Card";
import Container from "../../components/ui/Container";
import EmptyState from "../../components/ui/EmptyState";
import LoadingState from "../../components/ui/LoadingState";
import SectionHeader from "../../components/ui/SectionHeader";
import { getSystemMetrics, type SystemMetrics } from "../../services/monitoringService";

const REFRESH_INTERVAL_MS = 5000;

function formatBytes(bytes: number) {
  if (bytes <= 0) {
    return "0 B";
  }

  const units = ["B", "KB", "MB", "GB", "TB"];
  let value = bytes;
  let unitIndex = 0;

  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }

  return `${value.toFixed(unitIndex === 0 ? 0 : 2)} ${units[unitIndex]}`;
}

function formatPercent(value: number) {
  return `${value.toFixed(1)}%`;
}

function clampPercent(value: number) {
  return Math.max(0, Math.min(100, value));
}

function formatUptime(seconds: number) {
  const normalized = Math.max(0, Math.floor(seconds));
  const days = Math.floor(normalized / 86400);
  const hours = Math.floor((normalized % 86400) / 3600);
  const minutes = Math.floor((normalized % 3600) / 60);
  const remainingSeconds = normalized % 60;

  const parts: string[] = [];
  if (days > 0) {
    parts.push(`${days}d`);
  }
  if (hours > 0 || days > 0) {
    parts.push(`${hours}h`);
  }
  if (minutes > 0 || hours > 0 || days > 0) {
    parts.push(`${minutes}m`);
  }
  parts.push(`${remainingSeconds}s`);

  return parts.join(" ");
}

interface MetricCardProps {
  title: string;
  percent: number;
  detail: string;
  icon: LucideIcon;
}

function MetricCard({ title, percent, detail, icon: Icon }: MetricCardProps) {
  const progress = clampPercent(percent);

  return (
    <Card className="p-[var(--card-padding)]">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.1em] text-[color:var(--color-text-secondary)]">
            {title}
          </p>
          <p className="mt-3 text-[clamp(2rem,3vw,2.8rem)] font-extrabold leading-none text-[color:var(--color-text-primary)]">
            {formatPercent(progress)}
          </p>
          <p className="mt-2 text-sm text-[color:var(--color-text-secondary)]">
            {detail}
          </p>
        </div>

        <span className="inline-flex h-12 w-12 items-center justify-center rounded-xl border border-[color:var(--color-border)] bg-[color:var(--color-bg-hover)] text-[color:var(--accent)]">
          <Icon className="h-5 w-5" strokeWidth={2.1} />
        </span>
      </div>

      <div className="mt-5 h-2.5 w-full overflow-hidden rounded-full bg-[color:var(--color-bg-hover)]">
        <div
          className="h-full rounded-full bg-[color:var(--accent)]"
          style={{ width: `${progress}%` }}
        />
      </div>
    </Card>
  );
}

export default function MonitoringPage() {
  const [metrics, setMetrics] = useState<SystemMetrics | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const hasShownErrorRef = useRef(false);

  useEffect(() => {
    let isMounted = true;

    const fetchMetrics = async () => {
      try {
        const response = await getSystemMetrics();
        if (!isMounted) {
          return;
        }

        setMetrics(response);
        hasShownErrorRef.current = false;
      } catch {
        if (!isMounted) {
          return;
        }

        if (!hasShownErrorRef.current) {
          toast.error("Could not load monitoring metrics. Please try again.");
          hasShownErrorRef.current = true;
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    };

    fetchMetrics();
    const intervalId = window.setInterval(fetchMetrics, REFRESH_INTERVAL_MS);

    return () => {
      isMounted = false;
      window.clearInterval(intervalId);
    };
  }, []);

  return (
    <Container size="large">
      <div className="space-y-[var(--section-gap)]">
        <SectionHeader
          title="Monitoring"
          description="Live server resource metrics with automatic refresh every 5 seconds."
        />

        {isLoading ? (
          <Card className="p-[var(--card-padding)]">
            <LoadingState rows={6} />
          </Card>
        ) : (
          metrics ? (
            <>
            <section className="grid gap-[var(--card-gap)] md:grid-cols-2 xl:grid-cols-3">
              <MetricCard
                title="CPU"
                percent={metrics.cpu.percent}
                detail={`${metrics.cpu.cores} cores`}
                icon={Cpu}
              />

              <MetricCard
                title="Memory"
                percent={metrics.memory.percent}
                detail={`${formatBytes(metrics.memory.used)} / ${formatBytes(metrics.memory.total)}`}
                icon={MemoryStick}
              />

              <MetricCard
                title="Disk"
                percent={metrics.disk.percent}
                detail={`${formatBytes(metrics.disk.used)} / ${formatBytes(metrics.disk.total)}`}
                icon={HardDrive}
              />
            </section>

            <section className="grid gap-[var(--card-gap)] xl:grid-cols-[1.2fr_1fr]">
              <Card className="p-[var(--card-padding)]">
                <h2 className="text-lg font-semibold text-[color:var(--color-text-primary)]">
                  Uptime
                </h2>
                <div className="mt-5 flex items-center gap-3">
                  <span className="inline-flex h-12 w-12 items-center justify-center rounded-xl border border-[color:var(--color-border)] bg-[color:var(--color-bg-hover)] text-[color:var(--accent)]">
                    <Timer className="h-5 w-5" strokeWidth={2.1} />
                  </span>
                  <div>
                    <p className="text-3xl font-extrabold leading-none text-[color:var(--color-text-primary)]">
                      {formatUptime(metrics.uptime_seconds)}
                    </p>
                    <p className="mt-2 text-sm text-[color:var(--color-text-secondary)]">
                      {metrics.uptime_seconds.toLocaleString()} seconds since last restart
                    </p>
                  </div>
                </div>
              </Card>

              <Card className="p-[var(--card-padding)]">
                <h2 className="text-lg font-semibold text-[color:var(--color-text-primary)]">
                  Refresh Status
                </h2>
                <div className="mt-5 space-y-3">
                  <div className="rounded-lg border border-[color:var(--color-border)] bg-[color:var(--color-bg-hover)] p-3">
                    <p className="text-xs uppercase tracking-[0.08em] text-[color:var(--color-text-secondary)]">
                      Polling Interval
                    </p>
                    <p className="mt-1 text-xl font-bold text-[color:var(--color-text-primary)]">
                      5 seconds
                    </p>
                  </div>

                  <div className="rounded-lg border border-[color:var(--color-border)] bg-[color:var(--color-bg-hover)] p-3">
                    <p className="text-xs uppercase tracking-[0.08em] text-[color:var(--color-text-secondary)]">
                      Status
                    </p>
                    <p className="mt-1 inline-flex items-center gap-2 text-sm font-semibold text-emerald-400">
                      <ActivitySquare className="h-4 w-4" />
                      Live updates active
                    </p>
                  </div>
                </div>
              </Card>
            </section>
            </>
          ) : (
            <EmptyState
              title="Monitoring data unavailable"
              description="No monitoring data was returned by the server."
            />
          )
        )}
      </div>
    </Container>
  );
}
