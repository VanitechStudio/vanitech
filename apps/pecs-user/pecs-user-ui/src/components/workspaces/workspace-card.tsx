import { memo } from "react";
import { Clock3, FolderKanban, UsersRound } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { formatDateTime, formatRoomRole } from "@/lib/format";
import type { RoomSummary } from "@/lib/types";
import { cn } from "@/lib/utils";

interface WorkspaceCardProps {
  active?: boolean;
  onClick: () => void;
  room: RoomSummary;
}

function normalizeWorkspaceRole(role?: string | null) {
  const normalized = `${role ?? "viewer"}`.toLowerCase();
  if (normalized === "owner" || normalized === "admin") {
    return "owner";
  }
  if (normalized === "editor" || normalized === "approver") {
    return "editor";
  }
  return "viewer";
}

function WorkspaceCardComponent({ active = false, onClick, room }: WorkspaceCardProps) {
  const role = normalizeWorkspaceRole(room.current_user_role);

  return (
    <button
      className={cn(
        "vanium-pressable w-full rounded-[1.1rem] border p-5 text-left transition-[transform,box-shadow,border-color,background-color] duration-200 hover:-translate-y-0.5 hover:border-white/14 hover:bg-white/8 hover:shadow-[0_18px_44px_-30px_rgba(3,9,20,0.82)]",
        active
          ? "border-orange-400/45 bg-orange-500/14 shadow-[0_22px_50px_-30px_rgba(249,115,22,0.6)]"
          : "border-white/8 bg-black/20",
      )}
      onClick={onClick}
      type="button"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-white">{room.name}</p>
          <p className="mt-1 text-xs text-slate-300">Created {formatDateTime(room.created_at)}</p>
        </div>
        <Badge variant="outline">{formatRoomRole(role)}</Badge>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-slate-300">
        <span className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-black/25 px-2 py-1">
          <UsersRound className="size-3.5" />
          {room.member_count} members
        </span>
        <span className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-black/25 px-2 py-1">
          <FolderKanban className="size-3.5" />
          {room.entity_count} files
        </span>
        <span className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-black/25 px-2 py-1">
          <Clock3 className="size-3.5" />
          {room.pending_approvals} pending approvals
        </span>
      </div>
    </button>
  );
}

export const WorkspaceCard = memo(WorkspaceCardComponent);
