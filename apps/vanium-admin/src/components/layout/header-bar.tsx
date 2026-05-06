"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronRight } from "lucide-react";

import { AccountMenu } from "@/components/layout/account-menu";
import { SystemIndicator } from "@/components/layout/system-indicator";
import { getBreadcrumbs, getRouteMeta } from "@/lib/navigation";

export function HeaderBar() {
  const pathname = usePathname();
  const breadcrumbs = getBreadcrumbs(pathname);
  const routeMeta = getRouteMeta(pathname);

  return (
    <header className="sticky top-0 z-30 border-b border-[color:var(--shell-header-border)] bg-[var(--shell-header-surface)] shadow-[var(--shell-header-shadow)] backdrop-blur-2xl">
      <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-3 px-4 py-5 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            {breadcrumbs.map((crumb, index) => (
              <div className="flex items-center gap-2" key={crumb.href}>
                {index === breadcrumbs.length - 1 ? (
                  <span className="font-medium text-[var(--text-strong)]">{crumb.label}</span>
                ) : (
                  <Link className="transition-colors duration-200 hover:text-[var(--text-strong)]" href={crumb.href}>
                    {crumb.label}
                  </Link>
                )}
                {index === breadcrumbs.length - 1 ? null : <ChevronRight className="size-4 text-slate-500" />}
              </div>
            ))}
          </div>

          <div className="flex items-center gap-2.5">
            <SystemIndicator />
            <AccountMenu />
          </div>
        </div>

        <div className="space-y-1">
          <h1 className="text-xl font-semibold tracking-tight text-[var(--text-strong)] sm:text-2xl">{routeMeta.label}</h1>
          <p className="text-sm text-[var(--text-subtle)]">{routeMeta.description}</p>
        </div>
      </div>
    </header>
  );
}
