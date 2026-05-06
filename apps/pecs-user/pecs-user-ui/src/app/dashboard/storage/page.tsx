"use client";

import { ChangeEvent, useCallback, useEffect, useRef, useState } from "react";
import { FolderPlus, RefreshCcw, Search, ShieldCheck, Upload } from "lucide-react";
import dynamic from "next/dynamic";
import { useRouter, useSearchParams } from "next/navigation";

import { CreateFolderModal } from "@/components/modals/create-folder-modal";
import { ShareEntityModal } from "@/components/modals/share-entity-modal";
import { PageHeader } from "@/components/layout/page-header";
import { SectionCard } from "@/components/layout/section-card";
import { StorageUsageCard } from "@/components/layout/storage-usage-card";
import { EmptyState, ErrorState, TableSkeleton } from "@/components/state/feedback-state";
import { Breadcrumb } from "@/components/storage/breadcrumb";
import {
  type ExplorerSortMode,
  type ExplorerViewMode,
  FileExplorer,
} from "@/components/storage/file-explorer";
import { RightPanel } from "@/components/storage/right-panel";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import {
  createFolder,
  deleteEntity,
  downloadEntityFile,
  getEntities,
  getEntityDetail,
  getUploadErrorMessage,
  shareEntity,
  uploadEntityFile,
} from "@/lib/api";
import { formatDateTime, formatRelativeTime } from "@/lib/format";
import type { BreadcrumbItem, EntitySummary } from "@/lib/types";
import { rememberLastStorageParent } from "@/lib/workspace";
import { useWorkspaceContext } from "@/providers/workspace-provider";

const VIEW_MODE_STORAGE_KEY = "vanium.storage.view_mode";
const SORT_MODE_STORAGE_KEY = "vanium.storage.sort_mode";
const FilePreviewModal = dynamic(
  () => import("@/components/layout/file-preview-modal").then((module) => module.FilePreviewModal),
  { ssr: false },
);

function buildStorageHref(params: {
  entityId?: string | null;
  parentId?: string | null;
  workspaceId?: string | null;
}) {
  const searchParams = new URLSearchParams();

  if (params.workspaceId) {
    searchParams.set("workspace_id", params.workspaceId);
  }

  if (params.parentId) {
    searchParams.set("parent_id", params.parentId);
  }

  if (params.entityId) {
    searchParams.set("entity_id", params.entityId);
  }

  const query = searchParams.toString();
  return query ? `/dashboard/storage?${query}` : "/dashboard/storage";
}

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

export default function StoragePage() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const {
    isReadOnly,
    isWriteBlocked,
    selectedWorkspace,
    selectedWorkspaceId,
    setSelectedWorkspaceId,
    loading: loadingWorkspaces,
    plan,
    refreshSummary,
    summary,
    usage,
    writeBlockReason,
  } = useWorkspaceContext();

  const workspaceIdFromQuery = searchParams.get("workspace_id");
  const currentParentId = searchParams.get("parent_id") ?? null;
  const highlightedEntityId = searchParams.get("entity_id") ?? null;

  const [entities, setEntities] = useState<EntitySummary[]>([]);
  const [path, setPath] = useState<BreadcrumbItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [workingEntityId, setWorkingEntityId] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [downloadingEntityId, setDownloadingEntityId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<ExplorerViewMode>("grid");
  const [sortMode, setSortMode] = useState<ExplorerSortMode>("updated_desc");
  const [selectedEntity, setSelectedEntity] = useState<EntitySummary | null>(null);
  const [previewEntity, setPreviewEntity] = useState<EntitySummary | null>(null);
  const [createFolderOpen, setCreateFolderOpen] = useState(false);
  const [shareTarget, setShareTarget] = useState<EntitySummary | null>(null);
  const [sharing, setSharing] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    const savedViewMode = window.localStorage.getItem(VIEW_MODE_STORAGE_KEY);
    if (savedViewMode === "grid" || savedViewMode === "list") {
      setViewMode(savedViewMode);
    }

    const savedSortMode = window.localStorage.getItem(SORT_MODE_STORAGE_KEY);
    if (
      savedSortMode === "updated_desc" ||
      savedSortMode === "updated_asc" ||
      savedSortMode === "name_asc" ||
      savedSortMode === "name_desc"
    ) {
      setSortMode(savedSortMode);
    }
  }, []);

  useEffect(() => {
    rememberLastStorageParent(currentParentId);
  }, [currentParentId]);

  useEffect(() => {
    if (!workspaceIdFromQuery) {
      return;
    }

    if (workspaceIdFromQuery !== selectedWorkspaceId) {
      setSelectedWorkspaceId(workspaceIdFromQuery);
    }
  }, [selectedWorkspaceId, setSelectedWorkspaceId, workspaceIdFromQuery]);

  const loadStorage = useCallback(async (nextParentId = currentParentId, nextQuery = query) => {
    setLoading(true);
    setError(null);

    try {
      const [entitiesResponse, detailResponse] = await Promise.all([
        getEntities({
          parentId: nextParentId ?? undefined,
          q: nextQuery || undefined,
          workspaceId: selectedWorkspaceId ?? undefined,
        }),
        nextParentId ? getEntityDetail(nextParentId) : Promise.resolve(null),
      ]);

      setEntities(entitiesResponse);
      setPath(detailResponse?.path ?? []);
    } catch (cause) {
      setEntities([]);
      setPath([]);
      setError(cause instanceof Error ? cause.message : "Unable to load My Storage right now.");
    } finally {
      setLoading(false);
    }
  }, [currentParentId, query, selectedWorkspaceId]);

  useEffect(() => {
    if (loadingWorkspaces) {
      return;
    }
    void loadStorage(currentParentId, query);
  }, [currentParentId, loadStorage, loadingWorkspaces, query, selectedWorkspaceId]);

  useEffect(() => {
    if (!highlightedEntityId) {
      return;
    }

    const match = entities.find((entity) => entity.id === highlightedEntityId) ?? null;
    setSelectedEntity(match);

    if (match?.type === "file") {
      setPreviewEntity(match);
    }
  }, [entities, highlightedEntityId]);

  useEffect(() => {
    function handleNewFolderRequest() {
      if (isWriteBlocked) {
        toast({
          title: "Action unavailable",
          description: writeBlockReason ?? "This workspace is currently read-only.",
          tone: "error",
        });
        return;
      }
      setCreateFolderOpen(true);
    }

    function handleRefreshRequest() {
      void Promise.all([refreshSummary(), loadStorage(currentParentId, query)]);
    }

    window.addEventListener("vanium:new-folder-request", handleNewFolderRequest);
    window.addEventListener("vanium:page-refresh-request", handleRefreshRequest);

    return () => {
      window.removeEventListener("vanium:new-folder-request", handleNewFolderRequest);
      window.removeEventListener("vanium:page-refresh-request", handleRefreshRequest);
    };
  }, [currentParentId, isWriteBlocked, loadStorage, query, refreshSummary, toast, writeBlockReason]);

  async function handleUpload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }

    if (isWriteBlocked) {
      toast({
        title: "Upload unavailable",
        description: writeBlockReason ?? "This workspace is currently read-only.",
        tone: "error",
      });
      if (event.target) {
        event.target.value = "";
      }
      return;
    }

    setUploading(true);
    try {
      await uploadEntityFile({
        file,
        parentId: currentParentId,
        workspaceId: selectedWorkspaceId ?? undefined,
      });
      await Promise.all([refreshSummary(), loadStorage(currentParentId, query)]);
      toast({
        title: "Upload complete",
        description: `${file.name} uploaded to My Storage.`,
        tone: "success",
      });
    } catch (cause) {
      toast({
        title: "Upload failed",
        description: getUploadErrorMessage(cause),
        tone: "error",
      });
    } finally {
      setUploading(false);
      if (event.target) {
        event.target.value = "";
      }
    }
  }

  async function handleCreateFolder(name: string) {
    if (isReadOnly) {
      toast({
        title: "Create folder unavailable",
        description: writeBlockReason ?? "This workspace is currently read-only.",
        tone: "error",
      });
      return;
    }

    setWorkingEntityId("create-folder");
    try {
      await createFolder({
        name,
        parentId: currentParentId,
        workspaceId: selectedWorkspaceId ?? undefined,
      });
      await Promise.all([refreshSummary(), loadStorage(currentParentId, query)]);
      toast({
        title: "Folder created",
        description: `${name} was created.`,
        tone: "success",
      });
    } catch (cause) {
      toast({
        title: "Create folder failed",
        description: cause instanceof Error ? cause.message : "Unable to create folder.",
        tone: "error",
      });
      throw cause;
    } finally {
      setWorkingEntityId(null);
    }
  }

  const handleDelete = useCallback(async (entity: EntitySummary) => {
    if (isReadOnly) {
      toast({
        title: "Action unavailable",
        description: writeBlockReason ?? "This workspace is currently read-only.",
        tone: "error",
      });
      return;
    }

    setWorkingEntityId(entity.id);
    try {
      await deleteEntity(entity.id);
      if (selectedEntity?.id === entity.id) {
        setSelectedEntity(null);
      }
      await Promise.all([refreshSummary(), loadStorage(currentParentId, query)]);
      toast({
        title: "Moved to Trash",
        description: `${entity.name} can be restored from Trash.`,
        tone: "success",
      });
    } catch (cause) {
      toast({
        title: "Move failed",
        description: cause instanceof Error ? cause.message : "Unable to move this file or folder.",
        tone: "error",
      });
    } finally {
      setWorkingEntityId(null);
    }
  }, [currentParentId, isReadOnly, loadStorage, query, refreshSummary, selectedEntity?.id, toast, writeBlockReason]);

  const handleDownload = useCallback(async (entity: EntitySummary) => {
    if (entity.type !== "file") {
      return;
    }

    setDownloadingEntityId(entity.id);
    try {
      const response = await downloadEntityFile(entity.id);
      const fileName = response.filename || entity.name || "download";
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
      setDownloadingEntityId(null);
    }
  }, [toast]);

  const handleOpenFolder = useCallback((entity: EntitySummary) => {
    router.push(
      buildStorageHref({
        parentId: entity.id,
        workspaceId: selectedWorkspaceId ?? workspaceIdFromQuery,
      }),
    );
  }, [router, selectedWorkspaceId, workspaceIdFromQuery]);

  const handleShare = useCallback((entity: EntitySummary) => {
    if (isReadOnly) {
      toast({
        title: "Share unavailable",
        description: writeBlockReason ?? "This workspace is currently read-only.",
        tone: "error",
      });
      return;
    }

    setShareTarget(entity);
  }, [isReadOnly, toast, writeBlockReason]);

  async function handleSubmitShare(params: { role: "viewer" | "editor"; userId: string }) {
    if (!shareTarget) {
      return;
    }

    setSharing(true);
    try {
      await shareEntity({
        entityId: shareTarget.id,
        role: params.role,
        userId: params.userId,
      });

      toast({
        title: "Shared successfully",
        description: `${shareTarget.name} was shared successfully.`,
        tone: "success",
      });

      setShareTarget(null);
      await loadStorage(currentParentId, query);
    } catch (cause) {
      toast({
        title: "Could not share this item",
        description: cause instanceof Error ? cause.message : "Could not share this item. Please try again.",
        tone: "error",
      });
      throw cause;
    } finally {
      setSharing(false);
    }
  }

  const handleSelect = useCallback((entity: EntitySummary) => {
    setSelectedEntity(entity);

    if (entity.type === "folder") {
      handleOpenFolder(entity);
      return;
    }

    setPreviewEntity(entity);
    router.replace(
      buildStorageHref({
        entityId: entity.id,
        parentId: currentParentId,
        workspaceId: selectedWorkspaceId ?? workspaceIdFromQuery,
      }),
    );
  }, [currentParentId, handleOpenFolder, router, selectedWorkspaceId, workspaceIdFromQuery]);

  const handleNavigateBreadcrumb = useCallback((item: BreadcrumbItem | null) => {
    const parentId = item?.kind === "entity" ? item.id : null;

    router.push(
      buildStorageHref({
        parentId,
        workspaceId: selectedWorkspaceId ?? workspaceIdFromQuery,
      }),
    );
  }, [router, selectedWorkspaceId, workspaceIdFromQuery]);

  const handleClosePreview = useCallback(() => {
    setPreviewEntity(null);
    if (!highlightedEntityId) {
      return;
    }

    router.replace(
      buildStorageHref({
        parentId: currentParentId,
        workspaceId: selectedWorkspaceId ?? workspaceIdFromQuery,
      }),
    );
  }, [currentParentId, highlightedEntityId, router, selectedWorkspaceId, workspaceIdFromQuery]);

  const handleSortModeChange = useCallback((value: ExplorerSortMode) => {
    setSortMode(value);
    if (typeof window !== "undefined") {
      window.localStorage.setItem(SORT_MODE_STORAGE_KEY, value);
    }
  }, []);

  const handleViewModeChange = useCallback((value: ExplorerViewMode) => {
    setViewMode(value);
    if (typeof window !== "undefined") {
      window.localStorage.setItem(VIEW_MODE_STORAGE_KEY, value);
    }
  }, []);

  const currentFolderName = path[path.length - 1]?.name ?? "My Storage";
  const creatingFolder = workingEntityId === "create-folder";

  return (
    <>
      <input className="hidden" onChange={handleUpload} ref={fileInputRef} type="file" />
      <CreateFolderModal
        loading={workingEntityId === "create-folder"}
        onClose={() => setCreateFolderOpen(false)}
        onSubmit={handleCreateFolder}
        open={createFolderOpen}
      />
      <ShareEntityModal
        entityName={shareTarget?.name}
        entityType={shareTarget?.type}
        loading={sharing}
        onClose={() => setShareTarget(null)}
        onSubmit={handleSubmitShare}
        open={Boolean(shareTarget)}
      />
      {previewEntity ? (
        <FilePreviewModal entity={previewEntity} onClose={handleClosePreview} open />
      ) : null}

      <PageHeader
        badges={[
          { label: selectedWorkspace?.name ?? "Workspace", tone: "neutral" },
          { label: currentFolderName, tone: "success" },
        ]}
        description="Browse files with familiar folders, breadcrumbs, and a preview panel for quick details."
        meta={[
          { label: "Files", value: String(entities.length) },
          { label: "Location", value: currentFolderName },
          { label: "Last updated", value: entities[0] ? formatRelativeTime(entities[0].updated_at ?? entities[0].created_at) : "None" },
        ]}
        title="My Storage"
      />

      <div className="space-y-10">
      <SectionCard
        description="Plan and usage are shown here so storage limits are always clear."
        eyebrow="Storage Overview"
        title="Storage overview"
      >
        <StorageUsageCard
          onUpgrade={() => router.push("/dashboard/plan")}
          plan={summary?.plan ?? plan}
          quotaBytes={summary?.storage_quota_bytes ?? usage.quotaBytes}
          usedBytes={summary?.storage_used_bytes ?? usage.usedBytes}
          warning={summary?.usage_warning}
        />
      </SectionCard>

      <div className="grid gap-6 xl:grid-cols-[1.55fr_0.95fr]">
        <SectionCard
          description="Browse files and folders with a simple, user-first explorer."
          eyebrow="Explorer"
          title="Files and folders"
        >
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  className="h-9 rounded-lg px-3"
                  disabled={isWriteBlocked || uploading}
                  onClick={() => fileInputRef.current?.click()}
                  type="button"
                >
                  <Upload className="size-4" />
                  {uploading ? "Uploading..." : "Upload File"}
                </Button>
                <Button
                  className="h-9 rounded-lg px-3"
                  disabled={isWriteBlocked || creatingFolder}
                  onClick={() => setCreateFolderOpen(true)}
                  type="button"
                  variant="outline"
                >
                  <FolderPlus className="size-4" />
                  {creatingFolder ? "Creating..." : "New Folder"}
                </Button>
                <Button
                  className="h-9 rounded-lg px-3"
                  disabled={loading || uploading}
                  onClick={() => void Promise.all([refreshSummary(), loadStorage(currentParentId, query)])}
                  type="button"
                  variant="outline"
                >
                  <RefreshCcw className="size-4" />
                  Refresh
                </Button>
              </div>
              <Badge variant="outline">{entities.length} files</Badge>
            </div>
            <div className="flex items-center gap-2 rounded-lg border border-white/10 bg-white/6 px-3 py-2 text-xs text-[var(--text-soft)]">
              <ShieldCheck className="size-3.5 text-orange-500 dark:text-orange-300" />
              Access controlled by your workspace permissions.
            </div>

            <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
                <Input
                  className="h-10 rounded-lg bg-black/25 pl-10"
                  onChange={(event) => setQuery(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      void loadStorage(currentParentId, event.currentTarget.value);
                    }
                  }}
                  placeholder="Search files and folders"
                  value={query}
                />
              </div>
              <div className="flex items-center gap-2">
                <Button className="h-10 rounded-lg px-4" onClick={() => void loadStorage(currentParentId, query)} type="button" variant="outline">
                  Search
                </Button>
                {query ? (
                  <Button
                    className="h-10 rounded-lg px-4"
                    onClick={() => {
                      setQuery("");
                      void loadStorage(currentParentId, "");
                    }}
                    type="button"
                    variant="ghost"
                  >
                    Clear
                  </Button>
                ) : null}
              </div>
            </div>

            <Breadcrumb items={path} onNavigate={handleNavigateBreadcrumb} />

            {loading ? (
              <TableSkeleton rows={8} />
            ) : error ? (
              <ErrorState
                description="Check your connection or try refreshing."
                eyebrow="My Storage"
                onAction={() => void loadStorage()}
                title="Unable to load your files"
              />
            ) : entities.length === 0 ? (
              <EmptyState
                actionLabel={isWriteBlocked ? undefined : "Upload File"}
                description={
                  query
                    ? "No files matched your search."
                    : "Upload a file or create a folder to get started."
                }
                eyebrow="My Storage"
                onAction={isWriteBlocked ? undefined : () => fileInputRef.current?.click()}
                title={
                  query
                    ? "No matching files"
                    : "This folder is empty"
                }
              />
            ) : (
              <FileExplorer
                downloadingEntityId={downloadingEntityId}
                highlightedEntityId={selectedEntity?.id ?? highlightedEntityId}
                items={entities}
                onDelete={handleDelete}
                onDownload={handleDownload}
                onOpenFolder={handleOpenFolder}
                onPreviewFile={handleSelect}
                onShare={handleShare}
                onSortModeChange={handleSortModeChange}
                onViewModeChange={handleViewModeChange}
                readOnly={isReadOnly}
                sortMode={sortMode}
                viewMode={viewMode}
                workingEntityId={workingEntityId}
              />
            )}
          </div>
        </SectionCard>

        <SectionCard
          description="Preview files, inspect metadata, and review activity without leaving this page."
          eyebrow="Preview Panel"
          title="Preview and details"
        >
          <RightPanel selectedEntity={selectedEntity} workspaceId={selectedWorkspaceId} />
        </SectionCard>
      </div>

      {selectedEntity ? (
        <section className="vanium-glass-soft rounded-[1.1rem] p-5 text-xs text-slate-300">
          <p>
            Selected: <span className="font-semibold text-white">{selectedEntity.name}</span> • {selectedEntity.type}
            {selectedEntity.updated_at ? ` • Updated ${formatDateTime(selectedEntity.updated_at)}` : ""}
          </p>
        </section>
      ) : null}
      </div>
    </>
  );
}
