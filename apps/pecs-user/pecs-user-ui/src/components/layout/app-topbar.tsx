"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useMemo, useRef, type ChangeEvent } from "react";
import {
  ChevronRight,
  LogOut,
  RefreshCw,
  Search,
  Sparkles,
  Upload,
} from "lucide-react";

import { ActionMenu } from "@/components/ui/action-menu";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { uploadEntityFile } from "@/lib/api";
import { clearAuthToken, getSessionClaims } from "@/lib/auth";
import { formatBytes } from "@/lib/format";
import { getBreadcrumbs, getRouteMeta } from "@/lib/navigation";
import { cn } from "@/lib/utils";
import { useWorkspaceContext } from "@/providers/workspace-provider";

export function AppTopbar() {
  const pathname = usePathname();
  const breadcrumbs = getBreadcrumbs(pathname);
  const routeMeta = getRouteMeta(pathname);
  const router = useRouter();
  const claims = getSessionClaims();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const { toast } = useToast();

  const {
    loading,
    loadingSummary,
    refreshSummary,
    refreshWorkspaces,
    selectedWorkspace,
    selectedWorkspaceId,
    setSelectedWorkspaceId,
    summary,
    workspaces,
    workspacesError,
  } = useWorkspaceContext();

  const usageLabel = useMemo(() => {
    const usedBytes = summary?.storage_used_bytes;
    const quotaBytes = summary?.storage_quota_bytes;
    if (usedBytes === undefined || usedBytes === null || !quotaBytes) {
      return "Quota unavailable";
    }

    return `${formatBytes(usedBytes)} / ${formatBytes(quotaBytes)}`;
  }, [summary?.storage_quota_bytes, summary?.storage_used_bytes]);

  const quotaPercent = useMemo(() => {
    const usedBytes = summary?.storage_used_bytes ?? 0;
    const quotaBytes = summary?.storage_quota_bytes ?? 0;
    if (!quotaBytes || quotaBytes <= 0) {
      return 0;
    }

    return Math.min(100, Math.round((usedBytes / quotaBytes) * 100));
  }, [summary?.storage_quota_bytes, summary?.storage_used_bytes]);

  async function handleTopbarUpload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }

    try {
      await uploadEntityFile({
        file,
        workspaceId: selectedWorkspaceId ?? undefined,
      });
      toast({
        title: "Upload complete",
        description: `${file.name} was added to ${selectedWorkspace?.name ?? "your workspace"}.`,
        tone: "success",
      });
      await refreshSummary();
    } catch (cause) {
      toast({
        title: "Upload failed",
        description: cause instanceof Error ? cause.message : "Unable to upload right now.",
        tone: "error",
      });
    } finally {
      if (event.target) {
        event.target.value = "";
      }
    }
  }

  return (
    <header className="sticky top-0 z-30 border-b border-white/8 bg-[#07111f]/78 backdrop-blur-2xl">
      <input className="hidden" onChange={handleTopbarUpload} ref={fileInputRef} type="file" />

      <div className="mx-auto flex w-full max-w-7xl flex-col gap-4 px-4 py-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
              {breadcrumbs.map((crumb, index) => (
                <div className="flex items-center gap-2" key={crumb.href}>
                  {index === breadcrumbs.length - 1 ? (
                    <span className="font-medium text-white">{crumb.label}</span>
                  ) : (
                    <Link className="hover:text-white" href={crumb.href}>
                      {crumb.label}
                    </Link>
                  )}
                  {index === breadcrumbs.length - 1 ? null : <ChevronRight className="size-4" />}
                </div>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <span className="rounded-full border border-orange-400/20 bg-orange-500/14 px-2.5 py-1 text-[0.68rem] font-semibold uppercase tracking-[0.22em] text-orange-100">
                Vanitech
              </span>
              <span className="text-sm text-slate-300">{routeMeta.description}</span>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:flex lg:items-center">
            <div className="hidden min-w-[300px] items-center gap-2 rounded-[1.2rem] border border-white/8 bg-white/5 px-3.5 py-2.5 shadow-sm shadow-black/15 md:flex">
              <Search className="size-4 text-muted-foreground" />
              <span className="text-sm text-muted-foreground">
                Search across files and team spaces
              </span>
            </div>

            <Select
              onValueChange={setSelectedWorkspaceId}
              value={selectedWorkspaceId ?? undefined}
            >
              <SelectTrigger
                className="h-11 min-w-[230px] rounded-[1rem] border-white/10 bg-white/6 text-white"
                disabled={loading || workspaces.length === 0}
              >
                <SelectValue
                  placeholder={workspacesError ? "Workspace unavailable" : "Select workspace"}
                />
              </SelectTrigger>
              <SelectContent className="border-white/10 bg-[#0b172b] text-white">
                {workspaces.map((workspace) => (
                  <SelectItem className="focus:bg-white/10" key={workspace.id} value={workspace.id}>
                    {workspace.name} ({workspace.type})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Button
              className="h-11 rounded-[1.05rem] px-4"
              onClick={() => fileInputRef.current?.click()}
              type="button"
              variant="outline"
            >
              <Upload className="size-4" />
              Upload
            </Button>
          </div>
        </div>

        <div className="flex flex-col gap-3 rounded-[1.2rem] border border-white/8 bg-white/5 px-3.5 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={cn(
                "rounded-full border border-white/10 bg-white/6 px-3 py-1 text-[0.66rem] font-semibold uppercase tracking-[0.18em] text-slate-200",
                selectedWorkspace?.type === "tenant" && "border-orange-400/20 bg-orange-500/12 text-orange-100",
              )}
            >
              {selectedWorkspace?.name ?? "Workspace"}
            </span>
            <span className="rounded-full border border-white/10 bg-black/20 px-3 py-1 text-xs text-slate-300">
              Plan: {summary?.plan ?? selectedWorkspace?.plan ?? "unknown"}
            </span>
            <span className="rounded-full border border-white/10 bg-black/20 px-3 py-1 text-xs text-slate-300">
              {loadingSummary ? "Refreshing usage..." : usageLabel}
            </span>
            {workspacesError ? (
              <span className="rounded-full border border-red-400/25 bg-red-500/12 px-3 py-1 text-xs text-red-200">
                {workspacesError}
              </span>
            ) : null}
          </div>

          <div className="flex items-center gap-2">
            <div className="hidden min-w-[160px] items-center gap-2 sm:flex">
              <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-orange-400 transition-all duration-300"
                  style={{ width: `${quotaPercent}%` }}
                />
              </div>
              <span className="text-xs text-slate-300">{quotaPercent}%</span>
            </div>

            <Button
              className="h-10 rounded-[0.95rem] px-3"
              onClick={() => void Promise.all([refreshWorkspaces(), refreshSummary()])}
              type="button"
              variant="outline"
            >
              <RefreshCw className="size-4" />
              Refresh
            </Button>

            {claims?.role ? (
              <span className="hidden rounded-full border border-white/8 bg-white/6 px-3 py-1.5 text-xs font-semibold tracking-[0.16em] text-slate-300 uppercase sm:inline-flex">
                {claims.role}
              </span>
            ) : null}

            <ActionMenu
              label="Workspace"
              items={[
                {
                  icon: Sparkles,
                  label: "Open Settings",
                  onSelect: () => {
                    router.push("/dashboard/settings");
                  },
                },
                {
                  icon: LogOut,
                  label: "Logout",
                  onSelect: () => {
                    clearAuthToken();
                    router.replace("/login");
                  },
                },
              ]}
            />
            <Button
              className="h-10 rounded-[0.95rem] px-3"
              onClick={() => {
                clearAuthToken();
                router.replace("/login");
              }}
              type="button"
              variant="outline"
            >
              <LogOut className="size-4" />
              Logout
            </Button>
          </div>
        </div>
      </div>
    </header>
  );
}
