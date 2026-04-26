"use client";

import Link from "next/link";
import { ArrowRight, FolderKanban, ShieldCheck, Sparkles } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LogoMark } from "@/components/ui/logo-mark";
import { ApiError, login, resendVerificationEmail } from "@/lib/api";
import { hasAuthToken, setAuthToken } from "@/lib/auth";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [resendInfo, setResendInfo] = useState<string | null>(null);
  const [verificationPendingEmail, setVerificationPendingEmail] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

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
      setAuthToken(response.access_token);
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
        <section className="flex flex-col justify-between gap-12 bg-[linear-gradient(180deg,#091426_0%,#08111f_100%)] px-8 py-10 text-white sm:px-10 lg:px-12">
          <div className="space-y-8">
            <div className="flex items-center gap-4">
              <LogoMark className="origin-left scale-[1.08]" compact tone="light" />
              <div className="space-y-1">
                <p className="text-[0.68rem] font-semibold uppercase tracking-[0.28em] text-orange-300/88">
                  Vanitech
                </p>
                <div>
                  <p className="text-xl font-semibold text-white sm:text-2xl">PECS Workspace</p>
                  <p className="text-sm text-white/58">Secure user workspace</p>
                </div>
              </div>
            </div>

            <div className="max-w-md space-y-5">
              <span className="inline-flex rounded-full border border-orange-300/20 bg-orange-400/12 px-3 py-1 text-[0.68rem] font-semibold uppercase tracking-[0.24em] text-orange-300">
                User Experience
              </span>
              <h1 className="text-4xl font-semibold tracking-tight sm:text-[2.7rem]">
                A calmer front door into your PECS work.
              </h1>
              <p className="text-sm leading-7 text-white/68 sm:text-base">
                Sign in to start at Home, then move into storage, rooms, shared work, and activity when
                you need them.
              </p>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-[1.6rem] border border-white/10 bg-white/6 p-4">
              <p className="text-[0.68rem] font-semibold uppercase tracking-[0.24em] text-orange-300/90">
                Dashboard First
              </p>
              <div className="mt-3 flex items-center gap-2 text-sm font-medium text-white">
                <Sparkles className="size-4 text-orange-300" />
                Home before deep workflows
              </div>
              <p className="mt-2 text-sm leading-6 text-white/60">
                Start from Home before jumping into deeper workflows.
              </p>
            </div>

            <div className="rounded-[1.6rem] border border-white/10 bg-white/6 p-4">
              <p className="text-[0.68rem] font-semibold uppercase tracking-[0.24em] text-orange-300/90">
                Secure Access
              </p>
              <div className="mt-3 flex items-center gap-2 text-sm font-medium text-white">
                <FolderKanban className="size-4 text-orange-300" />
                Built for everyday flow
              </div>
              <p className="mt-2 text-sm leading-6 text-white/60">
                Move through Home, Storage, Rooms, and Shared Work from one clear entry point.
              </p>
            </div>
          </div>
        </section>

        <section className="flex items-center px-6 py-8 sm:px-10 lg:px-12">
          <form className="w-full space-y-6" onSubmit={handleSubmit}>
            <div className="space-y-3">
              <p className="text-[0.72rem] font-semibold uppercase tracking-[0.3em] text-orange-300">
                Workspace Access
              </p>
              <div className="space-y-2">
                <h2 className="text-3xl font-semibold tracking-tight text-white">Sign in to PECS Workspace</h2>
                <p className="text-sm leading-6 text-slate-300">
                  Use your PECS account to continue your workspace.
                </p>
              </div>
            </div>

            {error ? (
              <div className="rounded-[1.35rem] border border-red-400/20 bg-red-500/12 px-4 py-3 text-sm font-medium text-red-100">
                {error}
              </div>
            ) : null}

            <div className="space-y-4">
              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-200" htmlFor="email">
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
                <label className="text-sm font-medium text-slate-200" htmlFor="password">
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
            </div>

            <Button className="h-11 w-full rounded-[1.2rem] text-sm" disabled={loading} type="submit">
              {loading ? "Signing in..." : "Enter workspace"}
              <ArrowRight className="size-4" />
            </Button>

            <p className="text-center text-sm text-slate-300">
              New to PECS?{" "}
              <Link className="font-semibold text-orange-200 hover:text-orange-100" href="/register">
                Create an account
              </Link>
            </p>

            {verificationPendingEmail ? (
              <div className="rounded-[1.35rem] border border-amber-400/20 bg-amber-500/12 px-4 py-3 text-sm leading-6 text-amber-100">
                <p className="font-semibold">Verify your email to continue</p>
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
                  <Link className="text-sm text-amber-100/90 hover:text-amber-50" href="/verify-email">
                    Open verification page
                  </Link>
                </div>
                {resendInfo ? <p className="mt-2 text-sm text-amber-100/90">{resendInfo}</p> : null}
              </div>
            ) : null}

            <div className="rounded-[1.35rem] border border-white/8 bg-white/4 px-4 py-3 text-sm leading-6 text-slate-300">
              <div className="flex items-center gap-2 text-slate-100">
                <ShieldCheck className="size-4 text-orange-200" />
                Secure session
              </div>
              <p className="mt-2">
                You stay signed in on this device. If your session expires, PECS will return you here.
              </p>
            </div>
          </form>
        </section>
      </div>
    </div>
  );
}
