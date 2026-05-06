import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export default function PrivacyPolicyPage() {
  return (
    <main className="relative min-h-screen px-4 py-10 sm:px-8">
      <div className="mx-auto w-full max-w-4xl space-y-8">
        <Link
          className="inline-flex items-center gap-2 text-sm font-medium text-[var(--auth-form-link)] hover:text-[var(--auth-form-link-hover)]"
          href="/register"
        >
          <ArrowLeft className="size-4" />
          Back to register
        </Link>

        <section className="vanium-glass-elevated rounded-[1.4rem] p-6 sm:p-8">
          <p className="text-xs font-semibold uppercase tracking-[0.24em] text-orange-300/90">Vanium Legal</p>
          <h1 className="mt-3 text-3xl font-semibold text-[var(--text-main)]">Privacy Policy</h1>
          <p className="mt-2 text-sm text-[var(--text-muted)]">
            Effective for Vanium beta users. Vanium is operated by Vanitech on a best-effort basis during beta.
          </p>
        </section>

        <section className="space-y-6 rounded-[1.4rem] border border-white/12 bg-white/6 p-6 sm:p-8">
          <div className="space-y-2">
            <h2 className="text-xl font-semibold text-[var(--text-main)]">Data we collect</h2>
            <p className="text-sm text-[var(--text-muted)]">
              We collect account information such as email address, display name, password hash, and account metadata
              needed to provide workspace access.
            </p>
          </div>

          <div className="space-y-2">
            <h2 className="text-xl font-semibold text-[var(--text-main)]">Storage and usage data</h2>
            <p className="text-sm text-[var(--text-muted)]">
              We process file and folder metadata, storage usage summaries, workspace membership data, and sharing
              relationships so your workspace can function.
            </p>
          </div>

          <div className="space-y-2">
            <h2 className="text-xl font-semibold text-[var(--text-main)]">Activity and audit logs</h2>
            <p className="text-sm text-[var(--text-muted)]">
              Vanium records activity and audit logs for security, troubleshooting, and operational visibility. Logs may
              include action type, timestamps, actor references, and target references.
            </p>
          </div>

          <div className="space-y-2">
            <h2 className="text-xl font-semibold text-[var(--text-main)]">Security data</h2>
            <p className="text-sm text-[var(--text-muted)]">
              We may store security-related metadata such as client IP address, browser headers, and authentication
              outcomes to protect accounts and detect abuse.
            </p>
          </div>

          <div className="space-y-2">
            <h2 className="text-xl font-semibold text-[var(--text-main)]">How data is shared</h2>
            <p className="text-sm text-[var(--text-muted)]">
              Vanitech does not sell user data. Data is shared only when required to operate Vanium services, maintain
              platform security, or comply with applicable legal requirements.
            </p>
          </div>

          <div className="space-y-2">
            <h2 className="text-xl font-semibold text-[var(--text-main)]">Retention, trash, and backups</h2>
            <p className="text-sm text-[var(--text-muted)]">
              Deleted items may remain in trash or backup systems for operational recovery windows. During beta,
              retention and restoration behavior is best-effort and may change as the service evolves.
            </p>
          </div>

          <div className="space-y-2">
            <h2 className="text-xl font-semibold text-[var(--text-main)]">Contact</h2>
            <p className="text-sm text-[var(--text-muted)]">
              For privacy questions, contact{" "}
              <a className="font-semibold text-[var(--auth-form-link)] hover:text-[var(--auth-form-link-hover)]" href="mailto:core@vanitech.pro">
                core@vanitech.pro
              </a>
              .
            </p>
          </div>
        </section>
      </div>
    </main>
  );
}
