import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { LayoutGrid, List, SlidersHorizontal } from "lucide-react";

import { EmptyState } from "@/components/state/feedback-state";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { EntitySummary } from "@/lib/types";
import { parseApiDate } from "@/lib/format";
import { FileCard } from "@/components/storage/file-card";
import { FolderCard } from "@/components/storage/folder-card";

export type ExplorerViewMode = "grid" | "list";
export type ExplorerSortMode = "updated_desc" | "updated_asc" | "name_asc" | "name_desc";

interface FileExplorerProps {
  emptyEyebrow?: string;
  downloadingEntityId?: string | null;
  emptyDescription?: string;
  emptyTitle?: string;
  highlightedEntityId?: string | null;
  items: EntitySummary[];
  onDelete: (entity: EntitySummary) => void;
  onDownload: (entity: EntitySummary) => void;
  onOpenFolder: (entity: EntitySummary) => void;
  onPreviewFile: (entity: EntitySummary) => void;
  onShare?: (entity: EntitySummary) => void;
  readOnly?: boolean;
  sortMode: ExplorerSortMode;
  viewMode: ExplorerViewMode;
  workingEntityId?: string | null;
  onSortModeChange: (value: ExplorerSortMode) => void;
  onViewModeChange: (value: ExplorerViewMode) => void;
}

function getSortValue(entity: EntitySummary) {
  const updatedAt = parseApiDate(entity.updated_at ?? entity.created_at)?.getTime() ?? 0;
  return updatedAt;
}

function sortItems(items: EntitySummary[], mode: ExplorerSortMode) {
  const next = [...items];

  next.sort((left, right) => {
    if (left.type !== right.type) {
      return left.type === "folder" ? -1 : 1;
    }

    if (mode === "name_asc") {
      return left.name.localeCompare(right.name);
    }

    if (mode === "name_desc") {
      return right.name.localeCompare(left.name);
    }

    const leftDate = getSortValue(left);
    const rightDate = getSortValue(right);

    if (mode === "updated_asc") {
      return leftDate - rightDate;
    }

    return rightDate - leftDate;
  });

  return next;
}

function FileExplorerComponent({
  emptyEyebrow = "My Storage",
  downloadingEntityId,
  emptyDescription = "Upload your first file or create a folder to get started.",
  emptyTitle = "Your storage is empty",
  highlightedEntityId,
  items,
  onDelete,
  onDownload,
  onOpenFolder,
  onPreviewFile,
  onShare,
  onSortModeChange,
  onViewModeChange,
  readOnly = false,
  sortMode,
  viewMode,
  workingEntityId,
}: FileExplorerProps) {
  const listContainerRef = useRef<HTMLDivElement | null>(null);
  const [showBottomFade, setShowBottomFade] = useState(false);
  const sortedItems = useMemo(() => sortItems(items, sortMode), [items, sortMode]);
  const hasManyItems = sortedItems.length > 6;

  useEffect(() => {
    function updateFadeState() {
      const node = listContainerRef.current;
      if (!node) {
        setShowBottomFade(false);
        return;
      }

      const hasOverflow = node.scrollHeight - node.clientHeight > 8;
      const isNearBottom = node.scrollTop + node.clientHeight >= node.scrollHeight - 8;
      setShowBottomFade(hasOverflow && !isNearBottom);
    }

    const handle = window.requestAnimationFrame(updateFadeState);
    return () => {
      window.cancelAnimationFrame(handle);
    };
  }, [sortedItems.length, viewMode]);

  const handleListScroll = useCallback(() => {
    const node = listContainerRef.current;
    if (!node) {
      return;
    }
    const hasOverflow = node.scrollHeight - node.clientHeight > 8;
    const isNearBottom = node.scrollTop + node.clientHeight >= node.scrollHeight - 8;
    setShowBottomFade(hasOverflow && !isNearBottom);
  }, []);

  return (
    <div className="flex max-h-[calc(100vh-23rem)] min-h-[420px] flex-col space-y-6 overflow-hidden">
      <div className="vanium-glass-soft flex flex-wrap items-center justify-between gap-4 rounded-[1rem] px-5 py-5">
        <div className="flex items-center gap-2 text-sm text-slate-300">
          <SlidersHorizontal className="size-4 text-orange-200" />
          <span>{items.length} file{items.length === 1 ? "" : "s"}</span>
        </div>

        <div className="flex items-center gap-2">
          <Select onValueChange={(value) => onSortModeChange(value as ExplorerSortMode)} value={sortMode}>
            <SelectTrigger className="h-9 min-w-[170px] rounded-lg border-white/10 bg-black/25 text-white">
              <SelectValue placeholder="Sort" />
            </SelectTrigger>
            <SelectContent className="border-white/10 bg-[#0b172b] text-white">
              <SelectItem value="updated_desc">Recently updated</SelectItem>
              <SelectItem value="updated_asc">Oldest updated</SelectItem>
              <SelectItem value="name_asc">Name A-Z</SelectItem>
              <SelectItem value="name_desc">Name Z-A</SelectItem>
            </SelectContent>
          </Select>

          <div className="flex items-center gap-1 rounded-lg border border-white/10 bg-black/25 p-1">
            <Button
              className="h-7 rounded-md px-2"
              onClick={() => onViewModeChange("grid")}
              type="button"
              variant={viewMode === "grid" ? "default" : "ghost"}
            >
              <LayoutGrid className="size-4" />
            </Button>
            <Button
              className="h-7 rounded-md px-2"
              onClick={() => onViewModeChange("list")}
              type="button"
              variant={viewMode === "list" ? "default" : "ghost"}
            >
              <List className="size-4" />
            </Button>
          </div>
        </div>
      </div>

      {sortedItems.length === 0 ? (
        <EmptyState
          actionLabel={readOnly ? undefined : "Create folder"}
          description={emptyDescription}
          eyebrow={emptyEyebrow}
          title={emptyTitle}
        />
      ) : viewMode === "grid" ? (
        <div className="relative min-h-0 flex-1 overflow-hidden">
          <div
            className="vanium-scrollbar h-full overflow-y-auto pr-1"
            onScroll={handleListScroll}
            ref={listContainerRef}
          >
            <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
              {sortedItems.map((entity) =>
                entity.type === "folder" ? (
                  <FolderCard
                    entity={entity}
                    key={entity.id}
                    onDelete={onDelete}
                    onOpen={onOpenFolder}
                    onShare={onShare}
                    readOnly={readOnly}
                    selected={highlightedEntityId === entity.id}
                    viewMode={viewMode}
                    working={workingEntityId === entity.id}
                  />
                ) : (
                  <FileCard
                    downloading={downloadingEntityId === entity.id}
                    entity={entity}
                    key={entity.id}
                    onDelete={onDelete}
                    onDownload={onDownload}
                    onPreview={onPreviewFile}
                    onShare={onShare}
                    readOnly={readOnly}
                    selected={highlightedEntityId === entity.id}
                    viewMode={viewMode}
                    working={workingEntityId === entity.id}
                  />
                ),
              )}
            </div>
          </div>
          {hasManyItems && showBottomFade ? (
            <div className="vanium-fade-bottom pointer-events-none absolute inset-x-0 bottom-0 h-16" />
          ) : null}
        </div>
      ) : (
        <div className="relative min-h-0 flex-1 overflow-hidden">
          <div
            className="vanium-scrollbar h-full overflow-y-auto pr-1"
            onScroll={handleListScroll}
            ref={listContainerRef}
          >
            <div className="space-y-4">
              {sortedItems.map((entity) =>
                entity.type === "folder" ? (
                  <FolderCard
                    entity={entity}
                    key={entity.id}
                    onDelete={onDelete}
                    onOpen={onOpenFolder}
                    onShare={onShare}
                    readOnly={readOnly}
                    selected={highlightedEntityId === entity.id}
                    viewMode={viewMode}
                    working={workingEntityId === entity.id}
                  />
                ) : (
                  <FileCard
                    downloading={downloadingEntityId === entity.id}
                    entity={entity}
                    key={entity.id}
                    onDelete={onDelete}
                    onDownload={onDownload}
                    onPreview={onPreviewFile}
                    onShare={onShare}
                    readOnly={readOnly}
                    selected={highlightedEntityId === entity.id}
                    viewMode={viewMode}
                    working={workingEntityId === entity.id}
                  />
                ),
              )}
            </div>
          </div>
          {hasManyItems && showBottomFade ? (
            <div className="vanium-fade-bottom pointer-events-none absolute inset-x-0 bottom-0 h-16" />
          ) : null}
        </div>
      )}
    </div>
  );
}

export const FileExplorer = memo(FileExplorerComponent);
