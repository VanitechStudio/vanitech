import { memo } from "react";
import {
  Archive,
  Braces,
  Download,
  File,
  FileText,
  ImageIcon,
  Music2,
  PlayCircle,
  Share2,
  Trash2,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatBytes, formatDateTime, formatRelativeTime } from "@/lib/format";
import { getFileTypeIconKey, getFileTypeLabel } from "@/lib/file-utils";
import type { EntitySummary } from "@/lib/types";
import { cn } from "@/lib/utils";

interface FileCardProps {
  className?: string;
  downloading?: boolean;
  onDelete: (entity: EntitySummary) => void;
  onDownload: (entity: EntitySummary) => void;
  onPreview: (entity: EntitySummary) => void;
  onShare?: (entity: EntitySummary) => void;
  readOnly?: boolean;
  selected?: boolean;
  viewMode: "grid" | "list";
  working?: boolean;
  entity: EntitySummary;
}

function getIcon(entity: EntitySummary) {
  const iconKey = getFileTypeIconKey(entity);

  if (iconKey === "image") {
    return ImageIcon;
  }

  if (iconKey === "pdf") {
    return FileText;
  }

  if (iconKey === "text") {
    return Braces;
  }

  if (iconKey === "archive") {
    return Archive;
  }

  if (iconKey === "video") {
    return PlayCircle;
  }

  if (iconKey === "audio") {
    return Music2;
  }

  return File;
}

function FileCardComponent({
  className,
  downloading = false,
  entity,
  onDelete,
  onDownload,
  onPreview,
  onShare,
  readOnly = false,
  selected = false,
  viewMode,
  working = false,
}: FileCardProps) {
  const Icon = getIcon(entity);
  const modifiedAt = entity.updated_at ?? entity.created_at;
  const detail = getFileTypeLabel(entity);

  if (viewMode === "list") {
    return (
      <div
        className={cn(
          "flex items-center justify-between gap-4 rounded-[1rem] border border-white/10 bg-black/20 px-5 py-5 transition-[transform,box-shadow,border-color,background-color] duration-200 ease-out hover:-translate-y-0.5 hover:border-white/18 hover:bg-white/8 hover:shadow-[0_18px_44px_-30px_rgba(56,189,248,0.38)] active:scale-[0.995]",
          selected && "border-orange-400/55 ring-1 ring-orange-400/35",
          className,
        )}
      >
        <button
          className="flex min-w-0 items-center gap-3 text-left transition-all duration-150 active:scale-[0.995] active:opacity-95"
          onClick={() => onPreview(entity)}
          type="button"
        >
          <div className="rounded-lg border border-sky-400/25 bg-sky-500/12 p-2 text-sky-100">
            <Icon className="size-4" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-white">{entity.name}</p>
            <p className="truncate text-xs text-slate-300">
              {detail}
              {typeof entity.size_bytes === "number" ? ` • ${formatBytes(entity.size_bytes)}` : ""}
            </p>
          </div>
        </button>

        <div className="flex items-center gap-2">
          <p className="hidden text-xs text-slate-400 lg:block">{formatRelativeTime(modifiedAt)}</p>
          <Button className="h-8 rounded-lg px-3" disabled={downloading} onClick={() => onDownload(entity)} type="button" variant="outline">
            <Download className="size-4" />
            {downloading ? "Downloading..." : "Download"}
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
        "rounded-[1.2rem] border border-white/10 bg-black/20 p-5 transition-[transform,box-shadow,border-color,background-color] duration-200 ease-out hover:-translate-y-0.5 hover:border-white/18 hover:bg-white/8 hover:shadow-[0_20px_48px_-30px_rgba(56,189,248,0.38)] active:scale-[0.995]",
        selected && "border-orange-400/55 ring-1 ring-orange-400/35",
        className,
      )}
    >
      <button
        className="w-full text-left transition-all duration-150 active:scale-[0.995] active:opacity-95"
        onClick={() => onPreview(entity)}
        type="button"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="rounded-xl border border-sky-400/25 bg-sky-500/12 p-2 text-sky-100">
            <Icon className="size-4" />
          </div>
          <Badge variant="outline">File</Badge>
        </div>
        <p className="mt-3 line-clamp-2 text-sm font-semibold text-white">{entity.name}</p>
        <p className="mt-1 text-xs text-slate-300">
          {detail}
          {typeof entity.size_bytes === "number" ? ` • ${formatBytes(entity.size_bytes)}` : ""}
        </p>
        <p className="mt-2 text-xs text-slate-400">{formatDateTime(modifiedAt)}</p>
      </button>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Button className="h-8 rounded-lg px-3" disabled={downloading} onClick={() => onDownload(entity)} type="button" variant="outline">
          <Download className="size-4" />
          {downloading ? "Downloading..." : "Download"}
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

export const FileCard = memo(FileCardComponent);
