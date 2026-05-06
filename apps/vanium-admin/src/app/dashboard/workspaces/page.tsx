"use client";

import { Search } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";

import { PageHeader } from "@/components/layout/page-header";
import { SectionCard } from "@/components/layout/section-card";
import { EmptyState, ErrorState, TableSkeleton } from "@/components/state/feedback-state";
import { AdminDataTable, AdminTableCell, AdminTableHead, AdminTableRow } from "@/components/tables/admin-data-table";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { clearAuthToken, getLoginRedirectForAuthStatus } from "@/lib/auth";
import { formatDateTime } from "@/lib/format";
import type { WorkspaceListItem } from "@/lib/types";
import { getFriendlyAuthError, isAuthApiError, listWorkspaces } from "@/services/api-client";

export default function WorkspacesPage() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [workspaces, setWorkspaces] = useState<WorkspaceListItem[]>([]);
  const [dataNotice, setDataNotice] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);

  useEffect(() => {
    let mounted = true;

    async function loadWorkspaces() {
      setLoading(true);
      setLoadError(null);
      try {
        const response = await listWorkspaces({ q: query });

        if (!mounted) {
          return;
        }

        if (!response) {
          setWorkspaces([]);
          setDataNotice("Data is not available.");
        } else {
          setWorkspaces(response);
          setDataNotice(null);
        }
      } catch (cause) {
        if (!mounted) {
          return;
        }
        if (isAuthApiError(cause)) {
          clearAuthToken();
          router.replace(getLoginRedirectForAuthStatus(cause.status));
          return;
        }
        setLoadError(getFriendlyAuthError(cause));
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    }

    void loadWorkspaces();
    return () => {
      mounted = false;
    };
  }, [query, reloadNonce, router]);

  const filtered = useMemo(() => {
    const lowered = query.trim().toLowerCase();
    if (!lowered) {
      return workspaces;
    }

    return workspaces.filter((workspace) => {
      return workspace.name.toLowerCase().includes(lowered) || `${workspace.owner_name ?? ""}`.toLowerCase().includes(lowered);
    });
  }, [query, workspaces]);

  if (!loading && loadError) {
    return (
      <ErrorState
        actionLabel="Try again"
        description={loadError}
        onAction={() => setReloadNonce((value) => value + 1)}
        title="Unable to load workspaces"
      />
    );
  }

  return (
    <>
      <PageHeader
        badges={[
          { label: "Workspace visibility", tone: "success" },
          { label: `${filtered.length} workspaces`, tone: "neutral" },
        ]}
        description="Review workspace ownership, member counts, item counts, and current status."
        meta={[
          { label: "Total", value: String(filtered.length) },
          { label: "Active", value: String(filtered.filter((workspace) => `${workspace.status ?? ""}`.toLowerCase() === "active").length) },
          { label: "Review needed", value: String(filtered.filter((workspace) => `${workspace.status ?? ""}`.toLowerCase() === "review needed").length) },
        ]}
        title="Workspaces"
      />

      <SectionCard description="Search by workspace or owner." title="Workspace list">
        <div className="space-y-4">
          {dataNotice ? (
            <div className="rounded-xl border border-amber-400/24 bg-amber-500/12 px-4 py-3 text-sm text-amber-900 dark:text-amber-100">
              {dataNotice}
            </div>
          ) : null}

          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[var(--text-soft)]" />
            <Input
              className="h-10 rounded-lg bg-black/25 pl-10"
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search by workspace name or owner"
              value={query}
            />
          </div>

          {loading ? (
            <TableSkeleton rows={8} />
          ) : filtered.length === 0 ? (
            <EmptyState
              description="No workspaces are available yet."
              title="No workspaces found"
            />
          ) : (
            <AdminDataTable caption={`Showing ${filtered.length} workspaces`}>
              <thead>
                <tr>
                  <AdminTableHead>Workspace</AdminTableHead>
                  <AdminTableHead>Owner</AdminTableHead>
                  <AdminTableHead>Members</AdminTableHead>
                  <AdminTableHead>Items</AdminTableHead>
                  <AdminTableHead>Status</AdminTableHead>
                  <AdminTableHead>Created</AdminTableHead>
                </tr>
              </thead>
              <tbody>
                {filtered.map((workspace) => (
                  <AdminTableRow key={workspace.id}>
                    <AdminTableCell className="font-medium">{workspace.name}</AdminTableCell>
                    <AdminTableCell>{workspace.owner_name ?? "Not available"}</AdminTableCell>
                    <AdminTableCell>{workspace.member_count ?? 0}</AdminTableCell>
                    <AdminTableCell>{workspace.item_count ?? 0}</AdminTableCell>
                    <AdminTableCell>
                      <Badge tone={`${workspace.status ?? ""}`.toLowerCase() === "active" ? "success" : "warning"}>
                        {workspace.status ?? "active"}
                      </Badge>
                    </AdminTableCell>
                    <AdminTableCell>{formatDateTime(workspace.created_at)}</AdminTableCell>
                  </AdminTableRow>
                ))}
              </tbody>
            </AdminDataTable>
          )}
        </div>
      </SectionCard>
    </>
  );
}
