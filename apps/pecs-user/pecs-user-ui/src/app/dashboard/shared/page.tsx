"use client";

import { useEffect, useMemo, useState } from "react";
import { ChevronRight, RefreshCw, Search, ShieldCheck, UsersRound } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";

import { FilePreviewModal } from "@/components/layout/file-preview-modal";
import { PageHeader } from "@/components/layout/page-header";
import { SectionCard } from "@/components/layout/section-card";
import { EmptyState, ErrorState, TableSkeleton } from "@/components/state/feedback-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { getEntities, getRoomDetail, getRooms } from "@/lib/api";
import {
  formatDateTime,
  formatEntityType,
  formatRoomRole,
  getEntityTypeBadgeClassName,
  getRoomRoleBadgeClassName,
} from "@/lib/format";
import type { EntitySummary, RoomDetail, RoomSummary } from "@/lib/types";
import { cn } from "@/lib/utils";
import { getSharedRooms } from "@/lib/workspace-data";

function buildSharedHref(roomId: string) {
  return `/dashboard/shared?roomId=${roomId}`;
}

export default function SharedPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const selectedRoomId = searchParams.get("roomId") ?? searchParams.get("room_id");

  const [content, setContent] = useState<EntitySummary[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [rooms, setRooms] = useState<RoomSummary[]>([]);
  const [selectedRoom, setSelectedRoom] = useState<RoomDetail | null>(null);
  const [query, setQuery] = useState("");
  const [previewEntity, setPreviewEntity] = useState<EntitySummary | null>(null);

  async function loadShared(nextRoomId = selectedRoomId, nextQuery = query) {
    setLoading(true);
    setError(null);

    try {
      const roomsResponse = getSharedRooms(await getRooms({ q: nextQuery || undefined }));
      setRooms(roomsResponse);

      const roomToOpen = nextRoomId && roomsResponse.some((room) => room.id === nextRoomId)
        ? nextRoomId
        : roomsResponse[0]?.id ?? null;

      if (!roomToOpen) {
        setSelectedRoom(null);
        setContent([]);
        if (selectedRoomId) {
          router.replace("/dashboard/shared");
        }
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
      setError(cause instanceof Error ? cause.message : "Unable to load shared spaces right now.");
      setSelectedRoom(null);
      setContent([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadShared(selectedRoomId, query);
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

  return (
    <>
      <PageHeader
        actions={
          <Button className="h-11 rounded-[1.1rem] px-5" onClick={() => void loadShared()} type="button" variant="outline">
            <RefreshCw className="size-4" />
            Refresh
          </Button>
        }
        badges={[
          { label: "Shared", tone: "success" },
          { label: "By team access", tone: "default" },
        ]}
        description="Open files shared with you by teams, then view members and status only when you need details."
        meta={[
          { label: "Shared teams", value: String(rooms.length) },
          { label: "Team members", value: String(totals.members) },
          { label: "Visible items", value: String(totals.items) },
        ]}
        title="Shared"
      />

      <div className="grid gap-6 xl:grid-cols-[0.95fr_1.05fr]">
        <SectionCard description="Pick a shared team to open its files." eyebrow="Shared teams" title="Shared with you">
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  className="h-11 rounded-[1.1rem] bg-black/25 pl-10"
                  onChange={(event) => setQuery(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      void loadShared(selectedRoom?.id ?? selectedRoomId, event.currentTarget.value);
                    }
                  }}
                  placeholder="Search shared teams"
                  value={query}
                />
              </div>
              <Button
                className="h-11 rounded-[1.1rem] px-4"
                onClick={() => void loadShared(selectedRoom?.id ?? selectedRoomId, query)}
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
                eyebrow="Shared"
                onAction={() => void loadShared()}
                title="Shared teams are unavailable"
              />
            ) : rooms.length === 0 ? (
              <EmptyState
                description="No shared teams were found for this account right now."
                eyebrow="Shared"
                title="Nothing shared yet"
              />
            ) : (
              <div className="space-y-3">
                {rooms.map((room) => {
                  const active = selectedRoom?.id === room.id;

                  return (
                    <button
                      className={cn(
                        "w-full rounded-[1.25rem] border px-4 py-4 text-left transition-all duration-300",
                        active
                          ? "border-orange-400/24 bg-[linear-gradient(180deg,rgba(249,115,22,0.16),rgba(255,255,255,0.03))] shadow-[0_24px_60px_-45px_rgba(249,115,22,0.45)]"
                          : "border-white/8 bg-black/20 hover:bg-white/8",
                      )}
                      key={room.id}
                      onClick={() => router.push(buildSharedHref(room.id))}
                      type="button"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="font-semibold text-white">{room.name}</p>
                          <p className="mt-1 text-sm text-slate-300">
                            {room.member_count} members • {room.entity_count} files • {room.pending_approvals} pending
                          </p>
                          <p className="mt-1 text-xs uppercase tracking-[0.18em] text-muted-foreground">
                            Created {formatDateTime(room.created_at)}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          {active ? <Badge>Open</Badge> : null}
                          <Badge className={getRoomRoleBadgeClassName(room.current_user_role ?? "viewer")}>
                            {formatRoomRole(room.current_user_role ?? "viewer")}
                          </Badge>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </SectionCard>

        <SectionCard
          description="Start with a simple summary and open details only when needed."
          eyebrow="Selected team"
          title={selectedRoom?.name ?? "Select a shared team"}
        >
          {!selectedRoom ? (
            <EmptyState
              className="border-none bg-transparent px-0 py-2 shadow-none"
              description="Choose a shared team on the left to see its members and files."
              eyebrow="Shared details"
              title="No team selected"
            />
          ) : (
            <div className="space-y-4">
              <div className="rounded-[1.3rem] border border-white/8 bg-black/20 p-4">
                <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                  <div>
                    <p className="text-xs uppercase tracking-[0.2em] text-orange-300/85">Shared team</p>
                    <p className="mt-2 text-lg font-semibold text-white">{selectedRoom.name}</p>
                    <p className="mt-1 text-sm text-slate-300">
                      Shared by your team. Open details below only when needed.
                    </p>
                  </div>
                  <Button
                    className="h-10 rounded-[0.95rem] px-4"
                    onClick={() => router.push(`/dashboard/rooms?room_id=${selectedRoom.id}`)}
                    type="button"
                  >
                    Open in Teams
                    <ChevronRight className="size-4" />
                  </Button>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-[1.1rem] border border-white/8 bg-black/20 p-3">
                  <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Your role</p>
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
                    <p className="text-sm text-slate-300">No member details are available.</p>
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
                    <span className="flex items-center gap-2">
                      <ShieldCheck className="size-4 text-orange-200" />
                      Files in this shared space
                    </span>
                    <Badge variant="outline">{content.length}</Badge>
                  </div>
                </summary>
                <div className="mt-4">
                  {content.length === 0 ? (
                    <p className="text-sm text-slate-300">No files are visible here yet.</p>
                  ) : (
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>File or folder</TableHead>
                          <TableHead>Type</TableHead>
                          <TableHead>Status</TableHead>
                          <TableHead className="text-right">Preview</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {content.map((entity) => (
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
                            <TableCell className="whitespace-normal text-sm text-slate-300">
                              {entity.approval_status ? `${entity.approval_status} approval` : "Available"}
                            </TableCell>
                            <TableCell className="text-right">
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
                  Invite details are not returned by the current endpoint. This view safely shows pending approval count only.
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
