import type { LucideIcon } from "lucide-react";
import { AlertTriangle, Inbox, LoaderCircle } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface FeedbackStateProps {
  actionLabel?: string;
  className?: string;
  description: string;
  eyebrow?: string;
  icon?: LucideIcon;
  onAction?: () => void;
  title: string;
}

export function EmptyState({
  actionLabel,
  className,
  description,
  eyebrow = "PECS Console",
  icon: Icon = Inbox,
  onAction,
  title,
}: FeedbackStateProps) {
  return (
    <div
      className={cn(
        "rounded-[1.8rem] border border-dashed border-white/12 bg-[#0b1627]/82 px-6 py-12 text-center shadow-[0_18px_60px_-45px_rgba(8,15,30,0.95)] backdrop-blur-xl",
        className,
      )}
    >
      <div className="mx-auto flex max-w-md flex-col items-center gap-4">
        <div className="rounded-full bg-orange-500/14 p-3 text-orange-100">
          <Icon className="size-5" />
        </div>
        <div className="space-y-2">
          <p className="text-[0.68rem] font-semibold uppercase tracking-[0.26em] text-orange-300">
            {eyebrow}
          </p>
          <h3 className="text-lg font-semibold text-white">{title}</h3>
          <p className="text-sm leading-6 text-slate-300">{description}</p>
        </div>
        {actionLabel && onAction ? (
          <Button onClick={onAction} type="button" variant="outline">
            {actionLabel}
          </Button>
        ) : null}
      </div>
    </div>
  );
}

export function ErrorState({
  actionLabel = "Try again",
  className,
  description,
  eyebrow = "System Notice",
  icon: Icon = AlertTriangle,
  onAction,
  title,
}: FeedbackStateProps) {
  return (
    <div
      className={cn(
        "rounded-[1.8rem] border border-red-400/18 bg-red-500/10 px-6 py-10 text-center shadow-[0_18px_60px_-45px_rgba(127,29,29,0.5)] backdrop-blur-xl",
        className,
      )}
    >
      <div className="mx-auto flex max-w-md flex-col items-center gap-4">
        <div className="rounded-full bg-red-500/14 p-3 text-red-100">
          <Icon className="size-5" />
        </div>
        <div className="space-y-2">
          <p className="text-[0.68rem] font-semibold uppercase tracking-[0.26em] text-red-100">
            {eyebrow}
          </p>
          <h3 className="text-lg font-semibold text-white">{title}</h3>
          <p className="text-sm leading-6 text-red-100/84">{description}</p>
        </div>
        {actionLabel && onAction ? (
          <Button onClick={onAction} type="button" variant="destructive">
            {actionLabel}
          </Button>
        ) : null}
      </div>
    </div>
  );
}

export function LoadingPanel({
  className,
  description = "Loading the latest PECS workspace data.",
  eyebrow = "PECS Console",
  title = "Preparing your admin view",
}: Omit<FeedbackStateProps, "description" | "title"> & {
  description?: string;
  title?: string;
}) {
  return (
    <div
      className={cn(
        "rounded-[1.8rem] border border-white/10 bg-[#0b1627]/84 px-6 py-12 text-center shadow-[0_18px_60px_-45px_rgba(8,15,30,0.95)] backdrop-blur-xl",
        className,
      )}
    >
      <div className="mx-auto flex max-w-md flex-col items-center gap-4">
        <div className="rounded-full bg-orange-500/14 p-3 text-orange-100">
          <LoaderCircle className="size-5 animate-spin" />
        </div>
        <div className="space-y-2">
          <p className="text-[0.68rem] font-semibold uppercase tracking-[0.26em] text-orange-300">
            {eyebrow}
          </p>
          <h3 className="text-lg font-semibold text-white">{title}</h3>
          <p className="text-sm leading-6 text-slate-300">{description}</p>
        </div>
      </div>
    </div>
  );
}

export function MetricsSkeleton() {
  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
      {Array.from({ length: 4 }).map((_, index) => (
        <div className="overflow-hidden rounded-[1.8rem] border border-white/8 bg-[#0b1627]/82 p-5" key={index}>
          <div className="space-y-4 animate-pulse">
            <div className="h-3 w-24 rounded-full bg-white/10" />
            <div className="flex items-end justify-between gap-4">
              <div className="h-10 w-20 rounded-2xl bg-white/10" />
              <div className="size-11 rounded-2xl bg-white/10" />
            </div>
            <div className="h-3 w-full rounded-full bg-white/8" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function TableSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div className="overflow-hidden rounded-[1.5rem] border border-white/8 bg-[#0b1627]/86 shadow-[0_24px_70px_-48px_rgba(8,15,30,0.95)]">
      <div className="grid grid-cols-5 gap-4 border-b border-white/8 bg-white/4 px-4 py-3">
        {Array.from({ length: 5 }).map((_, index) => (
          <div className="h-3 animate-pulse rounded-full bg-white/10" key={index} />
        ))}
      </div>
      <div className="space-y-3 px-4 py-4">
        {Array.from({ length: rows }).map((_, rowIndex) => (
          <div className="grid grid-cols-5 gap-4" key={rowIndex}>
            {Array.from({ length: 5 }).map((__, cellIndex) => (
              <div className="h-12 animate-pulse rounded-2xl bg-white/8" key={cellIndex} />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
