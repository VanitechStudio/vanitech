import { formatBytes, formatDateTime, formatRelativeTime } from "@/lib/format";
import { getFileTypeLabel } from "@/lib/file-utils";
import type { EntitySummary } from "@/lib/types";

interface DetailsPanelProps {
  selectedEntity: EntitySummary | null;
}

export function DetailsPanel({ selectedEntity }: DetailsPanelProps) {
  if (!selectedEntity) {
    return <p className="text-sm text-slate-300">Select a file or folder to see details.</p>;
  }

  const modifiedAt = selectedEntity.updated_at ?? selectedEntity.created_at;

  return (
    <div className="space-y-3 text-sm">
      <div className="rounded-xl border border-white/10 bg-black/20 p-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.03)]">
        <p className="text-xs uppercase tracking-[0.16em] text-slate-400">Name</p>
        <p className="mt-1 break-words font-medium text-white">{selectedEntity.name}</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl border border-white/10 bg-black/20 p-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.03)]">
          <p className="text-xs uppercase tracking-[0.16em] text-slate-400">Type</p>
          <p className="mt-1 text-white">{getFileTypeLabel(selectedEntity)}</p>
        </div>
        <div className="rounded-xl border border-white/10 bg-black/20 p-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.03)]">
          <p className="text-xs uppercase tracking-[0.16em] text-slate-400">Last modified</p>
          <p className="mt-1 text-white">{formatRelativeTime(modifiedAt)}</p>
        </div>
      </div>
      <div className="rounded-xl border border-white/10 bg-black/20 p-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.03)]">
        <p className="text-xs uppercase tracking-[0.16em] text-slate-400">Created</p>
        <p className="mt-1 text-white">{formatDateTime(selectedEntity.created_at)}</p>
      </div>
      {selectedEntity.type === "file" ? (
        <div className="rounded-xl border border-white/10 bg-black/20 p-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.03)]">
          <p className="text-xs uppercase tracking-[0.16em] text-slate-400">Size</p>
          <p className="mt-1 text-white">{typeof selectedEntity.size_bytes === "number" ? formatBytes(selectedEntity.size_bytes) : "Unknown"}</p>
        </div>
      ) : (
        <div className="rounded-xl border border-white/10 bg-black/20 p-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.03)]">
          <p className="text-xs uppercase tracking-[0.16em] text-slate-400">Files and folders</p>
          <p className="mt-1 text-white">{selectedEntity.child_count ?? 0}</p>
        </div>
      )}
    </div>
  );
}
