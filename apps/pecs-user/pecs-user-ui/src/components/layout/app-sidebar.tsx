"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { HardDrive } from "lucide-react";

import { dashboardNavSections, isActivePath } from "@/lib/navigation";
import { cn } from "@/lib/utils";

export function AppSidebar() {
  const pathname = usePathname();

  return (
    <aside className="relative overflow-hidden border-b border-sidebar-border bg-[linear-gradient(180deg,#08111f_0%,#091426_56%,#07101d_100%)] text-sidebar-foreground lg:min-h-screen lg:border-r lg:border-b-0">
      <div className="absolute inset-y-0 right-0 w-px bg-white/6" />
      <div className="absolute top-0 right-0 h-44 w-44 rounded-full bg-orange-500/18 blur-3xl" />
      <div className="absolute bottom-0 left-0 h-28 w-28 rounded-full bg-sky-500/10 blur-3xl" />
      <div className="relative flex h-full flex-col gap-6 px-4 py-5 sm:px-6 lg:px-6 lg:py-8">
        <div className="space-y-5">
          <div className="rounded-[1.35rem] border border-white/10 bg-white/6 p-4">
            <Image
              alt="Vanium"
              className="h-auto w-full max-w-[170px] object-contain"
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
            <p className="mt-1 text-sm text-white/72">Simple cloud files and teamwork.</p>
          </div>
          <div className="rounded-[1.35rem] border border-white/10 bg-black/20 p-4">
            <p className="text-[0.68rem] font-semibold uppercase tracking-[0.24em] text-orange-300/84">
              User-first navigation
            </p>
            <p className="mt-2 text-sm leading-6 text-white/72">
              Home first, then My Files, Shared, Teams, Activity, Trash, and your plan.
            </p>
          </div>
        </div>

        <nav className="flex gap-3 overflow-x-auto pb-1 lg:block lg:overflow-visible">
          {dashboardNavSections.map((section) => (
            <div className="min-w-fit space-y-2 lg:mb-5 lg:min-w-0" key={section.label}>
              <p className="hidden px-2 text-[0.68rem] font-semibold uppercase tracking-[0.24em] text-white/35 lg:block">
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
                        "group relative flex min-w-[176px] items-start gap-3 overflow-hidden rounded-[1.1rem] border px-3 py-3 transition-all duration-300 ease-out hover:-translate-y-0.5 active:scale-[0.99] lg:min-w-0",
                        active
                          ? "border-orange-400/28 bg-[linear-gradient(135deg,rgba(249,115,22,0.2),rgba(255,255,255,0.05))] text-white shadow-[0_18px_50px_-26px_rgba(249,115,22,0.72)]"
                          : "border-transparent bg-white/0 text-white/72 hover:border-white/10 hover:bg-white/7 hover:text-white",
                      )}
                      href={item.href}
                    >
                      {active ? (
                        <span className="pointer-events-none absolute right-0 bottom-0 h-16 w-24 rounded-tl-full bg-orange-400/18 blur-2xl" />
                      ) : null}
                      <span
                        className={cn(
                          "absolute top-2.5 bottom-2.5 left-0 w-1 rounded-r-full bg-transparent transition-all duration-300",
                          active && "bg-orange-400",
                        )}
                      />
                      <div
                        className={cn(
                          "mt-0.5 rounded-xl p-2 transition-all duration-300",
                          active
                            ? "bg-orange-500 text-white shadow-[0_16px_32px_-20px_rgba(249,115,22,0.8)]"
                            : "bg-white/7 text-white/72 group-hover:bg-white/10",
                        )}
                      >
                        <item.icon className="size-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold">{item.label}</p>
                        <p className="mt-1 hidden text-xs leading-5 text-white/48 lg:block">{item.description}</p>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="mt-auto rounded-[1.35rem] border border-white/10 bg-white/6 p-4 shadow-[0_18px_40px_-32px_rgba(0,0,0,0.82)]">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-[0.68rem] font-semibold uppercase tracking-[0.24em] text-orange-300/80">
                Storage
              </p>
              <p className="mt-2 text-sm font-medium text-white">Need quota details?</p>
            </div>
            <div className="rounded-xl border border-white/10 bg-black/25 p-2 text-orange-300">
              <HardDrive className="size-4" />
            </div>
          </div>
          <p className="mt-2 text-sm leading-6 text-white/62">
            Open Storage / Plan in the sidebar to view quota and upgrade options.
          </p>
        </div>
      </div>
    </aside>
  );
}
