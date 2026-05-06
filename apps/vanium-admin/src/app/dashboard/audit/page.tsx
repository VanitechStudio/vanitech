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
import { formatDateTime, formatRelativeTime } from "@/lib/format";
import type { AuditLogItem } from "@/lib/types";
import { getFriendlyAuthError, isAuthApiError, listAuditLogs } from "@/services/api-client";
type EventTone = "success" | "warning" | "danger" | "info" | "neutral";

export default function AuditPage() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [logs, setLogs] = useState<AuditLogItem[]>([]);
  const [dataNotice, setDataNotice] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);

  useEffect(() => {
    let mounted = true;

    async function loadLogs() {
      setLoading(true);
      setLoadError(null);
      try {
        const response = await listAuditLogs({ q: query });

        if (!mounted) {
          return;
        }

        if (!response) {
          setLogs([]);
          setDataNotice("Data is not available.");
        } else {
          setLogs(response);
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

    void loadLogs();
    return () => {
      mounted = false;
    };
  }, [query, reloadNonce, router]);

  const filtered = useMemo(() => {
    const lowered = query.trim().toLowerCase();

    if (!lowered) {
      return logs;
    }

    return logs.filter((log) => {
      return (
        log.action.toLowerCase().includes(lowered) ||
        `${log.actor_name ?? ""}`.toLowerCase().includes(lowered) ||
        `${log.target ?? ""}`.toLowerCase().includes(lowered)
      );
    });
  }, [logs, query]);

  if (!loading && loadError) {
    return (
      <ErrorState
        actionLabel="Try again"
        description={loadError}
        onAction={() => setReloadNonce((value) => value + 1)}
        title="Unable to load audit logs"
      />
    );
  }

  function resolveTone(value: EventTone | undefined, result: string | null | undefined) {
    if (value) {
      return value;
    }
    const normalizedResult = (result || "").toLowerCase();
    if (normalizedResult === "success") {
      return "success" as const;
    }
    if (normalizedResult === "failed" || normalizedResult === "blocked") {
      return "danger" as const;
    }
    return "info" as const;
  }

  function resolveResultLabel(result: string | null | undefined) {
    if (!result) {
      return "Completed";
    }
    return result.replaceAll("_", " ").replace(/^\w/, (letter) => letter.toUpperCase());
  }

  return (
    <>
      <PageHeader
        badges={[
          { label: "Audit visibility", tone: "success" },
          { label: `${filtered.length} logs`, tone: "neutral" },
        ]}
        description="Search audit logs to keep operational actions traceable and reviewable."
        meta={[
          { label: "Records", value: String(filtered.length) },
          { label: "Source", value: dataNotice ? "Unavailable" : "Live data" },
          { label: "Search", value: query ? "Filtered" : "All" },
        ]}
        title="Audit Logs"
      />

      <SectionCard description="Search by action, actor, or target." title="Audit records">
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
              placeholder="Search audit logs"
              value={query}
            />
          </div>

          {loading ? (
            <TableSkeleton rows={8} />
          ) : filtered.length === 0 ? (
            <EmptyState description="No recent actions." title="No audit records yet" />
          ) : (
            <AdminDataTable caption={`Showing ${filtered.length} audit logs`}>
              <thead>
                <tr>
                  <AdminTableHead>Action</AdminTableHead>
                  <AdminTableHead>Actor</AdminTableHead>
                  <AdminTableHead>Target</AdminTableHead>
                  <AdminTableHead>Result</AdminTableHead>
                  <AdminTableHead>When</AdminTableHead>
                </tr>
              </thead>
              <tbody>
                {filtered.map((log) => (
                  <AdminTableRow key={log.id}>
                    <AdminTableCell className="font-medium">
                      <div className="space-y-1">
                        <p>{log.action.replaceAll("_", " ")}</p>
                        {log.target_type ? <p className="text-xs text-[var(--text-soft)]">{log.target_type}</p> : null}
                      </div>
                    </AdminTableCell>
                    <AdminTableCell>
                      <div className="space-y-1">
                        <p>{log.actor_name ?? "Unknown user"}</p>
                        {log.actor_email ? <p className="text-xs text-[var(--text-soft)]">{log.actor_email}</p> : null}
                      </div>
                    </AdminTableCell>
                    <AdminTableCell>{log.target ?? "Data is not available"}</AdminTableCell>
                    <AdminTableCell>
                      <Badge tone={resolveTone(log.tone, log.result)} variant="outline">
                        {resolveResultLabel(log.result)}
                      </Badge>
                    </AdminTableCell>
                    <AdminTableCell>
                      <div className="space-y-1">
                        <Badge variant="outline">{formatRelativeTime(log.created_at)}</Badge>
                        <p className="text-xs text-[var(--text-soft)]">{formatDateTime(log.created_at)}</p>
                      </div>
                    </AdminTableCell>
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
