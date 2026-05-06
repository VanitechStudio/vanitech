import type { LucideIcon } from "lucide-react";
import {
  Archive,
  Braces,
  Download,
  Eye,
  File,
  FileText,
  Folder,
  FolderOpen,
  ImageIcon,
  Music2,
  Trash2,
  Video,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatBytes, formatDateTime, formatEntityType, formatRelativeTime, getEntityTypeBadgeClassName } from "@/lib/format";
import type { EntitySummary } from "@/lib/types";
import { cn } from "@/lib/utils";

type ViewMode = "grid" | "list";

interface FileListProps {
  disableWriteActions?: boolean;
  downloadingEntityId?: string | null;
  highlightedEntityId?: string | null;
  items: EntitySummary[];
  onDelete: (entity: EntitySummary) => void;
  onDownload: (entity: EntitySummary) => void;
  onOpen: (entity: EntitySummary) => void;
  onPreview: (entity: EntitySummary) => void;
  viewMode: ViewMode;
  workingEntityId?: string | null;
}

interface EntityVisual {
  accentClassName: string;
  fileLabel: string;
  Icon: LucideIcon;
}

const IMAGE_EXTENSIONS = new Set(["jpg", "jpeg", "png", "webp", "gif", "bmp", "svg"]);
const VIDEO_EXTENSIONS = new Set(["mp4", "mov", "mkv", "webm", "avi"]);
const AUDIO_EXTENSIONS = new Set(["mp3", "wav", "ogg", "m4a", "flac"]);
const TEXT_EXTENSIONS = new Set(["txt", "md", "csv"]);
const JSON_EXTENSIONS = new Set(["json"]);
const ARCHIVE_EXTENSIONS = new Set(["zip", "rar", "tar", "gz", "7z"]);

function getExtension(entity: EntitySummary) {
  const source = entity.name || entity.object_name || "";
  const trimmed = source.trim().toLowerCase();
  const dotIndex = trimmed.lastIndexOf(".");

  if (dotIndex < 0 || dotIndex === trimmed.length - 1) {
    return null;
  }

  return trimmed.slice(dotIndex + 1);
}

function getEntityVisual(entity: EntitySummary): EntityVisual {
  if (entity.type === "folder") {
    return {
      accentClassName: "border-orange-400/24 bg-orange-500/14 text-orange-100",
      fileLabel: `${entity.child_count ?? 0} file${entity.child_count === 1 ? "" : "s"}`,
      Icon: Folder,
    };
  }

  const extension = getExtension(entity);

  if (extension && IMAGE_EXTENSIONS.has(extension)) {
    return {
      accentClassName: "border-sky-400/24 bg-sky-500/16 text-sky-100",
      fileLabel: `${extension.toUpperCase()} image`,
      Icon: ImageIcon,
    };
  }

  if (extension === "pdf") {
    return {
      accentClassName: "border-red-400/24 bg-red-500/14 text-red-100",
      fileLabel: "PDF document",
      Icon: FileText,
    };
  }

  if (extension && JSON_EXTENSIONS.has(extension)) {
    return {
      accentClassName: "border-emerald-400/24 bg-emerald-500/14 text-emerald-100",
      fileLabel: "JSON file",
      Icon: Braces,
    };
  }

  if (extension && TEXT_EXTENSIONS.has(extension)) {
    return {
      accentClassName: "border-indigo-400/24 bg-indigo-500/14 text-indigo-100",
      fileLabel: "Text file",
      Icon: FileText,
    };
  }

  if (extension && ARCHIVE_EXTENSIONS.has(extension)) {
    return {
      accentClassName: "border-amber-400/24 bg-amber-500/14 text-amber-100",
      fileLabel: "Archive",
      Icon: Archive,
    };
  }

  if (extension && VIDEO_EXTENSIONS.has(extension)) {
    return {
      accentClassName: "border-violet-400/24 bg-violet-500/14 text-violet-100",
      fileLabel: "Video",
      Icon: Video,
    };
  }

  if (extension && AUDIO_EXTENSIONS.has(extension)) {
    return {
      accentClassName: "border-fuchsia-400/24 bg-fuchsia-500/14 text-fuchsia-100",
      fileLabel: "Audio",
      Icon: Music2,
    };
  }

  return {
    accentClassName: "border-slate-400/24 bg-slate-500/14 text-slate-100",
    fileLabel: extension ? `${extension.toUpperCase()} file` : "File",
    Icon: File,
  };
}

function itemActionLabel(entity: EntitySummary) {
  return entity.type === "folder" ? "Open folder" : "Preview file";
}

function getModifiedAt(entity: EntitySummary) {
  return entity.updated_at ?? entity.created_at ?? null;
}

function getModifiedLabel(entity: EntitySummary) {
  const modifiedAt = getModifiedAt(entity);
  if (!modifiedAt) {
    return "Last modified time unavailable";
  }

  return `Updated ${formatRelativeTime(modifiedAt)}`;
}

function getMetadataLabel(entity: EntitySummary, fileLabel: string) {
  if (entity.type !== "file") {
    return fileLabel;
  }

  if (typeof entity.size_bytes === "number" && entity.size_bytes >= 0) {
    return `${fileLabel} • ${formatBytes(entity.size_bytes)}`;
  }

  return fileLabel;
}

export function FileList({
  disableWriteActions = false,
  downloadingEntityId,
  highlightedEntityId,
  items,
  onDelete,
  onDownload,
  onOpen,
  onPreview,
  viewMode,
  workingEntityId,
}: FileListProps) {
  if (viewMode === "grid") {
    return (
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {items.map((entity) => {
          const visual = getEntityVisual(entity);
          const isFolder = entity.type === "folder";

          return (
            <div
              className={cn(
                "group rounded-[1.25rem] border p-4 shadow-[0_18px_45px_-42px_rgba(0,0,0,0.9)] transition-all duration-300 ease-out hover:-translate-y-1 hover:border-white/14 hover:shadow-[0_30px_70px_-46px_rgba(249,115,22,0.48)] active:scale-[0.995]",
                isFolder
                  ? "border-orange-400/18 bg-[linear-gradient(170deg,rgba(249,115,22,0.09),rgba(8,13,24,0.82))]"
                  : "border-white/8 bg-black/20",
                highlightedEntityId === entity.id && "border-orange-300/70 ring-1 ring-orange-300/50",
              )}
              key={entity.id}
            >
              <button
                className="w-full rounded-[1rem] border border-white/8 bg-white/4 p-3 text-left transition-all duration-200 hover:bg-white/10 active:scale-[0.992]"
                onClick={() => (isFolder ? onOpen(entity) : onPreview(entity))}
                type="button"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className={cn("rounded-[0.95rem] border p-2", visual.accentClassName)}>
                    <visual.Icon className="size-4" />
                  </div>
                  <Badge className={getEntityTypeBadgeClassName(entity.type)}>{formatEntityType(entity.type)}</Badge>
                </div>
                <p className="mt-3 line-clamp-2 font-medium text-white">{entity.name}</p>
                <p className="mt-1 text-sm text-slate-300">{getMetadataLabel(entity, visual.fileLabel)}</p>
                <p className="mt-1 text-xs text-slate-400">{getModifiedLabel(entity)}</p>
                {getModifiedAt(entity) ? (
                  <p className="mt-1 text-xs text-slate-500">{formatDateTime(getModifiedAt(entity))}</p>
                ) : null}
              </button>

              <div className="mt-4 flex flex-wrap gap-2">
                {isFolder ? (
                  <Button className="rounded-[0.95rem] px-3" onClick={() => onOpen(entity)} type="button" variant="outline">
                    <FolderOpen className="size-4" />
                    Open
                  </Button>
                ) : (
                  <Button className="rounded-[0.95rem] px-3" onClick={() => onPreview(entity)} type="button" variant="outline">
                    <Eye className="size-4" />
                    Preview
                  </Button>
                )}
                {!isFolder ? (
                  <Button
                    className="rounded-[0.95rem] px-3"
                    disabled={downloadingEntityId === entity.id}
                    onClick={() => onDownload(entity)}
                    type="button"
                    variant="outline"
                  >
                    <Download className="size-4" />
                    {downloadingEntityId === entity.id ? "Downloading..." : "Download"}
                  </Button>
                ) : null}
                <Button
                  className="rounded-[0.95rem] px-3"
                  disabled={disableWriteActions || workingEntityId === entity.id}
                  onClick={() => onDelete(entity)}
                  type="button"
                  variant="outline"
                >
                  <Trash2 className="size-4" />
                  {disableWriteActions ? "Read-only" : workingEntityId === entity.id ? "Moving..." : "Move to Trash"}
                </Button>
              </div>
              <p className="mt-2 text-xs text-slate-400">{itemActionLabel(entity)}</p>
            </div>
          );
        })}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {items.map((entity) => {
        const visual = getEntityVisual(entity);
        const isFolder = entity.type === "folder";

        return (
          <div
            className={cn(
              "group flex flex-col gap-3 rounded-[1.2rem] border px-4 py-3 shadow-[0_18px_45px_-42px_rgba(0,0,0,0.9)] transition-all duration-300 ease-out hover:-translate-y-0.5 hover:border-white/14 hover:shadow-[0_26px_60px_-48px_rgba(249,115,22,0.42)] sm:flex-row sm:items-center sm:justify-between",
              isFolder
                ? "border-orange-400/16 bg-[linear-gradient(170deg,rgba(249,115,22,0.08),rgba(8,13,24,0.78))]"
                : "border-white/8 bg-black/20",
              highlightedEntityId === entity.id && "border-orange-300/70 ring-1 ring-orange-300/50",
            )}
            key={entity.id}
          >
            <button
              className="flex min-w-0 flex-1 items-center gap-3 rounded-[1rem] border border-white/8 bg-white/4 px-3 py-2 text-left transition-all duration-200 hover:bg-white/10 active:scale-[0.992]"
              onClick={() => (isFolder ? onOpen(entity) : onPreview(entity))}
              type="button"
            >
              <div className={cn("rounded-[0.9rem] border p-2", visual.accentClassName)}>
                <visual.Icon className="size-4" />
              </div>
              <div className="min-w-0">
                <p className="truncate font-medium text-white">{entity.name}</p>
                <p className="mt-1 text-sm text-slate-300">{getMetadataLabel(entity, visual.fileLabel)}</p>
                <p className="mt-1 text-xs text-slate-400">{getModifiedLabel(entity)}</p>
              </div>
              <Badge className={getEntityTypeBadgeClassName(entity.type)}>{formatEntityType(entity.type)}</Badge>
            </button>

            <div className="flex flex-wrap items-center gap-2">
              {isFolder ? (
                <Button className="rounded-[0.95rem] px-3" onClick={() => onOpen(entity)} type="button" variant="outline">
                  <FolderOpen className="size-4" />
                  Open
                </Button>
              ) : (
                <Button className="rounded-[0.95rem] px-3" onClick={() => onPreview(entity)} type="button" variant="outline">
                  <Eye className="size-4" />
                  Preview
                </Button>
              )}
              {!isFolder ? (
                <Button
                  className="rounded-[0.95rem] px-3"
                  disabled={downloadingEntityId === entity.id}
                  onClick={() => onDownload(entity)}
                  type="button"
                  variant="outline"
                >
                  <Download className="size-4" />
                  {downloadingEntityId === entity.id ? "Downloading..." : "Download"}
                </Button>
              ) : null}
              <Button
                className="rounded-[0.95rem] px-3"
                disabled={disableWriteActions || workingEntityId === entity.id}
                onClick={() => onDelete(entity)}
                type="button"
                variant="outline"
              >
                <Trash2 className="size-4" />
                {disableWriteActions ? "Read-only" : workingEntityId === entity.id ? "Moving..." : "Move to Trash"}
              </Button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
