"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useMemo, useRef, type ChangeEvent } from "react";
import { ChevronRight, LogOut, RefreshCw, Settings2, Upload } from "lucide-react";

import { ActionMenu } from "@/components/ui/action-menu";
import { Badge } from "@/components/ui/badge";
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
import { clearAuthToken } from "@/lib/auth";
import { formatBytes, formatPlanLabel } from "@/lib/format";
import { getBreadcrumbs, getRouteMeta } from "@/lib/navigation";
import { useWorkspaceContext } from "@/providers/workspace-provider";

export function HeaderBar() {
  const pathname = usePathname();
  const breadcrumbs = getBreadcrumbs(pathname);
  const routeMeta = getRouteMeta(pathname);
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const { toast } = useToast();

  const {
    isWriteBlocked,
    isQuotaExceeded,
    isReadOnly,
    isSuspended,
    loading,
    loadingSummary,
    refreshSummary,
    refreshWorkspaces,
    selectedWorkspace,
    selectedWorkspaceId,
    setSelectedWorkspaceId,
    summary,
    writeBlockReason,
    workspaces,
    workspacesError,
  } = useWorkspaceContext();

  const usageLabel = useMemo(() => {
    const usedBytes = summary?.storage_used_bytes;
    const quotaBytes = summary?.storage_quota_bytes;
    if (usedBytes === undefined || usedBytes === null || !quotaBytes) {
      return "Quota unavailable";
    }
    return `${formatBytes(usedBytes)} / ${formatBytes(quotaBytes)} used`;
  }, [summary?.storage_quota_bytes, summary?.storage_used_bytes]);

  async function handleTopbarUpload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }

    if (isWriteBlocked) {
      toast({
        title: "Upload unavailable",
        description: writeBlockReason ?? "This workspace is currently read-only.",
        tone: "error",
      });
      if (event.target) {
        event.target.value = "";
      }
      return;
    }

    try {
      await uploadEntityFile({
        file,
        workspaceId: selectedWorkspaceId ?? undefined,
      });
      toast({
        title: "Upload complete",
        description: `${file.name} was added to ${selectedWorkspace?.name ?? "your files"}.`,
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
    <header className="sticky top-0 z-30 border-b border-white/8 bg-[#07111f]/84 backdrop-blur-2xl">
      <input className="hidden" onChange={handleTopbarUpload} ref={fileInputRef} type="file" />

      <div className="mx-auto flex w-full max-w-7xl flex-col gap-4 px-4 py-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-2">
            <div className="flex items-center gap-3">
              <Image
                alt="Vanium icon"
                className="h-8 w-8 rounded-xl border border-white/10 bg-black/25 object-contain p-1"
                height={512}
                priority
                src="/branding/Vanium_Icon%20Only.png"
                width={512}
              />
              <Image
                alt="Vanium"
                className="h-auto w-full max-w-[130px] object-contain"
                height={1024}
                priority
                src="/branding/Vanium_Icon%2BWordmark.png"
                width={1536}
              />
              <Badge variant="outline">by Vanitech</Badge>
            </div>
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
            <p className="text-sm text-slate-300">{routeMeta.description}</p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:flex lg:items-center">
            <Select onValueChange={setSelectedWorkspaceId} value={selectedWorkspaceId ?? undefined}>
              <SelectTrigger
                className="h-11 min-w-[220px] rounded-[1rem] border-white/10 bg-white/6 text-white"
                disabled={loading || workspaces.length === 0}
              >
                <SelectValue
                  placeholder={workspacesError ? "Workspace unavailable" : "Select workspace"}
                />
              </SelectTrigger>
              <SelectContent className="border-white/10 bg-[#0b172b] text-white">
                {workspaces.map((workspace) => (
                  <SelectItem className="focus:bg-white/10" key={workspace.id} value={workspace.id}>
                    {workspace.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Button
              className="h-11 rounded-[1rem] px-4"
              disabled={isWriteBlocked}
              onClick={() => fileInputRef.current?.click()}
              type="button"
              variant="outline"
            >
              <Upload className="size-4" />
              {isReadOnly ? "Read-only" : isQuotaExceeded ? "Quota reached" : "Upload file"}
            </Button>
          </div>
        </div>

        <div className="flex flex-col gap-3 rounded-[1.15rem] border border-white/8 bg-white/5 px-3.5 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <Badge className="border border-white/10 bg-white/6 text-slate-100">
              {selectedWorkspace?.name ?? "Workspace"}
            </Badge>
            <Badge variant="outline">
              Plan: {formatPlanLabel(summary?.plan ?? selectedWorkspace?.plan ?? "free")}
            </Badge>
            <Badge variant="outline">
              {loadingSummary ? "Refreshing usage..." : usageLabel}
            </Badge>
            {isSuspended ? (
              <Badge className="border border-red-400/25 bg-red-500/12 text-red-200">
                Suspended • Read-only
              </Badge>
            ) : null}
            {!isSuspended && isQuotaExceeded ? (
              <Badge className="border border-amber-400/25 bg-amber-500/12 text-amber-100">
                Quota reached • Uploads disabled
              </Badge>
            ) : null}
            {workspacesError ? (
              <Badge className="border border-red-400/25 bg-red-500/12 text-red-200">
                {workspacesError}
              </Badge>
            ) : null}
          </div>

          <div className="flex items-center gap-2">
            <Button
              className="h-10 rounded-[0.95rem] px-3"
              onClick={() => void Promise.all([refreshWorkspaces(), refreshSummary()])}
              type="button"
              variant="outline"
            >
              <RefreshCw className="size-4" />
              Refresh
            </Button>

            <ActionMenu
              label="Account"
              items={[
                {
                  icon: Settings2,
                  label: "Settings",
                  onSelect: () => {
                    router.push("/dashboard/settings");
                  },
                },
                {
                  icon: LogOut,
                  label: "Log out",
                  onSelect: () => {
                    clearAuthToken();
                    router.replace("/login");
                  },
                },
              ]}
            />
          </div>
        </div>

        {isSuspended ? (
          <div className="rounded-[1.05rem] border border-red-400/24 bg-red-500/10 px-3.5 py-2.5 text-sm text-red-100">
            Workspace is suspended. You can still browse files, but uploads and edits are temporarily disabled.
          </div>
        ) : null}
      </div>
    </header>
  );
}
