"use client";

import { useEffect, useMemo, useState } from "react";
import { Download, FileWarning, LoaderCircle, RefreshCw } from "lucide-react";

import { Button } from "@/components/ui/button";
import { downloadEntityFile } from "@/lib/api";
import { detectFilePreviewKind, getEntityFileExtension, type FilePreviewKind } from "@/lib/file-utils";
import type { EntitySummary } from "@/lib/types";

interface PreviewPanelProps {
  selectedEntity: EntitySummary | null;
}

const MAX_TEXT_BYTES = 2_000_000;

function triggerBrowserDownload(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  anchor.rel = "noopener";
  anchor.style.display = "none";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export function PreviewPanel({ selectedEntity }: PreviewPanelProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const [kind, setKind] = useState<FilePreviewKind>("unsupported");
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [textPreview, setTextPreview] = useState("");
  const [contentType, setContentType] = useState<string | null>(null);
  const [downloadPayload, setDownloadPayload] = useState<{ blob: Blob; fileName: string } | null>(null);

  const isPreviewable = selectedEntity?.type === "file";
  const selectedEntityId = selectedEntity?.id ?? null;
  const selectedEntityName = selectedEntity?.name ?? null;
  const selectedEntityObjectName = selectedEntity?.object_name ?? null;

  useEffect(() => {
    if (!isPreviewable || !selectedEntityId) {
      setError(null);
      setKind("unsupported");
      setTextPreview("");
      setContentType(null);
      setDownloadPayload(null);
      setPreviewUrl((current) => {
        if (current) {
          URL.revokeObjectURL(current);
        }
        return null;
      });
      return;
    }

    const targetEntityId = selectedEntityId;
    const targetEntityName = selectedEntityName;
    const targetEntityObjectName = selectedEntityObjectName;

    let cancelled = false;

    async function loadPreview() {
      setLoading(true);
      setError(null);
      setKind("unsupported");
      setTextPreview("");

      setPreviewUrl((current) => {
        if (current) {
          URL.revokeObjectURL(current);
        }
        return null;
      });

      try {
        const response = await downloadEntityFile(targetEntityId);
        if (cancelled) {
          return;
        }

        const fileName = response.filename || targetEntityName || "download";
        const extension = getEntityFileExtension({
          name: fileName,
          object_name: targetEntityObjectName,
        });

        const previewKind = detectFilePreviewKind({
          contentType: response.contentType,
          extension,
        });

        setDownloadPayload({
          blob: response.blob,
          fileName,
        });
        setContentType(response.contentType ?? null);

        if (previewKind === "image" || previewKind === "pdf") {
          setPreviewUrl(URL.createObjectURL(response.blob));
          setKind(previewKind);
          return;
        }

        if (previewKind === "text") {
          if (response.blob.size > MAX_TEXT_BYTES) {
            setKind("unsupported");
            setError("This text file is too large for inline preview.");
            return;
          }

          const nextText = await response.blob.text();
          if (cancelled) {
            return;
          }
          setTextPreview(nextText);
          setKind("text");
          return;
        }

        setKind("unsupported");
      } catch (cause) {
        if (!cancelled) {
          setError(cause instanceof Error ? cause.message : "Unable to load preview.");
          setKind("unsupported");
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
  }, [isPreviewable, reloadToken, selectedEntityId, selectedEntityName, selectedEntityObjectName]);

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  const fileLabel = useMemo(() => {
    if (!selectedEntity) {
      return "Select a file to preview";
    }

    if (selectedEntity.type !== "file") {
      return "Folders do not have inline preview";
    }

    return selectedEntity.name;
  }, [selectedEntity]);

  if (!selectedEntity) {
    return <p className="text-sm text-slate-300">Select a file from My Storage to preview it here.</p>;
  }

  if (selectedEntity.type !== "file") {
    return (
      <div className="rounded-xl border border-white/8 bg-black/20 p-4 text-sm text-slate-300">
        <p className="font-medium text-white">{selectedEntity.name}</p>
        <p className="mt-2">Open this folder to browse its contents.</p>
      </div>
    );
  }

  async function handleDownload() {
    const targetEntity = selectedEntity;
    if (!targetEntity) {
      return;
    }

    if (downloadPayload) {
      triggerBrowserDownload(downloadPayload.blob, downloadPayload.fileName);
      return;
    }

    try {
      const response = await downloadEntityFile(targetEntity.id);
      const fileName = response.filename || targetEntity.name || "download";
      triggerBrowserDownload(response.blob, fileName);
    } catch {
      setError("Unable to download this file right now.");
    }
  }

  return (
    <div className="space-y-3 transition-all duration-200">
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="truncate text-sm font-semibold text-white">{fileLabel}</p>
          <p className="text-xs text-slate-400">{contentType ?? "Unknown type"}</p>
        </div>
        <div className="flex items-center gap-1">
          <Button className="h-8 rounded-lg px-2.5" onClick={() => setReloadToken((value) => value + 1)} type="button" variant="outline">
            <RefreshCw className="size-4" />
          </Button>
          <Button className="h-8 rounded-lg px-2.5" onClick={() => void handleDownload()} type="button" variant="outline">
            <Download className="size-4" />
          </Button>
        </div>
      </div>

      <div className="min-h-[260px] overflow-hidden rounded-xl border border-white/10 bg-black/20 shadow-[inset_0_1px_0_rgba(255,255,255,0.03)] transition-all duration-200">
        {loading ? (
          <div className="flex h-[260px] animate-in fade-in-0 items-center justify-center text-slate-300 duration-200">
            <LoaderCircle className="size-5 animate-spin" />
          </div>
        ) : kind === "image" && previewUrl ? (
          <div className="vanium-scrollbar h-[320px] animate-in fade-in-0 slide-in-from-right-1 overflow-auto p-2 duration-200">
            <img
              alt={selectedEntity.name}
              className="mx-auto max-h-[300px] rounded-lg object-contain"
              decoding="async"
              loading="lazy"
              src={previewUrl}
            />
          </div>
        ) : kind === "pdf" && previewUrl ? (
          <iframe
            className="h-[320px] w-full animate-in fade-in-0 slide-in-from-right-1 duration-200"
            src={previewUrl}
            title={selectedEntity.name}
          />
        ) : kind === "text" ? (
          <pre className="vanium-scrollbar h-[320px] animate-in fade-in-0 slide-in-from-right-1 overflow-auto whitespace-pre-wrap p-4 text-xs leading-6 text-slate-200 duration-200">
            {textPreview}
          </pre>
        ) : (
          <div className="flex h-[260px] animate-in fade-in-0 flex-col items-center justify-center gap-2 px-4 text-center text-slate-300 duration-200">
            <FileWarning className="size-5 text-orange-200" />
            <p className="text-sm font-medium text-white">Preview not available</p>
            <p className="text-xs">Download this file to view it locally.</p>
            <Button className="h-8 rounded-lg px-3" onClick={() => void handleDownload()} type="button" variant="outline">
              <Download className="size-4" />
              Download
            </Button>
          </div>
        )}
      </div>

      {error ? <p className="text-xs text-red-200">{error}</p> : null}
    </div>
  );
}
