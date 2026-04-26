"use client";

import Link from "next/link";
import { ArrowRight, CheckCircle2, FolderKanban, MailCheck, ShieldCheck } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

import { ApiError, registerUser, resendVerificationEmail } from "@/lib/api";
import { hasAuthToken } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LogoMark } from "@/components/ui/logo-mark";

export default function RegisterPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [registeredEmail, setRegisteredEmail] = useState<string | null>(null);

  useEffect(() => {
    if (hasAuthToken()) {
      router.replace("/dashboard");
    }
  }, [router]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoading(true);
    setError(null);
    setInfo(null);

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      setLoading(false);
      return;
    }

    try {
      const response = await registerUser({
        email,
        name,
        password,
      });
      setRegisteredEmail(response.email);
      setInfo(response.message);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Account registration failed.");
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (!registeredEmail) {
      return;
    }

    setResending(true);
    setInfo(null);

    try {
      const response = await resendVerificationEmail(registeredEmail);
      setInfo(response.message);
    } catch (cause) {
      if (cause instanceof ApiError) {
        setInfo(cause.message);
      } else {
        setInfo("Unable to resend verification email right now.");
      }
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
                  <p className="text-sm text-white/58">Public alpha registration</p>
                </div>
              </div>
            </div>

            <div className="max-w-md space-y-5">
              <span className="inline-flex rounded-full border border-orange-300/20 bg-orange-400/12 px-3 py-1 text-[0.68rem] font-semibold uppercase tracking-[0.24em] text-orange-300">
                Create Account
              </span>
              <h1 className="text-4xl font-semibold tracking-tight sm:text-[2.7rem]">
                Join PECS and verify your email in one clean flow.
              </h1>
              <p className="text-sm leading-7 text-white/68 sm:text-base">
                Start with your account, verify your email, then open your workspace home.
              </p>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-[1.6rem] border border-white/10 bg-white/6 p-4">
              <p className="text-[0.68rem] font-semibold uppercase tracking-[0.24em] text-orange-300/90">
                Email Verified
              </p>
              <div className="mt-3 flex items-center gap-2 text-sm font-medium text-white">
                <MailCheck className="size-4 text-orange-300" />
                Verification link flow
              </div>
              <p className="mt-2 text-sm leading-6 text-white/60">
                Verification keeps public alpha access clear and trusted.
              </p>
            </div>

            <div className="rounded-[1.6rem] border border-white/10 bg-white/6 p-4">
              <p className="text-[0.68rem] font-semibold uppercase tracking-[0.24em] text-orange-300/90">
                Workspace Ready
              </p>
              <div className="mt-3 flex items-center gap-2 text-sm font-medium text-white">
                <FolderKanban className="size-4 text-orange-300" />
                Calm onboarding
              </div>
              <p className="mt-2 text-sm leading-6 text-white/60">
                Verify once, then continue directly into your PECS home.
              </p>
            </div>
          </div>
        </section>

        <section className="flex items-center px-6 py-8 sm:px-10 lg:px-12">
          <div className="w-full space-y-6">
            {!registeredEmail ? (
              <form className="space-y-6" onSubmit={handleSubmit}>
                <div className="space-y-3">
                  <p className="text-[0.72rem] font-semibold uppercase tracking-[0.3em] text-orange-300">
                    New Account
                  </p>
                  <div className="space-y-2">
                    <h2 className="text-3xl font-semibold tracking-tight text-white">Create your PECS account</h2>
                    <p className="text-sm leading-6 text-slate-300">
                      Use your name, email, and password to begin.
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
                    <label className="text-sm font-medium text-slate-200" htmlFor="name">
                      Display name
                    </label>
                    <Input
                      id="name"
                      onChange={(event) => setName(event.target.value)}
                      placeholder="Your name"
                      required
                      value={name}
                    />
                  </div>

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
                      autoComplete="new-password"
                      id="password"
                      onChange={(event) => setPassword(event.target.value)}
                      placeholder="At least 8 characters"
                      required
                      type="password"
                      value={password}
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="text-sm font-medium text-slate-200" htmlFor="confirmPassword">
                      Confirm password
                    </label>
                    <Input
                      autoComplete="new-password"
                      id="confirmPassword"
                      onChange={(event) => setConfirmPassword(event.target.value)}
                      placeholder="Repeat your password"
                      required
                      type="password"
                      value={confirmPassword}
                    />
                  </div>
                </div>

                <Button className="h-11 w-full rounded-[1.2rem] text-sm" disabled={loading} type="submit">
                  {loading ? "Creating account..." : "Create account"}
                  <ArrowRight className="size-4" />
                </Button>

                <p className="text-center text-sm text-slate-300">
                  Already have an account?{" "}
                  <Link className="font-semibold text-orange-200 hover:text-orange-100" href="/login">
                    Sign in
                  </Link>
                </p>
              </form>
            ) : (
              <div className="space-y-6">
                <div className="space-y-3">
                  <p className="text-[0.72rem] font-semibold uppercase tracking-[0.3em] text-orange-300">
                    Check Your Email
                  </p>
                  <h2 className="text-3xl font-semibold tracking-tight text-white">One more step</h2>
                  <p className="text-sm leading-6 text-slate-300">
                    We sent a verification link to <span className="font-semibold text-slate-100">{registeredEmail}</span>.
                  </p>
                </div>

                <div className="rounded-[1.35rem] border border-emerald-400/20 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-100">
                  <div className="flex items-center gap-2 font-semibold">
                    <CheckCircle2 className="size-4" />
                    Account created
                  </div>
                  {info ? <p className="mt-2">{info}</p> : null}
                </div>

                <div className="rounded-[1.35rem] border border-white/8 bg-white/4 px-4 py-3 text-sm leading-6 text-slate-300">
                  <div className="flex items-center gap-2 text-slate-100">
                    <ShieldCheck className="size-4 text-orange-200" />
                    Need another verification email?
                  </div>
                  <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center">
                    <Button
                      className="h-10 rounded-[1rem] px-4"
                      disabled={resending}
                      onClick={() => void handleResend()}
                      type="button"
                      variant="outline"
                    >
                      {resending ? "Sending..." : "Resend verification email"}
                    </Button>
                    <Link className="text-sm text-slate-200 hover:text-white" href={`/verify-email?email=${encodeURIComponent(registeredEmail)}`}>
                      Open verification page
                    </Link>
                  </div>
                </div>

                <div className="flex flex-col gap-3 sm:flex-row">
                  <Button asChild className="h-11 rounded-[1.2rem] text-sm">
                    <Link href="/login">
                      Go to sign in
                      <ArrowRight className="size-4" />
                    </Link>
                  </Button>
                  <Button asChild className="h-11 rounded-[1.2rem] text-sm" type="button" variant="outline">
                    <Link href="/verify-email">I already clicked the link</Link>
                  </Button>
                </div>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
