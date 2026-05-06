"use client";

import Link from "next/link";

import { Button } from "@/components/ui/button";

interface LegalConsentModalProps {
  loading?: boolean;
  onCancel: () => void;
  onConfirm: () => Promise<void>;
  onPrivacyChange: (value: boolean) => void;
  onTermsChange: (value: boolean) => void;
  open: boolean;
  privacyAccepted: boolean;
  termsAccepted: boolean;
}

export function LegalConsentModal({
  loading = false,
  onCancel,
  onConfirm,
  onPrivacyChange,
  onTermsChange,
  open,
  privacyAccepted,
  termsAccepted,
}: LegalConsentModalProps) {
  if (!open) {
    return null;
  }

  const canConfirm = termsAccepted && privacyAccepted && !loading;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#02060d]/78 px-4 backdrop-blur-[2px]"
      onClick={onCancel}
    >
      <div
        className="vanium-glass-elevated w-full max-w-lg rounded-[1.2rem] p-5"
        onClick={(event) => event.stopPropagation()}
      >
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-orange-300/90">Legal Consent</p>
        <h3 className="mt-2 text-lg font-semibold text-[var(--text-main)]">Review and accept</h3>
        <p className="mt-2 text-sm text-[var(--text-muted)]">
          Before creating your Vanium account, review and accept the required legal documents.
        </p>

        <div className="mt-4 space-y-3">
          <label className="flex items-start gap-3 rounded-lg border border-white/12 bg-white/6 p-3">
            <input
              checked={termsAccepted}
              className="mt-0.5 h-4 w-4 cursor-pointer rounded border border-[var(--input-hover-border)] bg-input text-orange-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
              onChange={(event) => onTermsChange(event.target.checked)}
              type="checkbox"
            />
            <span className="text-sm text-[var(--text-main)]">
              I agree to the{" "}
              <Link className="font-semibold text-[var(--auth-form-link)] hover:text-[var(--auth-form-link-hover)]" href="/legal/terms" rel="noopener noreferrer" target="_blank">
                Vanium Terms of Service
              </Link>
              .
            </span>
          </label>

          <label className="flex items-start gap-3 rounded-lg border border-white/12 bg-white/6 p-3">
            <input
              checked={privacyAccepted}
              className="mt-0.5 h-4 w-4 cursor-pointer rounded border border-[var(--input-hover-border)] bg-input text-orange-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
              onChange={(event) => onPrivacyChange(event.target.checked)}
              type="checkbox"
            />
            <span className="text-sm text-[var(--text-main)]">
              I acknowledge the{" "}
              <Link className="font-semibold text-[var(--auth-form-link)] hover:text-[var(--auth-form-link-hover)]" href="/legal/privacy" rel="noopener noreferrer" target="_blank">
                Vanium Privacy Policy
              </Link>
              .
            </span>
          </label>
        </div>

        <div className="mt-5 flex items-center justify-end gap-2">
          <Button className="h-9 rounded-lg px-3" onClick={onCancel} type="button" variant="ghost">
            Cancel
          </Button>
          <Button
            className="h-9 rounded-lg px-3"
            disabled={!canConfirm}
            onClick={() => void onConfirm()}
            type="button"
          >
            {loading ? "Creating account..." : "Create account"}
          </Button>
        </div>
      </div>
    </div>
  );
}
