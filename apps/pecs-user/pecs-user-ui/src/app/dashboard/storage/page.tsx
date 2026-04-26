"use client";

import { useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import {
  ChevronRight,
  Download,
  Eye,
  FolderOpen,
  FolderPlus,
  Grid2X2,
  List,
  RefreshCw,
  Search,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";

import { PageHeader } from "@/components/layout/page-header";
import { EmptyState, ErrorState, TableSkeleton } from "@/components/state/feedback-state";
import { ActionMenu } from "@/components/ui/action-menu";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import {
  createFolder,
  deleteEntity,
  downloadEntityFile,
  getRecentWorkspaceFiles,
  getEntities,
  getEntityDetail,
  uploadEntityFile,
} from "@/lib/api";
import { formatBytes, formatDateTime, formatEntityType, formatRelativeTime, getEntityTypeBadgeClassName } from "@/lib/format";
import type { BreadcrumbItem, EntitySummary, RecentWorkspaceItem } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useWorkspaceContext } from "@/providers/workspace-provider";

type ViewMode = "grid" | "list";
type PreviewMode = "image" | "pdf" | "text" | "unsupported";

interface PreviewState {
  entity: EntitySummary | null;
  error: string | null;
  loading: boolean;
  mode: PreviewMode;
  textContent: string | null;
  url: string | null;
}

const VIEW_MODE_KEY = "pecs.user.storage.view_mode";

function setStorageQuery(queryParams: {
  entityId?: string | null;
  parentId?: string | null;
  workspaceId?: string | null;
}) {
  const params = new URLSearchParams();

  if (queryParams.workspaceId) {
    params.set("workspace_id", queryParams.workspaceId);
  }

  if (queryParams.parentId) {
    params.set("parentId", queryParams.parentId);
  }

  if (queryParams.entityId) {
    params.set("entity_id", queryParams.entityId);
  }

  const query = params.toString();
  return query ? `/dashboard/storage?${query}` : "/dashboard/storage";
}

function inferPreviewMode(entityName: string, contentType: string | null): PreviewMode {
  const loweredName = entityName.toLowerCase();
  const extension = loweredName.includes(".") ? loweredName.split(".").pop() ?? "" : "";
  const loweredContentType = (contentType ?? "").toLowerCase();

  if (
    loweredContentType.startsWith("image/")
    || ["jpg", "jpeg", "png", "webp", "gif", "bmp", "svg"].includes(extension)
  ) {
    return "image";
  }

  if (loweredContentType.includes("pdf") || extension === "pdf") {
    return "pdf";
  }

  if (
    loweredContentType.startsWith("text/")
    || loweredContentType.includes("json")
    || ["txt", "md", "json", "csv", "log", "yaml", "yml"].includes(extension)
  ) {
    return "text";
  }

  return "unsupported";
}

export default function StoragePage() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const {
    selectedWorkspace,
    selectedWorkspaceId,
    setSelectedWorkspaceId,
    summary,
    refreshSummary,
  } = useWorkspaceContext();

  const workspaceIdFromQuery = searchParams.get("workspace_id");
  const highlightedEntityId = searchParams.get("entity_id");
  const currentParentId = searchParams.get("parentId") ?? searchParams.get("parent_id");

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
  const [preview, setPreview] = useState<PreviewState>({
    entity: null,
    error: null,
    loading: false,
    mode: "unsupported",
    textContent: null,
    url: null,
  });

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    const storedViewMode = window.localStorage.getItem(VIEW_MODE_KEY);
    if (storedViewMode === "grid" || storedViewMode === "list") {
      setViewMode(storedViewMode);
    }
  }, []);

  function updateViewMode(nextMode: ViewMode) {
    setViewMode(nextMode);
    if (typeof window !== "undefined") {
      window.localStorage.setItem(VIEW_MODE_KEY, nextMode);
    }
  }

  function closePreview() {
    if (preview.url) {
      URL.revokeObjectURL(preview.url);
    }

    setPreview({
      entity: null,
      error: null,
      loading: false,
      mode: "unsupported",
      textContent: null,
      url: null,
    });
  }

  async function loadStorage(parentId = currentParentId, searchQuery = query) {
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
      setError(cause instanceof Error ? cause.message : "Unable to load My Storage right now.");
    } finally {
      setLoading(false);
    }
  }

  async function loadRecentWorkspaceItems() {
    try {
      const response = await getRecentWorkspaceFiles({
        workspaceId: selectedWorkspaceId ?? undefined,
        limit: 8,
      });
      setRecentItems(response.items ?? []);
    } catch {
      setRecentItems([]);
    }
  }

  useEffect(() => {
    void Promise.all([
      loadStorage(currentParentId),
      loadRecentWorkspaceItems(),
    ]);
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
            setStorageQuery({
              entityId: targetEntityId,
              parentId,
              workspaceId: selectedWorkspaceId ?? workspaceIdFromQuery ?? undefined,
            }),
          );
        }
      } catch {
        // Ignore deep-link resolution errors and keep default view.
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

  const totals = useMemo(
    () =>
      entities.reduce(
        (accumulator, entity) => {
          if (entity.type === "folder") {
            accumulator.folders += 1;
          } else {
            accumulator.files += 1;
          }
          return accumulator;
        },
        { files: 0, folders: 0 },
      ),
    [entities],
  );

  const usedBytes = summary?.storage_used_bytes ?? selectedWorkspace?.storage_used_bytes ?? 0;
  const quotaBytes = summary?.storage_quota_bytes ?? selectedWorkspace?.storage_quota_bytes ?? 0;
  const quotaPercent = quotaBytes > 0 ? Math.min(100, Math.round((usedBytes / quotaBytes) * 100)) : 0;
  const hasWorkspaceAccessError = (error ?? "").toLowerCase().includes("don't have access");

  async function handleCreateFolder() {
    if (!folderName.trim()) {
      toast({
        description: "Enter a folder name first.",
        title: "Folder name required",
        tone: "error",
      });
      return;
    }

    setWorkingEntityId("create-folder");

    try {
      await createFolder({
        name: folderName.trim(),
        parentId: currentParentId,
        workspaceId: selectedWorkspaceId ?? undefined,
      });
      setFolderName("");
      await Promise.all([
        loadStorage(currentParentId, query),
        loadRecentWorkspaceItems(),
      ]);
      toast({
        description: "Folder created successfully.",
        title: "Folder created",
        tone: "success",
      });
    } catch (cause) {
      toast({
        description: cause instanceof Error ? cause.message : "Unable to create folder.",
        title: "Folder creation failed",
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

    setUploading(true);

    try {
      await uploadEntityFile({
        file,
        parentId: currentParentId,
        workspaceId: selectedWorkspaceId ?? undefined,
      });
      await Promise.all([
        loadStorage(currentParentId, query),
        loadRecentWorkspaceItems(),
        refreshSummary(),
      ]);
      toast({
        description: `${file.name} uploaded.`,
        title: "Upload complete",
        tone: "success",
      });
    } catch (cause) {
      toast({
        description: cause instanceof Error ? cause.message : "Unable to upload that file.",
        title: "Upload failed",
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
    setWorkingEntityId(entity.id);

    try {
      await deleteEntity(entity.id);
      await Promise.all([
        loadStorage(currentParentId, query),
        loadRecentWorkspaceItems(),
        refreshSummary(),
      ]);
      toast({
        description: `${entity.name} moved to Trash.`,
        title: "Moved to trash",
        tone: "success",
      });
    } catch (cause) {
      toast({
        description: cause instanceof Error ? cause.message : "Unable to delete this item.",
        title: "Delete failed",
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
      const downloadName = response.filename?.trim() || entity.name || "download";

      const downloadUrl = URL.createObjectURL(response.blob);
      const anchor = document.createElement("a");
      anchor.href = downloadUrl;
      anchor.download = downloadName;
      anchor.rel = "noopener";
      anchor.style.display = "none";
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(downloadUrl);

      toast({
        description: `${downloadName} downloaded.`,
        title: "Download ready",
        tone: "success",
      });
    } catch (cause) {
      toast({
        description: cause instanceof Error ? cause.message : "Unable to download file.",
        title: "Download failed",
        tone: "error",
      });
    } finally {
      setDownloadingEntityId(null);
    }
  }

  async function handlePreview(entity: EntitySummary) {
    if (preview.url) {
      URL.revokeObjectURL(preview.url);
    }

    setPreview({
      entity,
      error: null,
      loading: true,
      mode: "unsupported",
      textContent: null,
      url: null,
    });

    try {
      const response = await downloadEntityFile(entity.id);
      const mode = inferPreviewMode(entity.name, response.contentType);

      if (mode === "unsupported") {
        setPreview({
          entity,
          error: null,
          loading: false,
          mode,
          textContent: null,
          url: null,
        });
        return;
      }

      if (mode === "text") {
        const textContent = (await response.blob.text()).slice(0, 20000);
        setPreview({
          entity,
          error: null,
          loading: false,
          mode,
          textContent,
          url: null,
        });
        return;
      }

      const previewUrl = URL.createObjectURL(response.blob);
      setPreview({
        entity,
        error: null,
        loading: false,
        mode,
        textContent: null,
        url: previewUrl,
      });
    } catch (cause) {
      setPreview({
        entity,
        error: cause instanceof Error ? cause.message : "Preview not available yet.",
        loading: false,
        mode: "unsupported",
        textContent: null,
        url: null,
      });
    }
  }

  function openFolder(entity: EntitySummary) {
    router.push(
      setStorageQuery({
        parentId: entity.id,
        workspaceId: selectedWorkspaceId ?? undefined,
      }),
    );
  }

  function openCrumb(crumb: BreadcrumbItem | null) {
    router.push(
      setStorageQuery({
        parentId: crumb?.kind === "entity" ? crumb.id : null,
        workspaceId: selectedWorkspaceId ?? undefined,
      }),
    );
  }

  return (
    <>
      <input className="hidden" onChange={handleUpload} ref={fileInputRef} type="file" />

      <PageHeader
        actions={
          <>
            <Button className="h-11 rounded-[1.1rem] px-5" onClick={() => fileInputRef.current?.click()} type="button">
              <Upload className="size-4" />
              {uploading ? "Uploading..." : "Upload"}
            </Button>
            <Button className="h-11 rounded-[1.1rem] px-5" onClick={() => void loadStorage()} type="button" variant="outline">
              <RefreshCw className="size-4" />
              Refresh
            </Button>
          </>
        }
        badges={[
          { label: "My Storage", tone: "success" },
          { label: selectedWorkspace?.type ?? "workspace", tone: "default" },
        ]}
        description="Manage files and folders with a workspace-first view."
        meta={[
          { label: "Workspace", value: selectedWorkspace?.name ?? "My Storage" },
          { label: "Files", value: String(totals.files) },
          { label: "Folders", value: String(totals.folders) },
        ]}
        title="My Storage"
      />

      <div className="grid gap-6 xl:grid-cols-[1.12fr_0.88fr]">
        <Card className="bg-[linear-gradient(165deg,rgba(10,22,41,0.95),rgba(8,16,30,0.92))]">
          <CardHeader className="gap-3">
            <div>
              <p className="text-[0.72rem] font-semibold uppercase tracking-[0.22em] text-orange-300/85">Path</p>
              <CardTitle className="mt-2 text-[1.4rem] text-white">
                {currentParentId ? path[path.length - 1]?.name ?? "Current Folder" : "Storage Root"}
              </CardTitle>
            </div>
            <CardDescription>
              Breadcrumb and quick tools for this workspace context.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <Button
                className="rounded-full px-4"
                onClick={() => router.push(setStorageQuery({ workspaceId: selectedWorkspaceId ?? undefined }))}
                type="button"
                variant="outline"
              >
                Root
              </Button>
              {path.map((crumb, index) => (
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
                    void loadStorage(currentParentId, query);
                  }
                }}
                placeholder="Search files and folders"
                value={query}
              />
              <Button className="h-11 rounded-[1rem] px-4" onClick={() => void loadStorage(currentParentId, query)} type="button" variant="outline">
                <Search className="size-4" />
                Search
              </Button>
            </div>

            <div className="grid gap-3 sm:grid-cols-[1fr_auto_auto]">
              <Input
                onChange={(event) => setFolderName(event.target.value)}
                placeholder="Create folder"
                value={folderName}
              />
              <Button className="h-11 rounded-[1rem] px-4" onClick={handleCreateFolder} type="button" variant="outline">
                <FolderPlus className="size-4" />
                {workingEntityId === "create-folder" ? "Creating..." : "Create"}
              </Button>
              <div className="flex items-center gap-2">
                <Button
                  className="h-11 rounded-[1rem] px-3"
                  onClick={() => updateViewMode("grid")}
                  type="button"
                  variant={viewMode === "grid" ? "default" : "outline"}
                >
                  <Grid2X2 className="size-4" />
                </Button>
                <Button
                  className="h-11 rounded-[1rem] px-3"
                  onClick={() => updateViewMode("list")}
                  type="button"
                  variant={viewMode === "list" ? "default" : "outline"}
                >
                  <List className="size-4" />
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-[linear-gradient(165deg,rgba(10,22,41,0.95),rgba(8,16,30,0.92))]">
          <CardHeader className="gap-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-[0.72rem] font-semibold uppercase tracking-[0.22em] text-orange-300/85">Plan & Quota</p>
                <CardTitle className="mt-2 text-[1.25rem] text-white">{summary?.plan ?? selectedWorkspace?.plan ?? "Unknown plan"}</CardTitle>
              </div>
              <Badge variant="outline">{quotaPercent}%</Badge>
            </div>
            <CardDescription>
              {quotaBytes > 0 ? `${formatBytes(usedBytes)} used of ${formatBytes(quotaBytes)}` : "Quota unavailable"}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="h-2 overflow-hidden rounded-full bg-white/12">
              <div className="h-full rounded-full bg-orange-400 transition-all duration-300" style={{ width: `${quotaPercent}%` }} />
            </div>
            <div className="flex flex-wrap gap-2">
              <Badge variant="outline">Files: {summary?.files_count ?? totals.files}</Badge>
              <Badge variant="outline">Folders: {summary?.folders_count ?? totals.folders}</Badge>
              <Badge variant="outline">Rooms: {summary?.rooms_count ?? selectedWorkspace?.rooms_count ?? 0}</Badge>
            </div>
            {summary?.usage_warning ? (
              <p className="text-sm leading-6 text-amber-200">{summary.usage_warning}</p>
            ) : null}
          </CardContent>
        </Card>
      </div>

      <Card className="bg-[linear-gradient(180deg,rgba(255,255,255,0.07),rgba(255,255,255,0.03))]">
        <CardHeader className="gap-3">
          <div>
            <p className="text-[0.72rem] font-semibold uppercase tracking-[0.22em] text-orange-300/85">Recent Activity Items</p>
            <CardTitle className="mt-2 text-[1.3rem] text-white">Latest files and folders in this workspace</CardTitle>
          </div>
          <CardDescription>Ordered by most recently updated items.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {loading ? (
            <TableSkeleton rows={4} />
          ) : recentItems.length === 0 ? (
            <EmptyState
              description="No activity yet. Upload a file or create a folder to get started."
              eyebrow="Recent Activity Items"
              title="No items yet"
            />
          ) : (
            recentItems.slice(0, 6).map((item) => (
              <button
                className="flex w-full items-center justify-between gap-3 rounded-[1.2rem] border border-white/8 bg-black/20 px-4 py-3 text-left transition-colors hover:bg-white/8"
                key={item.id}
                onClick={() => {
                  router.push(
                    setStorageQuery({
                      entityId: item.id,
                      workspaceId: item.workspace_id ?? selectedWorkspaceId ?? undefined,
                    }),
                  );
                }}
                type="button"
              >
                <div>
                  <p className="font-medium text-white">{item.name}</p>
                  <p className="mt-1 text-sm text-slate-300">
                    {item.type === "file" && item.size_bytes
                      ? `${formatBytes(item.size_bytes)} • ${formatRelativeTime(item.updated_at ?? item.created_at)}`
                      : item.type === "file"
                        ? formatRelativeTime(item.updated_at ?? item.created_at)
                        : `Folder • ${formatRelativeTime(item.updated_at ?? item.created_at)}`}
                  </p>
                </div>
                <div className="flex flex-col items-end gap-2">
                  <Badge className={getEntityTypeBadgeClassName(item.type)}>{formatEntityType(item.type)}</Badge>
                  <p className="text-xs text-slate-400">{formatDateTime(item.updated_at ?? item.created_at)}</p>
                </div>
              </button>
            ))
          )}
        </CardContent>
      </Card>

      <Card className="bg-[linear-gradient(180deg,rgba(255,255,255,0.07),rgba(255,255,255,0.03))]">
        <CardHeader className="gap-3">
          <div>
            <p className="text-[0.72rem] font-semibold uppercase tracking-[0.22em] text-orange-300/85">Items</p>
            <CardTitle className="mt-2 text-[1.3rem] text-white">Files and folders</CardTitle>
          </div>
          <CardDescription>
            {viewMode === "grid" ? "Grid layout" : "List layout"} for this workspace.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <TableSkeleton rows={6} />
          ) : error ? (
            <ErrorState
              description={error}
              eyebrow="My Storage"
              onAction={() => void loadStorage()}
              title={hasWorkspaceAccessError ? "You don't have access to this workspace" : "Storage is unavailable"}
            />
          ) : entities.length === 0 ? (
            <EmptyState
              description="Upload files or create folders to start organizing your workspace."
              eyebrow="My Storage"
              title="This folder is empty"
            />
          ) : viewMode === "grid" ? (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {entities.map((entity) => (
                <div
                  className={cn(
                    "rounded-[1.25rem] border border-white/8 bg-black/20 p-4",
                    highlightedEntityId === entity.id && "border-orange-300/70 ring-1 ring-orange-300/50",
                  )}
                  key={entity.id}
                >
                  <div className="flex items-center justify-between gap-2">
                    <Badge className={getEntityTypeBadgeClassName(entity.type)}>{formatEntityType(entity.type)}</Badge>
                    <ActionMenu
                      label={entity.name}
                      items={[
                        {
                          icon: Eye,
                          label: entity.type === "file" ? "Preview" : "Open",
                          onSelect: () => {
                            if (entity.type === "folder") {
                              openFolder(entity);
                              return;
                            }
                            void handlePreview(entity);
                          },
                        },
                        {
                          icon: Download,
                          label: "Download",
                          onSelect: () => void handleDownload(entity),
                        },
                        {
                          icon: Trash2,
                          label: workingEntityId === entity.id ? "Deleting..." : "Move to Trash",
                          onSelect: () => void handleDelete(entity),
                        },
                      ]}
                    />
                  </div>
                  <p className="mt-4 line-clamp-2 font-medium text-white">{entity.name}</p>
                  <p className="mt-2 text-sm text-slate-300">
                    {entity.type === "folder" ? `${entity.child_count} items` : "File"}
                  </p>
                  <Button
                    className="mt-4 w-full rounded-[0.95rem]"
                    onClick={() => {
                      if (entity.type === "folder") {
                        openFolder(entity);
                        return;
                      }
                      void handlePreview(entity);
                    }}
                    type="button"
                    variant="outline"
                  >
                    {entity.type === "folder" ? (
                      <>
                        <FolderOpen className="size-4" />
                        Open Folder
                      </>
                    ) : (
                      <>
                        <Eye className="size-4" />
                        Preview
                      </>
                    )}
                  </Button>
                </div>
              ))}
            </div>
          ) : (
            <div className="space-y-3">
              {entities.map((entity) => (
                <div
                  className={cn(
                    "flex flex-col gap-3 rounded-[1.2rem] border border-white/8 bg-black/20 px-4 py-3 sm:flex-row sm:items-center sm:justify-between",
                    highlightedEntityId === entity.id && "border-orange-300/70 ring-1 ring-orange-300/50",
                  )}
                  key={entity.id}
                >
                  <div className="flex items-center gap-3">
                    <Badge className={getEntityTypeBadgeClassName(entity.type)}>{formatEntityType(entity.type)}</Badge>
                    <div>
                      <p className="font-medium text-white">{entity.name}</p>
                      <p className="mt-1 text-sm text-slate-300">
                        {entity.type === "folder" ? `${entity.child_count} items` : "File"}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      className="rounded-[0.95rem] px-3"
                      onClick={() => {
                        if (entity.type === "folder") {
                          openFolder(entity);
                          return;
                        }
                        void handlePreview(entity);
                      }}
                      type="button"
                      variant="outline"
                    >
                      <Eye className="size-4" />
                      {entity.type === "folder" ? "Open" : "Preview"}
                    </Button>
                    <Button
                      className="rounded-[0.95rem] px-3"
                      disabled={downloadingEntityId === entity.id}
                      onClick={() => void handleDownload(entity)}
                      type="button"
                      variant="outline"
                    >
                      <Download className="size-4" />
                      {downloadingEntityId === entity.id ? "Downloading..." : "Download"}
                    </Button>
                    <Button
                      className="rounded-[0.95rem] px-3"
                      disabled={workingEntityId === entity.id}
                      onClick={() => void handleDelete(entity)}
                      type="button"
                      variant="outline"
                    >
                      <Trash2 className="size-4" />
                      {workingEntityId === entity.id ? "Deleting..." : "Trash"}
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {preview.entity ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#02060d]/82 px-4 py-6 backdrop-blur-sm">
          <div className="max-h-[88vh] w-full max-w-4xl overflow-hidden rounded-[1.5rem] border border-white/12 bg-[#0b172b] shadow-[0_40px_120px_-60px_rgba(0,0,0,0.9)]">
            <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
              <div>
                <p className="text-sm font-semibold text-white">{preview.entity.name}</p>
                <p className="mt-1 text-xs text-slate-300">
                  Preview mode: {preview.mode}
                </p>
              </div>
              <Button className="rounded-[0.95rem] px-3" onClick={closePreview} type="button" variant="outline">
                <X className="size-4" />
                Close
              </Button>
            </div>
            <div className="max-h-[72vh] overflow-auto p-5">
              {preview.loading ? (
                <TableSkeleton rows={4} />
              ) : preview.error ? (
                <ErrorState
                  description={preview.error}
                  eyebrow="File Preview"
                  onAction={() => preview.entity && void handlePreview(preview.entity)}
                  title="Preview unavailable"
                />
              ) : preview.mode === "image" && preview.url ? (
                <img
                  alt={preview.entity.name}
                  className="mx-auto max-h-[66vh] rounded-[1rem] border border-white/10 bg-black/30 object-contain"
                  src={preview.url}
                />
              ) : preview.mode === "pdf" && preview.url ? (
                <iframe className="h-[66vh] w-full rounded-[1rem] border border-white/10 bg-white" src={preview.url} title={preview.entity.name} />
              ) : preview.mode === "text" ? (
                <pre className="max-h-[66vh] overflow-auto rounded-[1rem] border border-white/10 bg-black/35 p-4 text-sm leading-6 text-slate-200">
                  {preview.textContent || "No preview content."}
                </pre>
              ) : (
                <div className="space-y-4">
                  <EmptyState
                    description="Preview not available yet for this file type. Use download to inspect the file locally."
                    eyebrow="File Preview"
                    title="Unsupported preview format"
                  />
                  {preview.entity ? (
                    <div className="flex justify-center">
                      <Button onClick={() => void handleDownload(preview.entity!)} type="button" variant="outline">
                        <Download className="size-4" />
                        Download file
                      </Button>
                    </div>
                  ) : null}
                </div>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
