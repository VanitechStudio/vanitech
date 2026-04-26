"use client";

import Link from "next/link";
import { ArrowRight, CheckCircle2, MailCheck, ShieldAlert, Sparkles } from "lucide-react";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";

import { ApiError, resendVerificationEmail, verifyEmailToken } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LogoMark } from "@/components/ui/logo-mark";

type VerifyState = "idle" | "verifying" | "success" | "error";

export default function VerifyEmailPage() {
  return (
    <Suspense
      fallback={
        <div className="relative flex min-h-screen items-center justify-center overflow-hidden px-4 py-10">
          <div className="absolute top-0 left-0 h-72 w-72 rounded-full bg-orange-400/18 blur-3xl" />
          <div className="absolute right-0 bottom-0 h-80 w-80 rounded-full bg-sky-500/12 blur-3xl" />
          <div className="relative w-full max-w-xl rounded-[2rem] border border-white/10 bg-[#08111f]/85 p-8 text-center text-slate-200 shadow-[0_30px_90px_-70px_rgba(8,15,30,0.98)]">
            Preparing verification...
          </div>
        </div>
      }
    >
      <VerifyEmailPageContent />
    </Suspense>
  );
}

function VerifyEmailPageContent() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token");
  const emailFromUrl = searchParams.get("email");

  const [email, setEmail] = useState(emailFromUrl ?? "");
  const [state, setState] = useState<VerifyState>(token ? "verifying" : "idle");
  const [message, setMessage] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [resending, setResending] = useState(false);

  useEffect(() => {
    setEmail(emailFromUrl ?? "");
  }, [emailFromUrl]);

  useEffect(() => {
    if (token === null || token.trim().length === 0) {
      setState("idle");
      return;
    }
    const verifyToken: string = token;

    let active = true;

    async function runVerification() {
      setState("verifying");
      setMessage(null);
      setErrorCode(null);

      try {
        const response = await verifyEmailToken(verifyToken);
        if (!active) {
          return;
        }
        setState("success");
        setMessage(response.message);
        if (response.email) {
          setEmail(response.email);
        }
      } catch (cause) {
        if (!active) {
          return;
        }
        if (cause instanceof ApiError) {
          setMessage(cause.message);
          setErrorCode(cause.code ?? null);
        } else {
          setMessage("Verification failed. Request a new verification email and try again.");
          setErrorCode("verification_failed");
        }
        setState("error");
      }
    }

    void runVerification();

    return () => {
      active = false;
    };
  }, [token]);

  const handleResend = async () => {
    if (!email.trim()) {
      setMessage("Enter your email to resend verification.");
      return;
    }

    setResending(true);
    setMessage(null);
    setErrorCode(null);

    try {
      const response = await resendVerificationEmail(email.trim());
      setMessage(response.message);
      setState("idle");
    } catch (cause) {
      if (cause instanceof ApiError) {
        setMessage(cause.message);
        setErrorCode(cause.code ?? null);
      } else {
        setMessage("Unable to resend verification email right now.");
      }
      setState("error");
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden px-4 py-10">
      <div className="absolute top-0 left-0 h-72 w-72 rounded-full bg-orange-400/18 blur-3xl" />
      <div className="absolute right-0 bottom-0 h-80 w-80 rounded-full bg-sky-500/12 blur-3xl" />

      <div className="relative grid w-full max-w-4xl overflow-hidden rounded-[2.2rem] border border-white/10 bg-[#08111f]/80 shadow-[0_36px_120px_-80px_rgba(8,15,30,0.98)] backdrop-blur-xl lg:grid-cols-[1.02fr_0.98fr]">
        <section className="flex flex-col justify-between gap-10 bg-[linear-gradient(180deg,#091426_0%,#08111f_100%)] px-8 py-10 text-white sm:px-10 lg:px-12">
          <div className="space-y-8">
            <div className="flex items-center gap-4">
              <LogoMark className="origin-left scale-[1.08]" compact tone="light" />
              <div className="space-y-1">
                <p className="text-[0.68rem] font-semibold uppercase tracking-[0.28em] text-orange-300/88">
                  Vanitech
                </p>
                <div>
                  <p className="text-xl font-semibold text-white sm:text-2xl">PECS Workspace</p>
                  <p className="text-sm text-white/58">Email verification</p>
                </div>
              </div>
            </div>

            <div className="max-w-md space-y-5">
              <span className="inline-flex rounded-full border border-orange-300/20 bg-orange-400/12 px-3 py-1 text-[0.68rem] font-semibold uppercase tracking-[0.24em] text-orange-300">
                Account Security
              </span>
              <h1 className="text-4xl font-semibold tracking-tight sm:text-[2.55rem]">
                Confirm your email to unlock your workspace.
              </h1>
              <p className="text-sm leading-7 text-white/68 sm:text-base">
                Verification keeps PECS access secure and predictable during public alpha.
              </p>
            </div>
          </div>

          <div className="rounded-[1.6rem] border border-white/10 bg-white/6 p-4">
            <div className="flex items-center gap-2 text-sm font-medium text-white">
              <Sparkles className="size-4 text-orange-300" />
              Clean link-based verification
            </div>
            <p className="mt-2 text-sm leading-6 text-white/60">
              Open the email link once, then continue in PECS without extra setup.
            </p>
          </div>
        </section>

        <section className="flex items-center px-6 py-8 sm:px-10 lg:px-12">
          <div className="w-full space-y-6">
            <div className="space-y-3">
              <p className="text-[0.72rem] font-semibold uppercase tracking-[0.3em] text-orange-300">
                Verify Email
              </p>
              <h2 className="text-3xl font-semibold tracking-tight text-white">
                {state === "success" ? "Email confirmed" : state === "verifying" ? "Verifying your link..." : "Check your verification status"}
              </h2>
              <p className="text-sm leading-6 text-slate-300">
                {state === "success"
                  ? "Your account is verified and ready."
                  : "Use your email to request another verification link if needed."}
              </p>
            </div>

            {state === "success" ? (
              <div className="rounded-[1.35rem] border border-emerald-400/20 bg-emerald-500/12 px-4 py-3 text-sm text-emerald-100">
                <div className="flex items-center gap-2 font-semibold">
                  <CheckCircle2 className="size-4" />
                  {message ?? "Email verified. Your workspace is ready."}
                </div>
              </div>
            ) : null}

            {state === "error" || state === "idle" ? (
              <div className="rounded-[1.35rem] border border-amber-400/20 bg-amber-500/10 px-4 py-3 text-sm text-amber-100">
                <div className="flex items-center gap-2 font-semibold">
                  <ShieldAlert className="size-4" />
                  {message ?? "Verification link not found. Request a new email below."}
                </div>
                {errorCode === "verification_token_expired" ? (
                  <p className="mt-2 text-amber-100/90">This link expired. Send a fresh verification email.</p>
                ) : null}
              </div>
            ) : null}

            {state !== "success" ? (
              <div className="space-y-3 rounded-[1.35rem] border border-white/8 bg-white/4 px-4 py-4">
                <label className="text-sm font-medium text-slate-200" htmlFor="email">
                  Email
                </label>
                <Input
                  autoComplete="email"
                  id="email"
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="you@example.com"
                  type="email"
                  value={email}
                />
                <Button className="h-11 w-full rounded-[1.2rem] text-sm" disabled={resending} onClick={() => void handleResend()} type="button">
                  <MailCheck className="size-4" />
                  {resending ? "Sending..." : "Resend verification email"}
                </Button>
              </div>
            ) : null}

            <div className="flex flex-col gap-3 sm:flex-row">
              <Button asChild className="h-11 rounded-[1.2rem] text-sm">
                <Link href="/login">
                  Go to sign in
                  <ArrowRight className="size-4" />
                </Link>
              </Button>
              <Button asChild className="h-11 rounded-[1.2rem] text-sm" type="button" variant="outline">
                <Link href="/register">Create another account</Link>
              </Button>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
