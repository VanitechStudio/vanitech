import type { ReactNode } from "react";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface SectionCardProps {
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  contentClassName?: string;
  description?: string;
  eyebrow?: string;
  title: string;
}

export function SectionCard({
  actions,
  children,
  className,
  contentClassName,
  description,
  eyebrow,
  title,
}: SectionCardProps) {
  return (
    <Card
      className={cn(
        "bg-[var(--glass-surface-soft)] py-5",
        className,
      )}
    >
      <CardHeader className="gap-4 px-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            {eyebrow ? (
              <p className="text-[0.68rem] font-semibold uppercase tracking-[0.24em] text-orange-600 dark:text-orange-300/82">
                {eyebrow}
              </p>
            ) : null}
            <CardTitle className={cn("text-[var(--text-strong)]", eyebrow ? "mt-2 text-[1.25rem]" : "text-[1.25rem]")}>
              {title}
            </CardTitle>
            {description ? (
              <CardDescription className="mt-2 text-[0.82rem] leading-6 text-[var(--text-subtle)]">
                {description}
              </CardDescription>
            ) : null}
          </div>
          {actions ? <div className="shrink-0">{actions}</div> : null}
        </div>
      </CardHeader>
      <CardContent className={cn("px-5", contentClassName)}>{children}</CardContent>
    </Card>
  );
}
