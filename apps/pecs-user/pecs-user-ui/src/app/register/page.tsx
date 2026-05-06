"use client";

import Link from "next/link";
import { ArrowRight, CheckCircle2, FolderKanban, MailCheck, ShieldCheck } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

import { ApiError, registerUser, resendVerificationEmail, validateInviteToken } from "@/lib/api";
import { hasAuthToken } from "@/lib/auth";
import type { InviteValidationResponse } from "@/lib/types";
import { LegalConsentModal } from "@/components/modals/legal-consent-modal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LogoMark } from "@/components/ui/logo-mark";

const TERMS_VERSION = "vanium-beta-2026-05";
const PRIVACY_VERSION = "vanium-beta-2026-05";

export default function RegisterPage() {
  const router = useRouter();
  const [inviteToken, setInviteToken] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [registeredEmail, setRegisteredEmail] = useState<string | null>(null);
  const [showConsentModal, setShowConsentModal] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [privacyAccepted, setPrivacyAccepted] = useState(false);
  const [inviteValidation, setInviteValidation] = useState<InviteValidationResponse | null>(null);
  const [inviteValidationLoading, setInviteValidationLoading] = useState(false);
  const [inviteValidationError, setInviteValidationError] = useState<string | null>(null);

  useEffect(() => {
    if (hasAuthToken()) {
      router.replace("/dashboard");
    }
  }, [router]);

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    const params = new URLSearchParams(window.location.search);
    setInviteToken((params.get("invite") || "").trim());
  }, []);

  useEffect(() => {
    let mounted = true;

    if (!inviteToken) {
      setInviteValidation(null);
      setInviteValidationError(null);
      setInviteValidationLoading(false);
      return () => {
        mounted = false;
      };
    }

    async function runInviteValidation() {
      setInviteValidationLoading(true);
      setInviteValidationError(null);
      try {
        const response = await validateInviteToken(inviteToken);
        if (!mounted) {
          return;
        }
        setInviteValidation(response);
        if (!response.valid) {
          setInviteValidationError(response.message || "This invitation link is not available.");
        }
      } catch (cause) {
        if (!mounted) {
          return;
        }
        setInviteValidation(null);
        setInviteValidationError(cause instanceof Error ? cause.message : "Unable to validate your invitation.");
      } finally {
        if (mounted) {
          setInviteValidationLoading(false);
        }
      }
    }

    void runInviteValidation();

    return () => {
      mounted = false;
    };
  }, [inviteToken]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setInfo(null);

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    if (inviteToken && inviteValidationLoading) {
      setError("Please wait while we validate your invitation.");
      return;
    }

    if (inviteToken && inviteValidation && !inviteValidation.valid) {
      setError(inviteValidation.message || "This invitation is not available.");
      return;
    }

    if (inviteToken && inviteValidationError) {
      setError(inviteValidationError);
      return;
    }

    setTermsAccepted(false);
    setPrivacyAccepted(false);
    setShowConsentModal(true);
  };

  const handleConfirmRegistration = async () => {
    if (!termsAccepted || !privacyAccepted) {
      return;
    }

    setLoading(true);
    setError(null);
    setInfo(null);

    try {
      const response = await registerUser({
        email,
        name,
        password,
        inviteToken: inviteToken || undefined,
        acceptedTerms: true,
        acceptedPrivacy: true,
        termsVersion: TERMS_VERSION,
        privacyVersion: PRIVACY_VERSION,
      });
      setRegisteredEmail(response.email);
      setInfo(response.message);
      setShowConsentModal(false);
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
      <LegalConsentModal
        loading={loading}
        onCancel={() => setShowConsentModal(false)}
        onConfirm={handleConfirmRegistration}
        onPrivacyChange={setPrivacyAccepted}
        onTermsChange={setTermsAccepted}
        open={showConsentModal}
        privacyAccepted={privacyAccepted}
        termsAccepted={termsAccepted}
      />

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
                  <p className="text-sm text-white/58">Create your secure workspace</p>
                </div>
              </div>
            </div>

            <div className="max-w-md space-y-5">
              <span className="inline-flex rounded-full border border-orange-300/20 bg-orange-400/12 px-3 py-1 text-[0.68rem] font-semibold uppercase tracking-[0.24em] text-orange-300">
                Create Account
              </span>
              <h1 className="text-4xl font-semibold tracking-tight sm:text-[2.7rem]">
                Join Vanium and start your workspace in one clean flow.
              </h1>
              <p className="text-sm leading-7 text-white/68 sm:text-base">
                Create your account, verify your email, then open your workspace home.
              </p>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-[1.6rem] border border-white/10 bg-white/6 p-4">
              <p className="text-[0.68rem] font-semibold uppercase tracking-[0.24em] text-orange-300/90">
                Email verification
              </p>
              <div className="mt-3 flex items-center gap-2 text-sm font-medium text-white">
                <MailCheck className="size-4 text-orange-300" />
                Secure account confirmation
              </div>
              <p className="mt-2 text-sm leading-6 text-white/60">
                Verify your email to keep your workspace secure and trusted.
              </p>
            </div>

            <div className="rounded-[1.6rem] border border-white/10 bg-white/6 p-4">
              <p className="text-[0.68rem] font-semibold uppercase tracking-[0.24em] text-orange-300/90">
                Workspace access
              </p>
              <div className="mt-3 flex items-center gap-2 text-sm font-medium text-white">
                <FolderKanban className="size-4 text-orange-300" />
                Access after verification
              </div>
              <p className="mt-2 text-sm leading-6 text-white/60">
                After verification, continue directly into your Vanium workspace.
              </p>
            </div>
          </div>
        </section>

        <section className="auth-form-panel flex items-center justify-center px-6 py-8 sm:px-10 lg:px-12">
          <div className="auth-form-card w-full max-w-[450px] space-y-6 rounded-[1.65rem] p-6 sm:p-7">
            {!registeredEmail ? (
              <form className="space-y-6" onSubmit={handleSubmit}>
                <div className="space-y-3">
                  <p className="text-[0.72rem] font-semibold uppercase tracking-[0.3em] text-[var(--auth-form-tag)]">
                    New Account
                  </p>
                  <div className="space-y-2">
                    <h2 className="text-3xl font-semibold tracking-tight text-[var(--auth-form-title)]">
                      Create your Vanium account
                    </h2>
                    <p className="text-sm leading-6 text-[var(--auth-form-subtitle)]">
                      Use your name, email, and password to begin.
                    </p>
                  </div>
                </div>

                {error ? (
                  <div className="rounded-[1.35rem] border border-red-400/24 bg-red-500/12 px-4 py-3 text-sm font-medium text-red-700 dark:text-red-100">
                    {error}
                  </div>
                ) : null}

                {inviteToken ? (
                  <div
                    className={`rounded-[1.2rem] border px-4 py-3 text-sm ${
                      inviteValidationLoading
                        ? "border-orange-400/24 bg-orange-500/10 text-orange-900 dark:text-orange-100"
                        : inviteValidation?.valid
                          ? "border-emerald-400/24 bg-emerald-500/10 text-emerald-800 dark:text-emerald-100"
                          : "border-red-400/24 bg-red-500/10 text-red-700 dark:text-red-100"
                    }`}
                  >
                    {inviteValidationLoading ? (
                      "Validating your invitation link..."
                    ) : inviteValidation?.valid ? (
                      <>
                        Invitation accepted for registration.
                        {inviteValidation.target_email ? ` Intended recipient: ${inviteValidation.target_email}.` : ""}
                      </>
                    ) : (
                      inviteValidationError || inviteValidation?.message || "This invitation link is unavailable."
                    )}
                  </div>
                ) : (
                  <div className="rounded-[1.2rem] border border-white/12 bg-white/6 px-4 py-3 text-sm text-[var(--auth-form-subtitle)]">
                    Closed beta access may require an invitation link.
                  </div>
                )}

                <div className="space-y-4">
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-[var(--auth-form-label)]" htmlFor="name">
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
                    <label className="text-sm font-medium text-[var(--auth-form-label)]" htmlFor="confirmPassword">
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

                <Button className="h-11 w-full rounded-[1.2rem] text-sm" disabled={loading || inviteValidationLoading} type="submit">
                  {loading ? "Creating account..." : "Create account"}
                  <ArrowRight className="size-4" />
                </Button>

                <p className="text-center text-xs text-[var(--auth-form-subtitle)]">
                  Email verification helps keep your workspace secure.
                </p>

                <p className="text-center text-sm text-[var(--auth-form-subtitle)]">
                  Already have an account?{" "}
                  <Link className="font-semibold text-[var(--auth-form-link)] hover:text-[var(--auth-form-link-hover)]" href="/login">
                    Sign in
                  </Link>
                </p>
              </form>
            ) : (
              <div className="space-y-6">
                <div className="space-y-3">
                  <p className="text-[0.72rem] font-semibold uppercase tracking-[0.3em] text-[var(--auth-form-tag)]">
                    Check Your Email
                  </p>
                  <h2 className="text-3xl font-semibold tracking-tight text-[var(--auth-form-title)]">One more step</h2>
                  <p className="text-sm leading-6 text-[var(--auth-form-subtitle)]">
                    We sent a verification link to{" "}
                    <span className="font-semibold text-[var(--auth-form-title)]">{registeredEmail}</span>.
                  </p>
                </div>

                <div className="rounded-[1.35rem] border border-emerald-400/24 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-800 dark:text-emerald-100">
                  <div className="flex items-center gap-2 font-semibold">
                    <CheckCircle2 className="size-4" />
                    Account created
                  </div>
                  {info ? <p className="mt-2">{info}</p> : null}
                </div>

                <div className="rounded-[1.35rem] border border-[var(--auth-form-note-border)] bg-[var(--auth-form-note-bg)] px-4 py-3 text-sm leading-6 text-[var(--auth-form-note-text)]">
                  <div className="flex items-center gap-2 text-[var(--auth-form-note-title)]">
                    <ShieldCheck className="size-4 text-orange-500 dark:text-orange-200" />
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
                    <Link
                      className="text-sm text-[var(--auth-form-link)] hover:text-[var(--auth-form-link-hover)]"
                      href={`/verify-email?email=${encodeURIComponent(registeredEmail)}`}
                    >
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
