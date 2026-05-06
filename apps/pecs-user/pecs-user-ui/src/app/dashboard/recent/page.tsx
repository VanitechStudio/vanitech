"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Clock3 } from "lucide-react";
import { useRouter } from "next/navigation";

import { PageHeader } from "@/components/layout/page-header";
import { EmptyState, ErrorState, TableSkeleton } from "@/components/state/feedback-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { getActivityFeed, getRecentWorkspaceFiles } from "@/lib/api";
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

const FILES_PAGE_SIZE = 5;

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

export default function RecentPage() {
  const router = useRouter();
  const { loading: loadingWorkspaces, selectedWorkspace, selectedWorkspaceId } = useWorkspaceContext();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [recentFiles, setRecentFiles] = useState<RecentWorkspaceItem[]>([]);
  const [recentActivity, setRecentActivity] = useState<ActivityFeedItem[]>([]);
  const [visibleFilesCount, setVisibleFilesCount] = useState(FILES_PAGE_SIZE);
  const [activityRange, setActivityRange] = useState<ActivityRange>("1m");
  const [showActivityTopFade, setShowActivityTopFade] = useState(false);
  const [showActivityBottomFade, setShowActivityBottomFade] = useState(false);
  const filesListAnchorRef = useRef<HTMLDivElement | null>(null);
  const activityScrollRef = useRef<HTMLDivElement | null>(null);

  async function loadRecent() {
    setLoading(true);
    setError(null);

    try {
      const [filesResponse, activityResponse] = await Promise.all([
        getRecentWorkspaceFiles({
          workspaceId: selectedWorkspaceId ?? undefined,
          limit: 24,
        }),
        getActivityFeed({
          workspaceId: selectedWorkspaceId ?? undefined,
          limit: 200,
        }),
      ]);

      setRecentFiles(filesResponse.items ?? []);
      setRecentActivity(activityResponse.items ?? []);
    } catch (cause) {
      setRecentFiles([]);
      setRecentActivity([]);
      setError(cause instanceof Error ? cause.message : "Unable to load recent activity right now.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (loadingWorkspaces) {
      return;
    }
    void loadRecent();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadingWorkspaces, selectedWorkspaceId]);

  useEffect(() => {
    function handleRefreshRequest() {
      void loadRecent();
    }

    window.addEventListener("vanium:page-refresh-request", handleRefreshRequest);
    return () => {
      window.removeEventListener("vanium:page-refresh-request", handleRefreshRequest);
    };
  }, []);

  useEffect(() => {
    setVisibleFilesCount(FILES_PAGE_SIZE);
    setActivityRange("1m");
  }, [selectedWorkspaceId]);

  const fileCountLabel = useMemo(() => `${recentFiles.length}`, [recentFiles.length]);
  const visibleFiles = useMemo(
    () => recentFiles.slice(0, visibleFilesCount),
    [recentFiles, visibleFilesCount],
  );
  const filteredActivity = useMemo(
    () => filterActivityByRange(recentActivity, activityRange),
    [activityRange, recentActivity],
  );
  const canShowMoreFiles = visibleFilesCount < recentFiles.length;
  const canCollapseFiles = recentFiles.length > FILES_PAGE_SIZE && visibleFilesCount > FILES_PAGE_SIZE;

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
  }, [activityRange, filteredActivity.length, updateActivityFades]);

  const renderedRecentFileRows = useMemo(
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
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-white">{file.name}</p>
              <p className="mt-1 text-xs text-slate-300">{file.type}</p>
            </div>
            <p className="text-xs text-slate-400">
              {formatRelativeTime(file.updated_at ?? file.created_at)}
            </p>
          </div>
        </Link>
      )),
    [visibleFiles],
  );

  const renderedActivityRows = useMemo(
    () =>
      filteredActivity.map((item) => (
        <div
          className="rounded-xl border border-white/10 bg-black/20 p-5 transition-colors duration-200 hover:bg-white/6"
          key={item.id}
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-white">{item.label}</p>
              <p className="mt-1 text-xs text-slate-300">{item.description}</p>
            </div>
            <Clock3 className="mt-0.5 size-4 text-orange-200" />
          </div>
          <p className="mt-2 text-xs text-slate-400">
            {formatRelativeTime(item.created_at)} • {formatDateTime(item.created_at)}
          </p>
        </div>
      )),
    [filteredActivity],
  );

  return (
    <>
      <PageHeader
        badges={[
          { label: selectedWorkspace?.name ?? "Workspace", tone: "neutral" },
          { label: "Quick access", tone: "success" },
        ]}
        description="Recent files and recent activity in one place so you can continue where you left off."
        meta={[
          { label: "Recent files", value: fileCountLabel },
          { label: "Recent actions", value: String(recentActivity.length) },
          { label: "Workspace", value: selectedWorkspace?.name ?? "My Storage" },
        ]}
        title="Recent"
      />

      <div>
        {loading ? (
          <TableSkeleton rows={8} />
        ) : error ? (
          <ErrorState
            description={error}
            eyebrow="Recent"
            onAction={() => void loadRecent()}
            title="Recent activity unavailable"
          />
        ) : recentFiles.length === 0 && recentActivity.length === 0 ? (
          <EmptyState
            actionLabel="Upload File"
            description="Open, upload, or edit files to see them here."
            eyebrow="Recent"
            onAction={() => router.push("/dashboard/storage")}
            title="No recent activity yet"
          />
        ) : (
          <div className="grid gap-8 xl:grid-cols-[1.05fr_0.95fr]">
            <section className="vanium-glass rounded-[1.25rem] p-5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-semibold text-white">Recent files</h2>
                <Badge variant="outline">{recentFiles.length}</Badge>
              </div>

              <div className="mt-4 space-y-4">
                {recentFiles.length === 0 ? (
                  <p className="text-sm text-slate-300">No recent files yet.</p>
                ) : (
                  <>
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
                        {renderedRecentFileRows}
                      </div>
                      {canShowMoreFiles ? (
                        <div className="vanium-fade-bottom pointer-events-none absolute inset-x-0 bottom-0 h-16" />
                      ) : null}
                    </div>

                    <div className="flex justify-end">
                      <Button asChild className="h-8 rounded-lg px-3" type="button" variant="ghost">
                        <Link href="/dashboard/storage">Open My Storage</Link>
                      </Button>
                    </div>
                  </>
                )}
              </div>
            </section>

            <section className="vanium-glass rounded-[1.25rem] p-5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-semibold text-white">Recent activity</h2>
                <Badge variant="outline">{recentActivity.length}</Badge>
              </div>

              <div className="mt-4 space-y-4">
                {recentActivity.length === 0 ? (
                  <p className="text-sm text-slate-300">No recent activity yet.</p>
                ) : (
                  <>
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
                      </div>
                    </div>

                    <div className="relative overflow-hidden rounded-[1rem] border border-white/10 bg-black/20 shadow-[inset_0_1px_0_rgba(255,255,255,0.03)]">
                      {filteredActivity.length === 0 ? (
                        <div className="p-5">
                          <p className="text-sm font-medium text-white">No activity in this range</p>
                          <p className="mt-1 text-xs text-slate-300/78">
                            Try a wider filter to include more history.
                          </p>
                        </div>
                      ) : (
                        <div
                          className="vanium-scrollbar h-[460px] overflow-y-auto p-2 pr-2.5"
                          onScroll={updateActivityFades}
                          ref={activityScrollRef}
                        >
                          <div className="space-y-3">
                            {renderedActivityRows}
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
                  </>
                )}
              </div>
            </section>
          </div>
        )}
      </div>
    </>
  );
}
