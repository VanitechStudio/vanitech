"use client";

import { useEffect, useState } from "react";
import { RefreshCw, Search, ShieldCheck, UserPlus, UsersRound, Waypoints } from "lucide-react";

import { PageHeader } from "@/components/layout/page-header";
import { StatCard } from "@/components/layout/stat-card";
import { EmptyState, ErrorState, TableSkeleton } from "@/components/state/feedback-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { createRoom, getRoomDetail, getRooms, inviteRoomMember } from "@/lib/api";
import {
  formatDateTime,
  formatRoomRole,
  getRoomRoleBadgeClassName,
  shortenId,
} from "@/lib/format";
import type { RoomDetail, RoomMember, RoomRole, RoomSummary } from "@/lib/types";

const inviteRoleOptions: RoomRole[] = ["editor", "approver", "viewer"];

export default function RoomsPage() {
  const { toast } = useToast();
  const [rooms, setRooms] = useState<RoomSummary[]>([]);
  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(null);
  const [selectedRoom, setSelectedRoom] = useState<RoomDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [createName, setCreateName] = useState("");
  const [creating, setCreating] = useState(false);
  const [knownRoomId, setKnownRoomId] = useState("");
  const [inviteUserId, setInviteUserId] = useState("");
  const [inviteRole, setInviteRole] = useState<RoomRole>("editor");
  const [inviting, setInviting] = useState(false);
  const [lastInvitedMember, setLastInvitedMember] = useState<RoomMember | null>(null);

  async function loadRoomDetail(roomId: string) {
    setDetailLoading(true);
    setDetailError(null);

    try {
      const response = await getRoomDetail(roomId);
      setSelectedRoom(response);
      setKnownRoomId(response.id);
    } catch (cause) {
      setSelectedRoom(null);
      setDetailError(cause instanceof Error ? cause.message : "Unable to load the selected room.");
    } finally {
      setDetailLoading(false);
    }
  }

  async function loadRooms(options?: { nextSelectedRoomId?: string | null; q?: string }) {
    setLoading(true);
    setError(null);

    const nextQuery = options?.q ?? query;

    try {
      const response = await getRooms({ q: nextQuery });
      setRooms(response);

      const preferredRoomId = options?.nextSelectedRoomId ?? selectedRoomId;
      const nextRoomId =
        preferredRoomId && response.some((room) => room.id === preferredRoomId)
          ? preferredRoomId
          : response[0]?.id ?? null;

      setSelectedRoomId(nextRoomId);

      if (nextRoomId) {
        await loadRoomDetail(nextRoomId);
      } else {
        setSelectedRoom(null);
        setKnownRoomId("");
      }
    } catch (cause) {
      setRooms([]);
      setSelectedRoom(null);
      setKnownRoomId("");
      setError(cause instanceof Error ? cause.message : "Unable to load rooms.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadRooms();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleCreateRoom() {
    if (!createName.trim()) {
      toast({
        description: "Enter a room name before creating the room.",
        title: "Room name required",
        tone: "error",
      });
      return;
    }

    setCreating(true);

    try {
      const response = await createRoom(createName.trim());
      setCreateName("");
      setSelectedRoomId(response.room.id);
      setKnownRoomId(response.room.id);
      toast({
        description: `${response.room.name} is ready for invites and room-scoped storage operations.`,
        title: "Room created",
        tone: "success",
      });
      await loadRooms({ nextSelectedRoomId: response.room.id });
    } catch (cause) {
      toast({
        description: cause instanceof Error ? cause.message : "Unable to create the room.",
        title: "Room creation failed",
        tone: "error",
      });
    } finally {
      setCreating(false);
    }
  }

  async function handleInviteMember() {
    const inviteRoomId = knownRoomId.trim() || selectedRoom?.id;

    if (!inviteRoomId || !inviteUserId.trim()) {
      toast({
        description: "Provide both a room ID and a target user ID before sending an invite.",
        title: "Invite details required",
        tone: "error",
      });
      return;
    }

    setInviting(true);

    try {
      const response = await inviteRoomMember(inviteRoomId, inviteUserId.trim(), inviteRole);
      setInviteUserId("");
      setLastInvitedMember(response.member);
      toast({
        description: "The invite request was sent through the live room invite route.",
        title: "Member invited",
        tone: "success",
      });
      await loadRoomDetail(inviteRoomId);
      await loadRooms({ nextSelectedRoomId: inviteRoomId });
    } catch (cause) {
      toast({
        description: cause instanceof Error ? cause.message : "Unable to invite the selected user.",
        title: "Invite failed",
        tone: "error",
      });
    } finally {
      setInviting(false);
    }
  }

  return (
    <>
      <PageHeader
        actions={
          <Button onClick={() => void loadRooms()} type="button" variant="outline">
            <RefreshCw className="size-4" />
            Refresh rooms
          </Button>
        }
        badges={[
          { label: "Team space directory live", tone: "success" },
          { label: "Detail and members live", tone: "default" },
          { label: "Invite route live", tone: "neutral" },
        ]}
        description="Browse the live team space directory, inspect members, create spaces, and send invites from the current backend contract."
        meta={[
          { label: "Visible rooms", value: String(rooms.length) },
          { label: "Selected room", value: selectedRoom ? selectedRoom.name : "None" },
          { label: "Invite target", value: knownRoomId ? shortenId(knownRoomId, 10) : "Not set" },
        ]}
        title="Team Spaces"
      />

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <StatCard
          description="Team spaces currently visible from the live room directory route."
          icon={Waypoints}
          label="Visible rooms"
          tone="orange"
          value={rooms.length}
        />
        <StatCard
          description="Members currently visible for the selected room."
          icon={UsersRound}
          label="Selected members"
          tone="sky"
          value={selectedRoom?.members.length ?? 0}
        />
        <StatCard
          description="Entities currently counted in the selected room."
          icon={ShieldCheck}
          label="Room entities"
          tone="amber"
          value={selectedRoom?.entity_count ?? 0}
        />
        <StatCard
          description="Pending approvals currently counted in the selected room."
          icon={UserPlus}
          label="Pending approvals"
          tone="emerald"
          value={selectedRoom?.pending_approvals ?? 0}
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.05fr_0.95fr]">
        <Card>
          <CardHeader>
            <CardTitle>Create Team Space</CardTitle>
            <CardDescription>Create a team space and immediately select it in the live directory.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Input
              onChange={(event) => setCreateName(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  void handleCreateRoom();
                }
              }}
              placeholder="Enter a team space name"
              value={createName}
            />
            <Button disabled={creating} onClick={() => void handleCreateRoom()} type="button">
              {creating ? "Creating..." : "Create team space"}
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Invite Member</CardTitle>
            <CardDescription>
              Use the selected room or paste a room ID directly to send an invite through the live backend.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Input
              onChange={(event) => setKnownRoomId(event.target.value)}
              placeholder="Room UUID"
              value={knownRoomId}
            />
            <Input
              onChange={(event) => setInviteUserId(event.target.value)}
              placeholder="Target user public ID or UUID"
              value={inviteUserId}
            />
            <Select onValueChange={(value) => setInviteRole(value as RoomRole)} value={inviteRole}>
              <SelectTrigger className="h-10 rounded-2xl bg-white/82">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {inviteRoleOptions.map((role) => (
                  <SelectItem key={role} value={role}>
                    {formatRoomRole(role)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button disabled={inviting} onClick={() => void handleInviteMember()} type="button">
              {inviting ? "Inviting..." : "Invite member"}
            </Button>

            {lastInvitedMember ? (
              <div className="rounded-[1.35rem] border border-black/6 bg-white/72 p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-1">
                    <p className="text-sm font-semibold text-foreground">
                      {lastInvitedMember.user.name ?? lastInvitedMember.user.email}
                    </p>
                    <p className="text-sm text-muted-foreground">{lastInvitedMember.user.email}</p>
                  </div>
                  <Badge className={getRoomRoleBadgeClassName(lastInvitedMember.role)}>
                    {formatRoomRole(lastInvitedMember.role)}
                  </Badge>
                </div>
              </div>
            ) : null}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.05fr_0.95fr]">
        <Card>
          <CardHeader className="gap-4">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div>
              <CardTitle>Team Space Directory</CardTitle>
              <CardDescription>Search and select team spaces from the live directory route.</CardDescription>
              </div>
              <div className="relative w-full max-w-md">
                <Search className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground" />
                <Input
                  className="pl-10"
                  onChange={(event) => setQuery(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      void loadRooms({ q: event.currentTarget.value });
                    }
                  }}
                  placeholder="Search rooms by name"
                  value={query}
                />
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {loading ? (
              <TableSkeleton rows={5} />
            ) : error ? (
              <ErrorState
                description={error}
                eyebrow="Room directory"
                onAction={() => void loadRooms()}
                title="Rooms could not be loaded"
              />
            ) : rooms.length === 0 ? (
              <EmptyState
                description="Create a room or broaden the search input to populate the live directory."
                eyebrow="Room directory"
                title="No rooms in this view"
              />
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Room</TableHead>
                    <TableHead>Owner</TableHead>
                    <TableHead>Counts</TableHead>
                    <TableHead className="w-[120px]">Select</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rooms.map((room) => (
                    <TableRow key={room.id}>
                      <TableCell className="whitespace-normal">
                        <div className="space-y-1">
                          <p className="font-semibold text-foreground">{room.name}</p>
                          <p className="text-sm text-muted-foreground">
                            Room ID {shortenId(room.id, 10)} • Created {formatDateTime(room.created_at)}
                          </p>
                        </div>
                      </TableCell>
                      <TableCell className="whitespace-normal">
                        <div className="space-y-1">
                          <p className="font-medium text-foreground">
                            {room.owner?.name ?? room.owner?.email ?? shortenId(room.owner_id, 10)}
                          </p>
                          <p className="text-sm text-muted-foreground">{room.owner?.email ?? room.owner_id}</p>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap gap-2">
                          <Badge variant="outline">{room.member_count} members</Badge>
                          <Badge variant="outline">{room.entity_count} entities</Badge>
                          <Badge variant="outline">{room.pending_approvals} pending</Badge>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Button
                          onClick={() => {
                            setSelectedRoomId(room.id);
                            void loadRoomDetail(room.id);
                          }}
                          size="sm"
                          type="button"
                          variant={selectedRoomId === room.id ? "default" : "outline"}
                        >
                          {selectedRoomId === room.id ? "Selected" : "Open"}
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Selected room detail</CardTitle>
            <CardDescription>
              Live room detail includes owner, counts, current role, and member visibility.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {detailLoading ? (
              <div className="h-72 animate-pulse rounded-[1.35rem] border border-white/70 bg-white/72" />
            ) : detailError ? (
              <ErrorState
                className="border-none bg-red-50/65 px-0 py-4 shadow-none"
                description={detailError}
                eyebrow="Room detail"
                title="Selected room could not be loaded"
              />
            ) : !selectedRoom ? (
              <EmptyState
                className="border-none bg-transparent px-0 py-4 shadow-none"
                description="Select a room from the directory to inspect its detail and member list."
                eyebrow="Room detail"
                title="No room selected"
              />
            ) : (
              <>
                <div className="rounded-[1.35rem] border border-black/6 bg-white/72 p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <p className="text-sm font-semibold text-foreground">{selectedRoom.name}</p>
                      <p className="text-sm text-muted-foreground">
                        Room ID {selectedRoom.id}
                      </p>
                    </div>
                    <Badge className={getRoomRoleBadgeClassName(selectedRoom.current_user_role)}>
                      {formatRoomRole(selectedRoom.current_user_role)}
                    </Badge>
                  </div>
                  <div className="mt-4 grid gap-3 sm:grid-cols-2">
                    <div className="rounded-2xl bg-black/4 px-3 py-3">
                      <p className="text-[0.68rem] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                        Owner
                      </p>
                      <p className="mt-2 text-sm font-medium text-foreground">
                        {selectedRoom.owner?.name ??
                          selectedRoom.owner?.email ??
                          shortenId(selectedRoom.owner_id, 10)}
                      </p>
                    </div>
                    <div className="rounded-2xl bg-black/4 px-3 py-3">
                      <p className="text-[0.68rem] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                        Created
                      </p>
                      <p className="mt-2 text-sm font-medium text-foreground">
                        {formatDateTime(selectedRoom.created_at)}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  <Badge variant="outline">{selectedRoom.member_count} members</Badge>
                  <Badge variant="outline">{selectedRoom.entity_count} entities</Badge>
                  <Badge variant="outline">{selectedRoom.pending_approvals} pending approvals</Badge>
                </div>

                {selectedRoom.members.length === 0 ? (
                  <EmptyState
                    className="border-none bg-transparent px-0 py-4 shadow-none"
                    description="This room currently has no visible members."
                    eyebrow="Room members"
                    title="No members found"
                  />
                ) : (
                  <div className="space-y-3">
                    {selectedRoom.members.map((member) => (
                      <div
                        className="flex flex-wrap items-center justify-between gap-3 rounded-[1.2rem] border border-black/6 bg-white/72 px-4 py-3"
                        key={member.id}
                      >
                        <div className="space-y-1">
                          <p className="text-sm font-semibold text-foreground">
                            {member.user.name ?? member.user.email}
                          </p>
                          <p className="text-sm text-muted-foreground">
                            {member.user.email} • {shortenId(member.user.id, 10)}
                          </p>
                        </div>
                        <Badge className={getRoomRoleBadgeClassName(member.role)}>
                          {formatRoomRole(member.role)}
                        </Badge>
                      </div>
                    ))}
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
