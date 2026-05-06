"use client";

import type { ReactNode } from "react";
import { useEffect, useSyncExternalStore } from "react";
import { usePathname, useRouter } from "next/navigation";

import { AppShell } from "@/components/layout/app-shell";
import { LoadingPanel } from "@/components/state/feedback-state";
import { hasAuthToken, subscribeToAuth } from "@/lib/auth";

export default function DashboardLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const authorized = useSyncExternalStore(subscribeToAuth, hasAuthToken, () => false);

  useEffect(() => {
    if (!authorized) {
      router.replace("/login");
    }
  }, [authorized, pathname, router]);

  if (!authorized) {
    return (
      <div className="flex min-h-screen items-center justify-center px-4">
        <LoadingPanel
          description="Checking your PECS admin session before we load the workspace shell."
          title="Securing your session"
        />
      </div>
    );
  }

  return <AppShell>{children}</AppShell>;
}
