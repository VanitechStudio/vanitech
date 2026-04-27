"use client";

import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { ChevronRight, FolderPlus, Grid2X2, List, RefreshCw, Search, Upload } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";

import { FileList } from "@/components/layout/file-list";
import { FilePreviewModal } from "@/components/layout/file-preview-modal";
import { PageHeader } from "@/components/layout/page-header";
import { SectionCard } from "@/components/layout/section-card";
import { StorageQuotaCard } from "@/components/layout/storage-quota-card";
import { EmptyState, ErrorState, TableSkeleton } from "@/components/state/feedback-state";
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
  getRecentWorkspaceFiles,
  uploadEntityFile,
} from "@/lib/api";
import { formatDateTime, formatRelativeTime } from "@/lib/format";
import type { BreadcrumbItem, EntitySummary, RecentWorkspaceItem } from "@/lib/types";
import { rememberLastStorageParent } from "@/lib/workspace";
import { useWorkspaceContext } from "@/providers/workspace-provider";

type ViewMode = "grid" | "list";

const VIEW_MODE_KEY = "pecs.user.storage.view_mode";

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

export default function StoragePage() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const {
    isWriteBlocked,
    isReadOnly,
    selectedWorkspace,
    selectedWorkspaceId,
    setSelectedWorkspaceId,
    summary,
    refreshSummary,
    writeBlockReason,
  } = useWorkspaceContext();

  const workspaceIdFromQuery = searchParams.get("workspace_id");
  const highlightedEntityId = searchParams.get("entity_id");
  const currentParentId = searchParams.get("parent_id") ?? searchParams.get("parentId");

  const [entities, setEntities] = useState<EntitySummary[]>([]);
  const [folderName, setFolderName] = useState("");
  const [loading, setLoading] = useState(true);
  const [path, setPath] = useState<BreadcrumbItem[]>([]);
  const [query, setQuery] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [recentItems, setRecentItems] = useState<RecentWorkspaceItem[]>([]);
  const [uploading, setUploading] = useState(false);
  const [workingEntityId, setWorkingEntityId] = useState<string | null>(null);
  const [downloadingEntityId, setDownloadingEntityId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>("list");
  const [previewEntity, setPreviewEntity] = useState<EntitySummary | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    const storedViewMode = window.localStorage.getItem(VIEW_MODE_KEY);
    if (storedViewMode === "grid" || storedViewMode === "list") {
      setViewMode(storedViewMode);
    }
  }, []);

  useEffect(() => {
    rememberLastStorageParent(currentParentId ?? null);
  }, [currentParentId]);

  function updateViewMode(nextMode: ViewMode) {
    setViewMode(nextMode);
    if (typeof window !== "undefined") {
      window.localStorage.setItem(VIEW_MODE_KEY, nextMode);
    }
  }

  async function loadFiles(parentId = currentParentId, searchQuery = query) {
    setLoading(true);
    setError(null);

    try {
      const [entitiesResponse, detailResponse] = await Promise.all([
        getEntities({
          parentId: parentId ?? undefined,
          q: searchQuery || undefined,
          workspaceId: selectedWorkspaceId ?? undefined,
        }),
        parentId ? getEntityDetail(parentId) : Promise.resolve(null),
      ]);

      setEntities(entitiesResponse);
      setPath(detailResponse?.path ?? []);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to load My Files right now.");
    } finally {
      setLoading(false);
    }
  }

  async function loadRecentItems() {
    try {
      const response = await getRecentWorkspaceFiles({
        workspaceId: selectedWorkspaceId ?? undefined,
        limit: 6,
      });
      setRecentItems(response.items ?? []);
    } catch {
      setRecentItems([]);
    }
  }

  useEffect(() => {
    void Promise.all([loadFiles(currentParentId), loadRecentItems()]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentParentId, selectedWorkspaceId]);

  useEffect(() => {
    if (!workspaceIdFromQuery) {
      return;
    }
    if (workspaceIdFromQuery !== selectedWorkspaceId) {
      setSelectedWorkspaceId(workspaceIdFromQuery);
    }
  }, [selectedWorkspaceId, setSelectedWorkspaceId, workspaceIdFromQuery]);

  useEffect(() => {
    if (!highlightedEntityId) {
      return;
    }
    const targetEntityId = highlightedEntityId;
    if (entities.some((entity) => entity.id === highlightedEntityId)) {
      return;
    }

    let cancelled = false;

    async function resolveEntityRoute() {
      try {
        const detail = await getEntityDetail(targetEntityId);
        if (cancelled) {
          return;
        }
        const parentCrumb = detail.path.length > 1 ? detail.path[detail.path.length - 2] : null;
        const parentId = parentCrumb?.kind === "entity" ? parentCrumb.id : null;

        if (parentId !== currentParentId) {
          router.replace(
            buildStorageHref({
              entityId: targetEntityId,
              parentId,
              workspaceId: selectedWorkspaceId ?? workspaceIdFromQuery ?? undefined,
            }),
          );
        }
      } catch {
        // Ignore deep-link resolution issues and keep current view.
      }
    }

    void resolveEntityRoute();
    return () => {
      cancelled = true;
    };
  }, [
    currentParentId,
    entities,
    highlightedEntityId,
    router,
    selectedWorkspaceId,
    workspaceIdFromQuery,
  ]);

  const usedBytes = summary?.storage_used_bytes ?? selectedWorkspace?.storage_used_bytes ?? 0;
  const quotaBytes = summary?.storage_quota_bytes ?? selectedWorkspace?.storage_quota_bytes ?? 0;

  async function handleCreateFolder() {
    if (isReadOnly) {
      toast({
        title: "Create folder unavailable",
        description: writeBlockReason ?? "This workspace is currently read-only.",
        tone: "error",
      });
      return;
    }

    const normalizedName = folderName.trim();
    if (!normalizedName) {
      toast({
        title: "Folder name required",
        description: "Enter a folder name first.",
        tone: "error",
      });
      return;
    }

    setWorkingEntityId("create-folder");
    try {
      await createFolder({
        name: normalizedName,
        parentId: currentParentId,
        workspaceId: selectedWorkspaceId ?? undefined,
      });
      setFolderName("");
      await Promise.all([loadFiles(currentParentId, query), loadRecentItems(), refreshSummary()]);
      toast({
        title: "Folder created",
        description: `${normalizedName} is ready.`,
        tone: "success",
      });
    } catch (cause) {
      toast({
        title: "Folder creation failed",
        description: cause instanceof Error ? cause.message : "Unable to create folder.",
        tone: "error",
      });
    } finally {
      setWorkingEntityId(null);
    }
  }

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
      await Promise.all([loadFiles(currentParentId, query), loadRecentItems(), refreshSummary()]);
      toast({
        title: "Upload complete",
        description: `${file.name} uploaded.`,
        tone: "success",
      });
    } catch (cause) {
      toast({
        title: "Upload failed",
        description: cause instanceof Error ? cause.message : "Unable to upload this file.",
        tone: "error",
      });
    } finally {
      setUploading(false);
      if (event.target) {
        event.target.value = "";
      }
    }
  }

  async function handleDelete(entity: EntitySummary) {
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
      await Promise.all([loadFiles(currentParentId, query), loadRecentItems(), refreshSummary()]);
      toast({
        title: "Moved to Trash",
        description: `${entity.name} can be restored from Trash.`,
        tone: "success",
      });
    } catch (cause) {
      toast({
        title: "Move failed",
        description: cause instanceof Error ? cause.message : "Unable to move this item to Trash.",
        tone: "error",
      });
    } finally {
      setWorkingEntityId(null);
    }
  }

  async function handleDownload(entity: EntitySummary) {
    if (entity.type !== "file") {
      return;
    }

    setDownloadingEntityId(entity.id);
    try {
      const response = await downloadEntityFile(entity.id);
      const fileName = response.filename?.trim() || entity.name || "download";
      const url = URL.createObjectURL(response.blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = fileName;
      anchor.rel = "noopener";
      anchor.style.display = "none";
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
      toast({
        title: "Download ready",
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
  }

  function openEntity(entity: EntitySummary) {
    if (entity.type === "folder") {
      router.push(
        buildStorageHref({
          parentId: entity.id,
          workspaceId: selectedWorkspaceId ?? undefined,
        }),
      );
      return;
    }

    setPreviewEntity(entity);
  }

  function openCrumb(crumb: BreadcrumbItem | null) {
    router.push(
      buildStorageHref({
        parentId: crumb?.kind === "entity" ? crumb.id : null,
        workspaceId: selectedWorkspaceId ?? undefined,
      }),
    );
  }

  const breadcrumbItems = path;
  const folderCount = entities.filter((entity) => entity.type === "folder").length;
  const fileCount = entities.filter((entity) => entity.type === "file").length;

  return (
    <>
      <input className="hidden" onChange={handleUpload} ref={fileInputRef} type="file" />

      <PageHeader
        actions={
          <>
            <Button
              className="h-11 rounded-[1.1rem] px-5"
              disabled={isWriteBlocked}
              onClick={() => fileInputRef.current?.click()}
              type="button"
            >
              <Upload className="size-4" />
              {isReadOnly ? "Read-only" : isWriteBlocked ? "Upload disabled" : uploading ? "Uploading..." : "Upload file"}
            </Button>
            <Button className="h-11 rounded-[1.1rem] px-5" onClick={() => void loadFiles()} type="button" variant="outline">
              <RefreshCw className="size-4" />
              Refresh
            </Button>
          </>
        }
        badges={[
          { label: "My Files", tone: "success" },
          { label: selectedWorkspace?.name ?? "Personal space", tone: "default" },
        ]}
        description="Browse files, open folders, and keep your work organized in one simple view."
        meta={[
          { label: "Visible items", value: String(entities.length) },
          { label: "Recent", value: String(recentItems.length) },
          { label: "View", value: viewMode === "grid" ? "Grid" : "List" },
        ]}
        title="My Files"
      />

      <div className="grid gap-6 xl:grid-cols-[1.08fr_0.92fr]">
        <SectionCard
          description="Use simple breadcrumbs, search, and quick actions."
          eyebrow="Files"
          title={currentParentId ? path[path.length - 1]?.name ?? "Folder" : "All files"}
        >
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2 rounded-[1.1rem] border border-white/8 bg-black/20 p-2">
              <Button
                className="rounded-full px-4"
                onClick={() => router.push(buildStorageHref({ workspaceId: selectedWorkspaceId ?? undefined }))}
                type="button"
                variant="outline"
              >
                My Files
              </Button>
              {breadcrumbItems.map((crumb, index) => (
                <div className="flex items-center gap-2" key={`${crumb.id}-${index}`}>
                  <ChevronRight className="size-4 text-muted-foreground" />
                  <Button className="rounded-full px-4" onClick={() => openCrumb(crumb)} type="button" variant="ghost">
                    {crumb.name}
                  </Button>
                </div>
              ))}
            </div>

            <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
              <Input
                onChange={(event) => setQuery(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    void loadFiles(currentParentId, query);
                  }
                }}
                placeholder="Search files and folders"
                value={query}
              />
              <Button className="h-11 rounded-[1rem] px-4" onClick={() => void loadFiles(currentParentId, query)} type="button" variant="outline">
                <Search className="size-4" />
                Search
              </Button>
            </div>

            <div className="grid gap-3 sm:grid-cols-[1fr_auto_auto]">
              <Input
                onChange={(event) => setFolderName(event.target.value)}
                placeholder="Folder name"
                value={folderName}
              />
              <Button
                className="h-11 rounded-[1rem] px-4"
                disabled={isReadOnly || workingEntityId === "create-folder"}
                onClick={handleCreateFolder}
                type="button"
                variant="outline"
              >
                <FolderPlus className="size-4" />
                {isReadOnly ? "Read-only" : workingEntityId === "create-folder" ? "Creating..." : "New folder"}
              </Button>
              <div className="flex items-center gap-2">
                <Button
                  className="h-11 rounded-[1rem] px-3"
                  onClick={() => updateViewMode("grid")}
                  type="button"
                  variant={viewMode === "grid" ? "default" : "outline"}
                >
                  <Grid2X2 className="size-4" />
                  Grid
                </Button>
                <Button
                  className="h-11 rounded-[1rem] px-3"
                  onClick={() => updateViewMode("list")}
                  type="button"
                  variant={viewMode === "list" ? "default" : "outline"}
                >
                  <List className="size-4" />
                  List
                </Button>
              </div>
            </div>
          </div>
        </SectionCard>

        <StorageQuotaCard
          ctaLabel="Upgrade (coming soon)"
          onCtaClick={() =>
            toast({
              title: "Upgrade flow coming soon",
              description: "Upgrade checkout will arrive in a later phase.",
              tone: "success",
            })
          }
          plan={summary?.plan ?? selectedWorkspace?.plan}
          quotaBytes={quotaBytes}
          usedBytes={usedBytes}
          warning={summary?.usage_warning}
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.05fr_0.95fr]">
        <SectionCard
          description="Open folders, preview files, and manage downloads from one place."
          eyebrow="File browser"
          title="Files and folders"
        >
          {loading ? (
            <TableSkeleton rows={6} />
          ) : error ? (
            <ErrorState
              description={error}
              eyebrow="My Files"
              onAction={() => void loadFiles()}
              title="My Files is unavailable"
            />
          ) : entities.length === 0 ? (
            <EmptyState
              actionLabel={isWriteBlocked ? undefined : "Upload file"}
              description={
                isWriteBlocked
                  ? (writeBlockReason ?? "This workspace is currently read-only.")
                  : "Start your Vanium library by uploading your first file or creating a folder for your project."
              }
              eyebrow="My Files"
              onAction={isWriteBlocked ? undefined : () => fileInputRef.current?.click()}
              title="This folder is empty"
            />
          ) : (
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-[1rem] border border-orange-400/20 bg-orange-500/10 px-3 py-2.5">
                  <p className="text-xs uppercase tracking-[0.16em] text-orange-200">Folders</p>
                  <p className="mt-1 text-sm font-semibold text-white">{folderCount}</p>
                </div>
                <div className="rounded-[1rem] border border-white/10 bg-white/5 px-3 py-2.5">
                  <p className="text-xs uppercase tracking-[0.16em] text-slate-300">Files</p>
                  <p className="mt-1 text-sm font-semibold text-white">{fileCount}</p>
                </div>
              </div>
              <FileList
                disableWriteActions={isReadOnly}
                downloadingEntityId={downloadingEntityId}
                highlightedEntityId={highlightedEntityId}
                items={entities}
                onDelete={(entity) => void handleDelete(entity)}
                onDownload={(entity) => void handleDownload(entity)}
                onOpen={openEntity}
                onPreview={setPreviewEntity}
                viewMode={viewMode}
                workingEntityId={workingEntityId}
              />
            </div>
          )}
        </SectionCard>

        <div className="space-y-6">
          <SectionCard
            description="Jump back into recently updated files."
            eyebrow="Recent"
            title="Recent files"
          >
            {recentItems.length === 0 ? (
              <EmptyState
                description="Recent files will appear here as you work."
                eyebrow="Recent files"
                title="No recent files yet"
              />
            ) : (
              <div className="space-y-3">
                {recentItems.slice(0, 5).map((item) => (
                  <button
                    className="w-full rounded-[1.15rem] border border-white/8 bg-black/20 px-4 py-3 text-left transition-colors hover:bg-white/8"
                    key={item.id}
                    onClick={() =>
                      router.push(
                        buildStorageHref({
                          entityId: item.id,
                          workspaceId: item.workspace_id ?? selectedWorkspaceId ?? undefined,
                        }),
                      )
                    }
                    type="button"
                  >
                    <p className="font-medium text-white">{item.name}</p>
                    <p className="mt-1 text-sm text-slate-300">
                      {formatRelativeTime(item.updated_at ?? item.created_at)}
                    </p>
                    <p className="mt-1 text-xs text-slate-400">{formatDateTime(item.updated_at ?? item.created_at)}</p>
                  </button>
                ))}
              </div>
            )}
          </SectionCard>

          <SectionCard
            description="Inline preview is available for images, PDF, and text files."
            eyebrow="Preview"
            title="File preview"
          >
            <div className="rounded-[1.2rem] border border-dashed border-white/12 bg-black/20 p-4">
              <p className="text-sm font-semibold text-white">Preview is now live</p>
              <p className="mt-2 text-sm text-slate-300">
                Click any file to preview it inside Vanium. Unsupported formats gracefully fall back to download.
              </p>
              <div className="mt-3">
                <Badge variant="outline">jpg, png, webp, pdf, txt, json</Badge>
              </div>
            </div>
          </SectionCard>
        </div>
      </div>

      <FilePreviewModal
        entity={previewEntity}
        onClose={() => setPreviewEntity(null)}
        open={Boolean(previewEntity)}
      />
    </>
  );
}
