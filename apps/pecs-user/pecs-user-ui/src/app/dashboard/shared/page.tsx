"use client";

import { useEffect, useMemo, useState } from "react";
import type { LucideIcon } from "lucide-react";
import { Clock3, Layers3, RefreshCw, UsersRound, Waypoints } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";

import { PageHeader } from "@/components/layout/page-header";
import { StatCard } from "@/components/layout/stat-card";
import { EmptyState, ErrorState, TableSkeleton } from "@/components/state/feedback-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { getEntities, getRoomDetail, getRooms } from "@/lib/api";
import { formatDateTime, formatEntityType, formatRoomRole, getEntityTypeBadgeClassName, getRoomRoleBadgeClassName } from "@/lib/format";
import type { EntitySummary, RoomDetail, RoomSummary } from "@/lib/types";
import { cn } from "@/lib/utils";
import { getSharedRooms } from "@/lib/workspace-data";

interface SharedSignalProps {
  description: string;
  icon: LucideIcon;
  label: string;
  tone?: "orange" | "sky" | "emerald" | "slate";
  value: string | number;
}

const signalToneClassName: Record<NonNullable<SharedSignalProps["tone"]>, string> = {
  emerald: "border-emerald-400/20 bg-emerald-500/14 text-emerald-100",
  orange: "border-orange-400/20 bg-orange-500/14 text-orange-100",
  sky: "border-sky-400/20 bg-sky-500/14 text-sky-100",
  slate: "border-slate-400/20 bg-slate-500/14 text-slate-100",
};

const signalGlowClassName: Record<NonNullable<SharedSignalProps["tone"]>, string> = {
  emerald: "bg-emerald-400/12",
  orange: "bg-orange-400/14",
  sky: "bg-sky-400/12",
  slate: "bg-slate-300/10",
};

function SharedSignal({ description, icon: Icon, label, tone = "orange", value }: SharedSignalProps) {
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

function buildSharedHref(roomId: string) {
  return `/dashboard/shared?roomId=${roomId}`;
}

export default function SharedPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const selectedRoomId = searchParams.get("roomId");

  const [content, setContent] = useState<EntitySummary[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [rooms, setRooms] = useState<RoomSummary[]>([]);
  const [selectedRoom, setSelectedRoom] = useState<RoomDetail | null>(null);

  async function loadShared(nextRoomId = selectedRoomId) {
    setLoading(true);
    setError(null);

    try {
      const roomsResponse = getSharedRooms(await getRooms());
      setRooms(roomsResponse);

      const roomToOpen = nextRoomId && roomsResponse.some((room) => room.id === nextRoomId)
        ? nextRoomId
        : roomsResponse[0]?.id ?? null;

      if (!roomToOpen) {
        setSelectedRoom(null);
        setContent([]);
        setLoading(false);
        return;
      }

      const [detailResponse, contentResponse] = await Promise.all([
        getRoomDetail(roomToOpen),
        getEntities({ roomId: roomToOpen }),
      ]);

      setSelectedRoom(detailResponse);
      setContent(contentResponse);

      if (roomToOpen !== selectedRoomId) {
        router.replace(buildSharedHref(roomToOpen));
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to load shared workspaces right now.");
      setSelectedRoom(null);
      setContent([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadShared(selectedRoomId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedRoomId]);

  const totals = useMemo(
    () => ({
      items: content.length,
      members: rooms.reduce((total, room) => total + room.member_count, 0),
      pending: rooms.reduce((total, room) => total + room.pending_approvals, 0),
    }),
    [content.length, rooms],
  );

  const spotlightTitle = selectedRoom?.name ?? "Shared work in one place";
  const spotlightDescription = selectedRoom
    ? "This shared team space is ready with members and content."
    : "Open shared team spaces and pick up team work quickly.";

  return (
    <>
      <PageHeader
        actions={
          <Button className="h-11 rounded-[1.15rem] px-5" onClick={() => void loadShared()} type="button" variant="outline">
            <RefreshCw className="size-4" />
            Refresh shared work
          </Button>
        }
        badges={[
          { label: "Shared team spaces", tone: "success" },
          { label: "Collaboration ready", tone: "default" },
        ]}
        description="Open shared spaces, review collaborators, and continue team work with less friction."
        meta={[
          { label: "Shared spaces", value: String(rooms.length) },
          { label: "Visible items", value: String(totals.items) },
          { label: "Pending", value: String(totals.pending) },
        ]}
        title="Shared With Me"
      />

      <section className="relative overflow-hidden rounded-[2.1rem] border border-white/8 bg-[linear-gradient(145deg,rgba(11,22,39,0.95),rgba(9,17,30,0.9))] p-6 shadow-[0_30px_95px_-60px_rgba(8,15,30,0.95)] sm:p-8">
        <div className="absolute top-0 right-0 h-48 w-48 rounded-full bg-orange-500/16 blur-3xl" />
        <div className="absolute bottom-0 left-8 h-36 w-36 rounded-full bg-sky-500/10 blur-3xl" />
        <div className="relative grid gap-8 xl:grid-cols-[1.08fr_0.92fr] xl:items-start">
          <div className="space-y-6">
            <div className="space-y-3">
              <p className="text-[0.72rem] font-semibold uppercase tracking-[0.24em] text-orange-300/85">Collaboration lounge</p>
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
                  <Badge variant="outline">{content.length} visible items</Badge>
                  <Badge variant="outline">{selectedRoom.pending_approvals} pending approvals</Badge>
                </>
              ) : (
                <>
                  <Badge variant="outline">Shared spaces appear as collaboration starts</Badge>
                  <Badge variant="outline">Select a team space to open it here</Badge>
                </>
              )}
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <SharedSignal
                description="Shared team spaces currently available to you."
                icon={Layers3}
                label="Shared spaces"
                tone="orange"
                value={rooms.length}
              />
              <SharedSignal
                description="Items visible in the selected shared team space."
                icon={Waypoints}
                label="Visible items"
                tone="sky"
                value={totals.items}
              />
              <SharedSignal
                description="Collaborators across your shared team spaces."
                icon={UsersRound}
                label="Members"
                tone="slate"
                value={totals.members}
              />
              <SharedSignal
                description="Approvals currently waiting in shared work."
                icon={RefreshCw}
                label="Pending approvals"
                tone="emerald"
                value={totals.pending}
              />
            </div>

            <div className="flex flex-wrap gap-3">
              <Button className="h-11 rounded-[1.15rem] px-5" onClick={() => void loadShared()} type="button">
                <RefreshCw className="size-4" />
                Refresh collaboration
              </Button>
              {selectedRoom ? (
                <Button
                  className="h-11 rounded-[1.15rem] px-5"
                  onClick={() => router.push(`/dashboard/rooms?roomId=${selectedRoom.id}`)}
                  type="button"
                  variant="outline"
                >
                  Open in Team Spaces
                </Button>
              ) : null}
            </div>
          </div>

          <div className="rounded-[1.95rem] border border-white/10 bg-[linear-gradient(180deg,rgba(255,255,255,0.07),rgba(255,255,255,0.03))] p-6 shadow-[0_24px_70px_-50px_rgba(8,15,30,0.95)]">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-[0.72rem] font-semibold uppercase tracking-[0.22em] text-orange-300/85">Quick overview</p>
                <h3 className="mt-2 text-xl font-semibold text-white">Shared spaces at a glance</h3>
              </div>
              <Badge variant="outline">Simple view</Badge>
            </div>
            <p className="mt-3 text-sm leading-7 text-slate-300">See shared team spaces at a glance and open the right one fast.</p>

            <div className="mt-5 space-y-3">
              {rooms.slice(0, 3).map((room) => (
                <button
                  className="w-full rounded-[1.35rem] border border-white/8 bg-black/20 px-4 py-4 text-left transition-colors hover:bg-white/8"
                  key={room.id}
                  onClick={() => router.push(buildSharedHref(room.id))}
                  type="button"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="font-semibold text-white">{room.name}</p>
                      <p className="mt-1 text-sm text-slate-300">
                        {room.member_count} members • {room.entity_count} entities
                      </p>
                    </div>
                    <Badge className={getRoomRoleBadgeClassName(room.current_user_role ?? "viewer")}>
                      {formatRoomRole(room.current_user_role ?? "viewer")}
                    </Badge>
                  </div>
                </button>
              ))}

              {rooms.length === 0 ? (
                <div className="rounded-[1.45rem] border border-dashed border-white/10 bg-black/15 px-4 py-5 text-sm leading-6 text-slate-300">
                  Shared spaces will appear here automatically as soon as room-based collaboration reaches this account.
                </div>
              ) : null}
            </div>
          </div>
        </div>
      </section>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <StatCard
          description="Team spaces where you collaborate with others."
          icon={Layers3}
          label="Shared spaces"
          tone="orange"
          value={rooms.length}
        />
        <StatCard
          description="Items visible in the selected shared team space."
          icon={Waypoints}
          label="Visible items"
          tone="sky"
          value={totals.items}
        />
        <StatCard
          description="Total collaborators across shared team spaces."
          icon={UsersRound}
          label="Members"
          tone="amber"
          value={totals.members}
        />
        <StatCard
          description="Approvals waiting in shared spaces."
          icon={RefreshCw}
          label="Pending approvals"
          tone="emerald"
          value={totals.pending}
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-[0.95fr_1.05fr]">
        <Card className="bg-[linear-gradient(180deg,rgba(255,255,255,0.07),rgba(255,255,255,0.03))]">
          <CardHeader className="gap-3">
            <div>
              <p className="text-[0.72rem] font-semibold uppercase tracking-[0.22em] text-orange-300/85">Shared spaces</p>
              <CardTitle className="mt-2 text-[1.35rem] text-white">Team space shortcuts</CardTitle>
            </div>
              <CardDescription>Choose a team space to view shared context before opening it.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {loading ? (
              <TableSkeleton rows={4} />
            ) : error ? (
              <ErrorState
                description={error}
                eyebrow="Shared work"
                onAction={() => void loadShared()}
                title="Shared work could not be loaded"
              />
            ) : rooms.length === 0 ? (
              <EmptyState
                description="No shared team spaces are available yet."
                eyebrow="Shared work"
                title="No shared spaces yet"
              />
            ) : (
              rooms.map((room) => (
                <button
                  className={cn(
                    "w-full rounded-[1.45rem] border px-4 py-4 text-left transition-all duration-300",
                    selectedRoom?.id === room.id
                      ? "border-orange-400/24 bg-[linear-gradient(180deg,rgba(249,115,22,0.16),rgba(255,255,255,0.03))] shadow-[0_24px_60px_-45px_rgba(249,115,22,0.45)]"
                      : "border-white/8 bg-[linear-gradient(180deg,rgba(255,255,255,0.05),rgba(255,255,255,0.02))] hover:-translate-y-0.5 hover:bg-[linear-gradient(180deg,rgba(255,255,255,0.08),rgba(255,255,255,0.03))]",
                  )}
                  key={room.id}
                  onClick={() => router.push(buildSharedHref(room.id))}
                  type="button"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-semibold text-white">{room.name}</p>
                        {selectedRoom?.id === room.id ? <Badge>Open now</Badge> : null}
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
                    </div>
                    <Clock3 className="mt-1 size-4 text-white/35" />
                  </div>
                </button>
              ))
            )}
          </CardContent>
        </Card>

        <Card className="bg-[linear-gradient(180deg,rgba(255,255,255,0.07),rgba(255,255,255,0.03))]">
          <CardHeader className="gap-3">
            <div>
              <p className="text-[0.72rem] font-semibold uppercase tracking-[0.22em] text-orange-300/85">Selected shared team space</p>
              <CardTitle className="mt-2 text-[1.35rem] text-white">{selectedRoom?.name ?? "Shared team space view"}</CardTitle>
            </div>
            <CardDescription>
              {selectedRoom
                ? "Members and root content for the selected shared workspace."
                : "Choose a shared team space to view it here."}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {!selectedRoom ? (
              <EmptyState
                className="border-none bg-transparent px-0 py-4 shadow-none"
                description="Pick a shared team space to see its collaborative context."
                eyebrow="Shared team space"
                title="No shared team space selected"
              />
            ) : (
              <>
                <div className="rounded-[1.7rem] border border-white/8 bg-[linear-gradient(180deg,rgba(255,255,255,0.06),rgba(255,255,255,0.03))] p-5">
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
                    <div>
                      <p className="text-[0.72rem] font-semibold uppercase tracking-[0.22em] text-orange-300/85">Shared spotlight</p>
                      <h3 className="mt-2 text-xl font-semibold text-white">{selectedRoom.name}</h3>
                      <p className="mt-2 max-w-2xl text-sm leading-7 text-slate-300">
                        Open this shared team space to review members, content, and pending approvals in one place.
                      </p>
                    </div>
                    <Button className="h-11 rounded-[1.15rem] px-5" onClick={() => router.push(`/dashboard/rooms?roomId=${selectedRoom.id}`)} type="button">
                      Open in Team Spaces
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
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-white">Members</p>
                      <p className="mt-2 text-sm leading-6 text-slate-300">Current collaborators in this team space.</p>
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

                {content.length === 0 ? (
                  <EmptyState
                    className="border-none bg-transparent px-0 py-4 shadow-none"
                    description="This shared team space does not have any root-level content yet."
                    eyebrow="Shared content"
                    title="No shared content yet"
                  />
                ) : (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold text-white">Shared team space content</p>
                        <p className="mt-1 text-sm text-slate-300">Items currently visible at the top of this shared workspace.</p>
                      </div>
                      <Badge variant="outline">{content.length} visible now</Badge>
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
                        {content.map((entity) => (
                          <TableRow key={entity.id}>
                            <TableCell className="whitespace-normal">
                              <div className="space-y-2">
                                <p className="font-semibold text-white">{entity.name}</p>
                                <p className="text-sm text-slate-300">
                                  {entity.type === "folder"
                                    ? `${entity.child_count} child items in this shared branch.`
                                    : "Available in this shared workspace."}
                                </p>
                              </div>
                            </TableCell>
                            <TableCell>
                              <Badge className={getEntityTypeBadgeClassName(entity.type)}>
                                {formatEntityType(entity.type)}
                              </Badge>
                            </TableCell>
                            <TableCell className="whitespace-normal text-sm text-slate-300">
                              {entity.approval_status ? `${entity.approval_status} approval` : "Available"}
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
