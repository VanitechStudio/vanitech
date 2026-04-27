"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Clock3,
  FolderKanban,
  Layers3,
  RefreshCw,
  Sparkles,
  Star,
  Upload,
  UsersRound,
} from "lucide-react";

import { PageHeader } from "@/components/layout/page-header";
import { QuickActionCard } from "@/components/layout/quick-action-card";
import { SectionCard } from "@/components/layout/section-card";
import { StorageQuotaCard } from "@/components/layout/storage-quota-card";
import { EmptyState, ErrorState, TableSkeleton } from "@/components/state/feedback-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { getActivityFeed, getMe, getRecentWorkspaceFiles, getRooms, uploadEntityFile } from "@/lib/api";
import { formatDateTime, formatRelativeTime, getAuditActionClassName } from "@/lib/format";
import type { ActivityFeedItem, RecentWorkspaceItem, RoomSummary } from "@/lib/types";
import { getLastRoom } from "@/lib/workspace";
import { useWorkspaceContext } from "@/providers/workspace-provider";

interface HomeState {
  activity: ActivityFeedItem[];
  recentFiles: RecentWorkspaceItem[];
  rooms: RoomSummary[];
}

interface QuickAccessItem {
  id: string;
  name: string;
  route: string;
  score: number;
  updatedAt?: string | null;
}

const initialState: HomeState = {
  activity: [],
  recentFiles: [],
  rooms: [],
};

function buildGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) {
    return "Good morning";
  }
  if (hour < 18) {
    return "Good afternoon";
  }
  return "Good evening";
}

function buildStorageHref(params: { entityId?: string | null; workspaceId?: string | null }) {
  const searchParams = new URLSearchParams();

  if (params.workspaceId) {
    searchParams.set("workspace_id", params.workspaceId);
  }

  if (params.entityId) {
    searchParams.set("entity_id", params.entityId);
  }

  const query = searchParams.toString();
  return query ? `/dashboard/storage?${query}` : "/dashboard/storage";
}

function getFriendlyName(name?: string | null, email?: string | null) {
  const trimmedName = name?.trim();
  if (trimmedName) {
    return trimmedName.split(" ")[0];
  }

  if (email?.includes("@")) {
    return email.split("@")[0];
  }

  return null;
}

function buildQuickAccess(params: {
  activity: ActivityFeedItem[];
  recentFiles: RecentWorkspaceItem[];
  selectedWorkspaceId?: string | null;
}) {
  const scoreMap = new Map<string, QuickAccessItem>();

  for (const file of params.recentFiles) {
    const route = buildStorageHref({
      entityId: file.id,
      workspaceId: file.workspace_id ?? params.selectedWorkspaceId ?? undefined,
    });

    scoreMap.set(file.id, {
      id: file.id,
      name: file.name,
      route,
      score: 3,
      updatedAt: file.updated_at ?? file.created_at,
    });
  }

  for (const item of params.activity) {
    const targetId = item.target.id;
    if (!targetId || (item.target.type !== "file" && item.target.type !== "folder")) {
      continue;
    }

    const isImportant =
      item.action.includes("upload") || item.action.includes("delete") || item.action.includes("rename");

    const current = scoreMap.get(targetId);
    const fallbackRoute = buildStorageHref({
      entityId: targetId,
      workspaceId: item.target.workspace_id ?? params.selectedWorkspaceId ?? undefined,
    });

    scoreMap.set(targetId, {
      id: targetId,
      name: current?.name ?? item.target.name ?? item.label,
      route: current?.route ?? item.target.route ?? fallbackRoute,
      score: (current?.score ?? 0) + (isImportant ? 2 : 1),
      updatedAt: current?.updatedAt ?? item.created_at,
    });
  }

  return Array.from(scoreMap.values())
    .sort((left, right) => right.score - left.score)
    .slice(0, 5);
}

export default function DashboardPage() {
  const { toast } = useToast();
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const {
    isWriteBlocked,
    isReadOnly,
    selectedWorkspace,
    selectedWorkspaceId,
    summary,
    refreshSummary,
    writeBlockReason,
    loading: loadingWorkspaces,
  } = useWorkspaceContext();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [state, setState] = useState<HomeState>(initialState);
  const [lastRoom, setLastRoom] = useState<{ id: string; name: string } | null>(null);
  const [displayName, setDisplayName] = useState<string | null>(null);

  useEffect(() => {
    setLastRoom(getLastRoom());
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function loadProfile() {
      try {
        const me = await getMe();
        if (!cancelled) {
          setDisplayName(getFriendlyName(me.name, me.email));
        }
      } catch {
        if (!cancelled) {
          setDisplayName(null);
        }
      }
    }

    void loadProfile();

    return () => {
      cancelled = true;
    };
  }, []);

  async function loadHome() {
    setLoading(true);
    setError(null);

    try {
      const [activityResponse, recentFilesResponse, roomsResponse] = await Promise.all([
        getActivityFeed({
          limit: 8,
          workspaceId: selectedWorkspaceId ?? undefined,
        }),
        getRecentWorkspaceFiles({
          limit: 10,
          workspaceId: selectedWorkspaceId ?? undefined,
        }),
        getRooms(),
      ]);

      setState({
        activity: activityResponse.items ?? [],
        recentFiles: recentFilesResponse.items ?? [],
        rooms: roomsResponse ?? [],
      });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to load Home right now.");
      setState(initialState);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (loadingWorkspaces) {
      return;
    }
    void loadHome();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadingWorkspaces, selectedWorkspaceId]);

  async function handleUpload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }

    if (isWriteBlocked) {
      toast({
        title: "Upload unavailable",
        description: writeBlockReason ?? "This workspace is currently read-only.",
        tone: "error",
      });
      if (event.target) {
        event.target.value = "";
      }
      return;
    }

    setUploading(true);
    try {
      await uploadEntityFile({
        file,
        workspaceId: selectedWorkspaceId ?? undefined,
      });
      await Promise.all([refreshSummary(), loadHome()]);
      toast({
        title: "Upload complete",
        description: `${file.name} is now in My Files.`,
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

  const usedBytes = summary?.storage_used_bytes ?? selectedWorkspace?.storage_used_bytes ?? 0;
  const quotaBytes = summary?.storage_quota_bytes ?? selectedWorkspace?.storage_quota_bytes ?? 0;
  const greeting = useMemo(() => buildGreeting(), []);
  const greetingWithName = displayName ? `${greeting}, ${displayName}` : `${greeting}`;
  const topRoom = state.rooms[0] ?? null;

  const recentFiles = useMemo(() => state.recentFiles.slice(0, 6), [state.recentFiles]);

  const quickAccess = useMemo(
    () =>
      buildQuickAccess({
        activity: state.activity,
        recentFiles: state.recentFiles,
        selectedWorkspaceId,
      }),
    [selectedWorkspaceId, state.activity, state.recentFiles],
  );

  const continueFile = recentFiles[0] ?? null;

  return (
    <>
      <input className="hidden" onChange={handleUpload} ref={fileInputRef} type="file" />

      <PageHeader
        actions={
          <>
            <Button
              className="h-11 rounded-[1.1rem] px-5"
              disabled={isWriteBlocked}
              onClick={() => fileInputRef.current?.click()}
              type="button"
            >
              <Upload className="size-4" />
              {isReadOnly ? "Read-only" : isWriteBlocked ? "Upload disabled" : uploading ? "Uploading..." : "Upload file"}
            </Button>
            <Button className="h-11 rounded-[1.1rem] px-5" onClick={() => void loadHome()} type="button" variant="outline">
              <RefreshCw className="size-4" />
              Refresh
            </Button>
          </>
        }
        badges={[
          { label: "Vanium Home", tone: "success" },
          { label: selectedWorkspace?.name ?? "Workspace", tone: "default" },
        ]}
        description={`${greetingWithName}. Your workspace is ready with quick access, recent files, and smart continuity.`}
        meta={[
          { label: "Recent files", value: String(recentFiles.length) },
          { label: "Quick access", value: String(quickAccess.length) },
          { label: "Teams", value: String(state.rooms.length) },
        ]}
        title="Home"
      />

      <div className="grid gap-6 xl:grid-cols-[1.08fr_0.92fr]">
        <SectionCard description="Jump into what you need most." eyebrow="Quick actions" title="Get started">
          <div className="grid gap-3 sm:grid-cols-2">
            <QuickActionCard
              description={
                isWriteBlocked
                  ? (writeBlockReason ?? "Uploads are currently disabled.")
                  : "Add a document, image, or any file."
              }
              disabled={isWriteBlocked}
              icon={Upload}
              label="Upload file"
              onClick={() => fileInputRef.current?.click()}
            />
            <QuickActionCard
              description="Browse your folders and files."
              href="/dashboard/storage"
              icon={FolderKanban}
              label="Open My Files"
            />
            <QuickActionCard
              description="See what your teammates shared with you."
              href="/dashboard/shared"
              icon={Layers3}
              label="View Shared"
            />
            <QuickActionCard
              description="Open team spaces and collaborate."
              href="/dashboard/rooms"
              icon={UsersRound}
              label="Open Teams"
            />
          </div>
        </SectionCard>

        <StorageQuotaCard
          ctaLabel="Upgrade (coming soon)"
          onCtaClick={() =>
            toast({
              title: "Upgrade flow coming soon",
              description: "Plan upgrades will be wired in a later phase.",
              tone: "success",
            })
          }
          plan={summary?.plan ?? selectedWorkspace?.plan}
          quotaBytes={quotaBytes}
          usedBytes={usedBytes}
          warning={summary?.usage_warning}
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.05fr_0.95fr]">
        <SectionCard description="Latest actions across your selected workspace." eyebrow="Recent activity" title="Activity preview">
          {loading ? (
            <TableSkeleton rows={6} />
          ) : error ? (
            <ErrorState description={error} eyebrow="Home" onAction={() => void loadHome()} title="Could not load activity" />
          ) : state.activity.length === 0 ? (
            <EmptyState description="Upload a file or create a folder to start activity." eyebrow="Activity" title="No activity yet" />
          ) : (
            <div className="space-y-3">
              {state.activity.slice(0, 6).map((item) => (
                <button
                  className="w-full rounded-[1.15rem] border border-white/8 bg-black/20 px-4 py-3 text-left transition-colors hover:bg-white/8"
                  key={item.id}
                  onClick={() => {
                    if (item.target.route) {
                      router.push(item.target.route);
                    }
                  }}
                  type="button"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="font-medium text-white">{item.label}</p>
                      <p className="mt-1 text-sm text-slate-300">{item.description}</p>
                      <p className="mt-1 text-xs text-slate-400">
                        {item.actor.name ?? item.actor.email ?? "System"} • {formatRelativeTime(item.created_at)}
                      </p>
                    </div>
                    <Badge className={getAuditActionClassName(item.action)}>{item.action.replaceAll("_", " ")}</Badge>
                  </div>
                </button>
              ))}
              <div>
                <Button asChild className="h-10 rounded-[0.95rem] px-4" type="button" variant="outline">
                  <Link href="/dashboard/activity">
                    Open Activity
                    <ArrowRight className="size-4" />
                  </Link>
                </Button>
              </div>
            </div>
          )}
        </SectionCard>

        <SectionCard
          description="Recent files, quick access, and continuity in one personal workspace panel."
          eyebrow="Workspace intelligence"
          title="Smart workspace"
        >
          {loading ? (
            <TableSkeleton rows={6} />
          ) : error ? (
            <ErrorState description={error} eyebrow="Home" onAction={() => void loadHome()} title="Could not load workspace insights" />
          ) : (
            <div className="space-y-4">
              <div className="rounded-[1.2rem] border border-white/8 bg-black/20 p-4">
                <div className="flex items-center gap-2 text-slate-100">
                  <Star className="size-4 text-orange-200" />
                  <p className="text-sm font-semibold">Quick Access</p>
                </div>
                {quickAccess.length === 0 ? (
                  <p className="mt-2 text-sm text-slate-300">Quick Access will appear as you work across files and teams.</p>
                ) : (
                  <div className="mt-3 space-y-2">
                    {quickAccess.map((item) => (
                      <button
                        className="flex w-full items-center justify-between gap-2 rounded-[0.95rem] border border-white/8 bg-white/4 px-3 py-2 text-left transition-colors hover:bg-white/10"
                        key={item.id}
                        onClick={() => router.push(item.route)}
                        type="button"
                      >
                        <span className="truncate text-sm text-slate-100">{item.name}</span>
                        <Badge variant="outline">{item.score} uses</Badge>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-[1.2rem] border border-white/8 bg-black/20 p-4">
                <div className="flex items-center gap-2 text-slate-100">
                  <Clock3 className="size-4 text-orange-200" />
                  <p className="text-sm font-semibold">Recent Files</p>
                </div>
                {recentFiles.length === 0 ? (
                  <p className="mt-2 text-sm text-slate-300">No recent files yet.</p>
                ) : (
                  <div className="mt-3 space-y-2">
                    {recentFiles.slice(0, 4).map((file) => (
                      <button
                        className="w-full rounded-[0.95rem] border border-white/8 bg-white/4 px-3 py-2 text-left transition-colors hover:bg-white/10"
                        key={file.id}
                        onClick={() =>
                          router.push(
                            buildStorageHref({
                              entityId: file.id,
                              workspaceId: file.workspace_id ?? selectedWorkspaceId ?? undefined,
                            }),
                          )
                        }
                        type="button"
                      >
                        <p className="truncate text-sm font-medium text-slate-100">{file.name}</p>
                        <p className="mt-1 text-xs text-slate-400">
                          {formatRelativeTime(file.updated_at ?? file.created_at)} • {formatDateTime(file.updated_at ?? file.created_at)}
                        </p>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-[1.2rem] border border-white/8 bg-black/20 p-4">
                <div className="flex items-center gap-2 text-slate-100">
                  <Sparkles className="size-4 text-orange-200" />
                  <p className="text-sm font-semibold">Continue where you left off</p>
                </div>
                <div className="mt-3 grid gap-2">
                  <div className="rounded-[0.95rem] border border-white/8 bg-white/4 px-3 py-2">
                    <p className="text-xs uppercase tracking-[0.16em] text-slate-300">Workspace</p>
                    <p className="mt-1 text-sm font-semibold text-white">{selectedWorkspace?.name ?? "My workspace"}</p>
                  </div>
                  <div className="rounded-[0.95rem] border border-white/8 bg-white/4 px-3 py-2">
                    <p className="text-xs uppercase tracking-[0.16em] text-slate-300">Team</p>
                    <p className="mt-1 text-sm font-semibold text-white">{lastRoom?.name ?? topRoom?.name ?? "No team opened yet"}</p>
                    {lastRoom ? (
                      <Button asChild className="mt-2 h-8 rounded-[0.8rem] px-3" type="button" variant="outline">
                        <Link href={`/dashboard/rooms?room_id=${lastRoom.id}`}>Open team</Link>
                      </Button>
                    ) : null}
                  </div>
                  <div className="rounded-[0.95rem] border border-white/8 bg-white/4 px-3 py-2">
                    <p className="text-xs uppercase tracking-[0.16em] text-slate-300">Last file</p>
                    <p className="mt-1 truncate text-sm font-semibold text-white">{continueFile?.name ?? "No file opened yet"}</p>
                    {continueFile ? (
                      <Button
                        className="mt-2 h-8 rounded-[0.8rem] px-3"
                        onClick={() =>
                          router.push(
                            buildStorageHref({
                              entityId: continueFile.id,
                              workspaceId: continueFile.workspace_id ?? selectedWorkspaceId ?? undefined,
                            }),
                          )
                        }
                        type="button"
                        variant="outline"
                      >
                        Resume file
                      </Button>
                    ) : null}
                  </div>
                </div>
              </div>
            </div>
          )}
        </SectionCard>
      </div>
    </>
  );
}
