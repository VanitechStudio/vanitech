"use client";

import { MoreHorizontal, type LucideIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface ActionMenuItem {
  destructive?: boolean;
  disabled?: boolean;
  icon?: LucideIcon;
  label: string;
  onSelect: () => void;
}

interface ActionMenuProps {
  align?: "left" | "right";
  items: ActionMenuItem[];
  label?: string;
}

export function ActionMenu({ align = "right", items, label = "Actions" }: ActionMenuProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClick(event: MouseEvent) {
      if (!containerRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
      }
    }

    window.addEventListener("mousedown", handleClick);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("mousedown", handleClick);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  return (
    <div className="relative" ref={containerRef}>
      <Button
        aria-expanded={open}
        aria-haspopup="menu"
        className={cn(
          "rounded-xl border border-white/8 bg-white/6 text-white shadow-sm shadow-black/15",
          open && "border-orange-400/24 bg-orange-500/12 text-orange-100",
        )}
        onClick={() => setOpen((current) => !current)}
        size="icon-sm"
        type="button"
        variant="ghost"
      >
        <MoreHorizontal className="size-4" />
      </Button>
      {open ? (
        <div
          className={cn(
            "absolute top-11 z-40 min-w-52 rounded-[1.25rem] border border-white/10 bg-[#0b1627]/96 p-1.5 shadow-[0_28px_70px_-35px_rgba(8,15,30,0.9)] backdrop-blur-xl",
            align === "right" ? "right-0" : "left-0",
          )}
          role="menu"
        >
          <div className="px-3 py-2">
            <p className="text-[0.68rem] font-semibold uppercase tracking-[0.22em] text-muted-foreground">
              {label}
            </p>
          </div>
          {items.map((item) => {
            const Icon = item.icon;

            return (
              <button
                key={item.label}
                className={cn(
                  "flex w-full items-center gap-2 rounded-2xl px-3 py-2.5 text-left text-sm text-white transition-colors hover:bg-white/6 disabled:cursor-not-allowed disabled:opacity-50",
                  item.destructive && "text-red-100 hover:bg-red-500/12",
                )}
                disabled={item.disabled}
                onClick={() => {
                  item.onSelect();
                  setOpen(false);
                }}
                role="menuitem"
                type="button"
              >
                {Icon ? (
                  <span
                    className={cn(
                      "rounded-xl bg-white/6 p-1.5 text-muted-foreground",
                      item.destructive && "bg-red-500/12 text-red-100",
                    )}
                  >
                    <Icon className="size-4" />
                  </span>
                ) : null}
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
