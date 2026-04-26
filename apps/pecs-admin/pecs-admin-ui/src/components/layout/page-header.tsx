import type { ReactNode } from "react";

import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface PageHeaderBadge {
  label: string;
  tone?: "default" | "neutral" | "success" | "warning";
}

interface PageHeaderMetaItem {
  label: string;
  value: string;
}

interface PageHeaderProps {
  actions?: ReactNode;
  badges?: PageHeaderBadge[];
  className?: string;
  description: string;
  eyebrow?: string;
  meta?: PageHeaderMetaItem[];
  title: string;
}

const badgeToneClassName: Record<NonNullable<PageHeaderBadge["tone"]>, string> = {
  default: "bg-orange-100 text-orange-800",
  neutral: "bg-black/5 text-foreground",
  success: "bg-emerald-100 text-emerald-800",
  warning: "bg-amber-100 text-amber-800",
};

export function PageHeader({
  actions,
  badges = [],
  className,
  description,
  eyebrow = "PECS",
  meta = [],
  title,
}: PageHeaderProps) {
  return (
    <section
      className={cn(
        "relative overflow-hidden rounded-[2rem] border border-white/70 bg-white/78 p-6 shadow-[0_28px_90px_-60px_rgba(20,16,12,0.55)] backdrop-blur-xl sm:p-8",
        className,
      )}
    >
      <div className="absolute top-0 right-0 h-36 w-36 rounded-full bg-orange-200/35 blur-3xl" />
      <div className="absolute bottom-0 left-10 h-20 w-20 rounded-full bg-black/4 blur-3xl" />
      <div className="relative flex flex-col gap-5 xl:flex-row xl:items-end xl:justify-between">
        <div className="max-w-3xl space-y-4">
          <p className="text-[0.7rem] font-semibold uppercase tracking-[0.32em] text-orange-700">
            {eyebrow}
          </p>
          <div className="space-y-2">
            <h1 className="text-3xl font-semibold tracking-tight text-foreground sm:text-[2.15rem]">
              {title}
            </h1>
            <p className="max-w-2xl text-sm leading-7 text-muted-foreground sm:text-[0.96rem]">
              {description}
            </p>
          </div>
        </div>
        {actions ? <div className="flex shrink-0 flex-wrap items-center gap-3">{actions}</div> : null}
      </div>

      {badges.length > 0 || meta.length > 0 ? (
        <div className="relative mt-6 grid gap-5 border-t border-black/6 pt-5 xl:grid-cols-[minmax(0,1fr)_auto] xl:items-end">
          <div className="flex flex-wrap gap-2">
            {badges.map((badge) => (
              <Badge
                className={cn(
                  "h-6 rounded-full border-none px-3",
                  badgeToneClassName[badge.tone ?? "default"],
                )}
                key={badge.label}
              >
                {badge.label}
              </Badge>
            ))}
          </div>

          {meta.length > 0 ? (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-flow-col xl:auto-cols-max">
              {meta.map((item) => (
                <div
                  className="rounded-[1.2rem] border border-black/6 bg-white/68 px-4 py-3 shadow-sm shadow-black/5"
                  key={`${item.label}-${item.value}`}
                >
                  <p className="text-[0.68rem] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                    {item.label}
                  </p>
                  <p className="mt-2 text-sm font-semibold text-foreground">{item.value}</p>
                </div>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
