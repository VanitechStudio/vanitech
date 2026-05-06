"use client";

import Link from "next/link";
import { ArrowRight, ShieldCheck, UsersRound, Database } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LogoMark } from "@/components/ui/logo-mark";
import { clearAuthToken, getAuthToken, hasAdminRoleAccess, setAuthToken } from "@/lib/auth";
import { ApiError, getFriendlyAuthError, getMeWithToken, login } from "@/services/api-client";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [checkingSession, setCheckingSession] = useState(true);

  useEffect(() => {
    const existingToken = getAuthToken();
    if (!existingToken) {
      setCheckingSession(false);
      return;
    }
    const sessionToken = existingToken;

    let mounted = true;

    async function validateExistingSession() {
      try {
        const profile = await getMeWithToken(sessionToken);
        if (!mounted) {
          return;
        }

        if (!hasAdminRoleAccess(profile.role, profile.is_admin)) {
          clearAuthToken();
          setError("This account does not have admin access.");
          setCheckingSession(false);
          return;
        }

        router.replace("/dashboard");
      } catch {
        if (!mounted) {
          return;
        }

        clearAuthToken();
        setCheckingSession(false);
      }
    }

    void validateExistingSession();

    return () => {
      mounted = false;
    };
  }, [router]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const errorCode = (params.get("error") || "").trim().toLowerCase();
    if (errorCode === "permission-denied" || errorCode === "forbidden") {
      setError("You do not have permission to access this panel.");
      return;
    }
    if (errorCode === "session-expired") {
      setError("Your session expired. Please sign in again.");
      return;
    }
    if (errorCode === "unavailable") {
      setError("Admin API is unreachable. Please check the backend connection.");
      return;
    }
    if (errorCode === "invalid-session") {
      setError("Your session expired. Please sign in again.");
      return;
    }
    if (errorCode === "logged-out") {
      setError("You have been signed out.");
      return;
    }
    if (errorCode === "rate-limited") {
      setError("Too many sign-in attempts. Please wait a moment and try again.");
      return;
    }
    if (errorCode === "forbidden-role") {
      setError("This account does not have access to Vanium Admin.");
    }
  }, []);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (loading || checkingSession) {
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const response = await login(email, password);
      const profile = await getMeWithToken(response.access_token);
      if (!hasAdminRoleAccess(profile.role, profile.is_admin)) {
        clearAuthToken();
        setError("This account does not have admin access.");
        return;
      }

      setAuthToken(response.access_token);
      router.replace("/dashboard");
    } catch (cause) {
      if (process.env.NODE_ENV !== "production") {
        if (cause instanceof ApiError) {
          console.warn("[vanium-admin] login_failed", {
            category: cause.category,
            endpoint: cause.endpointPath,
            status: cause.status,
          });
        } else {
          console.warn("[vanium-admin] login_failed", { category: "unknown" });
        }
      }

      if (cause instanceof ApiError && cause.status === 401) {
        setError("Invalid email or password.");
      } else if (cause instanceof ApiError && cause.status === 429) {
        setError("Too many sign-in attempts. Please wait a moment and try again.");
      } else if (cause instanceof ApiError && cause.status === 403) {
        setError("This account does not have admin access.");
      } else {
        setError(getFriendlyAuthError(cause));
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden px-4 py-10">
      <div className="absolute top-0 left-0 h-72 w-72 rounded-full bg-orange-400/18 blur-3xl" />
      <div className="absolute right-0 bottom-0 h-80 w-80 rounded-full bg-sky-500/12 blur-3xl" />

      <div className="relative grid w-full max-w-5xl overflow-hidden rounded-[2.2rem] border border-white/10 bg-[#08111f]/80 shadow-[0_36px_120px_-80px_rgba(8,15,30,0.98)] backdrop-blur-xl lg:grid-cols-[1.08fr_0.92fr]">
        <section className="auth-brand-panel flex flex-col justify-between gap-12 px-8 py-10 sm:px-10 lg:px-12">
          <div className="space-y-8">
            <div className="flex items-center gap-4">
              <LogoMark className="origin-left scale-[1.08]" compact tone="light" />
              <div className="space-y-1">
                <p className="text-[0.68rem] font-semibold uppercase tracking-[0.28em] text-orange-300/88">
                  Vanitech
                </p>
                <div>
                  <p className="text-xl font-semibold text-white sm:text-2xl">Vanium Admin</p>
                  <p className="text-sm text-white/58">Internal operations console</p>
                </div>
              </div>
            </div>

            <div className="max-w-md space-y-5">
              <span className="inline-flex rounded-full border border-orange-300/20 bg-orange-400/12 px-3 py-1 text-[0.68rem] font-semibold uppercase tracking-[0.24em] text-orange-300">
                Admin workspace
              </span>
              <h1 className="text-4xl font-semibold tracking-tight sm:text-[2.7rem]">
                Operate Vanium with control and clarity.
              </h1>
              <p className="text-sm leading-7 text-white/68 sm:text-base">
                Monitor users, storage, workspaces, and system readiness in one secure internal panel.
              </p>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-[1.6rem] border border-white/10 bg-white/6 p-4">
              <p className="text-[0.68rem] font-semibold uppercase tracking-[0.24em] text-orange-300/90">Users</p>
              <div className="mt-3 flex items-center gap-2 text-sm font-medium text-white">
                <UsersRound className="size-4 text-orange-300" />
                Account oversight
              </div>
            </div>
            <div className="rounded-[1.6rem] border border-white/10 bg-white/6 p-4">
              <p className="text-[0.68rem] font-semibold uppercase tracking-[0.24em] text-orange-300/90">Storage</p>
              <div className="mt-3 flex items-center gap-2 text-sm font-medium text-white">
                <Database className="size-4 text-orange-300" />
                Usage visibility
              </div>
            </div>
            <div className="rounded-[1.6rem] border border-white/10 bg-white/6 p-4 sm:col-span-3 lg:col-span-1">
              <p className="text-[0.68rem] font-semibold uppercase tracking-[0.24em] text-orange-300/90">Security</p>
              <div className="mt-3 flex items-center gap-2 text-sm font-medium text-white">
                <ShieldCheck className="size-4 text-orange-300" />
                Protected access
              </div>
            </div>
          </div>
        </section>

        <section className="auth-form-panel flex items-center justify-center px-6 py-8 sm:px-10 lg:px-12">
          <form className="auth-form-card w-full max-w-[450px] space-y-6 rounded-[1.65rem] p-6 sm:p-7" onSubmit={handleSubmit}>
            <div className="space-y-3">
              <p className="text-[0.72rem] font-semibold uppercase tracking-[0.3em] text-[var(--auth-form-tag)]">
                Admin sign in
              </p>
              <div className="space-y-2">
                <h2 className="text-3xl font-semibold tracking-tight text-[var(--auth-form-title)]">Welcome back</h2>
                <p className="text-sm leading-6 text-[var(--auth-form-subtitle)]">
                  Sign in to open your Vanium Admin dashboard.
                </p>
              </div>
            </div>

            {error ? (
              <div className="rounded-[1.35rem] border border-red-400/24 bg-red-500/12 px-4 py-3 text-sm font-medium text-red-700 dark:text-red-100">
                {error}
              </div>
            ) : null}

            <div className="space-y-4">
              <div className="space-y-2">
                <label className="text-sm font-medium text-[var(--auth-form-label)]" htmlFor="email">
                  Email
                </label>
                <Input
                  autoComplete="email"
                  disabled={loading || checkingSession}
                  id="email"
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="you@example.com"
                  required
                  type="email"
                  value={email}
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium text-[var(--auth-form-label)]" htmlFor="password">
                  Password
                </label>
                <Input
                  autoComplete="current-password"
                  disabled={loading || checkingSession}
                  id="password"
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="Enter your password"
                  required
                  type="password"
                  value={password}
                />
              </div>
            </div>

            <Button className="h-11 w-full rounded-[1.2rem] text-sm" disabled={loading || checkingSession} type="submit">
              {checkingSession ? "Checking session..." : loading ? "Signing in..." : "Enter admin dashboard"}
              <ArrowRight className="size-4" />
            </Button>

            <p className="text-center text-sm text-[var(--auth-form-subtitle)]">
              Need the user workspace?{" "}
              <Link className="font-semibold text-[var(--auth-form-link)] hover:text-[var(--auth-form-link-hover)]" href={process.env.NEXT_PUBLIC_APP_URL ?? "https://vanium.cloud"}>
                Open Vanium
              </Link>
            </p>
          </form>
        </section>
      </div>
    </div>
  );
}
