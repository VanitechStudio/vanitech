"use client";

import { useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import type { LucideIcon } from "lucide-react";
import {
  FolderPlus,
  Pin,
  RefreshCw,
  Search,
  Star,
  Trash2,
  Upload,
  UsersRound,
  Waypoints,
} from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";

import { PageHeader } from "@/components/layout/page-header";
import { StatCard } from "@/components/layout/stat-card";
import { EmptyState, ErrorState, TableSkeleton } from "@/components/state/feedback-state";
import { ActionMenu } from "@/components/ui/action-menu";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { createFolder, createRoom, deleteRoom, getEntities, getRoomDetail, getRooms, uploadEntityFile } from "@/lib/api";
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

interface RoomSignalProps {
  description: string;
  icon: LucideIcon;
  label: string;
  tone?: "orange" | "sky" | "emerald" | "slate";
  value: string | number;
}

const signalToneClassName: Record<NonNullable<RoomSignalProps["tone"]>, string> = {
  emerald: "border-emerald-400/20 bg-emerald-500/14 text-emerald-100",
  orange: "border-orange-400/20 bg-orange-500/14 text-orange-100",
  sky: "border-sky-400/20 bg-sky-500/14 text-sky-100",
  slate: "border-slate-400/20 bg-slate-500/14 text-slate-100",
};

const signalGlowClassName: Record<NonNullable<RoomSignalProps["tone"]>, string> = {
  emerald: "bg-emerald-400/12",
  orange: "bg-orange-400/14",
  sky: "bg-sky-400/12",
  slate: "bg-slate-300/10",
};

function RoomSignal({ description, icon: Icon, label, tone = "orange", value }: RoomSignalProps) {
  return (
    <div className="relative overflow-hidden rounded-[1.45rem] border border-white/8 bg-black/20 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]">
      <div className={cn("absolute top-0 right-0 h-20 w-20 rounded-full blur-3xl", signalGlowClassName[tone])} />
      <div className="relative flex items-start justify-between gap-4">
        <div>
          <p className="text-[0.68rem] font-semibold uppercase tracking-[0.22em] text-muted-foreground">{label}</p>
          <p className="mt-3 text-lg font-semibold text-white">{value}</p>
          <p className="mt-2 max-w-[24ch] text-sm leading-6 text-slate-300">{description}</p>
        </div>
        <div className={cn("rounded-[1.15rem] border p-2.5", signalToneClassName[tone])}>
          <Icon className="size-4" />
        </div>
      </div>
    </div>
  );
}

function buildRoomHref(roomId: string) {
  return `/dashboard/rooms?room_id=${roomId}`;
}

export default function RoomsPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const selectedRoomId = searchParams.get("room_id") ?? searchParams.get("roomId");

  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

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
      setError(cause instanceof Error ? cause.message : "Unable to load team spaces right now.");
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

  const pinnedRooms = useMemo(
    () => rooms.filter((room) => pinnedRoomIds.includes(room.id)),
    [pinnedRoomIds, rooms],
  );

  const spotlightTitle = selectedRoom?.name ?? "Your team spaces are ready";
  const spotlightDescription = selectedRoom
    ? "This team space is active, with members and root content ready when you need it."
    : "Open any team space to collaborate, upload files, and organize shared work.";

  async function handleCreateRoom() {
    if (!createName.trim()) {
      toast({
        description: "Enter a team space name before creating it.",
        title: "Team space name required",
        tone: "error",
      });
      return;
    }

    setWorking("create-room");

    try {
      const response = await createRoom(createName.trim());
      setCreateName("");
      toast({
        description: `${response.room.name} is ready for collaboration.`,
        title: "Team space created",
        tone: "success",
      });
      router.push(buildRoomHref(response.room.id));
      await loadRooms(query, response.room.id);
    } catch (cause) {
      toast({
        description: cause instanceof Error ? cause.message : "Unable to create that team space.",
        title: "Team space creation failed",
        tone: "error",
      });
    } finally {
      setWorking(null);
    }
  }

  async function handleCreateFolder() {
    if (!selectedRoom || !folderName.trim()) {
      toast({
        description: "Choose a team space and enter a folder name first.",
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
        description: "The folder is now available at the root of this team space.",
        title: "Folder created",
        tone: "success",
      });
      await loadRooms(query, selectedRoom.id);
    } catch (cause) {
      toast({
        description: cause instanceof Error ? cause.message : "Unable to create that team space folder.",
        title: "Folder creation failed",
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

    setUploading(true);

    try {
      await uploadEntityFile({
        file,
        roomId: selectedRoom.id,
      });
      toast({
        description: `${file.name} was sent into ${selectedRoom.name}.`,
        title: "Upload complete",
        tone: "success",
      });
      await loadRooms(query, selectedRoom.id);
    } catch (cause) {
      toast({
        description: cause instanceof Error ? cause.message : "Unable to upload into this team space.",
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
    if (!window.confirm(`Delete team space "${room.name}" permanently? This also permanently deletes members and team files.`)) {
      return;
    }

    setDeletingRoomId(room.id);

    try {
      const response = await deleteRoom(room.id);

      toast({
        description: `${response.room.name} was removed with ${response.room.deleted_entity_count} linked items.`,
        title: "Team space deleted",
        tone: "success",
      });

      const shouldClearSelection = selectedRoom?.id === room.id;
      await loadRooms(query, shouldClearSelection ? null : selectedRoom?.id ?? null);
    } catch (cause) {
      toast({
        description: cause instanceof Error ? cause.message : "Unable to delete that team space.",
        title: "Team space delete failed",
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
              className="h-11 rounded-[1.15rem] px-5"
              disabled={!selectedRoom}
              onClick={() => fileInputRef.current?.click()}
              type="button"
              variant="outline"
            >
              <Upload className="size-4" />
              {uploading ? "Uploading..." : "Upload to team space"}
            </Button>
            <Button className="h-11 rounded-[1.15rem] px-5" onClick={() => void loadRooms()} type="button" variant="outline">
              <RefreshCw className="size-4" />
              Refresh team spaces
            </Button>
          </>
        }
        badges={[
          { label: "Team space directory", tone: "success" },
          { label: "Pinned shortcuts", tone: "default" },
          { label: "Team space detail", tone: "default" },
        ]}
        description="Browse, create, and manage team spaces from one clear collaboration view."
        meta={[
          { label: "Visible spaces", value: String(rooms.length) },
          { label: "Pinned", value: String(totals.pinned) },
          { label: "Pending", value: String(totals.pending) },
        ]}
        title="Team Spaces"
      />

      <section className="relative overflow-hidden rounded-[2.1rem] border border-white/8 bg-[linear-gradient(145deg,rgba(11,22,39,0.95),rgba(9,17,30,0.9))] p-6 shadow-[0_30px_95px_-60px_rgba(8,15,30,0.95)] sm:p-8">
        <div className="absolute top-0 right-0 h-48 w-48 rounded-full bg-orange-500/16 blur-3xl" />
        <div className="absolute bottom-0 left-8 h-36 w-36 rounded-full bg-sky-500/10 blur-3xl" />
        <div className="relative grid gap-8 xl:grid-cols-[1.08fr_0.92fr] xl:items-start">
          <div className="space-y-6">
            <div className="space-y-3">
              <p className="text-[0.72rem] font-semibold uppercase tracking-[0.24em] text-orange-300/85">Collaboration workspace</p>
              <div>
                <h2 className="text-[1.9rem] font-semibold tracking-tight text-white">{spotlightTitle}</h2>
                <p className="mt-3 max-w-2xl text-sm leading-7 text-slate-300">{spotlightDescription}</p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {selectedRoom ? (
                <>
                  <Badge className={getRoomRoleBadgeClassName(selectedRoom.current_user_role ?? "viewer")}>
                    {formatRoomRole(selectedRoom.current_user_role ?? "viewer")}
                  </Badge>
                  <Badge variant="outline">{selectedRoom.members.length} members</Badge>
                  <Badge variant="outline">{roomContent.length} visible items</Badge>
                  <Badge variant="outline">{selectedRoom.pending_approvals} pending approvals</Badge>
                </>
              ) : (
                <>
                  <Badge variant="outline">Choose a team space to focus it here</Badge>
                  <Badge variant="outline">Create a team space when a new workspace is needed</Badge>
                </>
              )}
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <RoomSignal
                description="Team spaces currently visible to you."
                icon={Waypoints}
                label="Visible spaces"
                tone="orange"
                value={rooms.length}
              />
              <RoomSignal
                description="Pinned shortcuts saved on this device."
                icon={Pin}
                label="Pinned spaces"
                tone="slate"
                value={totals.pinned}
              />
              <RoomSignal
                description="Collaborative spaces shared through team membership."
                icon={UsersRound}
                label="Shared spaces"
                tone="sky"
                value={totals.shared}
              />
              <RoomSignal
                description="Approval items currently waiting inside the team spaces you can see."
                icon={Star}
                label="Pending approvals"
                tone="emerald"
                value={totals.pending}
              />
            </div>

            <div className="flex flex-wrap gap-3">
              <Button
                className="h-11 rounded-[1.15rem] px-5"
                disabled={!selectedRoom}
                onClick={() => fileInputRef.current?.click()}
                type="button"
              >
                <Upload className="size-4" />
                Upload to active team space
              </Button>
              <Button className="h-11 rounded-[1.15rem] px-5" onClick={() => void loadRooms()} type="button" variant="ghost">
                <RefreshCw className="size-4" />
                Refresh view
              </Button>
            </div>
          </div>

          <div className="rounded-[1.95rem] border border-white/10 bg-[linear-gradient(180deg,rgba(255,255,255,0.07),rgba(255,255,255,0.03))] p-6 shadow-[0_24px_70px_-50px_rgba(8,15,30,0.95)]">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-[0.72rem] font-semibold uppercase tracking-[0.22em] text-orange-300/85">Shortcut shelf</p>
                <h3 className="mt-2 text-xl font-semibold text-white">Pinned team spaces</h3>
              </div>
              <Badge variant="outline">Local-first</Badge>
            </div>
            <p className="mt-3 text-sm leading-7 text-slate-300">
              Your favorite team spaces stay easy to reach from this calmer workspace view.
            </p>

            <div className="mt-5 space-y-3">
              {pinnedRooms.length === 0 ? (
                <div className="rounded-[1.45rem] border border-dashed border-white/10 bg-black/15 px-4 py-5 text-sm leading-6 text-slate-300">
                  Pin team spaces from the directory below and they will start appearing here as personal shortcuts.
                </div>
              ) : (
                pinnedRooms.slice(0, 4).map((room) => (
                  <button
                    className="w-full rounded-[1.35rem] border border-white/8 bg-black/20 px-4 py-4 text-left transition-colors hover:bg-white/8"
                    key={room.id}
                    onClick={() => handleSelectRoom(room.id)}
                    type="button"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="font-semibold text-white">{room.name}</p>
                        <p className="mt-1 text-sm text-slate-300">
                          {room.pending_approvals} pending • {room.entity_count} entities
                        </p>
                      </div>
                      <Pin className="size-4 text-orange-200" />
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      </section>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <StatCard
          description="Team spaces currently visible to you."
          icon={Waypoints}
          label="Visible spaces"
          tone="orange"
          value={rooms.length}
        />
        <StatCard
          description="Pinned team space shortcuts saved on this device."
          icon={Pin}
          label="Pinned spaces"
          tone="amber"
          value={totals.pinned}
        />
        <StatCard
          description="Spaces shared through membership rather than ownership."
          icon={UsersRound}
          label="Shared spaces"
          tone="sky"
          value={totals.shared}
        />
        <StatCard
          description="Pending approvals across visible team spaces."
          icon={Star}
          label="Pending approvals"
          tone="emerald"
          value={totals.pending}
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-[0.94fr_1.06fr]">
        <Card className="bg-[linear-gradient(180deg,rgba(255,255,255,0.07),rgba(255,255,255,0.03))]">
          <CardHeader className="gap-3">
            <div>
              <p className="text-[0.72rem] font-semibold uppercase tracking-[0.22em] text-orange-300/85">Team space directory</p>
              <CardTitle className="mt-2 text-[1.35rem] text-white">Find or create a workspace</CardTitle>
            </div>
              <CardDescription>Create, search, and pin team spaces from one place.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="rounded-[1.5rem] border border-white/8 bg-[linear-gradient(180deg,rgba(255,255,255,0.06),rgba(255,255,255,0.03))] p-5">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold text-white">Create a team space</p>
                  <p className="mt-2 max-w-[34ch] text-sm leading-6 text-slate-300">Start a new space for a team, client, or project.</p>
                </div>
                <div className="rounded-[1.1rem] border border-orange-400/20 bg-orange-500/14 p-3 text-orange-100">
                  <Waypoints className="size-4" />
                </div>
              </div>
              <div className="mt-4 flex flex-col gap-3 sm:flex-row">
                <Input
                  className="h-11 rounded-[1.15rem] bg-black/25"
                  onChange={(event) => setCreateName(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      void handleCreateRoom();
                    }
                  }}
                  placeholder="Marketing approvals"
                  value={createName}
                />
                <Button className="h-11 rounded-[1.15rem] px-5" disabled={working === "create-room"} onClick={() => void handleCreateRoom()} type="button">
                  {working === "create-room" ? "Creating..." : "Create team space"}
                </Button>
              </div>
            </div>

            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                className="h-11 rounded-[1.15rem] bg-black/25 pl-10"
                onChange={(event) => setQuery(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    void loadRooms(event.currentTarget.value, selectedRoomId);
                  }
                }}
                placeholder="Search team spaces"
                value={query}
              />
            </div>

            {loading ? (
              <TableSkeleton rows={5} />
            ) : error ? (
              <ErrorState
                description={error}
                eyebrow="Team Spaces"
                onAction={() => void loadRooms()}
                title="Team spaces could not be loaded"
              />
            ) : rooms.length === 0 ? (
              <EmptyState
                description="Create your first team space or adjust your search input."
                eyebrow="Team Spaces"
                title="No team spaces found"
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
                        "w-full rounded-[1.45rem] border px-4 py-4 transition-all duration-300",
                        active
                          ? "border-orange-400/24 bg-[linear-gradient(180deg,rgba(249,115,22,0.16),rgba(255,255,255,0.03))] shadow-[0_24px_60px_-45px_rgba(249,115,22,0.45)]"
                          : "border-white/8 bg-[linear-gradient(180deg,rgba(255,255,255,0.05),rgba(255,255,255,0.02))] hover:-translate-y-0.5 hover:bg-[linear-gradient(180deg,rgba(255,255,255,0.08),rgba(255,255,255,0.03))]",
                      )}
                      key={room.id}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <button className="flex-1 space-y-3 text-left" onClick={() => handleSelectRoom(room.id)} type="button">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="font-semibold text-white">{room.name}</p>
                            {active ? <Badge>Open now</Badge> : null}
                            <Badge className={getRoomRoleBadgeClassName(room.current_user_role ?? "viewer")}>
                              {formatRoomRole(room.current_user_role ?? "viewer")}
                            </Badge>
                          </div>
                          <p className="text-sm text-slate-300">
                            {room.member_count} members • {room.entity_count} entities • {room.pending_approvals} pending
                          </p>
                          <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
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
                                  disabled: deletingRoomId === room.id,
                                  icon: Trash2,
                                  label: deletingRoomId === room.id ? "Deleting..." : "Delete team space",
                                  onSelect: () => void handleDeleteRoom(room),
                                },
                              ]}
                              label="Team space actions"
                            />
                          ) : null}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="bg-[linear-gradient(180deg,rgba(255,255,255,0.07),rgba(255,255,255,0.03))]">
          <CardHeader className="gap-3">
            <div>
              <p className="text-[0.72rem] font-semibold uppercase tracking-[0.22em] text-orange-300/85">Selected team space</p>
              <CardTitle className="mt-2 text-[1.35rem] text-white">{selectedRoom?.name ?? "Team space detail"}</CardTitle>
            </div>
            <CardDescription>
              {selectedRoom
                ? "Members and team-space root content stay visible here in one calm spotlight."
                : "Select a team space to view members and content."}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {!selectedRoom ? (
              <EmptyState
                className="border-none bg-transparent px-0 py-4 shadow-none"
                description="Pick a team space from the directory to see details and content."
                eyebrow="Team Space Detail"
                title="No team space selected"
              />
            ) : (
              <>
                <div className="rounded-[1.7rem] border border-white/8 bg-[linear-gradient(180deg,rgba(255,255,255,0.06),rgba(255,255,255,0.03))] p-5">
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
                    <div>
                      <p className="text-[0.72rem] font-semibold uppercase tracking-[0.22em] text-orange-300/85">Room spotlight</p>
                      <h3 className="mt-2 text-xl font-semibold text-white">{selectedRoom.name}</h3>
                      <p className="mt-2 max-w-2xl text-sm leading-7 text-slate-300">Upload files, manage folders, and keep shared work organized.</p>
                    </div>
                    <Button className="h-11 rounded-[1.15rem] px-5" onClick={() => fileInputRef.current?.click()} type="button">
                      <Upload className="size-4" />
                      {uploading ? "Uploading..." : "Upload to this team space"}
                    </Button>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                  <div className="rounded-[1.2rem] border border-white/8 bg-black/20 p-4">
                    <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Role</p>
                    <div className="mt-3">
                      <Badge className={getRoomRoleBadgeClassName(selectedRoom.current_user_role ?? "viewer")}>
                        {formatRoomRole(selectedRoom.current_user_role ?? "viewer")}
                      </Badge>
                    </div>
                  </div>
                  <div className="rounded-[1.2rem] border border-white/8 bg-black/20 p-4">
                    <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Created</p>
                    <p className="mt-3 text-sm font-semibold text-white">{formatDateTime(selectedRoom.created_at)}</p>
                  </div>
                  <div className="rounded-[1.2rem] border border-white/8 bg-black/20 p-4">
                    <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Members</p>
                    <p className="mt-3 text-sm font-semibold text-white">{selectedRoom.members.length}</p>
                  </div>
                  <div className="rounded-[1.2rem] border border-white/8 bg-black/20 p-4">
                    <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Pending</p>
                    <p className="mt-3 text-sm font-semibold text-white">{selectedRoom.pending_approvals}</p>
                  </div>
                </div>

                <div className="rounded-[1.5rem] border border-white/8 bg-black/20 p-5">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="text-sm font-semibold text-white">Create a folder in this room</p>
                      <p className="mt-2 max-w-[34ch] text-sm leading-6 text-slate-300">Create a top-level folder to keep this room tidy.</p>
                    </div>
                    <div className="rounded-[1.1rem] border border-orange-400/20 bg-orange-500/14 p-3 text-orange-100">
                      <FolderPlus className="size-4" />
                    </div>
                  </div>
                  <div className="mt-4 flex flex-col gap-3 sm:flex-row">
                    <Input
                      className="h-11 rounded-[1.15rem] bg-black/25"
                      onChange={(event) => setFolderName(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter") {
                          void handleCreateFolder();
                        }
                      }}
                      placeholder="Shared handoff"
                      value={folderName}
                    />
                    <Button
                      className="h-11 rounded-[1.15rem] px-5"
                      disabled={working === "create-room-folder"}
                      onClick={() => void handleCreateFolder()}
                      type="button"
                    >
                      <FolderPlus className="size-4" />
                      {working === "create-room-folder" ? "Creating..." : "Create folder"}
                    </Button>
                  </div>
                </div>

                <div className="rounded-[1.5rem] border border-white/8 bg-black/20 p-5">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-white">Members</p>
                      <p className="mt-2 text-sm leading-6 text-slate-300">Everyone currently in this room.</p>
                    </div>
                    <UsersRound className="size-4 text-white/50" />
                  </div>
                  <div className="mt-4 flex flex-wrap gap-2">
                    {selectedRoom.members.map((member) => (
                      <div className="rounded-full border border-white/8 bg-black/20 px-3 py-2 text-sm text-slate-200" key={member.id}>
                        {member.user.name ?? member.user.email} • {formatRoomRole(member.role)}
                      </div>
                    ))}
                  </div>
                </div>

                {roomContent.length === 0 ? (
                  <EmptyState
                    className="border-none bg-transparent px-0 py-4 shadow-none"
                    description="This team space has no root content yet. Upload a file or create a folder."
                    eyebrow="Team Space Content"
                    title="No team space content yet"
                  />
                ) : (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold text-white">Room-root content</p>
                        <p className="mt-1 text-sm text-slate-300">Items currently visible at the top of this room.</p>
                      </div>
                      <Badge variant="outline">{roomContent.length} visible now</Badge>
                    </div>
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Item</TableHead>
                          <TableHead>Type</TableHead>
                          <TableHead>Status</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {roomContent.map((entity) => (
                          <TableRow key={entity.id}>
                            <TableCell className="whitespace-normal">
                              <div className="space-y-2">
                                <p className="font-semibold text-white">{entity.name}</p>
                                <p className="text-sm text-slate-300">{entity.type === "folder" ? `${entity.child_count} child items` : "Available now"}</p>
                              </div>
                            </TableCell>
                            <TableCell>
                              <Badge className={getEntityTypeBadgeClassName(entity.type)}>
                                {formatEntityType(entity.type)}
                              </Badge>
                            </TableCell>
                            <TableCell className="whitespace-normal text-sm text-slate-300">
                              {entity.approval_status ? `${entity.approval_status} approval` : "No approval required"}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </>
  );
}
