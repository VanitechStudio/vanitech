"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { File, Folder, UserRound } from "lucide-react";
import { useRouter } from "next/navigation";

import { PageHeader } from "@/components/layout/page-header";
import { SectionCard } from "@/components/layout/section-card";
import { EmptyState, ErrorState, TableSkeleton } from "@/components/state/feedback-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getSharedWithMe } from "@/lib/api";
import { formatDateTime, formatRelativeTime, formatRoomRole } from "@/lib/format";
import type { SharedWithMeItem } from "@/lib/types";

const PAGE_SIZE = 5;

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

export default function SharedPage() {
  const router = useRouter();
  const [items, setItems] = useState<SharedWithMeItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const listAnchorRef = useRef<HTMLDivElement | null>(null);

  async function loadSharedItems() {
    setLoading(true);
    setError(null);

    try {
      const response = await getSharedWithMe();
      setItems(response ?? []);
    } catch (cause) {
      setItems([]);
      setError(cause instanceof Error ? cause.message : "Unable to load shared files.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadSharedItems();
  }, []);

  useEffect(() => {
    function handleRefreshRequest() {
      void loadSharedItems();
    }

    window.addEventListener("vanium:page-refresh-request", handleRefreshRequest);
    return () => {
      window.removeEventListener("vanium:page-refresh-request", handleRefreshRequest);
    };
  }, []);

  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [items.length]);

  const itemTotals = useMemo(
    () =>
      items.reduce(
        (accumulator, item) => {
          if (item.type === "file") {
            accumulator.files += 1;
          } else if (item.type === "folder") {
            accumulator.folders += 1;
          }
          return accumulator;
        },
        { files: 0, folders: 0 },
      ),
    [items],
  );
  const visibleItems = useMemo(() => items.slice(0, visibleCount), [items, visibleCount]);
  const canShowMore = visibleCount < items.length;
  const canCollapse = items.length > PAGE_SIZE && visibleCount > PAGE_SIZE;

  return (
    <>
      <PageHeader
        badges={[
          { label: "Shared with me", tone: "success" },
          { label: `${items.length} file${items.length === 1 ? "" : "s"}`, tone: "neutral" },
        ]}
        description="Files and folders shared with you across your workspace activity."
        meta={[
          { label: "Shared files", value: String(items.length) },
          { label: "Files", value: String(itemTotals.files) },
          { label: "Folders", value: String(itemTotals.folders) },
        ]}
        title="Shared with me"
      />

      <SectionCard
        actions={<Badge variant="outline">Shared with me</Badge>}
        description="Review who shared each file or folder and what access you have."
        eyebrow="Shared with me"
        title="Shared files"
      >
        {loading ? (
          <TableSkeleton rows={8} />
        ) : error ? (
          <ErrorState
            description="Please try again in a moment."
            eyebrow="Shared with me"
            onAction={() => void loadSharedItems()}
            title="Unable to load shared files"
          />
        ) : items.length === 0 ? (
          <EmptyState
            actionLabel="Open team workspaces"
            description="Files and folders shared by teammates will appear here."
            eyebrow="Shared with me"
            onAction={() => router.push("/dashboard/rooms")}
            title="Nothing shared with you yet"
          />
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-slate-400">
                Showing {Math.min(visibleCount, items.length)} of {items.length} files
              </p>
              <div className="flex items-center gap-2">
                {canShowMore ? (
                  <button
                    className="vanium-pressable rounded-lg border border-white/12 bg-white/6 px-3 py-2 text-xs font-medium text-white transition-colors duration-200 hover:bg-white/10"
                    onClick={() =>
                      preserveScrollPosition(listAnchorRef.current, () =>
                        setVisibleCount((current) => Math.min(current + PAGE_SIZE, items.length)),
                      )
                    }
                    type="button"
                  >
                    Show more
                  </button>
                ) : null}
                {canCollapse ? (
                  <button
                    className="vanium-pressable rounded-lg border border-white/12 bg-white/4 px-3 py-2 text-xs font-medium text-slate-200 transition-colors duration-200 hover:bg-white/8"
                    onClick={() =>
                      preserveScrollPosition(listAnchorRef.current, () => setVisibleCount(PAGE_SIZE))
                    }
                    type="button"
                  >
                    Collapse
                  </button>
                ) : null}
              </div>
            </div>

            <div className="relative overflow-hidden" ref={listAnchorRef}>
              <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
                {visibleItems.map((item) => (
                  <article
                    className="animate-in fade-in-0 slide-in-from-bottom-1 rounded-[1.1rem] border border-white/10 bg-black/20 p-5 transition-[transform,border-color,background-color,box-shadow] duration-300 hover:-translate-y-0.5 hover:border-white/18 hover:bg-white/8 hover:shadow-[0_16px_36px_-28px_rgba(3,9,20,0.84)]"
                    key={item.id}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-start gap-2.5">
                        <div className="rounded-lg border border-white/10 bg-white/8 p-2 text-white">
                          {item.type === "folder" ? <Folder className="size-4" /> : <File className="size-4" />}
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-white" title={item.name}>
                            {item.name}
                          </p>
                          <p className="mt-1 text-xs text-slate-300">{item.type === "folder" ? "Folder" : "File"}</p>
                        </div>
                      </div>
                      <Badge variant="outline">{formatRoomRole(item.permission)}</Badge>
                    </div>

                    <div className="mt-4 rounded-lg border border-white/8 bg-black/25 px-3 py-2.5">
                      <p className="flex items-center gap-1.5 text-xs text-slate-300">
                        <UserRound className="size-3.5 text-orange-200" />
                        Shared by <span className="font-medium text-white">{item.owner}</span>
                      </p>
                      <p className="mt-1 text-xs text-slate-400">{formatRelativeTime(item.updated_at)} • {formatDateTime(item.updated_at)}</p>
                    </div>
                  </article>
                ))}
              </div>
              {canShowMore ? (
                <div className="vanium-fade-bottom pointer-events-none absolute inset-x-0 bottom-0 h-16" />
              ) : null}
            </div>
          </div>
        )}
      </SectionCard>
    </>
  );
}
