"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowRight,
  CheckCircle2,
  Clock3,
  FolderPlus,
  HardDrive,
  RefreshCw,
  ShieldAlert,
  Upload,
  Waypoints,
} from "lucide-react";

import { PageHeader } from "@/components/layout/page-header";
import { EmptyState, ErrorState, TableSkeleton } from "@/components/state/feedback-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { createFolder, getActivityFeed, getRecentWorkspaceFiles, getRooms, uploadEntityFile } from "@/lib/api";
import {
  formatBytes,
  formatDateTime,
  formatEntityType,
  parseApiDate,
  formatRelativeTime,
  getAuditActionClassName,
  getEntityTypeBadgeClassName,
  getRoomRoleBadgeClassName,
} from "@/lib/format";
import type { ActivityFeedItem, RecentWorkspaceItem, RoomSummary } from "@/lib/types";
import { useWorkspaceContext } from "@/providers/workspace-provider";

interface DashboardState {
  activities: ActivityFeedItem[];
  recentItems: RecentWorkspaceItem[];
  rooms: RoomSummary[];
}

const initialState: DashboardState = {
  activities: [],
  recentItems: [],
  rooms: [],
};

const severityBadgeClassName: Record<string, string> = {
  info: "border border-sky-400/20 bg-sky-500/14 text-sky-100",
  success: "border border-emerald-400/20 bg-emerald-500/14 text-emerald-100",
  warning: "border border-amber-400/20 bg-amber-500/14 text-amber-100",
  danger: "border border-rose-400/20 bg-rose-500/14 text-rose-100",
};

function getActivityIcon(item: ActivityFeedItem) {
  if (item.severity === "danger") {
    return ShieldAlert;
  }
  if (item.severity === "success") {
    return CheckCircle2;
  }
  return Clock3;
}

export default function DashboardPage() {
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const {
    selectedWorkspace,
    selectedWorkspaceId,
    setSelectedWorkspaceId,
    summary,
    refreshSummary,
    loading: loadingWorkspaces,
  } = useWorkspaceContext();
  const router = useRouter();
  const searchParams = useSearchParams();
  const workspaceIdFromQuery = searchParams.get("workspace_id");

  const [folderName, setFolderName] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [state, setState] = useState<DashboardState>(initialState);
  const [working, setWorking] = useState(false);
  const [uploading, setUploading] = useState(false);

  const recentItems = useMemo(
    () => state.recentItems.slice(0, 6),
    [state.recentItems],
  );
  const recentFilesCount = useMemo(
    () => state.recentItems.filter((item) => item.type === "file").length,
    [state.recentItems],
  );
  const activityItems = useMemo(() => state.activities.slice(0, 8), [state.activities]);
  const recentTeamSpaces = useMemo(() => state.rooms.slice(0, 3), [state.rooms]);
  const groupedActivityItems = useMemo(() => {
    const grouped: Record<"Today" | "Yesterday" | "Older", ActivityFeedItem[]> = {
      Today: [],
      Yesterday: [],
      Older: [],
    };

    for (const item of activityItems) {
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
  }, [activityItems]);

  const usedBytes = summary?.storage_used_bytes ?? selectedWorkspace?.storage_used_bytes ?? 0;
  const quotaBytes = summary?.storage_quota_bytes ?? selectedWorkspace?.storage_quota_bytes ?? 0;
  const hasQuota = Boolean(quotaBytes && quotaBytes > 0);
  const quotaPercent = hasQuota ? Math.min(100, Math.round((usedBytes / quotaBytes) * 100)) : 0;

  async function loadDashboard() {
    setLoading(true);
    setError(null);

    try {
      const [recentFilesResponse, feedResponse, roomsResponse] = await Promise.all([
        getRecentWorkspaceFiles({
          limit: 12,
          workspaceId: selectedWorkspaceId ?? undefined,
        }),
        getActivityFeed({
          limit: 20,
          workspaceId: selectedWorkspaceId ?? undefined,
        }),
        getRooms(),
      ]);

      setState({
        activities: feedResponse.items ?? [],
        recentItems: recentFilesResponse.items ?? [],
        rooms: roomsResponse,
      });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to load workspace home.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (loadingWorkspaces) {
      return;
    }

    void loadDashboard();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadingWorkspaces, selectedWorkspaceId]);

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
  }, [loadingWorkspaces, selectedWorkspaceId, setSelectedWorkspaceId, workspaceIdFromQuery]);

  async function handleUpload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }

    setUploading(true);
    try {
      await uploadEntityFile({
        file,
        workspaceId: selectedWorkspaceId ?? undefined,
      });
      await Promise.all([loadDashboard(), refreshSummary()]);
      toast({
        title: "Upload complete",
        description: `${file.name} is now available in ${selectedWorkspace?.name ?? "My Storage"}.`,
        tone: "success",
      });
    } catch (cause) {
      toast({
        title: "Upload failed",
        description: cause instanceof Error ? cause.message : "Unable to upload right now.",
        tone: "error",
      });
    } finally {
      setUploading(false);
      if (event.target) {
        event.target.value = "";
      }
    }
  }

  async function handleCreateFolder() {
    const normalizedName = folderName.trim();
    if (!normalizedName) {
      toast({
        title: "Folder name required",
        description: "Enter a folder name first.",
        tone: "error",
      });
      return;
    }

    setWorking(true);
    try {
      await createFolder({
        name: normalizedName,
        workspaceId: selectedWorkspaceId ?? undefined,
      });
      setFolderName("");
      await Promise.all([loadDashboard(), refreshSummary()]);
      toast({
        title: "Folder created",
        description: `${normalizedName} is ready.`,
        tone: "success",
      });
    } catch (cause) {
      toast({
        title: "Folder creation failed",
        description: cause instanceof Error ? cause.message : "Unable to create folder.",
        tone: "error",
      });
    } finally {
      setWorking(false);
    }
  }

  return (
    <>
      <input className="hidden" onChange={handleUpload} ref={fileInputRef} type="file" />

      <PageHeader
        actions={
          <>
            <Button className="h-11 rounded-[1.1rem] px-5" onClick={() => fileInputRef.current?.click()} type="button">
              <Upload className="size-4" />
              {uploading ? "Uploading..." : "Upload File"}
            </Button>
            <Button className="h-11 rounded-[1.1rem] px-5" onClick={() => void loadDashboard()} type="button" variant="outline">
              <RefreshCw className="size-4" />
              Refresh
            </Button>
          </>
        }
        badges={[
          { label: "PECS Operator Workspace", tone: "success" },
          { label: selectedWorkspace?.type ?? "workspace", tone: "default" },
        ]}
        description="A clean home for storage operations and team collaboration."
        meta={[
          { label: "Workspace", value: selectedWorkspace?.name ?? "My Storage" },
          { label: "Plan", value: summary?.plan ?? selectedWorkspace?.plan ?? "unknown" },
          { label: "Visible files", value: String(recentFilesCount) },
        ]}
        title="Home"
      />

      <div className="grid gap-6 xl:grid-cols-[1.05fr_0.95fr]">
        <Card className="bg-[linear-gradient(165deg,rgba(10,22,41,0.95),rgba(8,16,30,0.92))]">
          <CardHeader className="gap-3">
            <div>
              <p className="text-[0.72rem] font-semibold uppercase tracking-[0.22em] text-orange-300/85">Welcome</p>
              <CardTitle className="mt-2 text-[1.55rem] text-white">
                {selectedWorkspace?.name ?? "My Storage"} is ready
              </CardTitle>
            </div>
            <CardDescription>
              Upload files, create folders, and jump into team spaces quickly.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="grid gap-3 sm:grid-cols-3">
              <Button className="h-11 rounded-[1.05rem]" onClick={() => fileInputRef.current?.click()} type="button">
                <Upload className="size-4" />
                Upload File
              </Button>
              <Button asChild className="h-11 rounded-[1.05rem]" type="button" variant="outline">
                <Link href="/dashboard/storage">
                  Open My Storage
                  <ArrowRight className="size-4" />
                </Link>
              </Button>
              <Button
                className="h-11 rounded-[1.05rem]"
                onClick={handleCreateFolder}
                type="button"
                variant="outline"
              >
                <FolderPlus className="size-4" />
                {working ? "Creating..." : "Create Folder"}
              </Button>
            </div>

            <div className="rounded-[1.35rem] border border-white/10 bg-black/20 p-4">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">Quick folder</p>
              <div className="mt-3 flex gap-2">
                <Input
                  onChange={(event) => setFolderName(event.target.value)}
                  placeholder="Folder name"
                  value={folderName}
                />
                <Button onClick={handleCreateFolder} type="button" variant="outline">
                  Add
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-[linear-gradient(165deg,rgba(10,22,41,0.95),rgba(8,16,30,0.92))]">
          <CardHeader className="gap-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-[0.72rem] font-semibold uppercase tracking-[0.22em] text-orange-300/85">Storage Quota</p>
                <CardTitle className="mt-2 text-[1.35rem] text-white">{summary?.plan ?? selectedWorkspace?.plan ?? "Plan unavailable"}</CardTitle>
              </div>
              <div className="rounded-[1rem] border border-orange-400/20 bg-orange-500/12 p-2.5 text-orange-100">
                <HardDrive className="size-4" />
              </div>
            </div>
            <CardDescription>
              {hasQuota ? `${formatBytes(usedBytes)} used of ${formatBytes(quotaBytes)}` : "Quota is not configured for this workspace yet."}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="h-2 overflow-hidden rounded-full bg-white/12">
              <div
                className="h-full rounded-full bg-orange-400 transition-all duration-300"
                style={{ width: `${quotaPercent}%` }}
              />
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300">
              <Badge variant="outline">{quotaPercent}% used</Badge>
              <Badge variant="outline">Files: {summary?.files_count ?? selectedWorkspace?.files_count ?? 0}</Badge>
              <Badge variant="outline">Folders: {summary?.folders_count ?? selectedWorkspace?.folders_count ?? 0}</Badge>
            </div>
            {summary?.usage_warning ? (
              <p className="text-sm leading-6 text-amber-200">{summary.usage_warning}</p>
            ) : null}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
        <Card className="bg-[linear-gradient(180deg,rgba(255,255,255,0.07),rgba(255,255,255,0.03))]">
          <CardHeader className="gap-3">
            <div>
              <p className="text-[0.72rem] font-semibold uppercase tracking-[0.22em] text-orange-300/85">Recent Files</p>
              <CardTitle className="mt-2 text-[1.35rem] text-white">Latest files and folders in this workspace</CardTitle>
            </div>
            <CardDescription>Showing recent activity-based items from this workspace.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {loading ? (
              <TableSkeleton rows={6} />
            ) : error ? (
              <ErrorState
                description={error}
                eyebrow="Home"
                onAction={() => void loadDashboard()}
                title="Could not load recent files"
              />
            ) : recentItems.length === 0 ? (
              <EmptyState
                description="Upload your first file to start building this workspace."
                eyebrow="Recent Files"
                title="No files yet"
              />
            ) : (
              recentItems.map((item) => (
                <button
                  className="flex w-full items-center justify-between gap-3 rounded-[1.2rem] border border-white/8 bg-black/20 px-4 py-3 text-left transition-colors hover:bg-white/8"
                  key={item.id}
                  onClick={() => {
                    const targetWorkspaceId = item.workspace_id ?? selectedWorkspaceId;
                    const targetPath = targetWorkspaceId
                      ? `/dashboard/storage?workspace_id=${targetWorkspaceId}&entity_id=${item.id}`
                      : `/dashboard/storage?entity_id=${item.id}`;
                    router.push(targetPath);
                  }}
                  type="button"
                >
                  <div>
                    <p className="font-medium text-white">{item.name}</p>
                    <p className="mt-1 text-sm text-slate-300">
                      {item.type === "file" && item.size_bytes
                        ? `${formatBytes(item.size_bytes)} • ${formatRelativeTime(item.updated_at ?? item.created_at)}`
                        : item.type === "file"
                          ? formatRelativeTime(item.updated_at ?? item.created_at)
                          : `Folder • ${formatRelativeTime(item.updated_at ?? item.created_at)}`}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge className={getEntityTypeBadgeClassName(item.type)}>{formatEntityType(item.type)}</Badge>
                    {item.preview_available ? <Badge variant="outline">Preview</Badge> : null}
                  </div>
                </button>
              ))
            )}
          </CardContent>
        </Card>

        <Card className="bg-[linear-gradient(180deg,rgba(255,255,255,0.07),rgba(255,255,255,0.03))]">
          <CardHeader className="gap-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-[0.72rem] font-semibold uppercase tracking-[0.22em] text-orange-300/85">Activity Feed</p>
                <CardTitle className="mt-2 text-[1.35rem] text-white">Workspace timeline</CardTitle>
              </div>
              <div className="rounded-[1rem] border border-sky-400/20 bg-sky-500/12 p-2.5 text-sky-100">
                <Waypoints className="size-4" />
              </div>
            </div>
            <CardDescription>Recent actions scoped to the selected workspace.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {loading ? (
              <TableSkeleton rows={5} />
            ) : error ? (
              <ErrorState
                description={error}
                eyebrow="Activity Feed"
                onAction={() => void loadDashboard()}
                title="Could not load workspace activity"
              />
            ) : activityItems.length === 0 ? (
              <EmptyState
                description="No activity yet. Upload a file or create a folder to get started."
                eyebrow="Activity Feed"
                title="No activity yet"
              />
            ) : (
              (["Today", "Yesterday", "Older"] as const).map((bucket) => {
                const bucketItems = groupedActivityItems[bucket];
                if (bucketItems.length === 0) {
                  return null;
                }

                return (
                  <div className="space-y-3" key={bucket}>
                    <p className="text-[0.68rem] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
                      {bucket}
                    </p>
                    {bucketItems.map((item) => {
                      const Icon = getActivityIcon(item);
                      const targetRoute = item.target.route;
                      return (
                        <button
                          className="w-full rounded-[1.2rem] border border-white/8 bg-black/20 px-4 py-3 text-left transition-colors hover:bg-white/8"
                          key={item.id}
                          onClick={() => {
                            if (!targetRoute) {
                              return;
                            }
                            router.push(targetRoute);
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
                              <Badge className={severityBadgeClassName[item.severity] ?? severityBadgeClassName.info}>
                                {item.severity}
                              </Badge>
                            </div>
                          </div>
                          <div className="mt-2 flex items-center justify-between gap-3">
                            <p className="text-xs text-slate-400">{formatDateTime(item.created_at)}</p>
                            {targetRoute ? (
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

      <Card className="bg-[linear-gradient(180deg,rgba(255,255,255,0.07),rgba(255,255,255,0.03))]">
        <CardHeader className="gap-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-[0.72rem] font-semibold uppercase tracking-[0.22em] text-orange-300/85">Team Spaces</p>
              <CardTitle className="mt-2 text-[1.35rem] text-white">Recent collaboration spaces</CardTitle>
            </div>
            <div className="rounded-[1rem] border border-sky-400/20 bg-sky-500/12 p-2.5 text-sky-100">
              <Waypoints className="size-4" />
            </div>
          </div>
          <CardDescription>Showing up to 3 team spaces.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {loading ? (
            <TableSkeleton rows={3} />
          ) : error ? (
            <ErrorState
              description={error}
              eyebrow="Team Spaces"
              onAction={() => void loadDashboard()}
              title="Could not load team spaces"
            />
          ) : recentTeamSpaces.length === 0 ? (
            <EmptyState
              description="Create a team space to collaborate with your members."
              eyebrow="Team Spaces"
              title="No team spaces yet"
            />
          ) : (
            recentTeamSpaces.map((room) => (
              <Link
                className="block rounded-[1.2rem] border border-white/8 bg-black/20 px-4 py-3 transition-colors hover:bg-white/8"
                href={`/dashboard/rooms?room_id=${room.id}`}
                key={room.id}
              >
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="font-medium text-white">{room.name}</p>
                    <p className="mt-1 text-sm text-slate-300">
                      {room.member_count} members • {room.entity_count} entities
                    </p>
                  </div>
                  <Badge className={getRoomRoleBadgeClassName(room.current_user_role ?? "viewer")}>
                    {room.current_user_role ?? "viewer"}
                  </Badge>
                </div>
              </Link>
            ))
          )}
        </CardContent>
      </Card>
    </>
  );
}
