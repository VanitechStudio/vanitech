"use client";

import { ChangeEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Search, Upload, UserPlus, UsersRound } from "lucide-react";
import dynamic from "next/dynamic";
import { useRouter, useSearchParams } from "next/navigation";

import { CreateFolderModal } from "@/components/modals/create-folder-modal";
import { CreateWorkspaceModal } from "@/components/modals/create-workspace-modal";
import { DeleteWorkspaceModal } from "@/components/modals/delete-workspace-modal";
import { InviteMemberModal } from "@/components/modals/invite-member-modal";
import { PageHeader } from "@/components/layout/page-header";
import { SectionCard } from "@/components/layout/section-card";
import { EmptyState, ErrorState, TableSkeleton } from "@/components/state/feedback-state";
import { Breadcrumb } from "@/components/storage/breadcrumb";
import { FileExplorer, type ExplorerSortMode, type ExplorerViewMode } from "@/components/storage/file-explorer";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { WorkspaceList } from "@/components/workspaces/workspace-list";
import { WorkspaceMembersTable } from "@/components/workspaces/workspace-members-table";
import {
  createFolder,
  createRoom,
  deleteEntity,
  deleteRoom,
  downloadEntityFile,
  getEntities,
  getEntityDetail,
  getRoomDetail,
  getRooms,
  getUploadErrorMessage,
  inviteRoomMember,
  uploadEntityFile,
} from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { useToast } from "@/hooks/use-toast";
import { getSessionClaims } from "@/lib/auth";
import type { BreadcrumbItem, EntitySummary, RoomDetail, RoomSummary } from "@/lib/types";
import { useWorkspaceContext } from "@/providers/workspace-provider";

const MEMBERS_PAGE_SIZE = 5;
const FilePreviewModal = dynamic(
  () => import("@/components/layout/file-preview-modal").then((module) => module.FilePreviewModal),
  { ssr: false },
);

function preserveScrollPosition(anchor: HTMLDivElement | null, update: () => void) {
  if (!anchor) {
    update();
    return;
  }

  const previousTop = anchor.getBoundingClientRect().top;
  update();

  window.requestAnimationFrame(() => {
    const nextTop = anchor.getBoundingClientRect().top;
    const delta = nextTop - previousTop;
    if (Math.abs(delta) > 0.5) {
      window.scrollBy({ top: delta });
    }
  });
}

function buildRoomsHref(roomId?: string | null) {
  if (!roomId) {
    return "/dashboard/rooms";
  }

  const searchParams = new URLSearchParams();
  searchParams.set("room_id", roomId);
  return `/dashboard/rooms?${searchParams.toString()}`;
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

export default function RoomsPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const selectedRoomId = searchParams.get("room_id") ?? null;

  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const { isReadOnly, isWriteBlocked, writeBlockReason } = useWorkspaceContext();

  const [rooms, setRooms] = useState<RoomSummary[]>([]);
  const [roomQuery, setRoomQuery] = useState("");
  const [selectedRoom, setSelectedRoom] = useState<RoomDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [teamEntities, setTeamEntities] = useState<EntitySummary[]>([]);
  const [teamPath, setTeamPath] = useState<BreadcrumbItem[]>([]);
  const [activeParentId, setActiveParentId] = useState<string | null>(null);
  const [teamSearch, setTeamSearch] = useState("");
  const [viewMode, setViewMode] = useState<ExplorerViewMode>("list");
  const [sortMode, setSortMode] = useState<ExplorerSortMode>("updated_desc");

  const [downloadingEntityId, setDownloadingEntityId] = useState<string | null>(null);
  const [workingEntityId, setWorkingEntityId] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [previewEntity, setPreviewEntity] = useState<EntitySummary | null>(null);

  const [createWorkspaceOpen, setCreateWorkspaceOpen] = useState(false);
  const [createFolderOpen, setCreateFolderOpen] = useState(false);
  const [deleteWorkspaceOpen, setDeleteWorkspaceOpen] = useState(false);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [creatingWorkspace, setCreatingWorkspace] = useState(false);
  const [creatingFolder, setCreatingFolder] = useState(false);
  const [deletingWorkspace, setDeletingWorkspace] = useState(false);
  const [inviting, setInviting] = useState(false);
  const [visibleMembersCount, setVisibleMembersCount] = useState(MEMBERS_PAGE_SIZE);
  const membersAnchorRef = useRef<HTMLDivElement | null>(null);
  const sessionClaims = getSessionClaims();
  const currentUserId = sessionClaims?.userId ?? null;
  const normalizedSessionRole = `${sessionClaims?.role ?? ""}`.toLowerCase();

  const loadRooms = useCallback(async (nextQuery = roomQuery, preferredRoomId = selectedRoomId) => {
    setLoading(true);
    setError(null);

    try {
      const roomsResponse = await getRooms({ q: nextQuery || undefined });
      setRooms(roomsResponse);

      const resolvedRoomId = preferredRoomId && roomsResponse.some((room) => room.id === preferredRoomId)
        ? preferredRoomId
        : roomsResponse[0]?.id ?? null;

      if (!resolvedRoomId) {
        setSelectedRoom(null);
        setTeamEntities([]);
        setTeamPath([]);
        setActiveParentId(null);
        setLoading(false);
        if (preferredRoomId) {
          router.replace(buildRoomsHref());
        }
        return;
      }

      const [detailResponse, entitiesResponse] = await Promise.all([
        getRoomDetail(resolvedRoomId),
        getEntities({
          roomId: resolvedRoomId,
        }),
      ]);

      setSelectedRoom(detailResponse);
      setTeamEntities(entitiesResponse);
      setTeamPath([]);
      setActiveParentId(null);

      if (resolvedRoomId !== selectedRoomId) {
        router.replace(buildRoomsHref(resolvedRoomId));
      }
    } catch (cause) {
      setSelectedRoom(null);
      setTeamEntities([]);
      setTeamPath([]);
      setError(cause instanceof Error ? cause.message : "Unable to load Team Workspaces.");
    } finally {
      setLoading(false);
    }
  }, [roomQuery, router, selectedRoomId]);

  const loadTeamFiles = useCallback(async (parentId = activeParentId, searchQuery = teamSearch) => {
    if (!selectedRoom) {
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const [entitiesResponse, parentDetail] = await Promise.all([
        getEntities({
          roomId: selectedRoom.id,
          parentId: parentId ?? undefined,
          q: searchQuery || undefined,
        }),
        parentId ? getEntityDetail(parentId) : Promise.resolve(null),
      ]);

      setTeamEntities(entitiesResponse);
      setTeamPath(parentDetail?.path ?? []);
      setActiveParentId(parentId);
    } catch (cause) {
      setTeamEntities([]);
      setTeamPath([]);
      setError(cause instanceof Error ? cause.message : "Unable to load files for this workspace.");
    } finally {
      setLoading(false);
    }
  }, [activeParentId, selectedRoom, teamSearch]);

  useEffect(() => {
    void loadRooms(roomQuery, selectedRoomId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedRoomId]);

  useEffect(() => {
    function handleNewFolderRequest() {
      if (!selectedRoom) {
        toast({
          title: "Select a workspace first",
          description: "Choose a Team Workspace before creating a folder.",
          tone: "error",
        });
        return;
      }

      if (isWriteBlocked) {
        toast({
          title: "Action unavailable",
          description: writeBlockReason ?? "This workspace is read-only.",
          tone: "error",
        });
        return;
      }

      setCreateFolderOpen(true);
    }

    function handleRefreshRequest() {
      void loadRooms(roomQuery, selectedRoom?.id ?? selectedRoomId);
    }

    window.addEventListener("vanium:new-folder-request", handleNewFolderRequest);
    window.addEventListener("vanium:page-refresh-request", handleRefreshRequest);

    return () => {
      window.removeEventListener("vanium:new-folder-request", handleNewFolderRequest);
      window.removeEventListener("vanium:page-refresh-request", handleRefreshRequest);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isWriteBlocked, roomQuery, selectedRoom, selectedRoomId, toast, writeBlockReason]);

  async function handleUpload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];

    if (!file || !selectedRoom) {
      return;
    }

    if (isWriteBlocked) {
      toast({
        title: "Upload unavailable",
        description: writeBlockReason ?? "This workspace is read-only.",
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
        roomId: selectedRoom.id,
        parentId: activeParentId,
      });

      await loadTeamFiles(activeParentId, teamSearch);
      toast({
        title: "Upload complete",
        description: `${file.name} uploaded to ${selectedRoom.name}.`,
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

  async function handleCreateWorkspace(name: string) {
    if (isWriteBlocked) {
      toast({
        title: "Action unavailable",
        description: writeBlockReason ?? "This workspace is read-only.",
        tone: "error",
      });
      return;
    }

    setCreatingWorkspace(true);
    try {
      const response = await createRoom(name);
      await loadRooms(roomQuery, response.room.id);
      toast({
        title: "Workspace created",
        description: `${name} is now available in Team Workspaces.`,
        tone: "success",
      });
    } catch (cause) {
      toast({
        title: "Create workspace failed",
        description: cause instanceof Error ? cause.message : "Unable to create workspace.",
        tone: "error",
      });
      throw cause;
    } finally {
      setCreatingWorkspace(false);
    }
  }

  async function handleCreateFolder(name: string) {
    if (!selectedRoom) {
      return;
    }

    if (isReadOnly) {
      toast({
        title: "Create folder unavailable",
        description: writeBlockReason ?? "This workspace is read-only.",
        tone: "error",
      });
      return;
    }

    setCreatingFolder(true);
    try {
      await createFolder({
        name,
        roomId: selectedRoom.id,
        parentId: activeParentId,
      });
      await loadTeamFiles(activeParentId, teamSearch);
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
      setCreatingFolder(false);
    }
  }

  async function handleInvite(params: { role: "owner" | "editor" | "viewer"; userId: string }) {
    if (!selectedRoom) {
      return;
    }

    if (isReadOnly) {
      toast({
        title: "Invite unavailable",
        description: writeBlockReason ?? "This workspace is read-only.",
        tone: "error",
      });
      return;
    }

    setInviting(true);
    try {
      await inviteRoomMember(selectedRoom.id, params.userId, params.role);
      const detail = await getRoomDetail(selectedRoom.id);
      setSelectedRoom(detail);
      toast({
        title: "Member invited",
        description: "Invite request has been sent.",
        tone: "success",
      });
    } catch (cause) {
      toast({
        title: "Invite failed",
        description: cause instanceof Error ? cause.message : "Unable to invite member.",
        tone: "error",
      });
      throw cause;
    } finally {
      setInviting(false);
    }
  }

  async function handleDeleteRoom() {
    if (!selectedRoom) {
      return;
    }

    if (!canDeleteWorkspace) {
      toast({
        title: "Permission required",
        description: "Only the workspace owner or master admin can delete this workspace.",
        tone: "error",
      });
      return;
    }

    setDeletingWorkspace(true);
    try {
      await deleteRoom(selectedRoom.id);
      await loadRooms(roomQuery, null);
      setDeleteWorkspaceOpen(false);
      toast({
        title: "Workspace deleted",
        description: `${selectedRoom.name} has been removed.`,
        tone: "success",
      });
    } catch (cause) {
      toast({
        title: "Delete failed",
        description: cause instanceof Error ? cause.message : "Unable to delete workspace.",
        tone: "error",
      });
    } finally {
      setDeletingWorkspace(false);
    }
  }

  const handleDeleteEntity = useCallback(async (entity: EntitySummary) => {
    if (isReadOnly) {
      toast({
        title: "Action unavailable",
        description: writeBlockReason ?? "This workspace is read-only.",
        tone: "error",
      });
      return;
    }

    setWorkingEntityId(entity.id);
    try {
      await deleteEntity(entity.id);
      await loadTeamFiles(activeParentId, teamSearch);
      toast({
        title: "Moved to Trash",
        description: `${entity.name} was moved to Trash.`,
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
  }, [activeParentId, isReadOnly, loadTeamFiles, teamSearch, toast, writeBlockReason]);

  const handleDownloadEntity = useCallback(async (entity: EntitySummary) => {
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

  const handleOpenFolder = useCallback(async (entity: EntitySummary) => {
    await loadTeamFiles(entity.id, teamSearch);
  }, [loadTeamFiles, teamSearch]);

  const handleNavigateBreadcrumb = useCallback(async (item: BreadcrumbItem | null) => {
    const parentId = item?.kind === "entity" ? item.id : null;
    await loadTeamFiles(parentId, teamSearch);
  }, [loadTeamFiles, teamSearch]);

  useEffect(() => {
    setVisibleMembersCount(MEMBERS_PAGE_SIZE);
  }, [selectedRoom?.id]);

  const canDeleteWorkspace = useMemo(() => {
    if (!selectedRoom) {
      return false;
    }

    const normalizedRoomRole = `${selectedRoom.current_user_role ?? ""}`.toLowerCase();
    const isOwnerByRole = normalizedRoomRole === "owner";
    const isOwnerByOwnerId = Boolean(currentUserId && selectedRoom.owner_id === currentUserId);
    const isOwnerByOwnerObject = Boolean(currentUserId && selectedRoom.owner?.id === currentUserId);
    const isOwnerByMemberRole = selectedRoom.members.some(
      (member) => member.user.id === currentUserId && `${member.role}`.toLowerCase() === "owner",
    );
    const isMasterAdmin = normalizedSessionRole === "master_admin";

    return isOwnerByRole || isOwnerByOwnerId || isOwnerByOwnerObject || isOwnerByMemberRole || isMasterAdmin;
  }, [currentUserId, normalizedSessionRole, selectedRoom]);

  const visibleMembers = useMemo(
    () => selectedRoom?.members.slice(0, visibleMembersCount) ?? [],
    [selectedRoom?.members, visibleMembersCount],
  );
  const totalMembers = selectedRoom?.members.length ?? 0;
  const canShowMoreMembers = visibleMembersCount < totalMembers;
  const canCollapseMembers = totalMembers > MEMBERS_PAGE_SIZE && visibleMembersCount > MEMBERS_PAGE_SIZE;

  const handleWorkspaceSearch = useCallback((value: string) => {
    setRoomQuery(value);
    void loadRooms(value, selectedRoom?.id ?? selectedRoomId);
  }, [loadRooms, selectedRoom?.id, selectedRoomId]);

  const handleWorkspaceSelect = useCallback((roomId: string) => {
    router.push(buildRoomsHref(roomId));
  }, [router]);

  return (
    <>
      <input className="hidden" onChange={handleUpload} ref={fileInputRef} type="file" />
      <CreateWorkspaceModal
        loading={creatingWorkspace}
        onClose={() => setCreateWorkspaceOpen(false)}
        onSubmit={handleCreateWorkspace}
        open={createWorkspaceOpen}
      />
      <CreateFolderModal
        loading={creatingFolder}
        onClose={() => setCreateFolderOpen(false)}
        onSubmit={handleCreateFolder}
        open={createFolderOpen}
      />
      <DeleteWorkspaceModal
        loading={deletingWorkspace}
        onClose={() => setDeleteWorkspaceOpen(false)}
        onConfirm={handleDeleteRoom}
        open={deleteWorkspaceOpen}
        workspaceName={selectedRoom?.name}
      />
      <InviteMemberModal loading={inviting} onClose={() => setInviteOpen(false)} onSubmit={handleInvite} open={inviteOpen} />
      {previewEntity ? (
        <FilePreviewModal entity={previewEntity} onClose={() => setPreviewEntity(null)} open />
      ) : null}

      <PageHeader
        actions={
          <Button className="h-10 rounded-lg px-4" onClick={() => setCreateWorkspaceOpen(true)} type="button" variant="outline">
            <UsersRound className="size-4" />
            Create Workspace
          </Button>
        }
        badges={[
          { label: "Team Workspaces", tone: "success" },
          { label: selectedRoom?.name ?? "No workspace selected", tone: "neutral" },
        ]}
        description="Team files should feel like normal storage: simple upload, folders, preview, and members."
        meta={[
          { label: "Workspaces", value: String(rooms.length) },
          { label: "Members", value: String(selectedRoom?.members.length ?? 0) },
          { label: "Files", value: String(teamEntities.length) },
        ]}
        title="Team Workspaces"
      />

      <div className="grid items-start gap-8 xl:grid-cols-[0.9fr_1.1fr]">
        <SectionCard className="min-w-0" description="Pick a workspace to open files and members." eyebrow="Team Workspaces" title="Workspaces">
          {loading && rooms.length === 0 ? (
            <TableSkeleton rows={6} />
          ) : error && rooms.length === 0 ? (
            <ErrorState
              description={error}
              eyebrow="Team Workspaces"
              onAction={() => void loadRooms()}
              title="Could not load workspaces"
            />
          ) : (
            <WorkspaceList
              onSearch={handleWorkspaceSearch}
              onSelect={handleWorkspaceSelect}
              rooms={rooms}
              searchValue={roomQuery}
              selectedRoomId={selectedRoom?.id ?? selectedRoomId}
            />
          )}
        </SectionCard>

        <SectionCard
          className="min-w-0"
          description="Browse shared team files with the same simple flow as My Storage."
          eyebrow="Workspace details"
          title={selectedRoom?.name ?? "Select a workspace"}
        >
          {!selectedRoom ? (
            <EmptyState
              actionLabel="Create Workspace"
              className="border-none bg-transparent p-0 text-left shadow-none"
              description="Choose a workspace from the list to manage files and collaborate with members."
              eyebrow="Workspace details"
              onAction={() => setCreateWorkspaceOpen(true)}
              title="No workspace selected"
            />
          ) : (
              <div className="min-w-0 space-y-6">
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  className="h-9 rounded-lg px-3"
                  disabled={isWriteBlocked}
                  onClick={() => fileInputRef.current?.click()}
                  type="button"
                >
                  <Upload className="size-4" />
                  {uploading ? "Uploading..." : "Upload File"}
                </Button>
                <Button
                  className="h-9 rounded-lg px-3"
                  disabled={isWriteBlocked}
                  onClick={() => setCreateFolderOpen(true)}
                  type="button"
                  variant="outline"
                >
                  Create Folder
                </Button>
                <Button
                  className="h-9 rounded-lg px-3"
                  disabled={isWriteBlocked}
                  onClick={() => setInviteOpen(true)}
                  type="button"
                  variant="outline"
                >
                  <UserPlus className="size-4" />
                  Invite Member
                </Button>
                <Badge variant="outline">{teamEntities.length} files</Badge>
              </div>

              <div className="grid min-w-0 gap-4 sm:grid-cols-[minmax(0,1fr)_auto]">
                <div className="relative">
                  <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
                  <Input
                    className="h-10 rounded-lg bg-black/25 pl-10"
                    onChange={(event) => setTeamSearch(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") {
                        void loadTeamFiles(activeParentId, event.currentTarget.value);
                      }
                    }}
                    placeholder="Search files and folders"
                    value={teamSearch}
                  />
                </div>
                <div className="flex items-center gap-2">
                  <Button className="h-10 rounded-lg px-4" onClick={() => void loadTeamFiles(activeParentId, teamSearch)} type="button" variant="outline">
                    Search
                  </Button>
                  {teamSearch ? (
                    <Button
                      className="h-10 rounded-lg px-4"
                      onClick={() => {
                        setTeamSearch("");
                        void loadTeamFiles(activeParentId, "");
                      }}
                      type="button"
                      variant="ghost"
                    >
                      Clear
                    </Button>
                  ) : null}
                </div>
              </div>

              <Breadcrumb items={teamPath} onNavigate={(item) => void handleNavigateBreadcrumb(item)} />

              {loading ? (
                <TableSkeleton rows={8} />
              ) : error ? (
                <ErrorState
                  description={error}
                  eyebrow="Workspace files"
                  onAction={() => void loadTeamFiles(activeParentId, teamSearch)}
                  title="Could not load files"
                />
              ) : (
                <FileExplorer
                  downloadingEntityId={downloadingEntityId}
                  emptyDescription="Upload files or create folders to get this workspace started."
                  emptyEyebrow="Team Workspaces"
                  emptyTitle="This workspace is empty"
                  items={teamEntities}
                  onDelete={handleDeleteEntity}
                  onDownload={handleDownloadEntity}
                  onOpenFolder={(entity) => void handleOpenFolder(entity)}
                  onPreviewFile={setPreviewEntity}
                  onSortModeChange={setSortMode}
                  onViewModeChange={setViewMode}
                  readOnly={isReadOnly}
                  sortMode={sortMode}
                  viewMode={viewMode}
                  workingEntityId={workingEntityId}
                />
              )}

              <div className="grid min-w-0 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,320px)]">
                <div className="vanium-glass-soft min-w-0 max-w-full space-y-3 rounded-xl p-5" ref={membersAnchorRef}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-white">Members</p>
                    <p className="text-xs text-slate-400">
                      Showing {Math.min(visibleMembersCount, totalMembers)} of {totalMembers} members
                    </p>
                  </div>
                  <div className="relative min-w-0 max-w-full overflow-x-auto overflow-y-hidden">
                    <WorkspaceMembersTable members={visibleMembers} />
                    {canShowMoreMembers ? (
                      <div className="vanium-fade-bottom pointer-events-none absolute inset-x-0 bottom-0 h-12" />
                    ) : null}
                  </div>
                  {canShowMoreMembers || canCollapseMembers ? (
                    <div className="flex flex-wrap items-center gap-2">
                      {canShowMoreMembers ? (
                        <button
                          className="vanium-pressable rounded-lg border border-white/12 bg-white/6 px-3 py-2 text-xs font-medium text-white transition-colors duration-200 hover:bg-white/10"
                          onClick={() =>
                            preserveScrollPosition(membersAnchorRef.current, () =>
                              setVisibleMembersCount((current) => Math.min(current + MEMBERS_PAGE_SIZE, totalMembers)),
                            )
                          }
                          type="button"
                        >
                          Show more
                        </button>
                      ) : null}
                      {canCollapseMembers ? (
                        <button
                          className="vanium-pressable rounded-lg border border-white/12 bg-white/4 px-3 py-2 text-xs font-medium text-slate-200 transition-colors duration-200 hover:bg-white/8"
                          onClick={() =>
                            preserveScrollPosition(membersAnchorRef.current, () => setVisibleMembersCount(MEMBERS_PAGE_SIZE))
                          }
                          type="button"
                        >
                          Collapse
                        </button>
                      ) : null}
                    </div>
                  ) : null}
                </div>

                <div className="min-w-0 max-w-full space-y-4">
                  <div className="vanium-glass-soft w-full max-w-full space-y-3 rounded-xl p-5">
                    <p className="text-sm font-semibold text-white">Workspace details</p>
                    <p className="text-sm text-slate-300">
                      Name: <span className="font-medium text-white">{selectedRoom.name}</span>
                    </p>
                    <p className="text-sm text-slate-300">
                      Created: <span className="font-medium text-white">{formatDateTime(selectedRoom.created_at)}</span>
                    </p>
                    <p className="text-sm text-slate-300">
                      Members: <span className="font-medium text-white">{selectedRoom.members.length}</span>
                    </p>
                  </div>

                </div>
              </div>

              <div className="vanium-glass-soft min-w-0 w-full max-w-full space-y-3 rounded-xl border border-rose-400/28 bg-rose-500/10 p-5">
                <p className="text-sm font-semibold text-rose-700 dark:text-rose-100">Danger Zone</p>
                <p className="text-xs leading-5 text-rose-700/85 dark:text-rose-100/80">
                  Deleting a workspace may remove shared workspace access and content for all members.
                </p>
                <Button
                  className="h-9 w-full rounded-lg px-3 sm:w-auto"
                  disabled={!canDeleteWorkspace || deletingWorkspace}
                  onClick={() => setDeleteWorkspaceOpen(true)}
                  type="button"
                  variant="destructive"
                >
                  Delete Workspace
                </Button>
                {!canDeleteWorkspace ? (
                  <p className="text-xs text-rose-700/78 dark:text-rose-100/78">Only the workspace owner or a master admin can delete this workspace.</p>
                ) : null}
              </div>
            </div>
          )}
        </SectionCard>
      </div>
    </>
  );
}
