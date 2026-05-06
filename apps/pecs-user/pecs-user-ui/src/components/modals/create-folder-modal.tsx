"use client";

import { FormEvent, useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

interface CreateFolderModalProps {
  loading?: boolean;
  onClose: () => void;
  onSubmit: (name: string) => Promise<void>;
  open: boolean;
}

export function CreateFolderModal({ loading = false, onClose, onSubmit, open }: CreateFolderModalProps) {
  const [name, setName] = useState("");

  useEffect(() => {
    if (!open) {
      setName("");
    }
  }, [open]);

  if (!open) {
    return null;
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      return;
    }

    await onSubmit(trimmed);
    setName("");
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#02060d]/78 px-4 backdrop-blur-[2px]" onClick={onClose}>
      <form
        className={cn(
          "vanium-glass-elevated w-full max-w-md rounded-[1.2rem] p-5",
        )}
        onClick={(event) => event.stopPropagation()}
        onSubmit={(event) => void handleSubmit(event)}
      >
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-orange-300/85">New Folder</p>
        <h3 className="mt-2 text-lg font-semibold text-white">Create folder</h3>
        <p className="mt-1 text-sm text-slate-300">Choose a clear name so your team can find it quickly.</p>

        <Input
          className="mt-4 h-10 rounded-lg bg-black/25"
          maxLength={120}
          onChange={(event) => setName(event.target.value)}
          placeholder="Project docs"
          value={name}
        />

        <div className="mt-4 flex items-center justify-end gap-2">
          <Button className="h-9 rounded-lg px-3" onClick={onClose} type="button" variant="ghost">
            Cancel
          </Button>
          <Button className="h-9 rounded-lg px-3" disabled={loading || !name.trim()} type="submit">
            {loading ? "Creating..." : "Create folder"}
          </Button>
        </div>
      </form>
    </div>
  );
}
