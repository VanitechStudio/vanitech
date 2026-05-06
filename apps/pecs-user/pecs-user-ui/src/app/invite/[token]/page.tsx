"use client";

import Link from "next/link";
import { AlertTriangle, ArrowRight, ShieldCheck } from "lucide-react";
import { useEffect, useState } from "react";

import { validateInviteToken } from "@/lib/api";
import type { InviteValidationResponse } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { LogoMark } from "@/components/ui/logo-mark";

interface InvitePageProps {
  params: {
    token: string;
  };
}

export default function InvitePage({ params }: InvitePageProps) {
  const token = params.token;
  const [loading, setLoading] = useState(true);
  const [validation, setValidation] = useState<InviteValidationResponse | null>(null);
  const [apiFailed, setApiFailed] = useState(false);

  useEffect(() => {
    let mounted = true;

    async function runValidation() {
      setLoading(true);
      setApiFailed(false);

      try {
        const response = await validateInviteToken(token);
        if (!mounted) {
          return;
        }
        setValidation(response);
      } catch {
        if (!mounted) {
          return;
        }
        setValidation(null);
        setApiFailed(true);
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    }

    void runValidation();

    return () => {
      mounted = false;
    };
  }, [token]);

  const registerWithInviteLink = `/register?invite=${encodeURIComponent(token)}`;
  const inviteIsValid = validation?.valid === true && validation.status === "valid";
  const inviteLabel = validation?.label?.trim() || null;
  const inviteEmail = validation?.target_email?.trim() || null;

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden px-4 py-10">
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute top-[-120px] left-[-80px] h-[360px] w-[360px] rounded-full bg-orange-500/18 blur-[140px]" />
        <div className="absolute right-[-120px] bottom-[-80px] h-[420px] w-[420px] rounded-full bg-sky-500/14 blur-[170px]" />
        <div
          aria-hidden
          className="absolute inset-0 opacity-[0.08]"
          style={{
            backgroundImage:
              "linear-gradient(to right, rgba(255,255,255,0.08) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.08) 1px, transparent 1px)",
            backgroundSize: "42px 42px",
          }}
        />
      </div>

      <div className="relative w-full max-w-2xl overflow-hidden rounded-[2rem] border border-white/10 bg-[#08111f]/84 p-8 shadow-[0_36px_120px_-80px_rgba(8,15,30,0.98)] backdrop-blur-xl transition-all duration-300 sm:p-10">
        <div className="flex items-center justify-center">
          <LogoMark className="justify-center" compact tone="light" />
        </div>

        <div className="mt-8 space-y-4 text-center">
          {loading ? (
            <div className="space-y-4">
              <div className="mx-auto size-10 animate-spin rounded-full border-2 border-orange-300/30 border-t-orange-400" />
              <h1 className="text-3xl font-semibold text-white">Validating invitation...</h1>
              <p className="text-sm leading-7 text-white/65">
                Please wait while we verify your access link.
              </p>
            </div>
          ) : apiFailed ? (
            <div className="space-y-4">
              <p className="text-[0.68rem] font-semibold uppercase tracking-[0.28em] text-red-300">Unable to validate invite</p>
              <h1 className="text-3xl font-semibold text-white">Something went wrong while validating your invite.</h1>
              <p className="text-sm leading-7 text-white/65">
                Please try again in a moment or continue to sign in.
              </p>
            </div>
          ) : inviteIsValid ? (
            <div className="space-y-4">
              <p className="text-[0.68rem] font-semibold uppercase tracking-[0.28em] text-orange-300">Invitation ready</p>
              <h1 className="text-3xl font-semibold text-white">You&apos;ve been invited to Vanium</h1>
              <p className="text-sm leading-7 text-white/65">
                Accept your invitation to create your account and start using a structured cloud workspace.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <p className="text-[0.68rem] font-semibold uppercase tracking-[0.28em] text-red-300">Invite unavailable</p>
              <h1 className="text-3xl font-semibold text-white">Invalid or expired invitation</h1>
              <p className="text-sm leading-7 text-white/65">
                This invite link is no longer valid. Please request a new invitation.
              </p>
            </div>
          )}
        </div>

        {!loading && inviteIsValid ? (
          <div className="mt-8 space-y-4 rounded-[1.5rem] border border-emerald-300/24 bg-emerald-500/10 p-5 text-sm text-emerald-100 transition-all duration-300">
            <p className="flex items-center justify-center gap-2 font-semibold">
              <ShieldCheck className="size-4 text-emerald-200" />
              Invitation verified
            </p>
            {inviteLabel ? (
              <p className="text-center text-emerald-100/90">
                Label: <span className="font-semibold">{inviteLabel}</span>
              </p>
            ) : null}
            {inviteEmail ? (
              <p className="text-center text-emerald-100/90">
                Invited email: <span className="font-semibold">{inviteEmail}</span>
              </p>
            ) : null}
          </div>
        ) : null}

        {!loading && !inviteIsValid && !apiFailed ? (
          <div className="mt-8 rounded-[1.5rem] border border-red-300/24 bg-red-500/10 p-5 text-sm text-red-100 transition-all duration-300">
            <p className="flex items-center justify-center gap-2 font-semibold">
              <AlertTriangle className="size-4 text-red-200" />
              Invalid invitation
            </p>
            {validation?.message ? (
              <p className="mt-2 text-center text-red-100/90">{validation.message}</p>
            ) : null}
          </div>
        ) : null}

        {!loading && apiFailed ? (
          <div className="mt-8 rounded-[1.5rem] border border-red-300/24 bg-red-500/10 p-5 text-sm text-red-100 transition-all duration-300">
            <p className="flex items-center justify-center gap-2 font-semibold">
              <AlertTriangle className="size-4 text-red-200" />
              Invite validation failed
            </p>
          </div>
        ) : null}

        <div className="mt-8 flex flex-wrap justify-center gap-3">
          {inviteIsValid ? (
            <Button asChild className="h-11 rounded-xl px-5 text-sm">
              <Link href={registerWithInviteLink}>
                Accept Invitation
                <ArrowRight className="size-4" />
              </Link>
            </Button>
          ) : null}
          {!inviteIsValid ? (
            <>
              <Button asChild className="h-11 rounded-xl px-5 text-sm" variant="outline">
                <Link href="/login">Go to Login</Link>
              </Button>
              <Button asChild className="h-11 rounded-xl px-5 text-sm" variant="outline">
                <Link href="/">Back to Home</Link>
              </Button>
            </>
          ) : (
            <Button asChild className="h-11 rounded-xl px-5 text-sm" variant="outline">
              <Link href="/login">Sign In</Link>
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
