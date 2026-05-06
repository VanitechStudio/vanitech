"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";

import { AppSidebar } from "@/components/layout/app-sidebar";
import { HeaderBar } from "@/components/layout/header-bar";

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();

  return (
    <div className="min-h-screen bg-transparent">
      <div className="vanium-shell-aura-primary pointer-events-none fixed inset-x-0 top-0 z-0 h-80 blur-3xl bg-[radial-gradient(circle_at_22%_-8%,rgba(249,115,22,0.14),transparent_72%)]" />
      <div className="vanium-shell-aura-secondary pointer-events-none fixed top-10 left-1/2 z-0 h-72 w-[56rem] -translate-x-1/2 rounded-full bg-sky-500/6 blur-3xl" />
      <div className="grid min-h-screen lg:grid-cols-[258px_minmax(0,1fr)]">
        <AppSidebar />
        <div className="min-w-0">
          <HeaderBar />
          <main className="mx-auto flex w-full max-w-[1200px] flex-col gap-8 px-4 py-8 sm:px-6 lg:px-8 lg:py-9">
            <div className="animate-[vanium-page-in_var(--motion-slow)_cubic-bezier(0.22,1,0.36,1)]" key={pathname}>
              {children}
            </div>
          </main>
        </div>
      </div>
    </div>
  );
}
