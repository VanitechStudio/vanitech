"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Download,
  FileWarning,
  LoaderCircle,
  Minus,
  Plus,
  RefreshCw,
  RotateCcw,
  X,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { downloadEntityFile } from "@/lib/api";
import type { EntitySummary } from "@/lib/types";
import { cn } from "@/lib/utils";

type PreviewKind = "image" | "pdf" | "text" | "unsupported";

interface FilePreviewModalProps {
  entity: EntitySummary | null;
  onClose: () => void;
  open: boolean;
}

interface DetectPreviewKindParams {
  contentType?: string | null;
  extension?: string | null;
}

const IMAGE_EXTENSIONS = new Set(["jpg", "jpeg", "png", "webp"]);
const TEXT_EXTENSIONS = new Set(["txt", "json"]);
const MAX_TEXT_PREVIEW_BYTES = 2_000_000;
const MIN_IMAGE_ZOOM = 0.5;
const MAX_IMAGE_ZOOM = 3;
const IMAGE_ZOOM_STEP = 0.2;

function getFileExtension(fileName?: string | null) {
  if (!fileName) {
    return null;
  }

  const cleanedName = fileName.trim().toLowerCase();
  const lastDotIndex = cleanedName.lastIndexOf(".");
  if (lastDotIndex < 0 || lastDotIndex === cleanedName.length - 1) {
    return null;
  }

  return cleanedName.slice(lastDotIndex + 1);
}

function detectPreviewKind({ contentType, extension }: DetectPreviewKindParams): PreviewKind {
  const normalizedType = contentType?.toLowerCase().split(";")[0]?.trim() ?? "";

  if (normalizedType.startsWith("image/")) {
    return "image";
  }

  if (normalizedType === "application/pdf") {
    return "pdf";
  }

  if (normalizedType.startsWith("text/") || normalizedType === "application/json") {
    return "text";
  }

  if (!extension) {
    return "unsupported";
  }

  if (IMAGE_EXTENSIONS.has(extension)) {
    return "image";
  }

  if (extension === "pdf") {
    return "pdf";
  }

  if (TEXT_EXTENSIONS.has(extension)) {
    return "text";
  }

  return "unsupported";
}

function triggerBrowserDownload(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName || "download";
  anchor.rel = "noopener";
  anchor.style.display = "none";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

function clampZoom(zoom: number) {
  return Math.min(MAX_IMAGE_ZOOM, Math.max(MIN_IMAGE_ZOOM, zoom));
}

export function FilePreviewModal({ entity, onClose, open }: FilePreviewModalProps) {
  const { toast } = useToast();

  const shouldOpen = open && Boolean(entity) && entity?.type === "file";
  const [displayEntity, setDisplayEntity] = useState<EntitySummary | null>(entity);
  const [isRendered, setIsRendered] = useState(shouldOpen);
  const [entered, setEntered] = useState(false);

  const [downloading, setDownloading] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fallbackMessage, setFallbackMessage] = useState<string | null>(null);
  const [previewKind, setPreviewKind] = useState<PreviewKind>("unsupported");
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const [resolvedFileName, setResolvedFileName] = useState(entity?.name ?? "");
  const [contentType, setContentType] = useState<string | null>(null);
  const [textContent, setTextContent] = useState("");
  const [imageZoom, setImageZoom] = useState(1);
  const [downloadData, setDownloadData] = useState<{ blob: Blob; fileName: string } | null>(null);

  useEffect(() => {
    if (shouldOpen && entity) {
      setDisplayEntity(entity);
    }
  }, [entity, shouldOpen]);

  useEffect(() => {
    if (shouldOpen) {
      setIsRendered(true);
      const frame = window.requestAnimationFrame(() => setEntered(true));
      return () => {
        window.cancelAnimationFrame(frame);
      };
    }

    if (!isRendered) {
      return;
    }

    setEntered(false);
    const timeout = window.setTimeout(() => {
      setIsRendered(false);
      setDisplayEntity(null);
    }, 220);

    return () => {
      window.clearTimeout(timeout);
    };
  }, [isRendered, shouldOpen]);

  const activeEntity = displayEntity;

  const extension = useMemo(
    () =>
      getFileExtension(resolvedFileName) ??
      getFileExtension(activeEntity?.object_name) ??
      getFileExtension(activeEntity?.name),
    [activeEntity?.name, activeEntity?.object_name, resolvedFileName],
  );

  useEffect(() => {
    if (!isRendered) {
      return;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onClose();
      }
    }

    window.addEventListener("keydown", handleEscape);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleEscape);
    };
  }, [isRendered, onClose]);

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  useEffect(() => {
    setImageZoom(1);
  }, [activeEntity?.id]);

  useEffect(() => {
    if (!shouldOpen || !activeEntity) {
      return;
    }

    const targetEntity = activeEntity;
    let cancelled = false;

    async function loadPreview() {
      setLoading(true);
      setError(null);
      setFallbackMessage(null);
      setPreviewKind("unsupported");
      setTextContent("");
      setContentType(null);
      setDownloadData(null);
      setResolvedFileName(targetEntity.name || "download");
      setImageZoom(1);

      setPreviewUrl((previousUrl) => {
        if (previousUrl) {
          URL.revokeObjectURL(previousUrl);
        }
        return null;
      });

      try {
        const response = await downloadEntityFile(targetEntity.id);

        if (cancelled) {
          return;
        }

        const nextFileName = response.filename?.trim() || targetEntity.name || "download";
        const detectedKind = detectPreviewKind({
          contentType: response.contentType,
          extension: getFileExtension(nextFileName) ?? getFileExtension(targetEntity.object_name),
        });

        setResolvedFileName(nextFileName);
        setContentType(response.contentType ?? null);
        setDownloadData({
          blob: response.blob,
          fileName: nextFileName,
        });

        if (detectedKind === "image" || detectedKind === "pdf") {
          const url = URL.createObjectURL(response.blob);
          setPreviewUrl(url);
          setPreviewKind(detectedKind);
          return;
        }

        if (detectedKind === "text") {
          if (response.blob.size > MAX_TEXT_PREVIEW_BYTES) {
            setPreviewKind("unsupported");
            setFallbackMessage("Text preview currently supports files up to 2 MB.");
            return;
          }

          const nextText = await response.blob.text();
          if (cancelled) {
            return;
          }

          setTextContent(nextText);
          setPreviewKind("text");
          return;
        }

        setPreviewKind("unsupported");
        setFallbackMessage("Preview is not available for this file type yet.");
      } catch (cause) {
        if (!cancelled) {
          const message = cause instanceof Error ? cause.message : "Unable to preview this file right now.";
          setError(message);
          toast({
            title: "Preview failed",
            description: message,
            tone: "error",
          });
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void loadPreview();

    return () => {
      cancelled = true;
    };
  }, [activeEntity, reloadToken, shouldOpen, toast]);

  if (!isRendered || !activeEntity) {
    return null;
  }

  const resolvedEntity = activeEntity;

  async function handleDownload() {
    setDownloading(true);
    try {
      if (downloadData) {
        triggerBrowserDownload(downloadData.blob, downloadData.fileName);
        toast({
          title: "Download complete",
          description: `${downloadData.fileName} downloaded.`,
          tone: "success",
        });
        return;
      }

      const response = await downloadEntityFile(resolvedEntity.id);
      const fileName = response.filename?.trim() || resolvedEntity.name || "download";
      triggerBrowserDownload(response.blob, fileName);
      toast({
        title: "Download complete",
        description: `${fileName} downloaded.`,
        tone: "success",
      });
    } catch (cause) {
      toast({
        title: "Download failed",
        description: cause instanceof Error ? cause.message : "Unable to download this file.",
        tone: "error",
      });
    } finally {
      setDownloading(false);
    }
  }

  return (
    <div
      className={cn(
        "fixed inset-0 z-50 flex items-center justify-center bg-[#02060d]/84 px-4 py-6 backdrop-blur-sm transition-opacity duration-[240ms]",
        entered ? "opacity-100" : "opacity-0",
      )}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="File preview"
    >
      <div
        className={cn(
          "vanium-glass-elevated w-full max-w-5xl overflow-hidden rounded-[1.5rem] transition-all duration-[250ms] ease-[cubic-bezier(0.22,1,0.36,1)]",
          entered ? "translate-y-0 scale-100" : "translate-y-3 scale-[0.98]",
        )}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-5 py-4">
          <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-white">
              {resolvedFileName || resolvedEntity.name || "File preview"}
            </p>
            <p className="mt-1 text-[0.68rem] uppercase tracking-[0.2em] text-orange-300/84">File preview</p>
            <p className="mt-1 text-xs text-slate-300">
              {contentType ? contentType : extension ? `${extension.toUpperCase()} file` : "File"}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              className="rounded-[0.95rem] px-3"
              disabled={downloading}
              onClick={() => void handleDownload()}
              type="button"
              variant="outline"
            >
              <Download className="size-4" />
              {downloading ? "Downloading..." : "Download"}
            </Button>
            <Button className="rounded-[0.95rem] px-3" onClick={onClose} type="button" variant="outline">
              <X className="size-4" />
              Close
            </Button>
          </div>
        </div>

        <div className="vanium-scrollbar max-h-[76vh] overflow-auto scroll-smooth p-5">
          {loading ? (
            <div className="space-y-4">
              <div className="h-7 w-52 animate-pulse rounded-full bg-white/10" />
              <div className="relative h-[58vh] overflow-hidden rounded-[1.2rem] border border-white/10 bg-black/30 shadow-[inset_0_1px_0_rgba(255,255,255,0.03)]">
                <div className="absolute inset-0 animate-pulse bg-gradient-to-r from-white/0 via-white/8 to-white/0" />
              </div>
            </div>
          ) : error ? (
            <div className="rounded-[1.2rem] border border-red-400/20 bg-red-500/10 p-5 text-red-100">
              <p className="text-sm font-semibold">Preview failed</p>
              <p className="mt-2 text-sm leading-6 text-red-100/84">{error}</p>
              <div className="mt-4">
                <Button
                  className="rounded-[0.95rem] px-3"
                  onClick={() => setReloadToken((current) => current + 1)}
                  type="button"
                  variant="destructive"
                >
                  <RefreshCw className="size-4" />
                  Retry
                </Button>
              </div>
            </div>
          ) : previewKind === "image" && previewUrl ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2 rounded-[1rem] border border-white/10 bg-black/20 px-3 py-2">
                <p className="text-xs uppercase tracking-[0.18em] text-slate-300">Image zoom</p>
                <div className="flex items-center gap-2">
                  <Button
                    className="h-8 rounded-[0.8rem] px-2"
                    disabled={imageZoom <= MIN_IMAGE_ZOOM}
                    onClick={() => setImageZoom((current) => clampZoom(Number((current - IMAGE_ZOOM_STEP).toFixed(2))))}
                    type="button"
                    variant="outline"
                  >
                    <Minus className="size-4" />
                  </Button>
                  <Button
                    className="h-8 rounded-[0.8rem] px-2"
                    onClick={() => setImageZoom(1)}
                    type="button"
                    variant="outline"
                  >
                    <RotateCcw className="size-4" />
                    {Math.round(imageZoom * 100)}%
                  </Button>
                  <Button
                    className="h-8 rounded-[0.8rem] px-2"
                    disabled={imageZoom >= MAX_IMAGE_ZOOM}
                    onClick={() => setImageZoom((current) => clampZoom(Number((current + IMAGE_ZOOM_STEP).toFixed(2))))}
                    type="button"
                    variant="outline"
                  >
                    <Plus className="size-4" />
                  </Button>
                </div>
              </div>
              <div className="vanium-scrollbar max-h-[62vh] overflow-auto scroll-smooth rounded-[1.2rem] border border-white/10 bg-black/30">
                <div className="flex min-h-[58vh] items-start justify-center p-6">
                  <img
                    alt={resolvedFileName || resolvedEntity.name}
                    className="max-h-none max-w-full origin-top rounded-[0.9rem] object-contain shadow-[0_20px_80px_-48px_rgba(0,0,0,0.95)] transition-transform duration-200"
                    decoding="async"
                    loading="lazy"
                    src={previewUrl}
                    style={{ transform: `scale(${imageZoom})` }}
                  />
                </div>
              </div>
            </div>
          ) : previewKind === "pdf" && previewUrl ? (
            <iframe
              className="h-[66vh] w-full rounded-[1.1rem] border border-white/10 bg-white"
              src={previewUrl}
              title={resolvedFileName || resolvedEntity.name || "PDF preview"}
            />
          ) : previewKind === "text" ? (
            <div className="rounded-[1.2rem] border border-white/10 bg-black/30 p-4">
              <pre className="vanium-scrollbar max-h-[66vh] overflow-auto whitespace-pre-wrap break-words text-sm leading-6 text-slate-200">
                {textContent || "File is empty."}
              </pre>
            </div>
          ) : (
            <div className="rounded-[1.2rem] border border-white/10 bg-black/25 p-5">
              <div className="flex items-center gap-2 text-orange-100">
                <FileWarning className="size-4" />
                <p className="text-sm font-semibold">Preview not available</p>
              </div>
              <p className="mt-3 text-sm leading-6 text-slate-300">
                {fallbackMessage ?? "This file type is not supported in preview yet. Download to open it locally."}
              </p>
              <div className="mt-4">
                <Button
                  className="rounded-[0.95rem] px-3"
                  disabled={downloading}
                  onClick={() => void handleDownload()}
                  type="button"
                  variant="outline"
                >
                  {downloading ? <LoaderCircle className="size-4 animate-spin" /> : <Download className="size-4" />}
                  {downloading ? "Downloading..." : "Download file"}
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
