"use client";

import { useEffect, useMemo, useState } from "react";
import { Boxes, FolderTree, HardDrive, RefreshCw, UploadCloud } from "lucide-react";

import { PageHeader } from "@/components/layout/page-header";
import { StatCard } from "@/components/layout/stat-card";
import { EmptyState, ErrorState, TableSkeleton } from "@/components/state/feedback-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { getAdminStorage, getAdminSummary, getAdminTenants } from "@/lib/api";
import { formatBytes, formatDateTime } from "@/lib/format";
import type { AdminStorageResponse, AdminSummaryResponse, TenantSummary } from "@/lib/types";

interface StorageViewState {
  storage: AdminStorageResponse | null;
  summary: AdminSummaryResponse | null;
  tenants: TenantSummary[];
}

const initialState: StorageViewState = {
  storage: null,
  summary: null,
  tenants: [],
};

function renderStorageUsage(used: number, quota: number) {
  const safeQuota = Math.max(quota, 0);
  const safeUsed = Math.max(used, 0);
  const percent = safeQuota > 0 ? Math.min(100, Math.round((safeUsed / safeQuota) * 100)) : 0;

  return (
    <div className="space-y-2">
      <div className="h-3 overflow-hidden rounded-full bg-black/8">
        <div
          className="h-full rounded-full bg-[linear-gradient(90deg,#f97316,#fb923c)]"
          style={{ width: `${percent}%` }}
        />
      </div>
      <p className="text-sm text-muted-foreground">
        {formatBytes(safeUsed)} / {formatBytes(safeQuota)}
      </p>
    </div>
  );
}

export default function StoragePage() {
  const [selectedTenantId, setSelectedTenantId] = useState<string>("all");
  const [state, setState] = useState<StorageViewState>(initialState);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function loadStorage(overrides?: { tenantId?: string }) {
    setLoading(true);
    setError(null);

    const tenantId = overrides?.tenantId ?? selectedTenantId;

    const [tenantsResult, summaryResult, storageResult] = await Promise.allSettled([
      getAdminTenants(),
      getAdminSummary({ tenantId: tenantId === "all" ? undefined : tenantId }),
      getAdminStorage({ tenantId: tenantId === "all" ? undefined : tenantId, limit: 20 }),
    ]);

    const nextState: StorageViewState = {
      storage: storageResult.status === "fulfilled" ? storageResult.value : null,
      summary: summaryResult.status === "fulfilled" ? summaryResult.value : null,
      tenants: tenantsResult.status === "fulfilled" ? tenantsResult.value : [],
    };

    const issues: string[] = [];
    for (const result of [tenantsResult, summaryResult, storageResult]) {
      if (result.status === "rejected") {
        issues.push(result.reason instanceof Error ? result.reason.message : "Failed to load storage view sources.");
      }
    }

    if (issues.length > 0) {
      setError(issues.join(" "));
    }

    setState(nextState);
    setLoading(false);
  }

  useEffect(() => {
    void loadStorage();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const noteList = useMemo(() => state.storage?.notes ?? [], [state.storage?.notes]);

  const selectedTenantName =
    selectedTenantId === "all"
      ? "Global"
      : state.tenants.find((tenant) => tenant.id === selectedTenantId)?.name ?? "Tenant";

  return (
    <>
      <PageHeader
        actions={
          <div className="flex items-center gap-2">
            <Select
              onValueChange={(value) => {
                setSelectedTenantId(value);
                void loadStorage({ tenantId: value });
              }}
              value={selectedTenantId}
            >
              <SelectTrigger className="h-9 min-w-[220px] rounded-2xl bg-white/78">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All tenants (global)</SelectItem>
                {state.tenants.map((tenant) => (
                  <SelectItem key={tenant.id} value={tenant.id}>
                    {tenant.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button onClick={() => void loadStorage()} type="button" variant="outline">
              <RefreshCw className="size-4" />
              Refresh
            </Button>
          </div>
        }
        badges={[
          { label: "Tenant filter enabled", tone: "success" },
          { label: "Storage telemetry live", tone: "default" },
          { label: "Fallbacks visible", tone: "warning" },
        ]}
        description="Tenant-aware storage operations snapshot with quota posture, file/folder totals, recent uploads, and operational caveats."
        meta={[
          { label: "Scope", value: selectedTenantName },
          { label: "Source", value: "/api/v1/admin/storage" },
          { label: "Summary", value: "/api/v1/admin/summary" },
        ]}
        title="Storage"
      />

      {loading ? (
        <TableSkeleton rows={6} />
      ) : !state.storage && !state.summary ? (
        <ErrorState
          description={error ?? "Storage sources are unavailable."}
          eyebrow="Storage"
          onAction={() => void loadStorage()}
          title="Storage view unavailable"
        />
      ) : (
        <>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
            <StatCard
              description="Storage currently used in selected scope."
              icon={HardDrive}
              label="Storage Used"
              tone="orange"
              value={formatBytes(state.storage?.storage_used_bytes ?? 0)}
            />
            <StatCard
              description="Configured quota for selected scope."
              icon={HardDrive}
              label="Storage Quota"
              tone="emerald"
              value={formatBytes(state.storage?.storage_quota_bytes ?? 0)}
            />
            <StatCard
              description="Visible file entities in selected scope."
              icon={UploadCloud}
              label="Files"
              tone="sky"
              value={state.storage?.file_count ?? 0}
            />
            <StatCard
              description="Visible folder entities in selected scope."
              icon={FolderTree}
              label="Folders"
              tone="amber"
              value={state.storage?.folder_count ?? 0}
            />
            <StatCard
              description="Entities currently in trash for selected scope summary."
              icon={Boxes}
              label="Trash Count"
              tone="slate"
              value={state.summary?.trash_count ?? 0}
            />
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Storage Usage</CardTitle>
              <CardDescription>
                Usage bar and quota posture for the selected tenant scope.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {renderStorageUsage(state.storage?.storage_used_bytes ?? 0, state.storage?.storage_quota_bytes ?? 0)}

              {(selectedTenantId !== "all" || noteList.length > 0) && (
                <div className="rounded-[1.2rem] border border-amber-100 bg-amber-50/80 px-4 py-3 text-sm text-amber-900/85">
                  Exact per-tenant storage usage is not fully available until entity tenant scoping is completed.
                </div>
              )}

              {noteList.length > 0 ? (
                <div className="space-y-2">
                  {noteList.map((note) => (
                    <p
                      className="rounded-[1.1rem] border border-black/6 bg-white/72 px-3 py-2 text-sm text-muted-foreground"
                      key={note}
                    >
                      {note}
                    </p>
                  ))}
                </div>
              ) : null}
            </CardContent>
          </Card>

          <div className="grid gap-6 xl:grid-cols-[1fr_1fr]">
            <Card>
              <CardHeader>
                <CardTitle>Recent Uploads</CardTitle>
                <CardDescription>Most recent upload activity returned by admin storage endpoint.</CardDescription>
              </CardHeader>
              <CardContent>
                {!state.storage?.recent_uploads.length ? (
                  <EmptyState
                    className="border-none bg-transparent px-0 py-6 shadow-none"
                    description="No uploads were returned for the current scope."
                    eyebrow="Uploads"
                    title="Recent uploads unavailable"
                  />
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Name</TableHead>
                        <TableHead>Room</TableHead>
                        <TableHead>Object</TableHead>
                        <TableHead>Uploaded</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {state.storage.recent_uploads.map((upload) => (
                        <TableRow key={upload.id}>
                          <TableCell className="whitespace-normal">
                            <p className="font-medium text-foreground">{upload.name}</p>
                          </TableCell>
                          <TableCell>{upload.room_name ?? "Unknown"}</TableCell>
                          <TableCell className="whitespace-normal text-sm text-muted-foreground">
                            {upload.object_name ?? "Not available"}
                          </TableCell>
                          <TableCell className="text-sm text-muted-foreground">
                            {formatDateTime(upload.created_at)}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Largest Files</CardTitle>
                <CardDescription>
                  Largest files if metadata is available. Otherwise, this remains an honest fallback.
                </CardDescription>
              </CardHeader>
              <CardContent>
                {!state.storage?.largest_files.length ? (
                  <EmptyState
                    className="border-none bg-transparent px-0 py-6 shadow-none"
                    description="Largest file analytics are unavailable until file-size metadata is tracked per entity."
                    eyebrow="Storage analytics"
                    title="Largest file data unavailable"
                  />
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Name</TableHead>
                        <TableHead>Room</TableHead>
                        <TableHead>Object</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {state.storage.largest_files.map((file) => (
                        <TableRow key={file.id}>
                          <TableCell>{file.name}</TableCell>
                          <TableCell>{file.room_name ?? "Unknown"}</TableCell>
                          <TableCell className="whitespace-normal text-sm text-muted-foreground">
                            {file.object_name ?? "Not available"}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </div>

          {error ? (
            <div className="rounded-[1.2rem] border border-amber-100 bg-amber-50/80 px-4 py-3 text-sm text-amber-900/85">
              Partial storage view loaded. {error}
            </div>
          ) : null}
        </>
      )}
    </>
  );
}
