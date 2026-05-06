"use client";

import { FormEvent, useEffect, useState } from "react";
import { Check, Search, X } from "lucide-react";

import { ApiError, lookupUsers } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { UserLookupItem } from "@/lib/types";

type ShareRole = "viewer" | "editor";
const MIN_LOOKUP_QUERY_LENGTH = 2;
const LOOKUP_DEBOUNCE_MS = 300;

interface ShareEntityModalProps {
  entityName?: string;
  entityType?: string;
  loading?: boolean;
  onClose: () => void;
  onSubmit: (params: { role: ShareRole; userId: string }) => Promise<void>;
  open: boolean;
}

export function ShareEntityModal({
  entityName,
  entityType,
  loading = false,
  onClose,
  onSubmit,
  open,
}: ShareEntityModalProps) {
  const [lookupQuery, setLookupQuery] = useState("");
  const [lookupResults, setLookupResults] = useState<UserLookupItem[]>([]);
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [selectedRecipient, setSelectedRecipient] = useState<UserLookupItem | null>(null);
  const [lookupReloadKey, setLookupReloadKey] = useState(0);
  const [role, setRole] = useState<ShareRole>("viewer");

  useEffect(() => {
    if (!open) {
      setLookupQuery("");
      setLookupResults([]);
      setLookupLoading(false);
      setLookupError(null);
      setSelectedRecipient(null);
      setRole("viewer");
    }
  }, [open]);

  useEffect(() => {
    if (!open || selectedRecipient) {
      return;
    }

    const trimmedQuery = lookupQuery.trim();
    if (trimmedQuery.length < MIN_LOOKUP_QUERY_LENGTH) {
      setLookupResults([]);
      setLookupError(null);
      setLookupLoading(false);
      return;
    }

    let active = true;
    const timer = window.setTimeout(async () => {
      setLookupLoading(true);
      setLookupError(null);
      try {
        const users = await lookupUsers(trimmedQuery);
        if (!active) {
          return;
        }
        setLookupResults(users);
      } catch (cause) {
        if (!active) {
          return;
        }
        setLookupResults([]);
        setLookupError(resolveLookupError(cause));
      } finally {
        if (active) {
          setLookupLoading(false);
        }
      }
    }, LOOKUP_DEBOUNCE_MS);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [lookupQuery, lookupReloadKey, open, selectedRecipient]);

  if (!open) {
    return null;
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!selectedRecipient || loading) {
      return;
    }

    await onSubmit({
      role,
      userId: selectedRecipient.id,
    });
  }

  function resolveLookupError(cause: unknown) {
    if (cause instanceof ApiError) {
      if (cause.status === 401) {
        return "Your session expired. Please sign in again.";
      }

      if (cause.status === 403) {
        return "You do not have permission to share this item.";
      }

      if (cause.status === 0 || cause.status >= 500) {
        return "Could not load users right now. Please try again.";
      }

      return cause.message || "Could not load users right now. Please try again.";
    }

    return "Could not load users right now. Please try again.";
  }

  const resourceLabel = entityType === "folder" ? "Folder" : "File";
  const hasEnoughCharacters = lookupQuery.trim().length >= MIN_LOOKUP_QUERY_LENGTH;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#02060d]/78 px-4 backdrop-blur-[2px]" onClick={onClose}>
      <form
        className="vanium-glass-elevated w-full max-w-md rounded-[1.2rem] p-5"
        onClick={(event) => event.stopPropagation()}
        onSubmit={(event) => void handleSubmit(event)}
      >
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-orange-300/85">Sharing</p>
        <h3 className="mt-2 text-lg font-semibold text-white">Share {resourceLabel}</h3>
        <p className="mt-1 text-sm text-slate-300">
          Share <span className="font-medium text-white">{entityName ?? "this file"}</span> by searching for a teammate name or email.
        </p>

        <div className="mt-4 space-y-3">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
            <Input
              className="h-10 rounded-lg bg-black/25 pl-10"
              disabled={loading}
              onChange={(event) => {
                setLookupQuery(event.target.value);
                setSelectedRecipient(null);
              }}
              placeholder="Search by name or email"
              value={lookupQuery}
            />
          </div>

          {selectedRecipient ? (
            <div className="flex items-center justify-between gap-2 rounded-lg border border-white/12 bg-white/6 px-3 py-2.5">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-white">{selectedRecipient.display_name}</p>
                <p className="truncate text-xs text-slate-300">{selectedRecipient.email}</p>
              </div>
              <Button
                className="h-7 rounded-md px-2 text-xs"
                disabled={loading}
                onClick={() => {
                  setSelectedRecipient(null);
                  setLookupQuery("");
                  setLookupResults([]);
                  setLookupError(null);
                }}
                type="button"
                variant="ghost"
              >
                <X className="size-3.5" />
                Clear
              </Button>
            </div>
          ) : (
            <div className="rounded-lg border border-white/10 bg-black/20">
              {lookupLoading ? (
                <p className="px-3 py-2.5 text-xs text-slate-300">Searching users...</p>
              ) : lookupError ? (
                <div className="flex items-center justify-between gap-2 px-3 py-2.5">
                  <p className="text-xs text-red-200">{lookupError}</p>
                  <Button
                    className="h-7 rounded-md px-2 text-xs"
                    disabled={loading}
                    onClick={() => setLookupReloadKey((current) => current + 1)}
                    type="button"
                    variant="outline"
                  >
                    Retry
                  </Button>
                </div>
              ) : !hasEnoughCharacters ? (
                <p className="px-3 py-2.5 text-xs text-slate-300">Type at least 2 characters to search users.</p>
              ) : lookupResults.length === 0 ? (
                <p className="px-3 py-2.5 text-xs text-slate-300">No matching users found</p>
              ) : (
                <ul className="max-h-44 overflow-y-auto py-1">
                  {lookupResults.map((user) => (
                    <li key={user.id}>
                      <button
                        className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left hover:bg-white/8"
                        onClick={() => {
                          setSelectedRecipient(user);
                          setLookupQuery(user.email);
                          setLookupResults([]);
                          setLookupError(null);
                        }}
                        type="button"
                      >
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-medium text-white">{user.display_name}</span>
                          <span className="block truncate text-xs text-slate-300">{user.email}</span>
                        </span>
                        <Check className="size-4 text-orange-300" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>

        <div className="mt-3">
          <Select onValueChange={(value) => setRole(value as ShareRole)} value={role}>
            <SelectTrigger className="h-10 rounded-lg border-white/10 bg-black/25 text-white">
              <SelectValue placeholder="Permission" />
            </SelectTrigger>
            <SelectContent className="border-white/10 bg-[#0b172b] text-white">
              <SelectItem value="viewer">Viewer</SelectItem>
              <SelectItem value="editor">Editor</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="mt-4 flex items-center justify-end gap-2">
          <Button className="h-9 rounded-lg px-3" onClick={onClose} type="button" variant="ghost">
            Cancel
          </Button>
          <Button className="h-9 rounded-lg px-3" disabled={loading || lookupLoading || !selectedRecipient} type="submit">
            {loading ? "Sharing..." : "Share"}
          </Button>
        </div>
      </form>
    </div>
  );
}
