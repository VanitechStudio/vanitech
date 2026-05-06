import { memo, useEffect, useMemo, useRef, useState } from "react";
import { Search } from "lucide-react";

import { EmptyState } from "@/components/state/feedback-state";
import { Input } from "@/components/ui/input";
import { parseApiDate } from "@/lib/format";
import { WorkspaceCard } from "@/components/workspaces/workspace-card";
import type { RoomSummary } from "@/lib/types";

interface WorkspaceListProps {
  onSearch: (value: string) => void;
  onSelect: (roomId: string) => void;
  rooms: RoomSummary[];
  searchValue: string;
  selectedRoomId?: string | null;
}

function WorkspaceListComponent({
  onSearch,
  onSelect,
  rooms,
  searchValue,
  selectedRoomId,
}: WorkspaceListProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [localSearch, setLocalSearch] = useState(searchValue);
  const [visibleCount, setVisibleCount] = useState(5);

  useEffect(() => {
    setLocalSearch(searchValue);
  }, [searchValue]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (localSearch !== searchValue) {
        onSearch(localSearch);
      }
    }, 275);

    return () => {
      window.clearTimeout(timer);
    };
  }, [localSearch, onSearch, searchValue]);

  useEffect(() => {
    setVisibleCount(5);
  }, [searchValue]);

  useEffect(() => {
    if (rooms.length > 5 && !searchValue.trim()) {
      inputRef.current?.focus();
    }
  }, [rooms.length, searchValue]);

  const pinnedRooms = useMemo(() => {
    if (rooms.length === 0) {
      return [];
    }

    const roleScoreMap: Record<string, number> = {
      owner: 5,
      admin: 4,
      editor: 3,
      approver: 3,
      viewer: 2,
    };

    return [...rooms]
      .sort((left, right) => {
        const leftRole = `${left.current_user_role ?? "viewer"}`.toLowerCase();
        const rightRole = `${right.current_user_role ?? "viewer"}`.toLowerCase();
        const leftRoleScore = roleScoreMap[leftRole] ?? 1;
        const rightRoleScore = roleScoreMap[rightRole] ?? 1;
        const leftRecencyScore = parseApiDate(left.created_at)?.getTime() ?? 0;
        const rightRecencyScore = parseApiDate(right.created_at)?.getTime() ?? 0;

        const leftSelectedScore = left.id === selectedRoomId ? 2 : 0;
        const rightSelectedScore = right.id === selectedRoomId ? 2 : 0;

        const leftScore = leftRoleScore + leftSelectedScore + left.member_count + left.entity_count + leftRecencyScore / 1_000_000_000;
        const rightScore = rightRoleScore + rightSelectedScore + right.member_count + right.entity_count + rightRecencyScore / 1_000_000_000;
        return rightScore - leftScore;
      })
      .slice(0, Math.min(3, rooms.length));
  }, [rooms, selectedRoomId]);

  const pinnedIds = useMemo(() => new Set(pinnedRooms.map((room) => room.id)), [pinnedRooms]);
  const regularRooms = useMemo(
    () =>
      rooms
        .filter((room) => !pinnedIds.has(room.id))
        .sort((left, right) => {
          const leftTime = parseApiDate(left.created_at)?.getTime() ?? 0;
          const rightTime = parseApiDate(right.created_at)?.getTime() ?? 0;
          return rightTime - leftTime;
        }),
    [pinnedIds, rooms],
  );
  const visibleRooms = useMemo(() => regularRooms.slice(0, visibleCount), [regularRooms, visibleCount]);
  const canShowMore = visibleCount < regularRooms.length;
  const canCollapse = regularRooms.length > 5 && visibleCount > 5;

  return (
    <div className="space-y-5">
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
        <Input
          ref={inputRef}
          className="h-10 rounded-lg bg-black/25 pl-10"
          onChange={(event) => setLocalSearch(event.target.value)}
          placeholder="Search workspaces"
          value={localSearch}
        />
      </div>

      {rooms.length === 0 ? (
        <EmptyState
          className="rounded-[1.1rem] px-4 py-8"
          description="Create a workspace to collaborate with your team."
          eyebrow="Team Workspaces"
          title="No workspaces yet"
        />
      ) : (
        <div className="space-y-5">
          {pinnedRooms.length > 0 ? (
            <section className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-orange-300/84">
                  Pinned Workspaces
                </p>
                <p className="text-xs text-slate-400">Top {pinnedRooms.length}</p>
              </div>
              <div className="space-y-3">
                {pinnedRooms.map((room) => (
                  <WorkspaceCard
                    active={selectedRoomId === room.id}
                    key={room.id}
                    onClick={() => onSelect(room.id)}
                    room={room}
                  />
                ))}
              </div>
            </section>
          ) : null}

          {regularRooms.length > 0 ? (
            <section className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-300/80">All Workspaces</p>
                <p className="text-xs text-slate-400">
                  Showing {Math.min(visibleCount, regularRooms.length)} of {regularRooms.length} workspaces
                </p>
              </div>

              <div className="relative overflow-hidden rounded-[1rem]">
                <div className="space-y-3">
                  {visibleRooms.map((room) => (
                    <WorkspaceCard
                      active={selectedRoomId === room.id}
                      key={room.id}
                      onClick={() => onSelect(room.id)}
                      room={room}
                    />
                  ))}
                </div>
                {canShowMore ? (
                  <div className="vanium-fade-bottom pointer-events-none absolute inset-x-0 bottom-0 h-14" />
                ) : null}
              </div>

              {canShowMore || canCollapse ? (
                <div className="flex flex-wrap items-center gap-2">
                  {canShowMore ? (
                    <button
                      className="vanium-pressable rounded-lg border border-white/12 bg-white/6 px-3 py-2 text-xs font-medium text-white transition-colors duration-200 hover:bg-white/10"
                      onClick={() => setVisibleCount((current) => Math.min(current + 5, regularRooms.length))}
                      type="button"
                    >
                      Show more
                    </button>
                  ) : null}
                  {canCollapse ? (
                    <button
                      className="vanium-pressable rounded-lg border border-white/12 bg-white/4 px-3 py-2 text-xs font-medium text-slate-200 transition-colors duration-200 hover:bg-white/8"
                      onClick={() => setVisibleCount(5)}
                      type="button"
                    >
                      Collapse
                    </button>
                  ) : null}
                </div>
              ) : null}
            </section>
          ) : null}
        </div>
      )}
    </div>
  );
}

export const WorkspaceList = memo(WorkspaceListComponent);
