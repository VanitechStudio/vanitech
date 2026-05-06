import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export default function TermsPage() {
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
          <h1 className="mt-3 text-3xl font-semibold text-[var(--text-main)]">Terms of Service</h1>
          <p className="mt-2 text-sm text-[var(--text-muted)]">
            These terms apply to Vanium beta services provided by Vanitech on a best-effort basis.
          </p>
        </section>

        <section className="space-y-6 rounded-[1.4rem] border border-white/12 bg-white/6 p-6 sm:p-8">
          <div className="space-y-2">
            <h2 className="text-xl font-semibold text-[var(--text-main)]">Account responsibility</h2>
            <p className="text-sm text-[var(--text-muted)]">
              You are responsible for your account credentials, session security, and actions performed under your
              account.
            </p>
          </div>

          <div className="space-y-2">
            <h2 className="text-xl font-semibold text-[var(--text-main)]">Acceptable use</h2>
            <p className="text-sm text-[var(--text-muted)]">
              You must not use Vanium for abuse, unlawful activity, service disruption, or unauthorized access attempts.
            </p>
          </div>

          <div className="space-y-2">
            <h2 className="text-xl font-semibold text-[var(--text-main)]">File ownership and content</h2>
            <p className="text-sm text-[var(--text-muted)]">
              You keep ownership of content you upload. You grant Vanitech the limited rights required to store,
              process, and deliver that content through Vanium.
            </p>
          </div>

          <div className="space-y-2">
            <h2 className="text-xl font-semibold text-[var(--text-main)]">Sharing responsibility</h2>
            <p className="text-sm text-[var(--text-muted)]">
              You are responsible for recipients and permission levels when sharing files or folders in your workspace.
            </p>
          </div>

          <div className="space-y-2">
            <h2 className="text-xl font-semibold text-[var(--text-main)]">Beta availability</h2>
            <p className="text-sm text-[var(--text-muted)]">
              Vanium beta services may change, pause, or be interrupted. Features and operational behavior may evolve
              without prior notice.
            </p>
          </div>

          <div className="space-y-2">
            <h2 className="text-xl font-semibold text-[var(--text-main)]">Suspension and termination</h2>
            <p className="text-sm text-[var(--text-muted)]">
              Vanitech may suspend or terminate accounts that violate these terms, threaten platform security, or create
              operational risk.
            </p>
          </div>

          <div className="space-y-2">
            <h2 className="text-xl font-semibold text-[var(--text-main)]">Limitation of liability</h2>
            <p className="text-sm text-[var(--text-muted)]">
              Vanium beta is provided on a best-effort basis without guaranteed uninterrupted availability or guaranteed
              prevention of data loss.
            </p>
          </div>

          <div className="space-y-2">
            <h2 className="text-xl font-semibold text-[var(--text-main)]">Changes to terms</h2>
            <p className="text-sm text-[var(--text-muted)]">
              These terms may be updated as Vanium evolves. Continued use after updates indicates acceptance of revised
              terms.
            </p>
          </div>

          <div className="space-y-2">
            <h2 className="text-xl font-semibold text-[var(--text-main)]">Contact</h2>
            <p className="text-sm text-[var(--text-muted)]">
              For legal or policy questions, contact{" "}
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
