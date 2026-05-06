import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

interface AdminDataTableProps {
  caption?: string;
  children: ReactNode;
  className?: string;
}

export function AdminDataTable({ caption, children, className }: AdminDataTableProps) {
  return (
    <div className={cn("vanium-glass overflow-hidden rounded-[1.2rem] border border-white/10", className)}>
      <div className="vanium-scrollbar overflow-x-auto">
        <table className="min-w-full text-sm">{children}</table>
      </div>
      {caption ? (
        <div className="border-t border-white/8 bg-white/4 px-4 py-2 text-xs text-[var(--text-soft)]">
          {caption}
        </div>
      ) : null}
    </div>
  );
}

export function AdminTableHead({ children }: { children: ReactNode }) {
  return (
    <th className="whitespace-nowrap px-4 py-3 text-left text-[0.72rem] font-semibold uppercase tracking-[0.18em] text-[var(--text-soft)]">
      {children}
    </th>
  );
}

export function AdminTableCell({ children, className }: { children: ReactNode; className?: string }) {
  return <td className={cn("px-4 py-3 text-[var(--text-main)]", className)}>{children}</td>;
}

export function AdminTableRow({ children }: { children: ReactNode }) {
  return <tr className="border-t border-white/8 align-top">{children}</tr>;
}
