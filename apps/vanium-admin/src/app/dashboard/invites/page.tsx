"use client";

import { CalendarClock, Copy, Link2, Plus, Search, ShieldAlert, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";

import { PageHeader } from "@/components/layout/page-header";
import { SectionCard } from "@/components/layout/section-card";
import { EmptyState, ErrorState, TableSkeleton } from "@/components/state/feedback-state";
import { AdminDataTable, AdminTableCell, AdminTableHead, AdminTableRow } from "@/components/tables/admin-data-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { clearAuthToken, getLoginRedirectForAuthStatus } from "@/lib/auth";
import { formatDateTime } from "@/lib/format";
import type { AdminInvite } from "@/lib/types";
import {
  ApiError,
  createAdminInvite,
  getFriendlyAuthError,
  isAuthApiError,
  listAdminInvites,
  revokeAdminInvite,
} from "@/services/api-client";

interface InviteFormState {
  targetEmail: string;
  label: string;
  expiresAt: string;
  maxUses: string;
}

const INITIAL_FORM: InviteFormState = {
  targetEmail: "",
  label: "",
  expiresAt: "",
  maxUses: "1",
};

function statusTone(status: string) {
  const normalized = status.trim().toLowerCase();
  if (normalized === "unused") {
    return "success" as const;
  }
  if (normalized === "used") {
    return "neutral" as const;
  }
  if (normalized === "expired") {
    return "warning" as const;
  }
  if (normalized === "revoked") {
    return "danger" as const;
  }
  return "info" as const;
}

function actorLabel(name: string | null | undefined, email: string | null | undefined, fallback = "Not available") {
  const normalizedName = (name || "").trim();
  if (normalizedName) {
    return normalizedName;
  }
  const normalizedEmail = (email || "").trim();
  if (normalizedEmail) {
    return normalizedEmail;
  }
  return fallback;
}

export default function InvitesPage() {
  const router = useRouter();
  const { toast } = useToast();

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [invites, setInvites] = useState<AdminInvite[]>([]);

  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [createSubmitting, setCreateSubmitting] = useState(false);
  const [formState, setFormState] = useState<InviteFormState>(INITIAL_FORM);
  const [lastCreatedInviteUrl, setLastCreatedInviteUrl] = useState<string | null>(null);
  const [inviteUrlsById, setInviteUrlsById] = useState<Record<string, string>>({});

  const [revokeTarget, setRevokeTarget] = useState<AdminInvite | null>(null);
  const [revokeSubmitting, setRevokeSubmitting] = useState(false);

  const handleUnauthorized = useCallback(
    (cause: unknown) => {
      if (isAuthApiError(cause)) {
        clearAuthToken();
        router.replace(getLoginRedirectForAuthStatus(cause.status));
        return true;
      }
      return false;
    },
    [router],
  );

  const loadInvites = useCallback(async () => {
    setLoading(true);
    setLoadError(null);

    try {
      const response = await listAdminInvites();
      setInvites(response ?? []);
    } catch (cause) {
      if (handleUnauthorized(cause)) {
        return;
      }
      const description = getFriendlyAuthError(cause);
      setLoadError(description);
      setInvites([]);
      toast({
        title: "Unable to load invites",
        description,
        tone: "error",
      });
    } finally {
      setLoading(false);
    }
  }, [handleUnauthorized, toast]);

  useEffect(() => {
    void loadInvites();
  }, [loadInvites]);

  const filteredInvites = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    if (!normalizedQuery) {
      return invites;
    }

    return invites.filter((invite) => {
      return (
        `${invite.label ?? ""}`.toLowerCase().includes(normalizedQuery) ||
        `${invite.target_email ?? ""}`.toLowerCase().includes(normalizedQuery) ||
        `${invite.status ?? ""}`.toLowerCase().includes(normalizedQuery) ||
        `${invite.token_prefix ?? ""}`.toLowerCase().includes(normalizedQuery)
      );
    });
  }, [invites, query]);

  function updateFormState<Key extends keyof InviteFormState>(key: Key, value: InviteFormState[Key]) {
    setFormState((current) => ({
      ...current,
      [key]: value,
    }));
  }

  async function copyInviteLink(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      toast({
        title: "Invite link copied",
        description: "The invite URL is ready to share.",
        tone: "success",
      });
    } catch {
      toast({
        title: "Unable to copy link",
        description: "Copy the invite URL manually from the table.",
        tone: "error",
      });
    }
  }

  async function handleCreateInvite() {
    const normalizedMaxUses = Number.parseInt(formState.maxUses, 10);
    if (!Number.isFinite(normalizedMaxUses) || normalizedMaxUses < 1) {
      toast({
        title: "Set a valid max uses value",
        description: "Max uses must be at least 1.",
        tone: "default",
      });
      return;
    }

    setCreateSubmitting(true);
    try {
      const created = await createAdminInvite({
        target_email: formState.targetEmail.trim() || undefined,
        label: formState.label.trim() || undefined,
        max_uses: normalizedMaxUses,
        expires_at: formState.expiresAt ? new Date(formState.expiresAt).toISOString() : undefined,
      });
      setLastCreatedInviteUrl(created.invite_url);
      setInviteUrlsById((current) => ({
        ...current,
        [created.id]: created.invite_url,
      }));
      setCreateModalOpen(false);
      setFormState(INITIAL_FORM);
      toast({
        title: "Invite created",
        description: "Share the generated invite link with your beta participant.",
        tone: "success",
      });
      await loadInvites();
    } catch (cause) {
      if (handleUnauthorized(cause)) {
        return;
      }
      const description = cause instanceof ApiError ? cause.message : "Unable to create invite.";
      toast({
        title: "Unable to create invite",
        description,
        tone: "error",
      });
    } finally {
      setCreateSubmitting(false);
    }
  }

  async function handleRevokeInvite() {
    if (!revokeTarget) {
      return;
    }

    setRevokeSubmitting(true);
    try {
      await revokeAdminInvite(revokeTarget.id);
      toast({
        title: "Invite revoked",
        description: "This invite link can no longer be used.",
        tone: "success",
      });
      setRevokeTarget(null);
      await loadInvites();
    } catch (cause) {
      if (handleUnauthorized(cause)) {
        return;
      }
      const description = cause instanceof ApiError ? cause.message : "Unable to revoke invite.";
      toast({
        title: "Unable to revoke invite",
        description,
        tone: "error",
      });
    } finally {
      setRevokeSubmitting(false);
    }
  }

  return (
    <>
      <PageHeader
        actions={(
          <Button className="h-9 rounded-xl px-3" onClick={() => setCreateModalOpen(true)} type="button">
            <Plus className="size-4" />
            Generate invite
          </Button>
        )}
        badges={[
          { label: "Closed beta", tone: "warning" },
          { label: `${invites.length} invites`, tone: "neutral" },
        ]}
        description="Issue and track access links for invited beta users."
        meta={[
          { label: "Available", value: String(invites.filter((invite) => invite.status === "unused").length) },
          { label: "Used", value: String(invites.filter((invite) => invite.status === "used").length) },
          { label: "Revoked", value: String(invites.filter((invite) => invite.status === "revoked").length) },
        ]}
        title="Invites"
      />

      <SectionCard
        description="Create invite links with optional email targeting, expiration, and usage limits."
        title="Invite management"
      >
        <div className="space-y-5">
          {lastCreatedInviteUrl ? (
            <div className="rounded-xl border border-emerald-400/24 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-800 dark:text-emerald-100">
              <p className="font-semibold">Latest invite URL</p>
              <p className="mt-1 break-all">{lastCreatedInviteUrl}</p>
              <Button
                className="mt-3 h-8 rounded-lg px-3"
                onClick={() => void copyInviteLink(lastCreatedInviteUrl)}
                size="sm"
                type="button"
                variant="outline"
              >
                <Copy className="size-3.5" />
                Copy invite link
              </Button>
            </div>
          ) : null}

          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[var(--text-soft)]" />
            <Input
              className="h-10 rounded-lg bg-black/25 pl-10"
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search by label, target email, status, or token prefix"
              value={query}
            />
          </div>

          {loadError ? (
            <ErrorState
              actionLabel="Try again"
              description={loadError}
              onAction={() => {
                void loadInvites();
              }}
              title="Unable to load invites"
            />
          ) : loading ? (
            <TableSkeleton rows={8} />
          ) : filteredInvites.length === 0 ? (
            <EmptyState
              description="No invite links are available yet."
              title="No invites to display"
            />
          ) : (
            <AdminDataTable caption={`Showing ${filteredInvites.length} invite links`}>
              <thead>
                <tr>
                  <AdminTableHead>Status</AdminTableHead>
                  <AdminTableHead>Label</AdminTableHead>
                  <AdminTableHead>Target email</AdminTableHead>
                  <AdminTableHead>Uses</AdminTableHead>
                  <AdminTableHead>Expires</AdminTableHead>
                  <AdminTableHead>Created</AdminTableHead>
                  <AdminTableHead>Used by</AdminTableHead>
                  <AdminTableHead>Actions</AdminTableHead>
                </tr>
              </thead>
              <tbody>
                {filteredInvites.map((invite) => {
                  const status = `${invite.status ?? "unused"}`.toLowerCase();
                  const canRevoke = Boolean(invite.is_active);
                  const inviteUrl = inviteUrlsById[invite.id] || null;

                  return (
                    <AdminTableRow key={invite.id}>
                      <AdminTableCell>
                        <Badge tone={statusTone(status)}>{status}</Badge>
                      </AdminTableCell>
                      <AdminTableCell className="font-medium">{invite.label || "General access"}</AdminTableCell>
                      <AdminTableCell className="max-w-[260px] break-all text-[var(--text-muted)]">
                        {invite.target_email || "Any invited email"}
                      </AdminTableCell>
                      <AdminTableCell>{`${invite.uses_count}/${invite.max_uses}`}</AdminTableCell>
                      <AdminTableCell>{formatDateTime(invite.expires_at)}</AdminTableCell>
                      <AdminTableCell>
                        <div className="space-y-1">
                          <p>{formatDateTime(invite.created_at)}</p>
                          <p className="text-xs text-[var(--text-soft)]">
                            by {actorLabel(invite.created_by_name, invite.created_by_email)}
                          </p>
                        </div>
                      </AdminTableCell>
                      <AdminTableCell>
                        {invite.used_at ? (
                          <div className="space-y-1">
                            <p>{formatDateTime(invite.used_at)}</p>
                            <p className="text-xs text-[var(--text-soft)]">
                              {actorLabel(invite.used_by_name, invite.used_by_email)}
                            </p>
                          </div>
                        ) : (
                          "Not used yet"
                        )}
                      </AdminTableCell>
                      <AdminTableCell className="max-w-[320px]">
                        <div className="flex min-w-0 flex-wrap gap-2">
                          <Button
                            className="h-8 rounded-lg px-2.5"
                            disabled={!inviteUrl}
                            onClick={() => {
                              if (inviteUrl) {
                                void copyInviteLink(inviteUrl);
                              }
                            }}
                            size="sm"
                            title={inviteUrl ? undefined : "Copy the invite URL immediately after creation."}
                            type="button"
                            variant="outline"
                          >
                            <Copy className="size-3.5" />
                            Copy URL
                          </Button>
                          <Button
                            className="h-8 rounded-lg px-2.5"
                            disabled={!canRevoke}
                            onClick={() => setRevokeTarget(invite)}
                            size="sm"
                            title={!canRevoke ? "Only unused invites can be revoked." : undefined}
                            type="button"
                            variant="destructive"
                          >
                            <ShieldAlert className="size-3.5" />
                            Revoke
                          </Button>
                        </div>
                        <p className="mt-2 text-xs text-[var(--text-soft)]">
                          Prefix: {invite.token_prefix || "Not available"} | Link: {inviteUrl || "Available when created"}
                        </p>
                      </AdminTableCell>
                    </AdminTableRow>
                  );
                })}
              </tbody>
            </AdminDataTable>
          )}
        </div>
      </SectionCard>

      {createModalOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm">
          <div className="vanium-glass w-full max-w-xl rounded-[1.5rem] p-6 shadow-[var(--glass-shadow-lg)]">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-xl font-semibold text-[var(--text-strong)]">Generate invite link</h2>
                <p className="mt-1 text-sm text-[var(--text-subtle)]">
                  Create a closed beta invite with optional targeting and expiration.
                </p>
              </div>
              <button
                className="rounded-lg border border-white/12 bg-white/6 p-2 text-[var(--text-subtle)] transition-colors hover:text-[var(--text-strong)]"
                onClick={() => {
                  if (!createSubmitting) {
                    setCreateModalOpen(false);
                  }
                }}
                type="button"
              >
                <X className="size-4" />
              </button>
            </div>

            <div className="mt-6 space-y-4">
              <div className="space-y-2">
                <label className="text-sm font-medium text-[var(--text-main)]" htmlFor="invite-label">
                  Label (optional)
                </label>
                <Input
                  id="invite-label"
                  onChange={(event) => updateFormState("label", event.target.value)}
                  placeholder="Design team beta"
                  value={formState.label}
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium text-[var(--text-main)]" htmlFor="invite-target-email">
                  Target email (optional)
                </label>
                <Input
                  id="invite-target-email"
                  onChange={(event) => updateFormState("targetEmail", event.target.value)}
                  placeholder="user@example.com"
                  type="email"
                  value={formState.targetEmail}
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <label className="text-sm font-medium text-[var(--text-main)]" htmlFor="invite-max-uses">
                    Max uses
                  </label>
                  <Input
                    id="invite-max-uses"
                    min={1}
                    onChange={(event) => updateFormState("maxUses", event.target.value)}
                    type="number"
                    value={formState.maxUses}
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium text-[var(--text-main)]" htmlFor="invite-expires-at">
                    Expires at (optional)
                  </label>
                  <Input
                    id="invite-expires-at"
                    onChange={(event) => updateFormState("expiresAt", event.target.value)}
                    type="datetime-local"
                    value={formState.expiresAt}
                  />
                </div>
              </div>

              <div className="rounded-xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-[var(--text-subtle)]">
                <p className="font-semibold text-[var(--text-main)]">Invite destination</p>
                <p className="mt-1 flex items-center gap-2 break-all">
                  <Link2 className="size-4 text-orange-500" />
                  https://vanium.cloud/invite/&lt;token&gt;
                </p>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap justify-end gap-2">
              <Button
                onClick={() => setCreateModalOpen(false)}
                type="button"
                variant="outline"
              >
                Cancel
              </Button>
              <Button
                disabled={createSubmitting}
                onClick={() => void handleCreateInvite()}
                type="button"
              >
                {createSubmitting ? "Generating..." : "Generate invite"}
                <CalendarClock className="size-4" />
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      {revokeTarget ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm">
          <div className="vanium-glass w-full max-w-lg rounded-[1.5rem] p-6 shadow-[var(--glass-shadow-lg)]">
            <h2 className="text-xl font-semibold text-[var(--text-strong)]">Revoke invite?</h2>
            <p className="mt-2 text-sm text-[var(--text-subtle)]">
              This invite link will no longer grant registration access.
            </p>
            <div className="mt-4 rounded-xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-[var(--text-main)]">
              <p>Label: {revokeTarget.label || "General access"}</p>
              <p className="mt-1">Target email: {revokeTarget.target_email || "Any invited email"}</p>
            </div>
            <div className="mt-6 flex flex-wrap justify-end gap-2">
              <Button
                disabled={revokeSubmitting}
                onClick={() => setRevokeTarget(null)}
                type="button"
                variant="outline"
              >
                Cancel
              </Button>
              <Button
                disabled={revokeSubmitting}
                onClick={() => void handleRevokeInvite()}
                type="button"
                variant="destructive"
              >
                {revokeSubmitting ? "Revoking..." : "Revoke invite"}
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
