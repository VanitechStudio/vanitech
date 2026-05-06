"use client";

import { Boxes, Clock3, RefreshCw, ScrollText, Search, UsersRound } from "lucide-react";
import { useEffect, useState } from "react";

import { PageHeader } from "@/components/layout/page-header";
import { StatCard } from "@/components/layout/stat-card";
import { EmptyState, ErrorState, TableSkeleton } from "@/components/state/feedback-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { getAuditLogs } from "@/lib/api";
import {
  formatAuditAction,
  formatDateTime,
  formatRelativeTime,
  getAuditActionClassName,
  shortenId,
} from "@/lib/format";
import type { AuditLog } from "@/lib/types";

function countRecentEvents(logs: AuditLog[]) {
  const dayAgo = Date.now() - 24 * 60 * 60 * 1000;
  return logs.filter((log) => new Date(log.timestamp).getTime() >= dayAgo).length;
}

export default function AuditPage() {
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");

  async function loadAuditLogs() {
    setLoading(true);
    setError(null);

    try {
      const response = await getAuditLogs();
      setAuditLogs(response);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to load audit logs.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadAuditLogs();
  }, []);

  const filteredLogs = auditLogs.filter((log) => {
    const haystack = `${log.action} ${log.entity_name ?? ""} ${log.entity_id ?? ""} ${log.user_id} ${log.timestamp}`.toLowerCase();
    return haystack.includes(query.toLowerCase());
  });

  return (
    <>
      <PageHeader
        actions={
          <Button onClick={() => void loadAuditLogs()} type="button" variant="outline">
            <RefreshCw className="size-4" />
            Refresh audit
          </Button>
        }
        badges={[
          { label: "Audit route live", tone: "success" },
          { label: "Searchable event stream", tone: "default" },
          { label: "Entity names optional", tone: "warning" },
        ]}
        description="Audit events are connected to the real `/api/v1/audit` route and surfaced with PECS-specific action badges."
        meta={[
          { label: "Visible events", value: String(filteredLogs.length) },
          { label: "Source", value: "/api/v1/audit" },
          { label: "Ordering", value: "Latest first" },
        ]}
        title="Audit Logs"
      />

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <StatCard
          description="Total audit records returned by the backend."
          icon={ScrollText}
          label="Total events"
          tone="orange"
          value={auditLogs.length}
        />
        <StatCard
          description="Recent activity observed in the last 24 hours."
          icon={Clock3}
          label="Events in 24h"
          tone="sky"
          value={countRecentEvents(auditLogs)}
        />
        <StatCard
          description="Distinct actors visible in the current log stream."
          icon={UsersRound}
          label="Unique actors"
          tone="amber"
          value={new Set(auditLogs.map((log) => log.user_id)).size}
        />
        <StatCard
          description="Distinct entity IDs present in the audit stream."
          icon={Boxes}
          label="Unique entities"
          tone="slate"
          value={new Set(auditLogs.map((log) => log.entity_id).filter(Boolean)).size}
        />
      </div>

      <Card>
        <CardHeader className="gap-4">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <CardTitle>Event stream</CardTitle>
              <CardDescription>Search by action, entity, user, or timestamp.</CardDescription>
            </div>
            <div className="relative w-full max-w-md">
              <Search className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground" />
              <Input
                className="pl-10"
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search the audit stream"
                value={query}
              />
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <Badge className="bg-orange-100 text-orange-800">{filteredLogs.length} visible</Badge>
            <Badge variant="outline">Ordered by latest timestamp</Badge>
            <Badge variant="outline">Entity name optional</Badge>
          </div>

          {loading ? (
            <TableSkeleton rows={6} />
          ) : error ? (
            <ErrorState
              description={error}
              eyebrow="Audit visibility"
              onAction={() => void loadAuditLogs()}
              title="Audit logs could not be loaded"
            />
          ) : filteredLogs.length === 0 ? (
            <EmptyState
              description="Audit logs are currently empty or your search narrowed the list too far."
              eyebrow="Audit visibility"
              title="No audit events in this view"
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Action</TableHead>
                  <TableHead>Entity</TableHead>
                  <TableHead>Actor</TableHead>
                  <TableHead>Timestamp</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredLogs.map((log) => (
                  <TableRow key={log.id}>
                    <TableCell>
                      <Badge className={getAuditActionClassName(log.action)}>
                        {formatAuditAction(log.action)}
                      </Badge>
                    </TableCell>
                    <TableCell className="whitespace-normal">
                      <div className="space-y-1">
                        <p className="font-semibold text-foreground">{log.entity_name ?? "Unknown entity"}</p>
                        <p className="text-sm text-muted-foreground">
                          Entity ID {shortenId(log.entity_id, 10)}
                        </p>
                      </div>
                    </TableCell>
                    <TableCell className="whitespace-normal">
                      <div className="space-y-1">
                        <p className="font-medium text-foreground">{log.user_id}</p>
                        <p className="text-sm text-muted-foreground">Event ID {shortenId(log.id, 10)}</p>
                      </div>
                    </TableCell>
                    <TableCell className="whitespace-normal">
                      <div className="space-y-1">
                        <p className="font-medium text-foreground">{formatDateTime(log.timestamp)}</p>
                        <p className="text-sm text-muted-foreground">{formatRelativeTime(log.timestamp)}</p>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </>
  );
}
