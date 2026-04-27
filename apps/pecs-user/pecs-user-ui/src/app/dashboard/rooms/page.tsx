"use client";

import { useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import { FolderPlus, Pin, RefreshCw, Search, Trash2, Upload, UsersRound } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";

import { FilePreviewModal } from "@/components/layout/file-preview-modal";
import { PageHeader } from "@/components/layout/page-header";
import { SectionCard } from "@/components/layout/section-card";
import { EmptyState, ErrorState, TableSkeleton } from "@/components/state/feedback-state";
import { ActionMenu } from "@/components/ui/action-menu";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import {
  createFolder,
  createRoom,
  deleteRoom,
  getEntities,
  getRoomDetail,
  getRooms,
  uploadEntityFile,
} from "@/lib/api";
import {
  formatDateTime,
  formatEntityType,
  formatRoomRole,
  getEntityTypeBadgeClassName,
  getRoomRoleBadgeClassName,
} from "@/lib/format";
import type { EntitySummary, RoomDetail, RoomSummary } from "@/lib/types";
import { cn } from "@/lib/utils";
import { getPinnedRoomIds, rememberLastRoom, togglePinnedRoom } from "@/lib/workspace";
import { getSharedRooms } from "@/lib/workspace-data";
import { useWorkspaceContext } from "@/providers/workspace-provider";

function buildRoomHref(roomId: string) {
  return `/dashboard/rooms?room_id=${roomId}`;
}

export default function RoomsPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const selectedRoomId = searchParams.get("room_id") ?? searchParams.get("roomId");

  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const { isWriteBlocked, isReadOnly, writeBlockReason } = useWorkspaceContext();

  const [createName, setCreateName] = useState("");
  const [folderName, setFolderName] = useState("");
  const [loading, setLoading] = useState(true);
  const [rooms, setRooms] = useState<RoomSummary[]>([]);
  const [roomContent, setRoomContent] = useState<EntitySummary[]>([]);
  const [selectedRoom, setSelectedRoom] = useState<RoomDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pinnedRoomIds, setPinnedRoomIds] = useState<string[]>([]);
  const [query, setQuery] = useState("");
  const [working, setWorking] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [deletingRoomId, setDeletingRoomId] = useState<string | null>(null);
  const [previewEntity, setPreviewEntity] = useState<EntitySummary | null>(null);

  async function loadRooms(nextQuery = query, nextRoomId = selectedRoomId) {
    setLoading(true);
    setError(null);

    try {
      const roomsResponse = await getRooms({ q: nextQuery || undefined });
      setRooms(roomsResponse);
      setPinnedRoomIds(getPinnedRoomIds());

      const roomToOpen = nextRoomId && roomsResponse.some((room) => room.id === nextRoomId)
        ? nextRoomId
        : roomsResponse[0]?.id ?? null;

      if (!roomToOpen) {
        setSelectedRoom(null);
        setRoomContent([]);
        if (selectedRoomId) {
          router.replace("/dashboard/rooms");
        }
        setLoading(false);
        return;
      }

      const [detailResponse, contentResponse] = await Promise.all([
        getRoomDetail(roomToOpen),
        getEntities({ roomId: roomToOpen }),
      ]);

      setSelectedRoom(detailResponse);
      setRoomContent(contentResponse);
      rememberLastRoom({ id: detailResponse.id, name: detailResponse.name });

      if (roomToOpen !== selectedRoomId) {
        router.replace(buildRoomHref(roomToOpen));
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to load teams right now.");
      setSelectedRoom(null);
      setRoomContent([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadRooms(query, selectedRoomId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedRoomId]);

  const totals = useMemo(
    () => ({
      pending: rooms.reduce((total, room) => total + room.pending_approvals, 0),
      pinned: rooms.filter((room) => pinnedRoomIds.includes(room.id)).length,
      shared: getSharedRooms(rooms).length,
    }),
    [pinnedRoomIds, rooms],
  );

  async function handleCreateRoom() {
    if (isReadOnly) {
      toast({
        description: writeBlockReason ?? "This workspace is currently read-only.",
        title: "Create team unavailable",
        tone: "error",
      });
      return;
    }

    if (!createName.trim()) {
      toast({
        description: "Enter a team name before creating it.",
        title: "Team name required",
        tone: "error",
      });
      return;
    }

    setWorking("create-room");

    try {
      const response = await createRoom(createName.trim());
      setCreateName("");
      toast({
        description: `${response.room.name} is ready.`,
        title: "Team created",
        tone: "success",
      });
      router.push(buildRoomHref(response.room.id));
      await loadRooms(query, response.room.id);
    } catch (cause) {
      toast({
        description: cause instanceof Error ? cause.message : "Unable to create that team.",
        title: "Could not create team",
        tone: "error",
      });
    } finally {
      setWorking(null);
    }
  }

  async function handleCreateFolder() {
    if (isReadOnly) {
      toast({
        description: writeBlockReason ?? "This workspace is currently read-only.",
        title: "Create folder unavailable",
        tone: "error",
      });
      return;
    }

    if (!selectedRoom || !folderName.trim()) {
      toast({
        description: "Choose a team and enter a folder name first.",
        title: "Folder name required",
        tone: "error",
      });
      return;
    }

    setWorking("create-room-folder");

    try {
      await createFolder({
        name: folderName.trim(),
        roomId: selectedRoom.id,
      });
      setFolderName("");
      toast({
        description: "The folder is now available at the top of this team.",
        title: "Folder created",
        tone: "success",
      });
      await loadRooms(query, selectedRoom.id);
    } catch (cause) {
      toast({
        description: cause instanceof Error ? cause.message : "Unable to create that folder.",
        title: "Could not create folder",
        tone: "error",
      });
    } finally {
      setWorking(null);
    }
  }

  async function handleUpload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];

    if (!file || !selectedRoom) {
      return;
    }

    if (isWriteBlocked) {
      toast({
        description: writeBlockReason ?? "This workspace is currently read-only.",
        title: "Upload unavailable",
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
      });
      toast({
        description: `${file.name} was uploaded to ${selectedRoom.name}.`,
        title: "Upload complete",
        tone: "success",
      });
      await loadRooms(query, selectedRoom.id);
    } catch (cause) {
      toast({
        description: cause instanceof Error ? cause.message : "Unable to upload into this team.",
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

  function handleSelectRoom(roomId: string) {
    router.push(buildRoomHref(roomId));
  }

  function handleTogglePin(roomId: string) {
    const nextPinned = togglePinnedRoom(roomId);
    setPinnedRoomIds(nextPinned);
  }

  async function handleDeleteRoom(room: RoomSummary) {
    if (isReadOnly) {
      toast({
        description: writeBlockReason ?? "This workspace is currently read-only.",
        title: "Delete unavailable",
        tone: "error",
      });
      return;
    }

    if (!window.confirm(`Delete team "${room.name}" permanently? Team files and membership metadata will be removed.`)) {
      return;
    }

    setDeletingRoomId(room.id);

    try {
      const response = await deleteRoom(room.id);

      toast({
        description: `${response.room.name} was removed with ${response.room.deleted_entity_count} linked items.`,
        title: "Team deleted",
        tone: "success",
      });

      const shouldClearSelection = selectedRoom?.id === room.id;
      await loadRooms(query, shouldClearSelection ? null : selectedRoom?.id ?? null);
    } catch (cause) {
      toast({
        description: cause instanceof Error ? cause.message : "Unable to delete that team.",
        title: "Delete failed",
        tone: "error",
      });
    } finally {
      setDeletingRoomId(null);
    }
  }

  return (
    <>
      <input className="hidden" onChange={handleUpload} ref={fileInputRef} type="file" />

      <PageHeader
        actions={
          <>
            <Button
              className="h-11 rounded-[1.1rem] px-5"
              disabled={!selectedRoom || isWriteBlocked}
              onClick={() => fileInputRef.current?.click()}
              type="button"
              variant="outline"
            >
              <Upload className="size-4" />
              {isReadOnly ? "Read-only" : isWriteBlocked ? "Upload disabled" : uploading ? "Uploading..." : "Upload to team"}
            </Button>
            <Button className="h-11 rounded-[1.1rem] px-5" onClick={() => void loadRooms()} type="button" variant="outline">
              <RefreshCw className="size-4" />
              Refresh
            </Button>
          </>
        }
        badges={[
          { label: "Teams", tone: "success" },
          { label: "Pinned shortcuts", tone: "default" },
        ]}
        description="Find teams quickly, pin the ones you use most, and open details only when needed."
        meta={[
          { label: "Visible teams", value: String(rooms.length) },
          { label: "Pinned", value: String(totals.pinned) },
          { label: "Shared", value: String(totals.shared) },
        ]}
        title="Teams"
      />

      <div className="grid gap-6 xl:grid-cols-[0.94fr_1.06fr]">
        <SectionCard description="Create, search, pin, and open teams from one list." eyebrow="Team directory" title="Your teams">
          <div className="space-y-4">
            <div className="rounded-[1.2rem] border border-white/8 bg-black/20 p-4">
              <p className="text-sm font-semibold text-white">Create a team</p>
              <p className="mt-1 text-sm text-slate-300">Start a new space for a project, client, or department.</p>
              <div className="mt-3 flex flex-col gap-3 sm:flex-row">
                <Input
                  className="h-11 rounded-[1.1rem] bg-black/25"
                  onChange={(event) => setCreateName(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      void handleCreateRoom();
                    }
                  }}
                  placeholder="Marketing approvals"
                  value={createName}
                />
                <Button
                  className="h-11 rounded-[1.1rem] px-5"
                  disabled={isReadOnly || working === "create-room"}
                  onClick={() => void handleCreateRoom()}
                  type="button"
                >
                  {isReadOnly ? "Read-only" : working === "create-room" ? "Creating..." : "Create team"}
                </Button>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  className="h-11 rounded-[1.1rem] bg-black/25 pl-10"
                  onChange={(event) => setQuery(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      void loadRooms(event.currentTarget.value, selectedRoomId);
                    }
                  }}
                  placeholder="Search teams"
                  value={query}
                />
              </div>
              <Button
                className="h-11 rounded-[1.1rem] px-4"
                onClick={() => void loadRooms(query, selectedRoomId)}
                type="button"
                variant="outline"
              >
                <Search className="size-4" />
                Search
              </Button>
            </div>

            {loading ? (
              <TableSkeleton rows={5} />
            ) : error ? (
              <ErrorState
                description={error}
                eyebrow="Teams"
                onAction={() => void loadRooms()}
                title="Teams are unavailable"
              />
            ) : rooms.length === 0 ? (
              <EmptyState
                description="Create your first team or clear your search query."
                eyebrow="Teams"
                title="No teams found"
              />
            ) : (
              <div className="space-y-3">
                {rooms.map((room) => {
                  const active = selectedRoom?.id === room.id;
                  const pinned = pinnedRoomIds.includes(room.id);
                  const canDeleteRoom = room.current_user_role === "owner" || room.current_user_role === "admin";

                  return (
                    <div
                      className={cn(
                        "w-full rounded-[1.25rem] border px-4 py-4 transition-all duration-300",
                        active
                          ? "border-orange-400/24 bg-[linear-gradient(180deg,rgba(249,115,22,0.16),rgba(255,255,255,0.03))] shadow-[0_24px_60px_-45px_rgba(249,115,22,0.45)]"
                          : "border-white/8 bg-black/20 hover:bg-white/8",
                      )}
                      key={room.id}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <button className="flex-1 text-left" onClick={() => handleSelectRoom(room.id)} type="button">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="font-semibold text-white">{room.name}</p>
                            {active ? <Badge>Open</Badge> : null}
                            <Badge className={getRoomRoleBadgeClassName(room.current_user_role ?? "viewer")}>
                              {formatRoomRole(room.current_user_role ?? "viewer")}
                            </Badge>
                          </div>
                          <p className="mt-1 text-sm text-slate-300">
                            {room.member_count} members • {room.entity_count} files • {room.pending_approvals} pending
                          </p>
                          <p className="mt-1 text-xs uppercase tracking-[0.18em] text-muted-foreground">
                            Created {formatDateTime(room.created_at)}
                          </p>
                        </button>
                        <div className="flex items-start gap-1">
                          <Button onClick={() => handleTogglePin(room.id)} size="icon-sm" type="button" variant="ghost">
                            <Pin className={`size-4 ${pinned ? "text-orange-200" : "text-slate-400"}`} />
                          </Button>
                          {canDeleteRoom ? (
                            <ActionMenu
                              items={[
                                {
                                  destructive: true,
                                  disabled: isReadOnly || deletingRoomId === room.id,
                                  icon: Trash2,
                                  label: isReadOnly
                                    ? "Read-only"
                                    : deletingRoomId === room.id
                                      ? "Deleting..."
                                      : "Delete team",
                                  onSelect: () => void handleDeleteRoom(room),
                                },
                              ]}
                              label="Team actions"
                            />
                          ) : null}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </SectionCard>

        <SectionCard
          description="Keep day-to-day actions visible and expand advanced details only when needed."
          eyebrow="Selected team"
          title={selectedRoom?.name ?? "Select a team"}
        >
          {!selectedRoom ? (
            <EmptyState
              className="border-none bg-transparent px-0 py-2 shadow-none"
              description="Choose a team from the left to view members and files."
              eyebrow="Team details"
              title="No team selected"
            />
          ) : (
            <div className="space-y-4">
              <div className="rounded-[1.3rem] border border-white/8 bg-black/20 p-4">
                <div className="flex flex-col gap-3 sm:flex-row">
                  <Input
                    className="h-11 rounded-[1.1rem] bg-black/25"
                    onChange={(event) => setFolderName(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") {
                        void handleCreateFolder();
                      }
                    }}
                    placeholder="Folder name"
                    value={folderName}
                  />
                  <Button
                    className="h-11 rounded-[1.1rem] px-5"
                    disabled={isReadOnly || working === "create-room-folder"}
                    onClick={() => void handleCreateFolder()}
                    type="button"
                    variant="outline"
                  >
                    <FolderPlus className="size-4" />
                    {isReadOnly ? "Read-only" : working === "create-room-folder" ? "Creating..." : "New folder"}
                  </Button>
                  <Button
                    className="h-11 rounded-[1.1rem] px-5"
                    disabled={isWriteBlocked}
                    onClick={() => fileInputRef.current?.click()}
                    type="button"
                  >
                    <Upload className="size-4" />
                    {isReadOnly ? "Read-only" : isWriteBlocked ? "Upload disabled" : uploading ? "Uploading..." : "Upload file"}
                  </Button>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-4">
                <div className="rounded-[1.1rem] border border-white/8 bg-black/20 p-3">
                  <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Role</p>
                  <div className="mt-2">
                    <Badge className={getRoomRoleBadgeClassName(selectedRoom.current_user_role ?? "viewer")}>
                      {formatRoomRole(selectedRoom.current_user_role ?? "viewer")}
                    </Badge>
                  </div>
                </div>
                <div className="rounded-[1.1rem] border border-white/8 bg-black/20 p-3">
                  <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Members</p>
                  <p className="mt-2 text-sm font-semibold text-white">{selectedRoom.members.length}</p>
                </div>
                <div className="rounded-[1.1rem] border border-white/8 bg-black/20 p-3">
                  <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Pending approvals</p>
                  <p className="mt-2 text-sm font-semibold text-white">{selectedRoom.pending_approvals}</p>
                </div>
                <div className="rounded-[1.1rem] border border-white/8 bg-black/20 p-3">
                  <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Created</p>
                  <p className="mt-2 text-sm font-semibold text-white">{formatDateTime(selectedRoom.created_at)}</p>
                </div>
              </div>

              <details className="rounded-[1.2rem] border border-white/8 bg-black/20 p-4" open>
                <summary className="cursor-pointer list-none text-sm font-semibold text-white">
                  <div className="flex items-center justify-between gap-3">
                    <span className="flex items-center gap-2">
                      <UsersRound className="size-4 text-orange-200" />
                      Members and roles
                    </span>
                    <Badge variant="outline">{selectedRoom.members.length}</Badge>
                  </div>
                </summary>
                <div className="mt-4 flex flex-wrap gap-2">
                  {selectedRoom.members.length === 0 ? (
                    <p className="text-sm text-slate-300">No member details are available yet.</p>
                  ) : (
                    selectedRoom.members.map((member) => (
                      <div
                        className="rounded-full border border-white/8 bg-black/30 px-3 py-2 text-sm text-slate-200"
                        key={member.id}
                      >
                        {member.user.name ?? member.user.email} • {formatRoomRole(member.role)}
                      </div>
                    ))
                  )}
                </div>
              </details>

              <details className="rounded-[1.2rem] border border-white/8 bg-black/20 p-4" open>
                <summary className="cursor-pointer list-none text-sm font-semibold text-white">
                  <div className="flex items-center justify-between gap-3">
                    <span>Team files</span>
                    <Badge variant="outline">{roomContent.length}</Badge>
                  </div>
                </summary>
                <div className="mt-4 space-y-3">
                  {roomContent.length === 0 ? (
                    <p className="text-sm text-slate-300">No files yet. Upload a file or create a folder.</p>
                  ) : (
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Name</TableHead>
                          <TableHead>Type</TableHead>
                          <TableHead>Preview</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {roomContent.map((entity) => (
                          <TableRow key={entity.id}>
                            <TableCell className="whitespace-normal">
                              {entity.type === "file" ? (
                                <button
                                  className="font-medium text-white transition-colors hover:text-orange-200"
                                  onClick={() => setPreviewEntity(entity)}
                                  type="button"
                                >
                                  {entity.name}
                                </button>
                              ) : (
                                <p className="font-medium text-white">{entity.name}</p>
                              )}
                            </TableCell>
                            <TableCell>
                              <Badge className={getEntityTypeBadgeClassName(entity.type)}>
                                {formatEntityType(entity.type)}
                              </Badge>
                            </TableCell>
                            <TableCell>
                              {entity.type === "file" ? (
                                <Button
                                  className="h-8 rounded-[0.85rem] px-3"
                                  onClick={() => setPreviewEntity(entity)}
                                  type="button"
                                  variant="outline"
                                >
                                  Preview
                                </Button>
                              ) : (
                                <span className="text-sm text-slate-300">Folder</span>
                              )}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  )}
                </div>
              </details>

              <details className="rounded-[1.2rem] border border-white/8 bg-black/20 p-4">
                <summary className="cursor-pointer list-none text-sm font-semibold text-white">
                  <div className="flex items-center justify-between gap-3">
                    <span>Invites and approvals</span>
                    <Badge variant="outline">{selectedRoom.pending_approvals} pending</Badge>
                  </div>
                </summary>
                <p className="mt-3 text-sm text-slate-300">
                  Invite-level details are not returned by the current endpoint. This section safely shows pending count only.
                </p>
              </details>
            </div>
          )}
        </SectionCard>
      </div>

      <FilePreviewModal
        entity={previewEntity}
        onClose={() => setPreviewEntity(null)}
        open={Boolean(previewEntity)}
      />
    </>
  );
}
