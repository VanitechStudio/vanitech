import { ChevronRight, Home } from "lucide-react";

import type { BreadcrumbItem } from "@/lib/types";
import { cn } from "@/lib/utils";

interface BreadcrumbProps {
  className?: string;
  items: BreadcrumbItem[];
  onNavigate: (item: BreadcrumbItem | null) => void;
}

export function Breadcrumb({ className, items, onNavigate }: BreadcrumbProps) {
  return (
    <nav className={cn("flex flex-wrap items-center gap-1 text-sm", className)}>
      <button
        className="vanium-pressable inline-flex items-center gap-1 rounded-md px-2 py-1 text-slate-300 transition-colors duration-200 hover:bg-white/8 hover:text-white"
        onClick={() => onNavigate(null)}
        type="button"
      >
        <Home className="size-3.5" />
        My Storage
      </button>
      {items
        .filter((item) => item.kind === "entity")
        .map((item) => (
          <div className="flex items-center gap-1" key={item.id}>
            <ChevronRight className="size-3.5 text-slate-500" />
            <button
              className="vanium-pressable inline-flex items-center rounded-md px-2 py-1 text-slate-300 transition-colors duration-200 hover:bg-white/8 hover:text-white"
              onClick={() => onNavigate(item)}
              type="button"
            >
              {item.name}
            </button>
          </div>
        ))}
    </nav>
  );
}
