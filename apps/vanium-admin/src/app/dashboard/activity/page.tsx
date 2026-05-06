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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { formatDateTime, formatRelativeTime } from "@/lib/format";
import type { ActivityListItem } from "@/lib/types";
import { getFriendlyAuthError, isAuthApiError, listActivity } from "@/services/api-client";

const FILTER_OPTIONS = ["all", "today", "this-week"] as const;
type FilterValue = (typeof FILTER_OPTIONS)[number];
type EventTone = "success" | "warning" | "danger" | "info" | "neutral";

function withinFilter(item: ActivityListItem, filter: FilterValue) {
  if (filter === "all") {
    return true;
  }

  const value = item.created_at ? new Date(item.created_at).getTime() : 0;
  if (!value) {
    return false;
  }

  const now = Date.now();
  const diffMs = now - value;

  if (filter === "today") {
    return diffMs <= 86_400_000;
  }

  return diffMs <= 7 * 86_400_000;
}

export default function ActivityPage() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<FilterValue>("all");
  const [activity, setActivity] = useState<ActivityListItem[]>([]);
  const [dataNotice, setDataNotice] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);

  useEffect(() => {
    let mounted = true;

    async function loadActivity() {
      setLoading(true);
      setLoadError(null);
      try {
        const response = await listActivity();

        if (!mounted) {
          return;
        }

        if (!response) {
          setActivity([]);
          setDataNotice("Data is not available.");
        } else {
          setActivity(response);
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

    void loadActivity();
    return () => {
      mounted = false;
    };
  }, [reloadNonce, router]);

  const filtered = useMemo(() => {
    const lowered = query.trim().toLowerCase();

    return activity.filter((item) => {
      const textMatch =
        !lowered ||
        item.label.toLowerCase().includes(lowered) ||
        `${item.action ?? ""}`.toLowerCase().includes(lowered) ||
        `${item.description ?? ""}`.toLowerCase().includes(lowered) ||
        `${item.actor_name ?? ""}`.toLowerCase().includes(lowered) ||
        `${item.actor_email ?? ""}`.toLowerCase().includes(lowered) ||
        `${item.target_type ?? ""}`.toLowerCase().includes(lowered);

      return textMatch && withinFilter(item, filter);
    });
  }, [activity, filter, query]);

  if (!loading && loadError) {
    return (
      <ErrorState
        actionLabel="Try again"
        description={loadError}
        onAction={() => setReloadNonce((value) => value + 1)}
        title="Unable to load activity"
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
          { label: "Operational activity", tone: "success" },
          { label: `${filtered.length} records`, tone: "neutral" },
        ]}
        description="Search recent activity records and keep team operations traceable."
        meta={[
          { label: "Showing", value: String(filtered.length) },
          { label: "Filter", value: filter === "all" ? "All" : filter === "today" ? "Today" : "This week" },
          { label: "Source", value: dataNotice ? "Unavailable" : "Live data" },
        ]}
        title="Activity"
      />

      <SectionCard description="Filter by keyword and time range." title="Activity records">
        <div className="space-y-4">
          {dataNotice ? (
            <div className="rounded-xl border border-amber-400/24 bg-amber-500/12 px-4 py-3 text-sm text-amber-900 dark:text-amber-100">
              {dataNotice}
            </div>
          ) : null}

          <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[var(--text-soft)]" />
              <Input
                className="h-10 rounded-lg bg-black/25 pl-10"
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search activity"
                value={query}
              />
            </div>
            <Select onValueChange={(value) => setFilter(value as FilterValue)} value={filter}>
              <SelectTrigger className="h-10 min-w-[170px] rounded-lg bg-black/25">
                <SelectValue placeholder="Filter range" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All time</SelectItem>
                <SelectItem value="today">Today</SelectItem>
                <SelectItem value="this-week">This week</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {loading ? (
            <TableSkeleton rows={8} />
          ) : filtered.length === 0 ? (
            <EmptyState description="No recent actions." title="No activity yet" />
          ) : (
            <AdminDataTable caption={`Showing ${filtered.length} activity records`}>
              <thead>
                <tr>
                  <AdminTableHead>Activity</AdminTableHead>
                  <AdminTableHead>Actor</AdminTableHead>
                  <AdminTableHead>Description</AdminTableHead>
                  <AdminTableHead>Result</AdminTableHead>
                  <AdminTableHead>When</AdminTableHead>
                </tr>
              </thead>
              <tbody>
                {filtered.map((item) => (
                  <AdminTableRow key={item.id}>
                    <AdminTableCell className="font-medium">
                      <div className="space-y-1">
                        <p>{item.label}</p>
                        <p className="text-xs text-[var(--text-soft)]">{item.action.replaceAll("_", " ")}</p>
                      </div>
                    </AdminTableCell>
                    <AdminTableCell>
                      <div className="space-y-1">
                        <p>{item.actor_name ?? "Unknown user"}</p>
                        {item.actor_email ? <p className="text-xs text-[var(--text-soft)]">{item.actor_email}</p> : null}
                      </div>
                    </AdminTableCell>
                    <AdminTableCell>{item.description ?? "No additional details"}</AdminTableCell>
                    <AdminTableCell>
                      <Badge tone={resolveTone(item.tone, item.result)} variant="outline">
                        {resolveResultLabel(item.result)}
                      </Badge>
                    </AdminTableCell>
                    <AdminTableCell>
                      <div className="space-y-1">
                        <Badge variant="outline">{formatRelativeTime(item.created_at)}</Badge>
                        <p className="text-xs text-[var(--text-soft)]">{formatDateTime(item.created_at)}</p>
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
