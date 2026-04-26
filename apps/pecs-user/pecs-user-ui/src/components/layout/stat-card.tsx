import type { LucideIcon } from "lucide-react";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface StatCardProps {
  description: string;
  icon: LucideIcon;
  label: string;
  tone?: "amber" | "emerald" | "orange" | "sky" | "slate";
  value: string | number;
}

const toneClassName: Record<NonNullable<StatCardProps["tone"]>, string> = {
  amber: "border border-amber-400/20 bg-amber-500/14 text-amber-100",
  emerald: "border border-emerald-400/20 bg-emerald-500/14 text-emerald-100",
  orange: "border border-orange-400/20 bg-orange-500/14 text-orange-100",
  sky: "border border-sky-400/20 bg-sky-500/14 text-sky-100",
  slate: "border border-slate-400/20 bg-slate-500/14 text-slate-100",
};

const glowClassName: Record<NonNullable<StatCardProps["tone"]>, string> = {
  amber: "bg-amber-400/14",
  emerald: "bg-emerald-400/14",
  orange: "bg-orange-400/16",
  sky: "bg-sky-400/14",
  slate: "bg-slate-300/10",
};

export function StatCard({
  description,
  icon: Icon,
  label,
  tone = "orange",
  value,
}: StatCardProps) {
  return (
    <Card className="group relative overflow-hidden bg-[linear-gradient(180deg,rgba(255,255,255,0.06),rgba(255,255,255,0.02))] transition-all duration-300 hover:-translate-y-1 hover:bg-[linear-gradient(180deg,rgba(255,255,255,0.08),rgba(255,255,255,0.03))]">
      <div className={cn("absolute top-0 right-0 h-24 w-24 rounded-full blur-3xl", glowClassName[tone])} />
      <CardHeader className="relative gap-4">
        <div className="flex items-start justify-between gap-4">
          <div>
            <CardDescription className="text-[0.72rem] font-semibold uppercase tracking-[0.22em] text-muted-foreground">
              {label}
            </CardDescription>
            <CardTitle className="mt-3 text-3xl text-white">{value}</CardTitle>
          </div>
          <div className={cn("rounded-[1.15rem] p-3 shadow-[0_20px_40px_-30px_rgba(8,15,30,0.9)]", toneClassName[tone])}>
            <Icon className="size-5" />
          </div>
        </div>
      </CardHeader>
      <CardContent className="relative">
        <p className="max-w-[28ch] text-sm leading-6 text-muted-foreground">{description}</p>
      </CardContent>
    </Card>
  );
}
