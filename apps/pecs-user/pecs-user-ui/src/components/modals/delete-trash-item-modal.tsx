"use client";

import { AlertTriangle } from "lucide-react";

import { Button } from "@/components/ui/button";

interface DeleteTrashItemModalProps {
  itemName: string;
  loading?: boolean;
  onClose: () => void;
  onConfirm: () => Promise<void>;
  open: boolean;
}

export function DeleteTrashItemModal({
  itemName,
  loading = false,
  onClose,
  onConfirm,
  open,
}: DeleteTrashItemModalProps) {
  if (!open) {
    return null;
  }

  function handleClose() {
    if (loading) {
      return;
    }

    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#02060d]/78 px-4 backdrop-blur-[2px]" onClick={handleClose}>
      <div
        className="vanium-glass-elevated w-full max-w-md rounded-[1.2rem] p-5"
        onClick={(event) => event.stopPropagation()}
      >
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-rose-300/90">Danger zone</p>
        <h3 className="mt-2 text-lg font-semibold text-white">Delete forever?</h3>
        <p className="mt-2 text-sm text-slate-300">
          Delete <span className="font-semibold text-white">{itemName}</span> forever? This action cannot be undone.
        </p>

        <div className="mt-4 rounded-lg border border-rose-400/22 bg-rose-500/10 px-3 py-2.5 text-xs text-rose-100">
          <div className="flex items-start gap-2">
            <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
            <p>This permanently removes the item from Trash and cannot be reversed.</p>
          </div>
        </div>

        <div className="mt-5 flex items-center justify-end gap-2">
          <Button className="h-9 rounded-lg px-3" disabled={loading} onClick={handleClose} type="button" variant="ghost">
            Cancel
          </Button>
          <Button
            className="h-9 rounded-lg px-3"
            disabled={loading}
            onClick={() => void onConfirm()}
            type="button"
            variant="destructive"
          >
            {loading ? "Deleting..." : "Delete forever"}
          </Button>
        </div>
      </div>
    </div>
  );
}
