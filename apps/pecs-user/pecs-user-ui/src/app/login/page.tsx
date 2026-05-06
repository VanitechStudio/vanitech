"use client";

import Link from "next/link";
import { ArrowRight, Eye, History, ShieldCheck } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LogoMark } from "@/components/ui/logo-mark";
import { ApiError, login, resendVerificationEmail } from "@/lib/api";
import { getRememberMePreference, hasAuthToken, setAuthToken, setRememberMePreference } from "@/lib/auth";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(false);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [resendInfo, setResendInfo] = useState<string | null>(null);
  const [verificationPendingEmail, setVerificationPendingEmail] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setRememberMe(getRememberMePreference());
  }, []);

  useEffect(() => {
    if (hasAuthToken()) {
      router.replace("/dashboard");
    }
  }, [router]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoading(true);
    setError(null);
    setResendInfo(null);
    setVerificationPendingEmail(null);

    try {
      const response = await login(email, password);
      setAuthToken(response.access_token, { rememberMe });
      router.replace("/dashboard");
    } catch (cause) {
      if (cause instanceof ApiError && cause.code === "email_not_verified") {
        const payloadEmail =
          cause.payload && typeof cause.payload.email === "string" ? cause.payload.email : email.trim().toLowerCase();
        setVerificationPendingEmail(payloadEmail || email.trim());
        setError(cause.message);
      } else {
        setError(cause instanceof Error ? cause.message : "Login failed");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleResendVerification = async () => {
    if (!verificationPendingEmail) {
      return;
    }

    setResending(true);
    setResendInfo(null);

    try {
      const response = await resendVerificationEmail(verificationPendingEmail);
      setResendInfo(response.message);
    } catch (cause) {
      setResendInfo(cause instanceof Error ? cause.message : "Unable to resend verification email right now.");
    } finally {
      setResending(false);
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
                  <p className="text-xl font-semibold text-white sm:text-2xl">Vanium</p>
                  <p className="text-sm text-white/58">Secure cloud storage workspace</p>
                </div>
              </div>
            </div>

            <div className="max-w-md space-y-5">
              <span className="inline-flex rounded-full border border-orange-300/20 bg-orange-400/12 px-3 py-1 text-[0.68rem] font-semibold uppercase tracking-[0.24em] text-orange-300">
                Trusted workspace access
              </span>
              <h1 className="text-4xl font-semibold tracking-tight sm:text-[2.7rem]">
                Built for teams that need control and clarity.
              </h1>
              <p className="text-sm leading-7 text-white/68 sm:text-base">
                Vanium provides secure storage for teams and organizations with controlled access,
                activity tracking, and encrypted connections in transit. Built for document control.
              </p>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-[1.6rem] border border-white/10 bg-white/6 p-4">
              <p className="text-[0.68rem] font-semibold uppercase tracking-[0.24em] text-orange-300/90">
                Controlled Access
              </p>
              <div className="mt-3 flex items-center gap-2 text-sm font-medium text-white">
                <ShieldCheck className="size-4 text-orange-300" />
                Roles and permissions
              </div>
              <p className="mt-2 text-sm leading-6 text-white/60">
                Keep files available to the right people with workspace-level access control.
              </p>
            </div>

            <div className="rounded-[1.6rem] border border-white/10 bg-white/6 p-4">
              <p className="text-[0.68rem] font-semibold uppercase tracking-[0.24em] text-orange-300/90">
                Activity History
              </p>
              <div className="mt-3 flex items-center gap-2 text-sm font-medium text-white">
                <History className="size-4 text-orange-300" />
                Activity tracking
              </div>
              <p className="mt-2 text-sm leading-6 text-white/60">
                Review upload, rename, and delete events with clear historical visibility.
              </p>
            </div>

            <div className="rounded-[1.6rem] border border-white/10 bg-white/6 p-4 sm:col-span-3 lg:col-span-1">
              <p className="text-[0.68rem] font-semibold uppercase tracking-[0.24em] text-orange-300/90">
                Secure File Preview
              </p>
              <div className="mt-3 flex items-center gap-2 text-sm font-medium text-white">
                <Eye className="size-4 text-orange-300" />
                In-app preview
              </div>
              <p className="mt-2 text-sm leading-6 text-white/60">
                Preview supported files inside Vanium over encrypted connections in transit.
              </p>
            </div>
          </div>
        </section>

        <section className="auth-form-panel flex items-center justify-center px-6 py-8 sm:px-10 lg:px-12">
          <form className="auth-form-card w-full max-w-[450px] space-y-6 rounded-[1.65rem] p-6 sm:p-7" onSubmit={handleSubmit}>
            <div className="space-y-3">
              <p className="text-[0.72rem] font-semibold uppercase tracking-[0.3em] text-[var(--auth-form-tag)]">
                Account Access
              </p>
              <div className="space-y-2">
                <h2 className="text-3xl font-semibold tracking-tight text-[var(--auth-form-title)]">Sign in to Vanium</h2>
                <p className="text-sm leading-6 text-[var(--auth-form-subtitle)]">
                  Continue to your secure workspace for files, teams, and document control.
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
                  id="password"
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="Enter your password"
                  required
                  type="password"
                  value={password}
                />
              </div>

              <label
                className="flex items-center justify-between gap-3 rounded-[1rem] border border-white/10 bg-white/6 px-3 py-2.5"
                htmlFor="remember-me"
              >
                <span className="flex items-center gap-3 text-sm text-[var(--auth-form-label)]">
                  <input
                    checked={rememberMe}
                    className="h-4 w-4 cursor-pointer rounded border border-[var(--input-hover-border)] bg-input text-orange-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
                    id="remember-me"
                    onChange={(event) => {
                      const nextValue = event.target.checked;
                      setRememberMe(nextValue);
                      setRememberMePreference(nextValue);
                    }}
                    type="checkbox"
                  />
                  Remember me
                </span>
                <span className="text-xs text-[var(--auth-form-subtitle)]">Keep me signed in</span>
              </label>
            </div>

            <Button className="h-11 w-full rounded-[1.2rem] text-sm" disabled={loading} type="submit">
              {loading ? "Signing in..." : "Enter workspace"}
              <ArrowRight className="size-4" />
            </Button>

            <p className="text-center text-sm text-[var(--auth-form-subtitle)]">
              New to Vanium?{" "}
              <Link className="font-semibold text-[var(--auth-form-link)] hover:text-[var(--auth-form-link-hover)]" href="/register">
                Create an account
              </Link>
            </p>

            {verificationPendingEmail ? (
              <div className="rounded-[1.35rem] border border-amber-400/24 bg-amber-500/12 px-4 py-3 text-sm leading-6 text-amber-800 dark:text-amber-100">
                <p className="font-semibold text-amber-900 dark:text-amber-100">Verify your email to continue</p>
                <p className="mt-1">
                  {verificationPendingEmail}
                </p>
                <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <Button
                    className="h-9 rounded-[1rem] px-4"
                    disabled={resending}
                    onClick={() => void handleResendVerification()}
                    type="button"
                    variant="outline"
                  >
                    {resending ? "Sending..." : "Resend verification email"}
                  </Button>
                  <Link className="text-sm text-amber-800 hover:text-amber-900 dark:text-amber-100/90 dark:hover:text-amber-50" href="/verify-email">
                    Open verification page
                  </Link>
                </div>
                {resendInfo ? (
                  <p className="mt-2 text-sm text-amber-800 dark:text-amber-100/90">{resendInfo}</p>
                ) : null}
              </div>
            ) : null}

            <div className="rounded-[1.35rem] border border-[var(--auth-form-note-border)] bg-[var(--auth-form-note-bg)] px-4 py-3 text-sm leading-6 text-[var(--auth-form-note-text)]">
              <div className="flex items-center gap-2 text-[var(--auth-form-note-title)]">
                <ShieldCheck className="size-4 text-orange-500 dark:text-orange-200" />
                Secure sign-in session
              </div>
              <p className="mt-2">
                Protected account access for Vanium workspaces.
              </p>
              <p className="mt-2">
                Your connection is encrypted in transit while signing in and using Vanium.
                If your session expires, Vanium returns you here.
              </p>
            </div>
          </form>
        </section>
      </div>
    </div>
  );
}
