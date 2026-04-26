"use client";

import { useEffect, useMemo, useState } from "react";
import { BadgeCheck, RefreshCw, Search, ShieldCheck, XCircle } from "lucide-react";

import { PageHeader } from "@/components/layout/page-header";
import { StatCard } from "@/components/layout/stat-card";
import { EmptyState, ErrorState, TableSkeleton } from "@/components/state/feedback-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { approveEntity, getApprovals, rejectEntity } from "@/lib/api";
import {
  formatApprovalStatus,
  formatEntityType,
  formatPath,
  getApprovalBadgeClassName,
  getEntityTypeBadgeClassName,
  shortenId,
} from "@/lib/format";
import type { ApprovalStatus, EntitySummary } from "@/lib/types";

const statusOptions: Array<ApprovalStatus | "all"> = ["all", "pending", "approved", "rejected"];

export default function ApprovalsPage() {
  const { toast } = useToast();
  const [items, setItems] = useState<EntitySummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [roomId, setRoomId] = useState("");
  const [status, setStatus] = useState<ApprovalStatus | "all">("all");
  const [processingEntityId, setProcessingEntityId] = useState<string | null>(null);

  async function loadApprovals(options?: {
    q?: string;
    roomId?: string;
    status?: ApprovalStatus | "all";
  }) {
    setLoading(true);
    setError(null);

    try {
      const response = await getApprovals({
        q: options?.q ?? query,
        roomId: options?.roomId ?? roomId,
        status: options?.status ?? status,
      });
      setItems(response);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to load approvals.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadApprovals();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const counts = useMemo(
    () =>
      items.reduce(
        (accumulator, item) => {
          if (item.approval_status === "pending") accumulator.pending += 1;
          if (item.approval_status === "approved") accumulator.approved += 1;
          if (item.approval_status === "rejected") accumulator.rejected += 1;
          return accumulator;
        },
        { approved: 0, pending: 0, rejected: 0 },
      ),
    [items],
  );

  async function handleDecision(entityId: string, action: "approve" | "reject") {
    setProcessingEntityId(entityId);

    try {
      if (action === "approve") {
        await approveEntity(entityId);
      } else {
        await rejectEntity(entityId);
      }

      toast({
        description:
          action === "approve"
            ? "The entity was approved through the live approval route."
            : "The entity was rejected through the live approval route.",
        title: action === "approve" ? "Entity approved" : "Entity rejected",
        tone: "success",
      });
      await loadApprovals();
    } catch (cause) {
      toast({
        description: cause instanceof Error ? cause.message : "Unable to update the approval state.",
        title: "Approval action failed",
        tone: "error",
      });
    } finally {
      setProcessingEntityId(null);
    }
  }

  return (
    <>
      <PageHeader
        actions={
          <Button onClick={() => void loadApprovals()} type="button" variant="outline">
            <RefreshCw className="size-4" />
            Refresh approvals
          </Button>
        }
        badges={[
          { label: "Approval queue live", tone: "success" },
          { label: "Approve route live", tone: "default" },
          { label: "Reject route live", tone: "neutral" },
        ]}
        description="Review the live approvals queue, filter by room or status, and approve or reject entities directly from the backend response."
        meta={[
          { label: "Visible items", value: String(items.length) },
          { label: "Pending", value: String(counts.pending) },
          { label: "Filter", value: status === "all" ? "All statuses" : formatApprovalStatus(status) },
        ]}
        title="Approvals"
      />

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <StatCard
          description="Approval items currently visible in the queue."
          icon={BadgeCheck}
          label="Visible items"
          tone="orange"
          value={items.length}
        />
        <StatCard
          description="Entities currently awaiting review."
          icon={ShieldCheck}
          label="Pending"
          tone="amber"
          value={counts.pending}
        />
        <StatCard
          description="Entities already approved in the current filter."
          icon={ShieldCheck}
          label="Approved"
          tone="emerald"
          value={counts.approved}
        />
        <StatCard
          description="Entities already rejected in the current filter."
          icon={XCircle}
          label="Rejected"
          tone="sky"
          value={counts.rejected}
        />
      </div>

      <Card>
        <CardHeader className="gap-4">
          <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
            <div>
              <CardTitle>Approval queue</CardTitle>
              <CardDescription>Search by entity name, optionally scope to a room, and review live approval items.</CardDescription>
            </div>
            <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_minmax(180px,220px)_minmax(180px,220px)]">
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground" />
                <Input
                  className="pl-10"
                  onChange={(event) => setQuery(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      void loadApprovals({ q: event.currentTarget.value });
                    }
                  }}
                  placeholder="Search approvals by entity name"
                  value={query}
                />
              </div>
              <Input
                onChange={(event) => setRoomId(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    void loadApprovals({ roomId: event.currentTarget.value });
                  }
                }}
                placeholder="Optional room UUID"
                value={roomId}
              />
              <Select
                onValueChange={(value) => {
                  const nextStatus = value as ApprovalStatus | "all";
                  setStatus(nextStatus);
                  void loadApprovals({ status: nextStatus });
                }}
                value={status}
              >
                <SelectTrigger className="h-10 rounded-2xl bg-white/82">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {statusOptions.map((option) => (
                    <SelectItem key={option} value={option}>
                      {option === "all" ? "All statuses" : formatApprovalStatus(option)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <Badge className="bg-orange-100 text-orange-800">{items.length} visible</Badge>
            <Badge variant="outline">Live queue source</Badge>
            <Badge variant="outline">Approve and reject in place</Badge>
            <Badge variant="outline">Room filter optional</Badge>
          </div>

          {loading ? (
            <TableSkeleton rows={6} />
          ) : error ? (
            <ErrorState
              description={error}
              eyebrow="Approval queue"
              onAction={() => void loadApprovals()}
              title="Approvals could not be loaded"
            />
          ) : items.length === 0 ? (
            <EmptyState
              actionLabel="Refresh approvals"
              description="No approval items match the current status, room, or search filters."
              eyebrow="Approval queue"
              onAction={() => void loadApprovals()}
              title="No approvals in this view"
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Entity</TableHead>
                  <TableHead>Room and path</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Creator</TableHead>
                  <TableHead className="w-[180px]">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell className="whitespace-normal">
                      <div className="space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-semibold text-foreground">{item.name}</p>
                          <Badge className={getEntityTypeBadgeClassName(item.type)}>
                            {formatEntityType(item.type)}
                          </Badge>
                        </div>
                        <p className="text-sm text-muted-foreground">Entity ID {shortenId(item.id, 10)}</p>
                      </div>
                    </TableCell>
                    <TableCell className="whitespace-normal">
                      <div className="space-y-1">
                        <p className="font-medium text-foreground">{item.room?.name ?? "Unknown room"}</p>
                        <p className="text-sm leading-6 text-muted-foreground">{formatPath(item.path)}</p>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge className={getApprovalBadgeClassName(item.approval_status)}>
                        {formatApprovalStatus(item.approval_status)}
                      </Badge>
                    </TableCell>
                    <TableCell className="whitespace-normal">
                      <div className="space-y-1">
                        <p className="font-medium text-foreground">
                          {item.created_by_user?.name ??
                            item.created_by_user?.email ??
                            item.created_by ??
                            "Unknown"}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          {item.created_by_user?.email ?? shortenId(item.created_by, 10)}
                        </p>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-2">
                        <Button
                          disabled={item.approval_status !== "pending" || processingEntityId === item.id}
                          onClick={() => void handleDecision(item.id, "approve")}
                          size="sm"
                          type="button"
                        >
                          <ShieldCheck className="size-4" />
                          Approve
                        </Button>
                        <Button
                          disabled={item.approval_status !== "pending" || processingEntityId === item.id}
                          onClick={() => void handleDecision(item.id, "reject")}
                          size="sm"
                          type="button"
                          variant="outline"
                        >
                          <XCircle className="size-4" />
                          Reject
                        </Button>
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
