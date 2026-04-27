"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import type { LucideIcon } from "lucide-react";
import {
  CheckCircle2,
  Clock3,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Waypoints,
} from "lucide-react";

import { PageHeader } from "@/components/layout/page-header";
import { StatCard } from "@/components/layout/stat-card";
import { EmptyState, ErrorState, TableSkeleton } from "@/components/state/feedback-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getActivityFeed } from "@/lib/api";
import {
  formatDateTime,
  formatRelativeTime,
  getAuditActionClassName,
  parseApiDate,
} from "@/lib/format";
import type { ActivityFeedItem } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useWorkspaceContext } from "@/providers/workspace-provider";

interface ActivitySignalProps {
  description: string;
  icon: LucideIcon;
  label: string;
  tone?: "orange" | "sky" | "emerald" | "slate";
  value: string | number;
}

const signalToneClassName: Record<NonNullable<ActivitySignalProps["tone"]>, string> = {
  emerald: "border-emerald-400/20 bg-emerald-500/14 text-emerald-100",
  orange: "border-orange-400/20 bg-orange-500/14 text-orange-100",
  sky: "border-sky-400/20 bg-sky-500/14 text-sky-100",
  slate: "border-slate-400/20 bg-slate-500/14 text-slate-100",
};

const signalGlowClassName: Record<NonNullable<ActivitySignalProps["tone"]>, string> = {
  emerald: "bg-emerald-400/12",
  orange: "bg-orange-400/14",
  sky: "bg-sky-400/12",
  slate: "bg-slate-300/10",
};

const severityBadgeClassName: Record<string, string> = {
  info: "border border-sky-400/20 bg-sky-500/14 text-sky-100",
  success: "border border-emerald-400/20 bg-emerald-500/14 text-emerald-100",
  warning: "border border-amber-400/20 bg-amber-500/14 text-amber-100",
  danger: "border border-rose-400/20 bg-rose-500/14 text-rose-100",
};

function ActivitySignal({ description, icon: Icon, label, tone = "orange", value }: ActivitySignalProps) {
  return (
    <div className="relative overflow-hidden rounded-[1.45rem] border border-white/8 bg-black/20 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]">
      <div className={cn("absolute top-0 right-0 h-20 w-20 rounded-full blur-3xl", signalGlowClassName[tone])} />
      <div className="relative flex items-start justify-between gap-4">
        <div>
          <p className="text-[0.68rem] font-semibold uppercase tracking-[0.22em] text-muted-foreground">{label}</p>
          <p className="mt-3 text-lg font-semibold text-white">{value}</p>
          <p className="mt-2 max-w-[24ch] text-sm leading-6 text-slate-300">{description}</p>
        </div>
        <div className={cn("rounded-[1.15rem] border p-2.5", signalToneClassName[tone])}>
          <Icon className="size-4" />
        </div>
      </div>
    </div>
  );
}

function getActivityIcon(item: ActivityFeedItem) {
  if (item.severity === "danger") {
    return ShieldAlert;
  }
  if (item.severity === "success") {
    return CheckCircle2;
  }
  return Clock3;
}

function isImportantAction(action: string) {
  const normalized = action.toLowerCase();
  return normalized.includes("upload") || normalized.includes("delete");
}

export default function ActivityPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const workspaceIdFromQuery = searchParams.get("workspace_id");
  const {
    loading: loadingWorkspaces,
    selectedWorkspace,
    selectedWorkspaceId,
    setSelectedWorkspaceId,
  } = useWorkspaceContext();

  const [activity, setActivity] = useState<ActivityFeedItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  async function loadActivity() {
    setLoading(true);
    setError(null);

    try {
      const response = await getActivityFeed({
        limit: 50,
        workspaceId: selectedWorkspaceId ?? undefined,
      });
      setActivity(response.items ?? []);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to load activity right now.");
      setActivity([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (loadingWorkspaces) {
      return;
    }
    if (!workspaceIdFromQuery) {
      return;
    }
    if (workspaceIdFromQuery !== selectedWorkspaceId) {
      setSelectedWorkspaceId(workspaceIdFromQuery);
    }
  }, [
    loadingWorkspaces,
    selectedWorkspaceId,
    setSelectedWorkspaceId,
    workspaceIdFromQuery,
  ]);

  useEffect(() => {
    if (loadingWorkspaces) {
      return;
    }
    void loadActivity();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadingWorkspaces, selectedWorkspaceId]);

  const totals = useMemo(
    () => ({
      danger: activity.filter((item) => item.severity === "danger").length,
      important: activity.filter((item) => isImportantAction(item.action)).length,
      success: activity.filter((item) => item.severity === "success").length,
      warning: activity.filter((item) => item.severity === "warning").length,
      writes: activity.filter((item) => ["file_uploaded", "folder_created", "entity_moved", "entity_renamed"].includes(item.action)).length,
    }),
    [activity],
  );

  const groupedActivity = useMemo(() => {
    const grouped: Record<"Today" | "Yesterday" | "Older", ActivityFeedItem[]> = {
      Today: [],
      Yesterday: [],
      Older: [],
    };

    const sortedActivity = [...activity].sort((left, right) => {
      const leftTime = parseApiDate(left.created_at)?.getTime() ?? 0;
      const rightTime = parseApiDate(right.created_at)?.getTime() ?? 0;
      return rightTime - leftTime;
    });

    for (const item of sortedActivity) {
      const parsedDate = parseApiDate(item.created_at);
      if (!parsedDate) {
        grouped.Older.push(item);
        continue;
      }

      const now = new Date();
      const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
      const itemStart = new Date(
        parsedDate.getFullYear(),
        parsedDate.getMonth(),
        parsedDate.getDate(),
      ).getTime();
      const diffInDays = Math.floor((todayStart - itemStart) / 86_400_000);

      if (diffInDays <= 0) {
        grouped.Today.push(item);
      } else if (diffInDays === 1) {
        grouped.Yesterday.push(item);
      } else {
        grouped.Older.push(item);
      }
    }

    return grouped;
  }, [activity]);

  const latestActivity = activity[0] ?? null;

  return (
    <>
      <PageHeader
        actions={
          <Button className="h-11 rounded-[1.15rem] px-5" onClick={() => void loadActivity()} type="button" variant="outline">
            <RefreshCw className="size-4" />
            Refresh activity
          </Button>
        }
        badges={[
          { label: "Activity stream", tone: "success" },
          { label: selectedWorkspace?.name ?? "Workspace", tone: "default" },
        ]}
        description="Workspace-aware activity feed with deep links to files, folders, rooms, and dashboard contexts."
        meta={[
          { label: "Activity rows", value: String(activity.length) },
          { label: "Writes", value: String(totals.writes) },
          { label: "Important", value: String(totals.important) },
        ]}
        title="Activity"
      />

      <section className="relative overflow-hidden rounded-[2.1rem] border border-white/8 bg-[linear-gradient(145deg,rgba(11,22,39,0.95),rgba(9,17,30,0.9))] p-6 shadow-[0_30px_95px_-60px_rgba(8,15,30,0.95)] sm:p-8">
        <div className="absolute top-0 right-0 h-48 w-48 rounded-full bg-orange-500/16 blur-3xl" />
        <div className="absolute bottom-0 left-8 h-36 w-36 rounded-full bg-sky-500/10 blur-3xl" />
        <div className="relative grid gap-8 xl:grid-cols-[1.08fr_0.92fr] xl:items-start">
          <div className="space-y-6">
            <div className="space-y-3">
              <p className="text-[0.72rem] font-semibold uppercase tracking-[0.24em] text-orange-300/85">Workspace recap</p>
              <div>
                <h2 className="text-[1.9rem] font-semibold tracking-tight text-white">
                  {latestActivity?.label ?? "Your workspace activity stream is ready"}
                </h2>
                <p className="mt-3 max-w-2xl text-sm leading-7 text-slate-300">
                  {latestActivity
                    ? `${latestActivity.description} • ${formatRelativeTime(latestActivity.created_at)}`
                    : "No activity yet. Upload a file or create a folder to get started."}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {latestActivity ? (
                <>
                  <Badge className={getAuditActionClassName(latestActivity.action)}>
                    {latestActivity.action.replaceAll("_", " ")}
                  </Badge>
                  <Badge variant="outline">{formatDateTime(latestActivity.created_at)}</Badge>
                  <Badge variant="outline">{formatRelativeTime(latestActivity.created_at)}</Badge>
                </>
              ) : (
                <>
                  <Badge variant="outline">Activity feed ready</Badge>
                  <Badge variant="outline">Waiting for first workspace action</Badge>
                </>
              )}
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <ActivitySignal
                description="Successful actions from this workspace."
                icon={Sparkles}
                label="Success"
                tone="emerald"
                value={totals.success}
              />
              <ActivitySignal
                description="Actions that need follow-up."
                icon={ShieldAlert}
                label="Warnings+Errors"
                tone="sky"
                value={totals.warning + totals.danger}
              />
              <ActivitySignal
                description="Upload and delete actions that need quick attention."
                icon={Waypoints}
                label="Important actions"
                tone="orange"
                value={totals.important}
              />
              <ActivitySignal
                description="Total rows loaded from feed."
                icon={Clock3}
                label="Rows"
                tone="slate"
                value={activity.length}
              />
            </div>
          </div>

          <Card className="bg-[linear-gradient(180deg,rgba(255,255,255,0.07),rgba(255,255,255,0.03))]">
            <CardHeader className="gap-3">
              <div>
                <p className="text-[0.72rem] font-semibold uppercase tracking-[0.22em] text-orange-300/85">Timeline</p>
                <CardTitle className="mt-2 text-[1.35rem] text-white">Today, Yesterday, Older</CardTitle>
              </div>
              <CardDescription>Click an item to open its destination.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {loading ? (
                <TableSkeleton rows={8} />
              ) : error ? (
                <ErrorState
                  description={error}
                  eyebrow="Activity"
                  onAction={() => void loadActivity()}
                  title={error.toLowerCase().includes("don't have access") ? "You don't have access to this workspace" : "Activity could not be loaded"}
                />
              ) : activity.length === 0 ? (
                <EmptyState
                  description="No activity yet. Upload a file or create a folder to get started."
                  eyebrow="Activity"
                  title="No activity yet"
                />
              ) : (
                (["Today", "Yesterday", "Older"] as const).map((bucket) => {
                  const bucketItems = groupedActivity[bucket];
                  if (bucketItems.length === 0) {
                    return null;
                  }

                  return (
                    <div className="space-y-3" key={bucket}>
                      <p className="text-[0.68rem] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
                        {bucket} • {bucketItems.length}
                      </p>
                      {bucketItems.map((item) => {
                        const Icon = getActivityIcon(item);
                        const important = isImportantAction(item.action);
                        return (
                          <button
                            className={cn(
                              "w-full rounded-[1.2rem] border px-4 py-3 text-left transition-colors",
                              important
                                ? "border-orange-400/22 bg-[linear-gradient(170deg,rgba(249,115,22,0.14),rgba(8,13,24,0.86))] hover:bg-[linear-gradient(170deg,rgba(249,115,22,0.22),rgba(8,13,24,0.9))]"
                                : "border-white/8 bg-black/20 hover:bg-white/8",
                            )}
                            key={item.id}
                            onClick={() => {
                              if (!item.target.route) {
                                return;
                              }
                              router.push(item.target.route);
                            }}
                            type="button"
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div className="flex items-start gap-3">
                                <div className="mt-0.5 rounded-[0.8rem] border border-white/10 bg-white/6 p-2 text-slate-200">
                                  <Icon className="size-4" />
                                </div>
                                <div>
                                  <p className="font-medium text-white">{item.label}</p>
                                  <p className="mt-1 text-sm text-slate-300">{item.description}</p>
                                  <p className="mt-1 text-xs text-slate-400">
                                    {item.actor.name ?? item.actor.email ?? "System"} • {formatRelativeTime(item.created_at)}
                                  </p>
                                </div>
                              </div>
                              <div className="flex flex-col items-end gap-2">
                                <Badge className={getAuditActionClassName(item.action)}>{item.action.replaceAll("_", " ")}</Badge>
                                {important ? <Badge>Important</Badge> : null}
                                <Badge className={severityBadgeClassName[item.severity] ?? severityBadgeClassName.info}>
                                  {item.severity}
                                </Badge>
                              </div>
                            </div>
                            <div className="mt-2 flex items-center justify-between gap-3">
                              <p className="text-xs text-slate-400">{formatDateTime(item.created_at)}</p>
                              {item.target.route ? (
                                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-orange-200">
                                  Open
                                </p>
                              ) : null}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>
        </div>
      </section>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <StatCard
          description="Rows loaded from workspace feed."
          icon={Clock3}
          label="Activity rows"
          tone="orange"
          value={activity.length}
        />
        <StatCard
          description="Successful activity count."
          icon={CheckCircle2}
          label="Success"
          tone="emerald"
          value={totals.success}
        />
        <StatCard
          description="Warning level actions."
          icon={Waypoints}
          label="Warnings"
          tone="amber"
          value={totals.warning}
        />
        <StatCard
          description="Error level actions."
          icon={ShieldAlert}
          label="Errors"
          tone="amber"
          value={totals.danger}
        />
      </div>
    </>
  );
}
