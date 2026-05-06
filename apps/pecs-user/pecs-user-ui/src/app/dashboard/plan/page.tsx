"use client";

import Link from "next/link";
import { Gauge, HardDrive, Layers3, RefreshCw } from "lucide-react";

import { PageHeader } from "@/components/layout/page-header";
import { SectionCard } from "@/components/layout/section-card";
import { StatCard } from "@/components/layout/stat-card";
import { StorageQuotaCard } from "@/components/layout/storage-quota-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { formatBytes, formatPlanLabel } from "@/lib/format";
import { useWorkspaceContext } from "@/providers/workspace-provider";

export default function PlanPage() {
  const { toast } = useToast();
  const {
    loadingSummary,
    refreshSummary,
    selectedWorkspace,
    summary,
  } = useWorkspaceContext();

  const usedBytes = summary?.storage_used_bytes ?? selectedWorkspace?.storage_used_bytes ?? 0;
  const quotaBytes = summary?.storage_quota_bytes ?? selectedWorkspace?.storage_quota_bytes ?? 0;
  const filesCount = summary?.files_count ?? selectedWorkspace?.files_count ?? 0;
  const foldersCount = summary?.folders_count ?? selectedWorkspace?.folders_count ?? 0;
  const percent = quotaBytes > 0 ? Math.min(100, Math.round((usedBytes / quotaBytes) * 100)) : 0;
  const remainingBytes = Math.max(0, quotaBytes - usedBytes);

  return (
    <>
      <PageHeader
        actions={
          <Button className="h-11 rounded-[1.1rem] px-5" onClick={() => void refreshSummary()} type="button" variant="outline">
            <RefreshCw className="size-4" />
            {loadingSummary ? "Refreshing..." : "Refresh data"}
          </Button>
        }
        badges={[
          { label: "Storage visibility", tone: "success" },
          { label: selectedWorkspace?.name ?? "Workspace", tone: "default" },
        ]}
        description="Understand your current plan, space usage, and what to do next."
        meta={[
          { label: "Plan", value: formatPlanLabel(summary?.plan ?? selectedWorkspace?.plan ?? "free") },
          { label: "Used", value: formatBytes(usedBytes) },
          { label: "Quota", value: quotaBytes > 0 ? formatBytes(quotaBytes) : "Not set" },
        ]}
        title="Storage Plan"
      />

      <div className="grid gap-6 xl:grid-cols-[1.08fr_0.92fr]">
        <StorageQuotaCard
          ctaLabel="Upgrade (coming soon)"
          onCtaClick={() =>
            toast({
              title: "Upgrade flow coming soon",
              description: "Plan upgrades are being prepared and will be available soon.",
              tone: "success",
            })
          }
          plan={summary?.plan ?? selectedWorkspace?.plan}
          quotaBytes={quotaBytes}
          usedBytes={usedBytes}
          warning={summary?.usage_warning}
        />

        <SectionCard
          description="Quick guidance to keep storage healthy."
          eyebrow="Plan guidance"
          title="What this means"
        >
          <div className="space-y-3">
            <div className="rounded-[1.2rem] border border-white/10 bg-black/20 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.03)]">
              <p className="text-sm font-semibold text-white">Usage health</p>
              <p className="mt-2 text-sm text-slate-300">
                You are using <span className="font-semibold text-slate-100">{percent}%</span> of your quota.
              </p>
            </div>
            <div className="rounded-[1.2rem] border border-white/10 bg-black/20 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.03)]">
              <p className="text-sm font-semibold text-white">Remaining space</p>
              <p className="mt-2 text-sm text-slate-300">
                {quotaBytes > 0 ? formatBytes(remainingBytes) : "Quota is not configured yet."}
              </p>
            </div>
            <Button asChild className="h-10 rounded-[0.95rem] px-4" type="button" variant="outline">
              <Link href="/dashboard/storage">Open My Storage</Link>
            </Button>
          </div>
        </SectionCard>
      </div>

      <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-4">
        <StatCard
          description="Total file storage currently in use."
          icon={HardDrive}
          label="Used"
          tone="orange"
          value={formatBytes(usedBytes)}
        />
        <StatCard
          description="Storage still available before quota is reached."
          icon={Gauge}
          label="Remaining"
          tone="emerald"
          value={quotaBytes > 0 ? formatBytes(remainingBytes) : "N/A"}
        />
        <StatCard
          description="Files in the selected workspace."
          icon={HardDrive}
          label="Files"
          tone="sky"
          value={filesCount}
        />
        <StatCard
          description="Folders in the selected workspace."
          icon={Layers3}
          label="Folders"
          tone="amber"
          value={foldersCount}
        />
      </div>

      <SectionCard description="Features we are preparing next for plan management." eyebrow="Coming soon" title="Plan features">
        <div className="flex flex-wrap gap-2">
          <Badge variant="outline">Billing</Badge>
          <Badge variant="outline">Usage alerts</Badge>
          <Badge variant="outline">Plan upgrades</Badge>
        </div>
      </SectionCard>
    </>
  );
}
