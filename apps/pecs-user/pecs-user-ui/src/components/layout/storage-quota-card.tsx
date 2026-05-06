import { HardDrive, Rocket } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatBytes, formatPlanLabel } from "@/lib/format";
import type { Plan } from "@/lib/types";
import { cn } from "@/lib/utils";

interface StorageQuotaCardProps {
  className?: string;
  ctaLabel?: string;
  onCtaClick?: () => void;
  plan?: Plan | null;
  quotaBytes?: number | null;
  showUpgrade?: boolean;
  usedBytes?: number | null;
  warning?: string | null;
}

export function StorageQuotaCard({
  className,
  ctaLabel = "Upgrade plan",
  onCtaClick,
  plan,
  quotaBytes,
  showUpgrade = true,
  usedBytes,
  warning,
}: StorageQuotaCardProps) {
  const normalizedUsed = Math.max(0, usedBytes ?? 0);
  const normalizedQuota = Math.max(0, quotaBytes ?? 0);
  const hasQuota = normalizedQuota > 0;
  const percent = hasQuota ? Math.min(100, Math.round((normalizedUsed / normalizedQuota) * 100)) : 0;
  const nearingLimit = hasQuota && percent >= 80;
  const nearLimitText = nearingLimit
    ? "You are nearing your storage limit. Consider cleaning up or upgrading soon."
    : null;
  const usageText = hasQuota
    ? `${formatBytes(normalizedUsed)} / ${formatBytes(normalizedQuota)} used`
    : `${formatBytes(normalizedUsed)} used`;

  return (
    <div
      className={cn(
        "vanium-glass-elevated vanium-hover-lift relative overflow-hidden rounded-[1.6rem] p-5",
        className,
      )}
    >
      <div className="pointer-events-none absolute top-0 right-0 h-36 w-36 rounded-full bg-orange-500/14 blur-3xl" />
      <div className="relative space-y-4">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-[0.68rem] font-semibold uppercase tracking-[0.24em] text-orange-300/86">
              Storage Overview
            </p>
            <p className="mt-2 text-xl font-semibold text-[var(--text-main)]">
              {plan ? formatPlanLabel(plan) : "Free Plan"}
            </p>
            <p className="mt-1 text-sm text-[var(--text-soft)]">{usageText}</p>
            <p className="mt-1 text-sm text-[var(--text-soft)]">
              {hasQuota ? `You've used ${percent}% of your storage.` : "Storage quota data is not available yet."}
            </p>
          </div>
          <div className="vanium-icon-aura rounded-[1rem] border border-orange-400/20 bg-orange-500/12 p-2.5 text-orange-100">
            <HardDrive className="size-4" />
          </div>
        </div>

        <div className="space-y-2">
          <div className="h-2 overflow-hidden rounded-full bg-white/10">
            <div
              className={cn(
                "h-full rounded-full transition-all duration-300",
                nearingLimit ? "bg-amber-400" : "bg-orange-400",
              )}
              style={{ width: `${percent}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-xs text-[var(--text-soft)]">
            <span>{percent}% used</span>
            <Badge variant="outline">{hasQuota ? "Storage limit set" : "No limit set"}</Badge>
          </div>
        </div>

        {warning ? <p className="text-sm text-amber-700 dark:text-amber-100">{warning}</p> : null}
        {!warning && nearLimitText ? (
          <p className="rounded-[0.9rem] border border-amber-400/20 bg-amber-500/12 px-3 py-2 text-sm text-amber-100">
            {nearLimitText}
          </p>
        ) : null}

        {showUpgrade ? (
          <Button className="h-10 rounded-[1rem] px-4" onClick={onCtaClick} type="button" variant="outline">
            <Rocket className="size-4" />
            {ctaLabel}
          </Button>
        ) : null}
      </div>
    </div>
  );
}
