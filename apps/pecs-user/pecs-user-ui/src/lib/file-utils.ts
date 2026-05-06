import type { EntitySummary } from "@/lib/types";

export type FilePreviewKind = "image" | "pdf" | "text" | "unsupported";

const IMAGE_EXTENSIONS = new Set(["jpg", "jpeg", "png", "webp", "gif", "bmp", "svg"]);
const TEXT_EXTENSIONS = new Set(["txt", "md", "json", "csv", "log", "xml", "yaml", "yml"]);
const ARCHIVE_EXTENSIONS = new Set(["zip", "rar", "tar", "gz", "7z"]);
const VIDEO_EXTENSIONS = new Set(["mp4", "mov", "mkv", "webm", "avi"]);
const AUDIO_EXTENSIONS = new Set(["mp3", "wav", "ogg", "m4a", "flac"]);

export function getEntityFileExtension(entity?: Pick<EntitySummary, "name" | "object_name"> | null) {
  const source = `${entity?.name ?? entity?.object_name ?? ""}`.trim().toLowerCase();
  const dotIndex = source.lastIndexOf(".");
  if (dotIndex < 0 || dotIndex === source.length - 1) {
    return null;
  }
  return source.slice(dotIndex + 1);
}

export function detectFilePreviewKind(params: { contentType?: string | null; extension?: string | null }): FilePreviewKind {
  const normalizedType = params.contentType?.split(";")[0]?.trim().toLowerCase() ?? "";
  const normalizedExtension = params.extension?.trim().toLowerCase() ?? "";

  if (normalizedType.startsWith("image/")) {
    return "image";
  }

  if (normalizedType === "application/pdf") {
    return "pdf";
  }

  if (normalizedType.startsWith("text/") || normalizedType === "application/json") {
    return "text";
  }

  if (IMAGE_EXTENSIONS.has(normalizedExtension)) {
    return "image";
  }

  if (normalizedExtension === "pdf") {
    return "pdf";
  }

  if (TEXT_EXTENSIONS.has(normalizedExtension)) {
    return "text";
  }

  return "unsupported";
}

export function getFileTypeLabel(entity: EntitySummary) {
  if (entity.type === "folder") {
    const childCount = entity.child_count ?? 0;
    return `${childCount} file${childCount === 1 ? "" : "s"}`;
  }

  const extension = getEntityFileExtension(entity);
  if (!extension) {
    return "File";
  }

  if (IMAGE_EXTENSIONS.has(extension)) {
    return `${extension.toUpperCase()} image`;
  }

  if (TEXT_EXTENSIONS.has(extension)) {
    return `${extension.toUpperCase()} text`;
  }

  if (ARCHIVE_EXTENSIONS.has(extension)) {
    return `${extension.toUpperCase()} archive`;
  }

  if (VIDEO_EXTENSIONS.has(extension)) {
    return `${extension.toUpperCase()} video`;
  }

  if (AUDIO_EXTENSIONS.has(extension)) {
    return `${extension.toUpperCase()} audio`;
  }

  return `${extension.toUpperCase()} file`;
}

export function getFileTypeIconKey(entity: EntitySummary) {
  if (entity.type === "folder") {
    return "folder" as const;
  }

  const extension = getEntityFileExtension(entity);

  if (!extension) {
    return "file" as const;
  }

  if (IMAGE_EXTENSIONS.has(extension)) {
    return "image" as const;
  }

  if (extension === "pdf") {
    return "pdf" as const;
  }

  if (TEXT_EXTENSIONS.has(extension)) {
    return "text" as const;
  }

  if (ARCHIVE_EXTENSIONS.has(extension)) {
    return "archive" as const;
  }

  if (VIDEO_EXTENSIONS.has(extension)) {
    return "video" as const;
  }

  if (AUDIO_EXTENSIONS.has(extension)) {
    return "audio" as const;
  }

  return "file" as const;
}
