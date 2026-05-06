"use client";

import type { ReactNode } from "react";
import { useEffect, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";

import { AppShell } from "@/components/layout/app-shell";
import { LoadingPanel } from "@/components/state/feedback-state";
import { clearAuthToken, getLoginRedirectForAuthStatus, hasAdminRoleAccess, hasAuthToken, SESSION_EXPIRED_REDIRECT, subscribeToAuth } from "@/lib/auth";
import { getMe, isAuthApiError } from "@/services/api-client";

export default function DashboardLayout({ children }: { children: ReactNode }) {
  const router = useRouter();
  // Cloudflare Access may gate host access, but native JWT session is still required here.
  const authorized = useSyncExternalStore(subscribeToAuth, hasAuthToken, () => false);
  const [sessionChecked, setSessionChecked] = useState(false);
  const [sessionAllowed, setSessionAllowed] = useState(false);

  useEffect(() => {
    if (!authorized) {
      setSessionAllowed(false);
      setSessionChecked(true);
      router.replace(SESSION_EXPIRED_REDIRECT);
      return;
    }

    let mounted = true;
    setSessionChecked(false);

    async function validateSession() {
      try {
        const profile = await getMe();
        if (!mounted) {
          return;
        }

        if (!hasAdminRoleAccess(profile.role, profile.is_admin)) {
          clearAuthToken();
          setSessionAllowed(false);
          router.replace(getLoginRedirectForAuthStatus(403));
          return;
        }

        setSessionAllowed(true);
      } catch (cause) {
        if (!mounted) {
          return;
        }

        if (isAuthApiError(cause)) {
          clearAuthToken();
          router.replace(getLoginRedirectForAuthStatus(cause.status));
          return;
        }
        setSessionAllowed(false);
        router.replace("/login?error=unavailable");
      } finally {
        if (mounted) {
          setSessionChecked(true);
        }
      }
    }

    void validateSession();

    return () => {
      mounted = false;
    };
  }, [authorized, router]);

  if (!authorized || !sessionChecked || !sessionAllowed) {
    return (
      <div className="flex min-h-screen items-center justify-center px-4">
        <LoadingPanel
          description="Preparing your admin workspace."
          title="Opening Vanium Admin"
        />
      </div>
    );
  }

  return <AppShell>{children}</AppShell>;
}
