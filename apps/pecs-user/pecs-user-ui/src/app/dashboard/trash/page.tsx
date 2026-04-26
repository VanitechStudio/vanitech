"use client";

import { useEffect, useMemo, useState } from "react";
import type { LucideIcon } from "lucide-react";
import { RefreshCw, RotateCcw, Search, ShieldCheck, Trash2 } from "lucide-react";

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
  formatDateTime,
  formatEntityType,
  formatPath,
  formatRelativeTime,
  getEntityTypeBadgeClassName,
} from "@/lib/format";
import type { EntitySummary } from "@/lib/types";
import { cn } from "@/lib/utils";

interface TrashSignalProps {
  description: string;
  icon: LucideIcon;
  label: string;
  tone?: "orange" | "sky" | "emerald" | "slate";
  value: string | number;
}

const signalToneClassName: Record<NonNullable<TrashSignalProps["tone"]>, string> = {
  emerald: "border-emerald-400/20 bg-emerald-500/14 text-emerald-100",
  orange: "border-orange-400/20 bg-orange-500/14 text-orange-100",
  sky: "border-sky-400/20 bg-sky-500/14 text-sky-100",
  slate: "border-slate-400/20 bg-slate-500/14 text-slate-100",
};

const signalGlowClassName: Record<NonNullable<TrashSignalProps["tone"]>, string> = {
  emerald: "bg-emerald-400/12",
  orange: "bg-orange-400/14",
  sky: "bg-sky-400/12",
  slate: "bg-slate-300/10",
};

function TrashSignal({ description, icon: Icon, label, tone = "orange", value }: TrashSignalProps) {
  return (
    <div className="relative overflow-hidden rounded-[1.45rem] border border-white/8 bg-black/20 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]">
      <div className={cn("absolute top-0 right-0 h-20 w-20 rounded-full blur-3xl", signalGlowClassName[tone])} />
      <div className="relative flex items-start justify-between gap-4">
        <div>
          <p className="text-[0.68rem] font-semibold uppercase tracking-[0.22em] text-muted-foreground">{label}</p>
          <p className="mt-3 text-lg font-semibold text-white">{value}</p>
          <p className="mt-2 max-w-[24ch] text-sm leading-6 text-slate-300">{description}</p>
        </div>
        <div className={cn("rounded-[1.15rem] border p-2.5", signalToneClassName[tone])}>
          <Icon className="size-4" />
        </div>
      </div>
    </div>
  );
}

export default function TrashPage() {
  const { toast } = useToast();

  const [error, setError] = useState<string | null>(null);
  const [items, setItems] = useState<EntitySummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [workingEntityId, setWorkingEntityId] = useState<string | null>(null);

  async function loadTrash(nextQuery = query) {
    setLoading(true);
    setError(null);

    try {
      setItems(await getTrash({ q: nextQuery || undefined }));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to load Trash right now.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadTrash();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const totals = useMemo(
    () =>
      items.reduce(
        (accumulator, item) => {
          if (item.type === "folder") {
            accumulator.folders += 1;
          } else {
            accumulator.files += 1;
          }

          return accumulator;
        },
        { files: 0, folders: 0 },
      ),
    [items],
  );

  const roomLinkedCount = items.filter((item) => item.room !== null).length;
  const latestDeleted = items.find((item) => item.deleted_at) ?? null;

  async function handleRestore(entity: EntitySummary) {
    setWorkingEntityId(entity.id);

    try {
      await restoreEntity(entity.id);
      toast({
        description: `${entity.name} is back in your workspace.`,
        title: "Item restored",
        tone: "success",
      });
      await loadTrash();
    } catch (cause) {
      toast({
        description: cause instanceof Error ? cause.message : "Unable to restore that item.",
        title: "Restore failed",
        tone: "error",
      });
    } finally {
      setWorkingEntityId(null);
    }
  }

  async function handlePermanentDelete(entity: EntitySummary) {
    if (!window.confirm(`Permanently delete "${entity.name}"? This cannot be undone.`)) {
      return;
    }

    setWorkingEntityId(entity.id);

    try {
      await forceDeleteEntity(entity.id);
      toast({
        description: `${entity.name} was permanently removed.`,
        title: "Item deleted permanently",
        tone: "success",
      });
      await loadTrash();
    } catch (cause) {
      toast({
        description: cause instanceof Error ? cause.message : "Unable to permanently delete that item.",
        title: "Permanent delete failed",
        tone: "error",
      });
    } finally {
      setWorkingEntityId(null);
    }
  }

  return (
    <>
      <PageHeader
        actions={
          <Button className="h-11 rounded-[1.15rem] px-5" onClick={() => void loadTrash()} type="button" variant="outline">
            <RefreshCw className="size-4" />
            Refresh trash
          </Button>
        }
        badges={[
          { label: "Recovery queue", tone: "success" },
          { label: "Restore items", tone: "default" },
          { label: "Permanent delete", tone: "warning" },
        ]}
        description="Restore items when needed, or permanently remove them once you are sure."
        meta={[
          { label: "Trash items", value: String(items.length) },
          { label: "Folders", value: String(totals.folders) },
          { label: "Files", value: String(totals.files) },
        ]}
        title="Trash"
      />

      <section className="relative overflow-hidden rounded-[2.1rem] border border-white/8 bg-[linear-gradient(145deg,rgba(11,22,39,0.95),rgba(9,17,30,0.9))] p-6 shadow-[0_30px_95px_-60px_rgba(8,15,30,0.95)] sm:p-8">
        <div className="absolute top-0 right-0 h-48 w-48 rounded-full bg-orange-500/16 blur-3xl" />
        <div className="absolute bottom-0 left-8 h-36 w-36 rounded-full bg-sky-500/10 blur-3xl" />
        <div className="relative grid gap-8 xl:grid-cols-[1.08fr_0.92fr] xl:items-start">
          <div className="space-y-6">
            <div className="space-y-3">
              <p className="text-[0.72rem] font-semibold uppercase tracking-[0.24em] text-orange-300/85">Recovery space</p>
              <div>
                <h2 className="text-[1.9rem] font-semibold tracking-tight text-white">
                  {latestDeleted?.name ?? "Nothing is lost until you choose to remove it forever"}
                </h2>
                <p className="mt-3 max-w-2xl text-sm leading-7 text-slate-300">
                  {latestDeleted
                    ? `${latestDeleted.name} was deleted ${formatRelativeTime(latestDeleted.deleted_at)}. You can restore it now, or permanently remove it only when you are sure.`
                    : "Trash is currently clear. When items are deleted from storage or rooms, they land here first so recovery stays simple and safe."}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {latestDeleted ? (
                <>
                  <Badge variant="outline">{formatDateTime(latestDeleted.deleted_at)}</Badge>
                  <Badge variant="outline">{latestDeleted.room ? "Room-linked item" : "Personal storage item"}</Badge>
                  <Badge variant="outline">{formatEntityType(latestDeleted.type)}</Badge>
                </>
              ) : (
                <>
                  <Badge variant="outline">Recovery queue is clear</Badge>
                  <Badge variant="outline">Future deletes will land here first</Badge>
                </>
              )}
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <TrashSignal
                description="Everything currently recoverable from Trash."
                icon={Trash2}
                label="Recoverable items"
                tone="orange"
                value={items.length}
              />
              <TrashSignal
                description="Items tied to room context through their breadcrumb path."
                icon={RotateCcw}
                label="Room-linked"
                tone="sky"
                value={roomLinkedCount}
              />
              <TrashSignal
                description="Folders currently waiting in Trash."
                icon={ShieldCheck}
                label="Folders"
                tone="emerald"
                value={totals.folders}
              />
              <TrashSignal
                description="Files currently waiting in Trash."
                icon={Trash2}
                label="Files"
                tone="slate"
                value={totals.files}
              />
            </div>
          </div>

          <div className="rounded-[1.95rem] border border-white/10 bg-[linear-gradient(180deg,rgba(255,255,255,0.07),rgba(255,255,255,0.03))] p-6 shadow-[0_24px_70px_-50px_rgba(8,15,30,0.95)]">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-[0.72rem] font-semibold uppercase tracking-[0.22em] text-orange-300/85">Recovery rules</p>
                <h3 className="mt-2 text-xl font-semibold text-white">A safe stop before permanent removal</h3>
              </div>
              <Badge variant="outline">Safe by default</Badge>
            </div>
            <p className="mt-3 text-sm leading-7 text-slate-300">
              Trash gives you a clear recovery step before anything is removed forever.
            </p>

            <div className="mt-5 space-y-3">
              <div className="rounded-[1.35rem] border border-white/8 bg-black/20 px-4 py-4">
                <p className="font-semibold text-white">Restore</p>
                <p className="mt-2 text-sm leading-6 text-slate-300">
                  Brings the item back into its workspace path.
                </p>
              </div>
              <div className="rounded-[1.35rem] border border-white/8 bg-black/20 px-4 py-4">
                <p className="font-semibold text-white">Delete permanently</p>
                <p className="mt-2 text-sm leading-6 text-slate-300">
                  Requires confirmation first, then removes the item permanently.
                </p>
              </div>
              <div className="rounded-[1.35rem] border border-white/8 bg-black/20 px-4 py-4">
                <p className="font-semibold text-white">Search the queue</p>
                <p className="mt-2 text-sm leading-6 text-slate-300">
                  Filter the recovery view before making a decision when many deleted items are present.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <StatCard
          description="Everything currently recoverable from Trash."
          icon={Trash2}
          label="Items"
          tone="orange"
          value={items.length}
        />
        <StatCard
          description="Folders currently waiting in Trash."
          icon={Trash2}
          label="Folders"
          tone="amber"
          value={totals.folders}
        />
        <StatCard
          description="Files currently waiting in Trash."
          icon={Trash2}
          label="Files"
          tone="sky"
          value={totals.files}
        />
        <StatCard
          description="Items with room context included in their breadcrumb path."
          icon={RotateCcw}
          label="Room-linked"
          tone="emerald"
          value={roomLinkedCount}
        />
      </div>

      <Card className="bg-[linear-gradient(180deg,rgba(255,255,255,0.07),rgba(255,255,255,0.03))]">
        <CardHeader className="gap-4">
          <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
            <div>
              <p className="text-[0.72rem] font-semibold uppercase tracking-[0.22em] text-orange-300/85">Recovery queue</p>
              <CardTitle className="mt-2 text-[1.35rem] text-white">Restore or remove with confidence</CardTitle>
              <CardDescription className="mt-2">
                Search Trash, then restore or permanently delete with clear confirmation.
              </CardDescription>
            </div>
            <div className="relative w-full max-w-sm">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                className="h-11 rounded-[1.15rem] bg-black/25 pl-10"
                onChange={(event) => setQuery(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    void loadTrash(event.currentTarget.value);
                  }
                }}
                placeholder="Search Trash"
                value={query}
              />
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {loading ? (
            <TableSkeleton rows={6} />
          ) : error ? (
            <ErrorState
              description={error}
              eyebrow="Trash"
              onAction={() => void loadTrash()}
              title="Trash could not be loaded"
            />
          ) : items.length === 0 ? (
            <EmptyState
              description="Your Trash is clear right now."
              eyebrow="Trash"
              title="No deleted items"
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Item</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Path</TableHead>
                  <TableHead>Deleted at</TableHead>
                  <TableHead className="w-16 text-right">Menu</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell className="whitespace-normal">
                      <div className="space-y-2">
                        <p className="font-semibold text-white">{item.name}</p>
                        <p className="text-sm text-slate-300">
                          {item.room ? `Previously lived in ${item.room.name}.` : "Previously lived in personal storage."}
                        </p>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge className={getEntityTypeBadgeClassName(item.type)}>
                        {formatEntityType(item.type)}
                      </Badge>
                    </TableCell>
                    <TableCell className="max-w-sm whitespace-normal text-sm text-slate-300">
                      {item.path.length > 0 ? formatPath(item.path) : "Original path not available"}
                    </TableCell>
                    <TableCell className="whitespace-normal text-sm text-slate-300">
                      {formatDateTime(item.deleted_at)}
                    </TableCell>
                    <TableCell className="text-right">
                      <ActionMenu
                        items={[
                          {
                            disabled: workingEntityId === item.id,
                            icon: RotateCcw,
                            label: workingEntityId === item.id ? "Restoring..." : "Restore",
                            onSelect: () => void handleRestore(item),
                          },
                          {
                            destructive: true,
                            disabled: workingEntityId === item.id,
                            icon: Trash2,
                            label: workingEntityId === item.id ? "Deleting..." : "Delete permanently",
                            onSelect: () => void handlePermanentDelete(item),
                          },
                        ]}
                      />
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
