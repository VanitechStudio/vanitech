"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";

import { DeleteTrashItemModal } from "@/components/modals/delete-trash-item-modal";
import { PageHeader } from "@/components/layout/page-header";
import { EmptyState, ErrorState, TableSkeleton } from "@/components/state/feedback-state";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { TrashTable } from "@/components/trash/trash-table";
import { useToast } from "@/hooks/use-toast";
import { forceDeleteEntity, getTrash, restoreEntity } from "@/lib/api";
import type { EntitySummary } from "@/lib/types";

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

export default function TrashPage() {
  const router = useRouter();
  const { toast } = useToast();

  const [items, setItems] = useState<EntitySummary[]>([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [workingEntityId, setWorkingEntityId] = useState<string | null>(null);
  const [pendingDeleteEntity, setPendingDeleteEntity] = useState<EntitySummary | null>(null);
  const [deletingForever, setDeletingForever] = useState(false);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const listAnchorRef = useRef<HTMLDivElement | null>(null);

  async function loadTrash(nextQuery = query) {
    setLoading(true);
    setError(null);

    try {
      const response = await getTrash({ q: nextQuery || undefined });
      setItems(response);
    } catch (cause) {
      setItems([]);
      setError(cause instanceof Error ? cause.message : "Unable to load Trash.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadTrash();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    function handleRefreshRequest() {
      void loadTrash(query);
    }

    window.addEventListener("vanium:page-refresh-request", handleRefreshRequest);
    return () => {
      window.removeEventListener("vanium:page-refresh-request", handleRefreshRequest);
    };
  }, [query]);

  const totals = useMemo(
    () => ({
      files: items.filter((item) => item.type === "file").length,
      folders: items.filter((item) => item.type === "folder").length,
    }),
    [items],
  );

  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [query, items.length]);

  const visibleItems = useMemo(() => items.slice(0, visibleCount), [items, visibleCount]);
  const canShowMore = visibleCount < items.length;
  const canCollapse = items.length > PAGE_SIZE && visibleCount > PAGE_SIZE;

  async function handleRestore(entity: EntitySummary) {
    setWorkingEntityId(entity.id);

    try {
      await restoreEntity(entity.id);
      await loadTrash(query);
      toast({
        title: "Item restored",
        description: `${entity.name} returned to storage.`,
        tone: "success",
      });
    } catch (cause) {
      toast({
        title: "Restore failed",
        description: cause instanceof Error ? cause.message : "Unable to restore this item.",
        tone: "error",
      });
    } finally {
      setWorkingEntityId(null);
    }
  }

  function handleDeleteForever(entity: EntitySummary) {
    if (deletingForever) {
      return;
    }

    setPendingDeleteEntity(entity);
  }

  async function handleConfirmDeleteForever() {
    if (!pendingDeleteEntity) {
      return;
    }

    const targetEntity = pendingDeleteEntity;

    setDeletingForever(true);
    setWorkingEntityId(targetEntity.id);

    try {
      await forceDeleteEntity(targetEntity.id);
      await loadTrash(query);
      setPendingDeleteEntity(null);
      toast({
        title: "Deleted forever",
        description: `${targetEntity.name} was permanently removed.`,
        tone: "success",
      });
    } catch (cause) {
      toast({
        title: "Permanent delete failed",
        description: cause instanceof Error ? cause.message : "Unable to delete this item forever.",
        tone: "error",
      });
    } finally {
      setDeletingForever(false);
      setWorkingEntityId(null);
    }
  }

  function handleCloseDeleteForeverModal() {
    if (deletingForever) {
      return;
    }

    setPendingDeleteEntity(null);
  }

  return (
    <>
      <DeleteTrashItemModal
        itemName={pendingDeleteEntity?.name ?? "this item"}
        loading={deletingForever}
        onClose={handleCloseDeleteForeverModal}
        onConfirm={handleConfirmDeleteForever}
        open={Boolean(pendingDeleteEntity)}
      />
      <PageHeader
        badges={[
          { label: "Trash", tone: "warning" },
          { label: "Recovery", tone: "success" },
        ]}
        description="Restore deleted files and folders, or remove them forever when you are sure."
        meta={[
          { label: "Files in trash", value: String(items.length) },
          { label: "Files", value: String(totals.files) },
          { label: "Folders", value: String(totals.folders) },
        ]}
        title="Trash"
      />

      <section className="vanium-glass space-y-5 rounded-[1.2rem] p-5">
        <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
          <Input
            className="h-10 rounded-lg bg-black/25"
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                void loadTrash(event.currentTarget.value);
              }
            }}
            placeholder="Search trash"
            value={query}
          />
          <Button className="h-10 rounded-lg px-4" onClick={() => void loadTrash(query)} type="button" variant="outline">
            Search
          </Button>
        </div>

        {loading ? (
          <TableSkeleton rows={8} />
        ) : error ? (
          <ErrorState
            description={error}
            eyebrow="Trash"
            onAction={() => void loadTrash(query)}
            title="Trash unavailable"
          />
        ) : items.length === 0 ? (
          <EmptyState
            actionLabel="Upload File"
            description="Deleted files and folders will appear here before permanent removal."
            eyebrow="Trash"
            onAction={() => router.push("/dashboard/storage")}
            title="Trash is empty"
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
              <TrashTable
                items={visibleItems}
                onDeleteForever={handleDeleteForever}
                onRestore={handleRestore}
                workingEntityId={workingEntityId}
              />
              {canShowMore ? (
                <div className="vanium-fade-bottom pointer-events-none absolute inset-x-0 bottom-0 h-16" />
              ) : null}
            </div>
          </div>
        )}
      </section>
    </>
  );
}
