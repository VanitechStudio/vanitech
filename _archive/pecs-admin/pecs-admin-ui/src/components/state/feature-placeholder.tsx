import type { LucideIcon } from "lucide-react";
import { ArrowRight, Lock } from "lucide-react";

import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/state/feedback-state";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

interface FeaturePlaceholderProps {
  availableRoutes: string[];
  description: string;
  icon: LucideIcon;
  nextSteps: string[];
  title: string;
}

export function FeaturePlaceholder({
  availableRoutes,
  description,
  icon,
  nextSteps,
  title,
}: FeaturePlaceholderProps) {
  return (
    <>
      <PageHeader
        badges={[
          { label: "Partial support", tone: "warning" },
          { label: `${availableRoutes.length} verified routes`, tone: "default" },
        ]}
        description={description}
        meta={[
          { label: "Coverage", value: "Backend-aware partial" },
          { label: "Routes ready", value: String(availableRoutes.length) },
        ]}
        title={title}
      />
      <div className="grid gap-6 xl:grid-cols-[1.15fr_0.85fr]">
        <Card>
          <CardHeader>
            <CardTitle>Live backend contract</CardTitle>
            <CardDescription>Only verified PECS routes are surfaced in this module.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="rounded-[1.35rem] border border-black/6 bg-white/72 p-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-foreground">What works today</p>
                  <p className="mt-1 text-sm leading-6 text-muted-foreground">
                    The panel can safely reflect the current contract without fabricating unsupported
                    console behavior.
                  </p>
                </div>
                <div className="rounded-2xl bg-orange-100 p-3 text-orange-700">
                  <Lock className="size-4" />
                </div>
              </div>
            </div>
            {availableRoutes.map((route) => (
              <div
                className="flex items-center justify-between gap-3 rounded-[1.2rem] border border-black/6 bg-white/72 px-4 py-3"
                key={route}
              >
                <span className="font-mono text-sm text-foreground">{route}</span>
                <ArrowRight className="size-4 text-muted-foreground" />
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Integration posture</CardTitle>
            <CardDescription>What the backend still needs for a fuller admin surface.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {nextSteps.map((step) => (
              <div
                className="flex items-start gap-3 rounded-[1.2rem] border border-black/6 bg-white/72 px-4 py-3 text-sm leading-6 text-muted-foreground"
                key={step}
              >
                <Badge className="mt-0.5 bg-orange-100 text-orange-800">TODO</Badge>
                <p>{step}</p>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <EmptyState
        description="This area is intentionally staged as part of the full PECS system console, but it remains aligned to the current API instead of pretending unsupported capabilities exist."
        icon={icon}
        title={`${title} is integrated, but contract-limited`}
      />
    </>
  );
}
