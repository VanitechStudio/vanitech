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
  amber: "bg-amber-100 text-amber-700",
  emerald: "bg-emerald-100 text-emerald-700",
  orange: "bg-orange-100 text-orange-700",
  sky: "bg-sky-100 text-sky-700",
  slate: "bg-slate-100 text-slate-700",
};

export function StatCard({
  description,
  icon: Icon,
  label,
  tone = "orange",
  value,
}: StatCardProps) {
  return (
    <Card className="relative overflow-hidden">
      <CardHeader className="gap-4">
        <div className="flex items-start justify-between gap-4">
          <div>
            <CardDescription>{label}</CardDescription>
            <CardTitle className="mt-2 text-3xl">{value}</CardTitle>
          </div>
          <div className={cn("rounded-2xl p-3 shadow-sm shadow-black/5", toneClassName[tone])}>
            <Icon className="size-5" />
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <p className="text-sm leading-6 text-muted-foreground">{description}</p>
      </CardContent>
    </Card>
  );
}
