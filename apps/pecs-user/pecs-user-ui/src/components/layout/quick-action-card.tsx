import Link from "next/link";
import type { LucideIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface QuickActionCardProps {
  className?: string;
  description: string;
  disabled?: boolean;
  href?: string;
  icon: LucideIcon;
  label: string;
  onClick?: () => void;
}

export function QuickActionCard({
  className,
  description,
  disabled = false,
  href,
  icon: Icon,
  label,
  onClick,
}: QuickActionCardProps) {
  return (
    <div
      className={cn(
        "vanium-glass-soft vanium-hover-lift rounded-[1.35rem] p-6",
        className,
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-white">{label}</p>
          <p className="mt-2 text-sm leading-6 text-slate-300/78">{description}</p>
        </div>
        <div className="vanium-icon-aura rounded-[0.95rem] border border-orange-400/20 bg-orange-500/12 p-3 text-orange-100">
          <Icon className="size-4" />
        </div>
      </div>
      <div className="mt-5">
        {href ? (
          disabled ? (
            <Button className="h-10 rounded-[0.95rem] px-4" disabled type="button" variant="outline">
              Open
            </Button>
          ) : (
            <Button asChild className="h-10 rounded-[0.95rem] px-4" type="button" variant="outline">
              <Link href={href}>Open</Link>
            </Button>
          )
        ) : (
          <Button className="h-10 rounded-[0.95rem] px-4" disabled={disabled} onClick={onClick} type="button" variant="outline">
            {label}
          </Button>
        )}
      </div>
    </div>
  );
}
