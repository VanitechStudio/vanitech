"use client";

import { useEffect, useMemo, useState } from "react";
import { Copy, RefreshCw, RotateCcw, Search, ShieldAlert, Trash2 } from "lucide-react";

import { PageHeader } from "@/components/layout/page-header";
import { StatCard } from "@/components/layout/stat-card";
import { EmptyState, ErrorState, TableSkeleton } from "@/components/state/feedback-state";
import { ActionMenu } from "@/components/ui/action-menu";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { forceDeleteEntity, getTrash, restoreEntity } from "@/lib/api";
import {
  formatApprovalStatus,
  formatDateTime,
  formatEntityType,
  formatPath,
  getApprovalBadgeClassName,
  getEntityTypeBadgeClassName,
  shortenId,
} from "@/lib/format";
import type { EntitySummary } from "@/lib/types";

export default function TrashPage() {
  const { toast } = useToast();
  const [items, setItems] = useState<EntitySummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [updatingEntityId, setUpdatingEntityId] = useState<string | null>(null);

  async function loadTrash(overrides?: { q?: string }) {
    setLoading(true);
    setError(null);

    try {
      const nextQuery = overrides?.q ?? query;
      const trashResponse = await getTrash({
        q: nextQuery,
      });

      setItems(trashResponse);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to load trash.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadTrash();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const totals = useMemo(() => {
    return items.reduce(
      (accumulator, item) => {
        if (item.type === "folder") accumulator.folders += 1;
        if (item.type === "file") accumulator.files += 1;
        accumulator.contexts.add(item.room?.name ?? "Global");
        return accumulator;
      },
      { contexts: new Set<string>(), files: 0, folders: 0 },
    );
  }, [items]);

  async function handleRestore(entityId: string) {
    setUpdatingEntityId(entityId);

    try {
      await restoreEntity(entityId);
      toast({
        description: "The entity was restored from trash and is visible in storage again.",
        title: "Entity restored",
        tone: "success",
      });
      await loadTrash();
    } catch (cause) {
      toast({
        description: cause instanceof Error ? cause.message : "Unable to restore the selected entity.",
        title: "Restore failed",
        tone: "error",
      });
    } finally {
      setUpdatingEntityId(null);
    }
  }

  async function handlePermanentDelete(entityId: string, entityName: string) {
    const confirmed = window.confirm(
      `Permanently delete "${entityName}"? This action cannot be undone.`,
    );

    if (!confirmed) {
      return;
    }

    setUpdatingEntityId(entityId);

    try {
      await forceDeleteEntity(entityId);
      toast({
        description: `${entityName} was permanently removed from PECS storage.`,
        title: "Entity deleted permanently",
        tone: "success",
      });
      await loadTrash();
    } catch (cause) {
      toast({
        description:
          cause instanceof Error
            ? cause.message
            : "Unable to permanently delete the selected entity.",
        title: "Permanent delete failed",
        tone: "error",
      });
    } finally {
      setUpdatingEntityId(null);
    }
  }

  return (
    <>
      <PageHeader
        actions={
          <Button onClick={() => void loadTrash()} type="button" variant="outline">
            <RefreshCw className="size-4" />
            Refresh trash
          </Button>
        }
        badges={[
          { label: "Trash route live", tone: "success" },
          { label: "Restore connected", tone: "default" },
          { label: "Permanent delete protected", tone: "warning" },
        ]}
        description="Review recoverable PECS entities through the live trash route with room context, breadcrumb visibility, restore actions, and guarded permanent deletion."
        meta={[
          { label: "Visible items", value: String(items.length) },
          { label: "Files", value: String(totals.files) },
          { label: "Contexts", value: String(totals.contexts.size) },
        ]}
        title="Trash"
      />

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <StatCard
          description="Recoverable entities currently returned by the live trash route."
          icon={Trash2}
          label="Trash items"
          tone="orange"
          value={items.length}
        />
        <StatCard
          description="Files currently resting in the trash."
          icon={ShieldAlert}
          label="Files"
          tone="sky"
          value={totals.files}
        />
        <StatCard
          description="Folders currently resting in the trash."
          icon={Trash2}
          label="Folders"
          tone="amber"
          value={totals.folders}
        />
        <StatCard
          description="Distinct room or global contexts represented in this view."
          icon={ShieldAlert}
          label="Contexts"
          tone="slate"
          value={totals.contexts.size}
        />
      </div>

      <Card>
        <CardHeader className="gap-4">
          <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
            <div>
              <CardTitle>Trash recovery queue</CardTitle>
              <CardDescription>
                Search by entity name, then restore or permanently delete items from the live trash surface.
              </CardDescription>
            </div>
            <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_auto]">
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground" />
                <Input
                  className="pl-10"
                  onChange={(event) => setQuery(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      void loadTrash({ q: event.currentTarget.value });
                    }
                  }}
                  placeholder="Search trash by entity name"
                  value={query}
                />
              </div>
              <div className="flex items-center">
                <Badge variant="outline">Room context comes from each entity row</Badge>
              </div>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <Badge className="bg-orange-100 text-orange-800">{items.length} items</Badge>
            <Badge variant="outline">Breadcrumb context visible</Badge>
            <Badge variant="outline">Restore enabled</Badge>
            <Badge variant="outline">Permanent delete requires confirmation</Badge>
          </div>

          {loading ? (
            <TableSkeleton rows={6} />
          ) : error ? (
            <ErrorState
              description={error}
              eyebrow="Trash queue"
              onAction={() => void loadTrash()}
              title="Trash could not be loaded"
            />
          ) : items.length === 0 ? (
            <EmptyState
              actionLabel="Refresh trash"
              description="This trash view is currently empty for the selected search input."
              eyebrow="Trash queue"
              onAction={() => void loadTrash()}
              title="No trashed entities found"
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Entity</TableHead>
                  <TableHead>Room and path</TableHead>
                  <TableHead>Deleted at</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="w-[120px]">Restore</TableHead>
                  <TableHead className="w-16 text-right">Menu</TableHead>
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
                        <p className="text-sm text-muted-foreground">
                          Entity ID {shortenId(item.id, 10)}
                        </p>
                      </div>
                    </TableCell>
                    <TableCell className="whitespace-normal">
                      <div className="space-y-1">
                        <p className="font-medium text-foreground">{item.room?.name ?? "Global storage"}</p>
                        <p className="text-sm leading-6 text-muted-foreground">{formatPath(item.path)}</p>
                      </div>
                    </TableCell>
                    <TableCell>
                      <p className="text-sm font-medium text-foreground">{formatDateTime(item.deleted_at)}</p>
                    </TableCell>
                    <TableCell className="whitespace-normal">
                      <div className="flex flex-wrap gap-2">
                        <Badge className={getApprovalBadgeClassName(item.approval_status)}>
                          {formatApprovalStatus(item.approval_status)}
                        </Badge>
                        <Badge variant="outline">{item.child_count} children</Badge>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Button
                        disabled={updatingEntityId === item.id}
                        onClick={() => void handleRestore(item.id)}
                        size="sm"
                        type="button"
                        variant="outline"
                      >
                        <RotateCcw className="size-4" />
                        Restore
                      </Button>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end">
                        <ActionMenu
                          label="Trash item"
                          items={[
                            {
                              icon: Copy,
                              label: "Copy entity ID",
                              onSelect: async () => {
                                await navigator.clipboard.writeText(item.id);
                                toast({
                                  description: `${item.id} copied to clipboard.`,
                                  title: "Entity ID copied",
                                  tone: "success",
                                });
                              },
                            },
                            {
                              destructive: true,
                              disabled: updatingEntityId === item.id,
                              icon: Trash2,
                              label: "Delete permanently",
                              onSelect: () => void handlePermanentDelete(item.id, item.name),
                            },
                          ]}
                        />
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
