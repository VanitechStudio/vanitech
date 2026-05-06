"use client";

import Link from "next/link";
import { ChangeEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Clock3, FolderPlus, HardDrive, Layers3, Sparkles, Upload, UsersRound } from "lucide-react";

import { CreateFolderModal } from "@/components/modals/create-folder-modal";
import { CreateWorkspaceModal } from "@/components/modals/create-workspace-modal";
import { PageHeader } from "@/components/layout/page-header";
import { QuickActionCard } from "@/components/layout/quick-action-card";
import { SectionCard } from "@/components/layout/section-card";
import { StatCard } from "@/components/layout/stat-card";
import { StorageUsageCard } from "@/components/layout/storage-usage-card";
import { EmptyState, ErrorState, LoadingPanel } from "@/components/state/feedback-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import {
  createFolder,
  createRoom,
  getActivityFeed,
  getUploadErrorMessage,
  getRecentWorkspaceFiles,
  uploadEntityFile,
} from "@/lib/api";
import { ACTIVITY_RANGE_OPTIONS, type ActivityRange, filterActivityByRange } from "@/lib/activity-range";
import { formatDateTime, formatRelativeTime } from "@/lib/format";
import type { ActivityFeedItem, RecentWorkspaceItem } from "@/lib/types";
import { useWorkspaceContext } from "@/providers/workspace-provider";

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

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) {
    return "Good morning";
  }
  if (hour < 18) {
    return "Good afternoon";
  }
  return "Good evening";
}

const FILES_PAGE_SIZE = 5;
type DashboardTab = "overview" | "storage" | "activity";
const DASHBOARD_TABS: Array<{ id: DashboardTab; label: string }> = [
  { id: "overview", label: "Overview" },
  { id: "storage", label: "Storage" },
  { id: "activity", label: "Activity" },
];

function preserveScrollPosition(anchor: HTMLDivElement | null, update: () => void) {
  if (!anchor) {
    update();
    return;
  }

  const previousTop = anchor.getBoundingClientRect().top;
  update();

  window.requestAnimationFrame(() => {
    const nextTop = anchor.getBoundingClientRect().top;
    const delta = nextTop - previousTop;
    if (Math.abs(delta) > 0.5) {
      window.scrollBy({ top: delta });
    }
  });
}

export default function DashboardPage() {
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const {
    isWriteBlocked,
    loading: loadingWorkspaces,
    plan,
    refreshSummary,
    selectedWorkspace,
    selectedWorkspaceId,
    summary,
    usage,
    writeBlockReason,
  } = useWorkspaceContext();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [recentFiles, setRecentFiles] = useState<RecentWorkspaceItem[]>([]);
  const [recentActivity, setRecentActivity] = useState<ActivityFeedItem[]>([]);
  const [uploading, setUploading] = useState(false);
  const [creatingFolder, setCreatingFolder] = useState(false);
  const [creatingWorkspace, setCreatingWorkspace] = useState(false);
  const [folderModalOpen, setFolderModalOpen] = useState(false);
  const [workspaceModalOpen, setWorkspaceModalOpen] = useState(false);
  const [dashboardTab, setDashboardTab] = useState<DashboardTab>("overview");
  const [visibleFilesCount, setVisibleFilesCount] = useState(FILES_PAGE_SIZE);
  const [activityRange, setActivityRange] = useState<ActivityRange>("1m");
  const [showActivityTopFade, setShowActivityTopFade] = useState(false);
  const [showActivityBottomFade, setShowActivityBottomFade] = useState(false);
  const filesListAnchorRef = useRef<HTMLDivElement | null>(null);
  const activityScrollRef = useRef<HTMLDivElement | null>(null);

  async function loadHome() {
    setLoading(true);
    setError(null);

    try {
      const [recentFilesResponse, activityResponse] = await Promise.all([
        getRecentWorkspaceFiles({
          limit: 12,
          workspaceId: selectedWorkspaceId ?? undefined,
        }),
        getActivityFeed({
          limit: 120,
          workspaceId: selectedWorkspaceId ?? undefined,
        }),
      ]);

      setRecentFiles(recentFilesResponse.items ?? []);
      setRecentActivity(activityResponse.items ?? []);
    } catch (cause) {
      setRecentFiles([]);
      setRecentActivity([]);
      setError(cause instanceof Error ? cause.message : "Unable to load your dashboard right now.");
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

  useEffect(() => {
    function handleRefreshRequest() {
      void loadHome();
    }

    window.addEventListener("vanium:page-refresh-request", handleRefreshRequest);
    return () => {
      window.removeEventListener("vanium:page-refresh-request", handleRefreshRequest);
    };
  }, []);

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
        description: `${file.name} is now in My Storage.`,
        tone: "success",
      });
    } catch (cause) {
      toast({
        title: "Upload failed",
        description: getUploadErrorMessage(cause),
        tone: "error",
      });
    } finally {
      setUploading(false);
      if (event.target) {
        event.target.value = "";
      }
    }
  }

  async function handleCreateFolder(name: string) {
    if (isWriteBlocked) {
      toast({
        title: "Action unavailable",
        description: writeBlockReason ?? "This workspace is currently read-only.",
        tone: "error",
      });
      return;
    }

    setCreatingFolder(true);
    try {
      await createFolder({
        name,
        workspaceId: selectedWorkspaceId ?? undefined,
      });
      await Promise.all([refreshSummary(), loadHome()]);
      toast({
        title: "Folder created",
        description: `${name} was created in My Storage.`,
        tone: "success",
      });
    } catch (cause) {
      toast({
        title: "Create folder failed",
        description: cause instanceof Error ? cause.message : "Unable to create folder.",
        tone: "error",
      });
      throw cause;
    } finally {
      setCreatingFolder(false);
    }
  }

  async function handleCreateWorkspace(name: string) {
    if (isWriteBlocked) {
      toast({
        title: "Action unavailable",
        description: writeBlockReason ?? "This workspace is currently read-only.",
        tone: "error",
      });
      return;
    }

    setCreatingWorkspace(true);
    try {
      await createRoom(name);
      await loadHome();
      toast({
        title: "Workspace created",
        description: `${name} is now available under Team Workspaces.`,
        tone: "success",
      });
    } catch (cause) {
      toast({
        title: "Create workspace failed",
        description: cause instanceof Error ? cause.message : "Unable to create workspace.",
        tone: "error",
      });
      throw cause;
    } finally {
      setCreatingWorkspace(false);
    }
  }

  const greeting = useMemo(() => getGreeting(), []);
  const visibleFiles = useMemo(() => recentFiles.slice(0, visibleFilesCount), [recentFiles, visibleFilesCount]);
  const filteredActivity = useMemo(
    () => filterActivityByRange(recentActivity, activityRange),
    [activityRange, recentActivity],
  );
  const canShowMoreFiles = visibleFilesCount < recentFiles.length;
  const canCollapseFiles = recentFiles.length > FILES_PAGE_SIZE && visibleFilesCount > FILES_PAGE_SIZE;
  const hasFileData = recentFiles.length > 0;
  const hasActivityData = recentActivity.length > 0;
  const showOverviewStats = loading || error || hasFileData || hasActivityData;
  const showStorageRecentSection = loading || error || hasFileData;

  useEffect(() => {
    setVisibleFilesCount(FILES_PAGE_SIZE);
    setActivityRange("1m");
  }, [selectedWorkspaceId]);

  const updateActivityFades = useCallback(() => {
    const node = activityScrollRef.current;
    if (!node) {
      setShowActivityTopFade(false);
      setShowActivityBottomFade(false);
      return;
    }

    const hasOverflow = node.scrollHeight - node.clientHeight > 8;
    const nearTop = node.scrollTop <= 8;
    const nearBottom = node.scrollTop + node.clientHeight >= node.scrollHeight - 8;
    setShowActivityTopFade(hasOverflow && !nearTop);
    setShowActivityBottomFade(hasOverflow && !nearBottom);
  }, []);

  useEffect(() => {
    const node = activityScrollRef.current;
    if (node) {
      node.scrollTop = 0;
    }
    const handle = window.requestAnimationFrame(updateActivityFades);
    return () => {
      window.cancelAnimationFrame(handle);
    };
  }, [activityRange, dashboardTab, filteredActivity.length, updateActivityFades]);

  const renderedStorageRecentFileRows = useMemo(
    () =>
      visibleFiles.map((file) => (
        <Link
          className="animate-in fade-in-0 slide-in-from-bottom-1 block rounded-xl border border-white/10 bg-black/20 p-5 transition-[transform,border-color,background-color,box-shadow] duration-300 hover:-translate-y-0.5 hover:border-white/18 hover:bg-white/8 hover:shadow-[0_16px_36px_-28px_rgba(3,9,20,0.84)]"
          href={buildStorageHref({
            entityId: file.id,
            workspaceId: file.workspace_id,
          })}
          key={file.id}
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-sm font-medium text-white">{file.name}</p>
              <p className="mt-1 text-xs text-slate-300/78">{file.type}</p>
            </div>
            <p className="text-xs text-slate-400">{formatRelativeTime(file.updated_at ?? file.created_at)}</p>
          </div>
        </Link>
      )),
    [visibleFiles],
  );

  const renderedActivityLogRows = useMemo(
    () =>
      filteredActivity.map((item) => (
        <div
          className="rounded-xl border border-white/10 bg-black/20 p-5 transition-colors duration-200 hover:bg-white/6"
          key={item.id}
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-white">{item.label}</p>
              <p className="mt-1 text-xs text-slate-300/78">{item.description}</p>
            </div>
            <p className="text-xs text-slate-400">{formatRelativeTime(item.created_at)}</p>
          </div>
          <p className="mt-2 text-xs text-slate-400">{formatDateTime(item.created_at)}</p>
        </div>
      )),
    [filteredActivity],
  );

  return (
    <>
      <input className="hidden" onChange={handleUpload} ref={fileInputRef} type="file" />

      <CreateFolderModal
        loading={creatingFolder}
        onClose={() => setFolderModalOpen(false)}
        onSubmit={handleCreateFolder}
        open={folderModalOpen}
      />
      <CreateWorkspaceModal
        loading={creatingWorkspace}
        onClose={() => setWorkspaceModalOpen(false)}
        onSubmit={handleCreateWorkspace}
        open={workspaceModalOpen}
      />

      <PageHeader
        badges={[
          { label: selectedWorkspace?.name ?? "Workspace", tone: "neutral" },
          { label: "Workspace home", tone: "success" },
        ]}
        description="Your workspace home for files, recent activity, and everyday team collaboration."
        meta={[
          { label: "Recent files", value: String(recentFiles.length) },
          { label: "Activity logs", value: String(recentActivity.length) },
          { label: "Workspace", value: selectedWorkspace?.name ?? "My Storage" },
        ]}
        title={`${greeting}, welcome back`}
      />

      <div className="space-y-10">
        <section className="vanium-glass-soft rounded-[1.2rem] p-3">
          <div className="flex flex-wrap items-center gap-2">
            {DASHBOARD_TABS.map((tab) => (
              <button
                className={`rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                  dashboardTab === tab.id
                    ? "bg-orange-500 text-white shadow-[0_16px_36px_-20px_rgba(249,115,22,0.7)]"
                    : "bg-white/6 text-slate-200 hover:-translate-y-0.5 hover:bg-white/10 hover:text-white"
                }`}
                key={tab.id}
                onClick={() => setDashboardTab(tab.id)}
                type="button"
              >
                {tab.label}
              </button>
            ))}
          </div>
        </section>

        {dashboardTab === "overview" ? (
          <div className="space-y-10 animate-in fade-in-0 slide-in-from-bottom-1 duration-300">
            <section className="vanium-glass rounded-[1.5rem] p-7">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-xs uppercase tracking-[0.16em] text-orange-300/85">Welcome</p>
                  <h2 className="mt-1 text-2xl font-semibold text-white">Start where you left off</h2>
                  <p className="mt-2 text-sm text-slate-300/78">
                    Upload files, create folders, and manage your team workspaces from one place.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Badge className="h-5 px-2 text-[0.68rem]" variant="outline">Simple file home</Badge>
                  <Badge className="h-5 px-2 text-[0.68rem]" variant="outline">Fast recent access</Badge>
                  <Badge className="h-5 px-2 text-[0.68rem]" variant="outline">Safe sharing</Badge>
                </div>
              </div>
            </section>

            {showOverviewStats ? (
              <div className="grid gap-6 md:grid-cols-3">
                <StatCard
                  description="Files you can jump back into right now."
                  icon={HardDrive}
                  label="Recent files"
                  tone="sky"
                  value={recentFiles.length}
                />
                <StatCard
                  description="Latest workspace actions captured in your feed."
                  icon={Clock3}
                  label="Recent activity"
                  tone="emerald"
                  value={recentActivity.length}
                />
                <StatCard
                  description="Workspace currently in focus."
                  icon={Layers3}
                  label="Workspace"
                  tone="amber"
                  value={selectedWorkspace?.name ?? "My Storage"}
                />
              </div>
            ) : (
              <section className="vanium-glass-soft rounded-[1.2rem] p-5">
                <p className="text-sm font-medium text-white">Nothing here yet</p>
                <p className="mt-2 text-sm text-slate-300/78">
                  Upload your first file or create a workspace to start using your dashboard.
                </p>
              </section>
            )}

            <SectionCard
              description="Primary actions for everyday storage work."
              eyebrow="Primary Actions"
              title="Start with one click"
            >
              <div className="grid gap-6 [grid-template-columns:repeat(auto-fit,minmax(260px,1fr))]">
                <QuickActionCard
                  description="Upload a file directly into your current storage location."
                  disabled={isWriteBlocked}
                  icon={Upload}
                  label={uploading ? "Uploading..." : "Upload File"}
                  onClick={() => fileInputRef.current?.click()}
                />
                <QuickActionCard
                  description="Create a folder to organize your workspace clearly."
                  disabled={isWriteBlocked}
                  icon={FolderPlus}
                  label="Create Folder"
                  onClick={() => setFolderModalOpen(true)}
                />
                <QuickActionCard
                  description="Create a team workspace for shared files and member access."
                  disabled={isWriteBlocked}
                  icon={UsersRound}
                  label="Create Workspace"
                  onClick={() => setWorkspaceModalOpen(true)}
                />
                <QuickActionCard
                  description="Open your main storage explorer to browse files and folders."
                  href="/dashboard/storage"
                  icon={Sparkles}
                  label="Open My Storage"
                />
              </div>
            </SectionCard>
          </div>
        ) : null}

        {dashboardTab === "storage" ? (
          <div className="space-y-10 animate-in fade-in-0 slide-in-from-bottom-1 duration-300">
            <SectionCard description="Quick overview of your active plan and usage." eyebrow="Storage Overview" title="Storage overview">
              <StorageUsageCard
                onUpgrade={() => {
                  toast({
                    title: "Upgrade flow coming soon",
                    description: "Plan upgrades will be available soon.",
                    tone: "success",
                  });
                }}
                plan={summary?.plan ?? plan}
                quotaBytes={summary?.storage_quota_bytes ?? usage.quotaBytes}
                usedBytes={summary?.storage_used_bytes ?? usage.usedBytes}
                warning={summary?.usage_warning}
              />
            </SectionCard>

            {showStorageRecentSection ? (
              <SectionCard
                description="Recent files help you jump back into current work instantly."
                eyebrow="Recent Files"
                title="Continue where you left off"
              >
                {loading ? (
                  <LoadingPanel
                    className="border-none bg-transparent p-0 text-left shadow-none"
                    description="Loading your recent files."
                    title="Preparing recent files"
                  />
                ) : error ? (
                  <ErrorState
                    className="border-none bg-transparent p-0 text-left shadow-none"
                    description={error}
                    eyebrow="Recent Files"
                    onAction={() => void loadHome()}
                    title="Could not load recent files"
                  />
                ) : (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs text-slate-400">
                        Showing {Math.min(visibleFilesCount, recentFiles.length)} of {recentFiles.length} files
                      </p>
                      <div className="flex items-center gap-2">
                        {canShowMoreFiles ? (
                          <button
                            className="vanium-pressable rounded-lg border border-white/12 bg-white/6 px-3 py-2 text-xs font-medium text-white transition-colors duration-200 hover:bg-white/10"
                            onClick={() =>
                              preserveScrollPosition(filesListAnchorRef.current, () =>
                                setVisibleFilesCount((current) => Math.min(current + FILES_PAGE_SIZE, recentFiles.length)),
                              )
                            }
                            type="button"
                          >
                            Show more
                          </button>
                        ) : null}
                        {canCollapseFiles ? (
                          <button
                            className="vanium-pressable rounded-lg border border-white/12 bg-white/4 px-3 py-2 text-xs font-medium text-slate-200 transition-colors duration-200 hover:bg-white/8"
                            onClick={() =>
                              preserveScrollPosition(filesListAnchorRef.current, () => setVisibleFilesCount(FILES_PAGE_SIZE))
                            }
                            type="button"
                          >
                            Collapse
                          </button>
                        ) : null}
                      </div>
                    </div>

                    <div className="relative overflow-hidden" ref={filesListAnchorRef}>
                      <div className="space-y-4 transition-all duration-300">
                        {renderedStorageRecentFileRows}
                      </div>
                      {canShowMoreFiles ? (
                        <div className="vanium-fade-bottom pointer-events-none absolute inset-x-0 bottom-0 h-16" />
                      ) : null}
                    </div>

                    <div className="flex justify-end">
                      <Button asChild className="h-9 rounded-lg px-3" type="button" variant="ghost">
                        <Link href="/dashboard/recent">View all</Link>
                      </Button>
                    </div>
                  </div>
                )}
              </SectionCard>
            ) : (
              <section className="vanium-glass-soft rounded-[1.2rem] p-5">
                <p className="text-sm font-medium text-white">No recent files yet</p>
                <p className="mt-2 text-sm text-slate-300/78">
                  Upload or open files and they will appear here.
                </p>
              </section>
            )}
          </div>
        ) : null}

        {dashboardTab === "activity" ? (
          <div className="space-y-10 animate-in fade-in-0 slide-in-from-bottom-1 duration-300">
            <SectionCard description="Recent activity in your workspace." eyebrow="Activity" title="Latest actions">
              {loading ? (
                <LoadingPanel
                  className="border-none bg-transparent p-0 text-left shadow-none"
                  description="Loading recent activity."
                  title="Preparing activity"
                />
              ) : error ? (
                <ErrorState
                  className="border-none bg-transparent p-0 text-left shadow-none"
                  description={error}
                  eyebrow="Activity"
                  onAction={() => void loadHome()}
                  title="Could not load activity"
                />
              ) : recentActivity.length === 0 ? (
                <EmptyState
                  className="border-none bg-transparent p-0 text-left shadow-none"
                  description="Upload a file or create a folder to start your activity timeline."
                  eyebrow="Activity"
                  title="No activity yet"
                />
              ) : (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs text-slate-400">Showing {filteredActivity.length} logs</p>
                    <div className="flex items-center gap-2">
                      <Select onValueChange={(value) => setActivityRange(value as ActivityRange)} value={activityRange}>
                        <SelectTrigger className="h-9 min-w-[180px] rounded-lg border-white/10 bg-black/25 text-white">
                          <SelectValue placeholder="Filter range" />
                        </SelectTrigger>
                        <SelectContent className="border-white/10 bg-[#0b172b] text-white">
                          {ACTIVITY_RANGE_OPTIONS.map((option) => (
                            <SelectItem key={option.value} value={option.value}>
                              {option.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <Button asChild className="h-8 rounded-lg px-3" type="button" variant="ghost">
                        <Link href="/dashboard/recent">View all</Link>
                      </Button>
                    </div>
                  </div>

                  <div className="relative overflow-hidden rounded-[1rem] border border-white/10 bg-black/20 shadow-[inset_0_1px_0_rgba(255,255,255,0.03)]">
                    {filteredActivity.length === 0 ? (
                      <div className="p-5">
                        <p className="text-sm font-medium text-white">No activity in this range</p>
                        <p className="mt-1 text-xs text-slate-300/78">
                          Select a wider date filter to see more history.
                        </p>
                      </div>
                    ) : (
                      <div
                        className="vanium-scrollbar h-[420px] overflow-y-auto p-2 pr-2.5"
                        onScroll={updateActivityFades}
                        ref={activityScrollRef}
                      >
                        <div className="space-y-3">
                          {renderedActivityLogRows}
                        </div>
                      </div>
                    )}
                    {showActivityTopFade ? (
                      <div className="vanium-fade-top pointer-events-none absolute inset-x-0 top-0 h-12" />
                    ) : null}
                    {showActivityBottomFade ? (
                      <div className="vanium-fade-bottom pointer-events-none absolute inset-x-0 bottom-0 h-12" />
                    ) : null}
                  </div>
                </div>
              )}
            </SectionCard>
          </div>
        ) : null}
      </div>
    </>
  );
}
