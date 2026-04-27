"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";

import { AppSidebar } from "@/components/layout/app-sidebar";
import { HeaderBar } from "@/components/layout/header-bar";

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();

  return (
    <div className="min-h-screen bg-transparent">
      <div className="pointer-events-none fixed inset-x-0 top-0 z-0 h-72 bg-[radial-gradient(circle_at_20%_0%,rgba(249,115,22,0.18),transparent_55%)]" />
      <div className="grid min-h-screen lg:grid-cols-[258px_minmax(0,1fr)]">
        <AppSidebar />
        <div className="min-w-0">
          <HeaderBar />
          <main className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
            <div className="animate-[vanium-page-in_320ms_cubic-bezier(0.22,1,0.36,1)]" key={pathname}>
              {children}
            </div>
          </main>
        </div>
      </div>
    </div>
  );
}
