"use client";

import { FormEvent, useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type WorkspaceRole = "owner" | "editor" | "viewer";

interface InviteMemberModalProps {
  loading?: boolean;
  onClose: () => void;
  onSubmit: (params: { role: WorkspaceRole; userId: string }) => Promise<void>;
  open: boolean;
}

export function InviteMemberModal({ loading = false, onClose, onSubmit, open }: InviteMemberModalProps) {
  const [userId, setUserId] = useState("");
  const [role, setRole] = useState<WorkspaceRole>("viewer");

  useEffect(() => {
    if (!open) {
      setUserId("");
      setRole("viewer");
    }
  }, [open]);

  if (!open) {
    return null;
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const trimmedUserId = userId.trim();
    if (!trimmedUserId) {
      return;
    }

    await onSubmit({
      role,
      userId: trimmedUserId,
    });

    setUserId("");
    setRole("viewer");
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#02060d]/78 px-4 backdrop-blur-[2px]" onClick={onClose}>
      <form
        className="vanium-glass-elevated w-full max-w-md rounded-[1.2rem] p-5"
        onClick={(event) => event.stopPropagation()}
        onSubmit={(event) => void handleSubmit(event)}
      >
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-orange-300/85">Team Workspaces</p>
        <h3 className="mt-2 text-lg font-semibold text-white">Invite member</h3>
        <p className="mt-1 text-sm text-slate-300">Invite a teammate using their ID and choose a permission level.</p>

        <Input
          className="mt-4 h-10 rounded-lg bg-black/25"
          onChange={(event) => setUserId(event.target.value)}
          placeholder="Teammate ID"
          value={userId}
        />

        <div className="mt-3">
          <Select onValueChange={(value) => setRole(value as WorkspaceRole)} value={role}>
            <SelectTrigger className="h-10 rounded-lg border-white/10 bg-black/25 text-white">
              <SelectValue placeholder="Role" />
            </SelectTrigger>
            <SelectContent className="border-white/10 bg-[#0b172b] text-white">
              <SelectItem value="owner">Owner</SelectItem>
              <SelectItem value="editor">Editor</SelectItem>
              <SelectItem value="viewer">Viewer</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="mt-4 flex items-center justify-end gap-2">
          <Button className="h-9 rounded-lg px-3" onClick={onClose} type="button" variant="ghost">
            Cancel
          </Button>
          <Button className="h-9 rounded-lg px-3" disabled={loading || !userId.trim()} type="submit">
            {loading ? "Inviting..." : "Invite"}
          </Button>
        </div>
      </form>
    </div>
  );
}
