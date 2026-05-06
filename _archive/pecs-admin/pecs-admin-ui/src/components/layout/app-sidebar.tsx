"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Layers3 } from "lucide-react";

import { LogoMark } from "@/components/ui/logo-mark";
import { apiBaseUrl } from "@/lib/api";
import { dashboardNavSections, isActivePath } from "@/lib/navigation";
import { cn } from "@/lib/utils";

function formatApiLabel(url: string) {
  return url.replace(/^https?:\/\//, "");
}

export function AppSidebar() {
  const pathname = usePathname();

  return (
    <aside className="relative overflow-hidden border-b border-sidebar-border bg-[linear-gradient(180deg,#111111_0%,#151515_56%,#101010_100%)] text-sidebar-foreground lg:min-h-screen lg:border-r lg:border-b-0">
      <div className="absolute inset-y-0 right-0 w-px bg-white/6" />
      <div className="absolute top-0 right-0 h-48 w-48 rounded-full bg-orange-500/18 blur-3xl" />
      <div className="absolute bottom-0 left-0 h-36 w-36 rounded-full bg-orange-200/10 blur-3xl" />
      <div className="relative flex h-full flex-col gap-6 px-4 py-5 sm:px-6 lg:px-6 lg:py-8">
        <div className="space-y-4">
          <div className="flex items-center gap-4">
            <LogoMark compact tone="light" />
            <div className="space-y-1">
              <p className="text-[0.68rem] font-semibold uppercase tracking-[0.28em] text-orange-300/88">
                Vanitech
              </p>
              <div>
                <p className="text-lg font-semibold text-white">PECS Operator Console</p>
                <p className="text-xs text-white/55">Storage Entity Cloud Service</p>
              </div>
            </div>
          </div>
          <div className="rounded-[1.5rem] border border-white/10 bg-white/6 p-4 shadow-[0_18px_40px_-32px_rgba(0,0,0,0.82)]">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-[0.68rem] font-semibold uppercase tracking-[0.26em] text-orange-300/85">
                  System Console
                </p>
                <p className="mt-2 text-sm font-medium text-white">SaaS operations workspace</p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-black/25 p-2 text-orange-300">
                <Layers3 className="size-4" />
              </div>
            </div>
            <p className="mt-3 text-sm leading-6 text-white/60">
              Tenant-aware Dashboard, Tenants, Users, Team Spaces, Storage, and system health are
              wired to live PECS backend contracts.
            </p>
          </div>
        </div>

        <nav className="flex gap-3 overflow-x-auto pb-1 lg:block lg:overflow-visible">
          {dashboardNavSections.map((section) => (
            <div className="min-w-fit space-y-2 lg:mb-5 lg:min-w-0" key={section.label}>
              <p className="hidden px-2 text-[0.68rem] font-semibold uppercase tracking-[0.26em] text-white/35 lg:block">
                {section.label}
              </p>
              <div className="flex gap-2 lg:flex-col">
                {section.items.map((item) => {
                  const active = isActivePath(pathname, item.href);

                  return (
                    <Link
                      aria-current={active ? "page" : undefined}
                      key={item.href}
                      className={cn(
                        "group relative flex min-w-[190px] items-start gap-3 overflow-hidden rounded-[1.35rem] border px-3.5 py-3.5 transition-all lg:min-w-0",
                        active
                          ? "border-orange-400/28 bg-[linear-gradient(135deg,rgba(249,115,22,0.18),rgba(255,255,255,0.05))] text-white shadow-[0_18px_50px_-26px_rgba(249,115,22,0.72)]"
                          : "border-transparent bg-white/0 text-white/72 hover:border-white/10 hover:bg-white/7 hover:text-white",
                      )}
                      href={item.href}
                    >
                      <span
                        className={cn(
                          "absolute top-3 bottom-3 left-0 w-1 rounded-r-full bg-transparent transition-colors",
                          active && "bg-orange-400",
                        )}
                      />
                      <div
                        className={cn(
                          "mt-0.5 rounded-2xl p-2 transition-colors",
                          active
                            ? "bg-orange-500 text-white shadow-[0_16px_32px_-20px_rgba(249,115,22,0.8)]"
                            : "bg-white/7 text-white/72 group-hover:bg-white/10",
                        )}
                      >
                        <item.icon className="size-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-semibold">{item.label}</p>
                          {active ? (
                            <span className="rounded-full bg-orange-400/18 px-2 py-0.5 text-[0.62rem] font-semibold uppercase tracking-[0.18em] text-orange-200">
                              Active
                            </span>
                          ) : null}
                        </div>
                        <p className="mt-1 hidden text-xs leading-5 text-white/48 lg:block">{item.description}</p>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="mt-auto rounded-[1.6rem] border border-white/10 bg-white/6 p-4 shadow-[0_18px_40px_-32px_rgba(0,0,0,0.82)]">
          <p className="text-[0.68rem] font-semibold uppercase tracking-[0.26em] text-orange-300/80">
            Workspace
          </p>
          <div className="mt-3 flex items-center justify-between gap-3">
            <p className="text-sm font-medium text-white">Backend contract synced</p>
            <span className="rounded-full bg-emerald-400/12 px-2.5 py-1 text-[0.65rem] font-semibold uppercase tracking-[0.18em] text-emerald-200">
              Live
            </span>
          </div>
          <p className="mt-2 text-sm leading-6 text-white/62">
            This console surfaces tenant mappings honestly and flags where deeper tenant isolation
            is still in progress.
          </p>
          <div className="mt-4 rounded-2xl border border-white/10 bg-black/25 px-3 py-2 text-xs text-white/72">
            API: {formatApiLabel(apiBaseUrl)}
          </div>
        </div>
      </div>
    </aside>
  );
}
