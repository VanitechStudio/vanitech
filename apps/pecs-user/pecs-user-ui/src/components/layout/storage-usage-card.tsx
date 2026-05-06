import { AlertTriangle, HardDrive, Rocket } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatBytes, formatPlanLabel } from "@/lib/format";
import type { Plan } from "@/lib/types";
import { cn } from "@/lib/utils";

interface StorageUsageCardProps {
  className?: string;
  disabled?: boolean;
  onUpgrade?: () => void;
  plan?: Plan | null;
  quotaBytes?: number | null;
  usedBytes?: number | null;
  warning?: string | null;
}

export function StorageUsageCard({
  className,
  disabled = false,
  onUpgrade,
  plan,
  quotaBytes,
  usedBytes,
  warning,
}: StorageUsageCardProps) {
  const normalizedUsed = Math.max(0, usedBytes ?? 0);
  const normalizedQuota = Math.max(0, quotaBytes ?? 0);
  const remainingBytes = Math.max(0, normalizedQuota - normalizedUsed);
  const percent = normalizedQuota > 0 ? Math.min(100, Math.round((normalizedUsed / normalizedQuota) * 100)) : 0;
  const nearingLimit = normalizedQuota > 0 && percent >= 80;

  return (
    <div className={cn("vanium-glass-soft vanium-hover-lift rounded-[1.25rem] p-6", className)}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[0.68rem] font-semibold uppercase tracking-[0.2em] text-orange-300/90">Storage Overview</p>
          <p className="mt-2 text-sm font-semibold text-[var(--text-main)]">{plan ? formatPlanLabel(plan) : "Free Plan"}</p>
          <p className="mt-1 text-xs text-[var(--text-soft)]">
            {normalizedQuota > 0
              ? `${formatBytes(normalizedUsed)} / ${formatBytes(normalizedQuota)} used`
              : `${formatBytes(normalizedUsed)} used`}
          </p>
        </div>
        <div className="vanium-icon-aura rounded-xl border border-orange-400/25 bg-orange-500/12 p-2 text-orange-100">
          <HardDrive className="size-4" />
        </div>
      </div>

      <div className="mt-4 space-y-2.5">
        <div className="h-2 overflow-hidden rounded-full bg-white/10">
          <div
            className={cn("h-full rounded-full transition-all duration-300", nearingLimit ? "bg-amber-400" : "bg-orange-400")}
            style={{ width: `${percent}%` }}
          />
        </div>
        <div className="flex items-center justify-between text-xs text-[var(--text-soft)]">
          <span>{percent}% used</span>
          <Badge className="h-5 px-2 text-[0.68rem]" variant="outline">
            {normalizedQuota > 0 ? "Storage limit set" : "No limit set"}
          </Badge>
        </div>
      </div>

      <dl className="mt-4 grid gap-2 text-xs sm:grid-cols-2">
        <div className="rounded-lg border border-white/10 bg-black/20 px-3 py-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.03)]">
          <dt className="text-[var(--text-soft)]">Current plan</dt>
          <dd className="mt-1 font-medium text-[var(--text-main)]">{plan ? formatPlanLabel(plan) : "Free Plan"}</dd>
        </div>
        <div className="rounded-lg border border-white/10 bg-black/20 px-3 py-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.03)]">
          <dt className="text-[var(--text-soft)]">Total storage</dt>
          <dd className="mt-1 font-medium text-[var(--text-main)]">{normalizedQuota > 0 ? formatBytes(normalizedQuota) : "Not set"}</dd>
        </div>
        <div className="rounded-lg border border-white/10 bg-black/20 px-3 py-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.03)]">
          <dt className="text-[var(--text-soft)]">Used</dt>
          <dd className="mt-1 font-medium text-[var(--text-main)]">{formatBytes(normalizedUsed)}</dd>
        </div>
        <div className="rounded-lg border border-white/10 bg-black/20 px-3 py-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.03)]">
          <dt className="text-[var(--text-soft)]">Remaining</dt>
          <dd className="mt-1 font-medium text-[var(--text-main)]">{normalizedQuota > 0 ? formatBytes(remainingBytes) : "Not set"}</dd>
        </div>
      </dl>

      {warning ? (
        <div className="mt-4 rounded-lg border border-amber-400/25 bg-amber-500/12 px-3 py-2.5 text-xs text-amber-100">
          {warning}
        </div>
      ) : null}

      {!warning && nearingLimit ? (
        <div className="mt-4 rounded-lg border border-amber-400/25 bg-amber-500/12 px-3 py-2.5 text-xs text-amber-100">
          <div className="flex items-start gap-2">
            <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
            <span>You are close to your limit. Consider cleanup or an upgrade.</span>
          </div>
        </div>
      ) : null}

      <Button
        className="mt-4 h-9 w-full rounded-[0.95rem]"
        disabled={disabled}
        onClick={onUpgrade}
        type="button"
        variant="outline"
      >
        <Rocket className="size-4" />
        Upgrade
      </Button>
    </div>
  );
}
