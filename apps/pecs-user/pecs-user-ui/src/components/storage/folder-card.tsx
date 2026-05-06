import { memo } from "react";
import { FolderOpen, Share2, Trash2 } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatDateTime, formatRelativeTime } from "@/lib/format";
import type { EntitySummary } from "@/lib/types";
import { cn } from "@/lib/utils";

interface FolderCardProps {
  className?: string;
  entity: EntitySummary;
  onDelete: (entity: EntitySummary) => void;
  onOpen: (entity: EntitySummary) => void;
  onShare?: (entity: EntitySummary) => void;
  readOnly?: boolean;
  selected?: boolean;
  viewMode: "grid" | "list";
  working?: boolean;
}

function FolderCardComponent({
  className,
  entity,
  onDelete,
  onOpen,
  onShare,
  readOnly = false,
  selected = false,
  viewMode,
  working = false,
}: FolderCardProps) {
  const modifiedAt = entity.updated_at ?? entity.created_at;

  if (viewMode === "list") {
    return (
      <div
        className={cn(
          "flex items-center justify-between gap-4 rounded-[1rem] border border-orange-400/20 bg-orange-500/8 px-5 py-5 transition-[transform,box-shadow,border-color,background-color] duration-200 ease-out hover:-translate-y-0.5 hover:border-orange-300/32 hover:bg-orange-500/14 hover:shadow-[0_20px_48px_-30px_rgba(249,115,22,0.42)] active:scale-[0.995]",
          selected && "border-orange-400/60 ring-1 ring-orange-400/35",
          className,
        )}
      >
        <button
          className="flex min-w-0 items-center gap-3 text-left transition-all duration-150 active:scale-[0.995] active:opacity-95"
          onClick={() => onOpen(entity)}
          type="button"
        >
          <div className="rounded-lg border border-orange-400/30 bg-orange-500/16 p-2 text-orange-100">
            <FolderOpen className="size-4" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-white">{entity.name}</p>
            <p className="truncate text-xs text-slate-300">
              {entity.child_count ?? 0} file{entity.child_count === 1 ? "" : "s"}
            </p>
          </div>
        </button>

        <div className="flex items-center gap-2">
          <p className="hidden text-xs text-slate-400 lg:block">{formatRelativeTime(modifiedAt)}</p>
          <Button className="h-8 rounded-lg px-3" onClick={() => onOpen(entity)} type="button" variant="outline">
            <FolderOpen className="size-4" />
            Open
          </Button>
          {onShare ? (
            <Button className="h-8 rounded-lg px-3" disabled={readOnly || working} onClick={() => onShare(entity)} type="button" variant="outline">
              <Share2 className="size-4" />
              {readOnly ? "Read-only" : "Share"}
            </Button>
          ) : null}
          <Button
            className="h-8 rounded-lg px-3"
            disabled={readOnly || working}
            onClick={() => onDelete(entity)}
            type="button"
            variant="outline"
          >
            <Trash2 className="size-4" />
            {readOnly ? "Read-only" : working ? "..." : "Move to Trash"}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div
      className={cn(
        "rounded-[1.2rem] border border-orange-400/20 bg-orange-500/8 p-5 transition-[transform,box-shadow,border-color,background-color] duration-200 ease-out hover:-translate-y-0.5 hover:border-orange-300/32 hover:bg-orange-500/14 hover:shadow-[0_22px_52px_-32px_rgba(249,115,22,0.44)] active:scale-[0.995]",
        selected && "border-orange-400/60 ring-1 ring-orange-400/35",
        className,
      )}
    >
      <button
        className="w-full text-left transition-all duration-150 active:scale-[0.995] active:opacity-95"
        onClick={() => onOpen(entity)}
        type="button"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="rounded-xl border border-orange-400/30 bg-orange-500/16 p-2 text-orange-100">
            <FolderOpen className="size-4" />
          </div>
          <Badge variant="outline">Folder</Badge>
        </div>
        <p className="mt-3 line-clamp-2 text-sm font-semibold text-white">{entity.name}</p>
        <p className="mt-1 text-xs text-slate-300">
          {entity.child_count ?? 0} file{entity.child_count === 1 ? "" : "s"}
        </p>
        <p className="mt-2 text-xs text-slate-400">{formatDateTime(modifiedAt)}</p>
      </button>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Button className="h-8 rounded-lg px-3" onClick={() => onOpen(entity)} type="button" variant="outline">
          <FolderOpen className="size-4" />
          Open
        </Button>
        {onShare ? (
          <Button className="h-8 rounded-lg px-3" disabled={readOnly || working} onClick={() => onShare(entity)} type="button" variant="outline">
            <Share2 className="size-4" />
            {readOnly ? "Read-only" : "Share"}
          </Button>
        ) : null}
        <Button
          className="h-8 rounded-lg px-3"
          disabled={readOnly || working}
          onClick={() => onDelete(entity)}
          type="button"
          variant="outline"
        >
          <Trash2 className="size-4" />
          {readOnly ? "Read-only" : working ? "..." : "Move to Trash"}
        </Button>
      </div>
    </div>
  );
}

export const FolderCard = memo(FolderCardComponent);
