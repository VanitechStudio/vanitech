"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

import { StorageUsageCard } from "@/components/layout/storage-usage-card";
import { dashboardNavSections, isActivePath } from "@/lib/navigation";
import { cn } from "@/lib/utils";
import { useWorkspaceContext } from "@/providers/workspace-provider";

export function AppSidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const { selectedWorkspace, summary, usage, plan } = useWorkspaceContext();

  return (
    <aside className="vanium-sidebar relative overflow-hidden border-b border-sidebar-border bg-[var(--shell-sidebar-surface)] text-sidebar-foreground shadow-[var(--sidebar-surface-shadow)] lg:min-h-screen lg:border-r lg:border-b-0">
      <div className="absolute inset-y-0 right-0 w-px bg-[var(--sidebar-separator)]" />
      <div className="vanium-sidebar-aura absolute top-0 right-0 h-44 w-44 rounded-full bg-orange-500/16 blur-3xl" />
      <div className="vanium-sidebar-aura-secondary absolute bottom-0 left-0 h-28 w-28 rounded-full bg-sky-500/10 blur-3xl" />

      <div className="relative flex h-full flex-col gap-10 px-4 py-6 sm:px-6 lg:px-6 lg:py-8">
        <div className="vanium-glass-soft rounded-[1.25rem] p-5">
          <Image
            alt="Vanium"
            className="h-auto w-full max-w-[172px] object-contain"
            height={1024}
            priority
            src="/branding/Vanium_Icon%2BWordmark.png"
            width={1536}
          />
          <div className="mt-3 flex items-center gap-2">
            <Image
              alt="Vanium icon"
              className="h-7 w-7 rounded-lg border border-white/10 bg-black/20 object-contain p-1"
              height={512}
              src="/branding/Vanium_Icon%20Only.png"
              width={512}
            />
            <p className="text-xs uppercase tracking-[0.22em] text-orange-300/84">by Vanitech</p>
          </div>
          <p className="mt-1 text-sm text-[var(--text-soft)]">Cloud storage and teamwork made simple.</p>
        </div>

        <nav className="vanium-scrollbar flex gap-5 overflow-x-auto pb-1 lg:block lg:overflow-visible">
          {dashboardNavSections.map((section) => (
            <div className="min-w-fit space-y-5 lg:mb-10 lg:min-w-0" key={section.label}>
              <p className="hidden px-2 text-[0.68rem] font-semibold uppercase tracking-[0.24em] text-[var(--text-soft)] lg:block">
                {section.label}
              </p>
              <div className="flex gap-4 lg:flex-col lg:gap-5">
                {section.items.map((item) => {
                  const active = isActivePath(pathname, item.href);

                  return (
                    <Link
                      aria-current={active ? "page" : undefined}
                      data-active={active ? "true" : "false"}
                      className={cn(
                        "vanium-sidebar-item group vanium-pressable relative flex min-w-[198px] items-start gap-3 overflow-hidden rounded-[1rem] border px-3.5 py-[1.125rem] transition-[transform,box-shadow,border-color,background-color,color] duration-200 ease-out lg:min-w-0",
                        active
                          ? "border-orange-300/48 bg-[linear-gradient(135deg,rgba(249,115,22,0.26),rgba(255,255,255,0.08))] text-white shadow-[0_24px_58px_-28px_rgba(249,115,22,0.8)]"
                          : "border-transparent bg-white/0 text-[var(--text-muted)] hover:-translate-y-0.5 hover:border-white/18 hover:bg-white/8 hover:text-[var(--text-main)] hover:shadow-[0_18px_40px_-30px_rgba(3,9,20,0.8)]",
                      )}
                      href={item.href}
                      key={item.href}
                    >
                      <div
                        className={cn(
                          "vanium-sidebar-item-icon mt-0.5 rounded-lg p-2.5 transition-all duration-200",
                          active
                            ? "bg-orange-500 text-white shadow-[0_20px_34px_-18px_rgba(249,115,22,0.82)]"
                            : "bg-white/7 text-[var(--text-muted)] group-hover:bg-white/12 group-hover:text-[var(--text-main)]",
                        )}
                      >
                        <item.icon className="size-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold">{item.label}</p>
                        <p className="mt-1 hidden text-xs leading-5 text-[var(--text-soft)] lg:block">{item.description}</p>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="mt-auto space-y-2">
          <p className="px-1 text-[0.68rem] font-semibold uppercase tracking-[0.24em] text-[var(--text-soft)]">
            {selectedWorkspace?.name ?? "Workspace"}
          </p>
          <StorageUsageCard
            onUpgrade={() => router.push("/dashboard/plan")}
            plan={summary?.plan ?? plan}
            quotaBytes={summary?.storage_quota_bytes ?? usage.quotaBytes}
            usedBytes={summary?.storage_used_bytes ?? usage.usedBytes}
            warning={summary?.usage_warning}
          />
        </div>
      </div>
    </aside>
  );
}
