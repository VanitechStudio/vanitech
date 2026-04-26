import { Inbox } from "lucide-react";

interface EmptyStateProps {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}

export default function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
}: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center rounded-[var(--card-radius)] border border-dashed border-[color:var(--color-border)] bg-[color:var(--color-bg-hover)] px-6 py-12 text-center">
      <span className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-[color:var(--color-border)] bg-[color:var(--color-bg-card)] text-[color:var(--color-text-secondary)]">
        <Inbox className="h-5 w-5" strokeWidth={2.1} />
      </span>

      <h3 className="mt-4 text-lg font-semibold text-[color:var(--color-text-primary)]">
        {title}
      </h3>
      <p className="mt-2 max-w-lg text-sm text-[color:var(--color-text-secondary)]">
        {description}
      </p>

      {actionLabel && onAction ? (
        <button
          type="button"
          onClick={onAction}
          className="mt-5 rounded-lg bg-[color:var(--accent)] px-4 py-2 text-sm font-semibold text-white"
        >
          {actionLabel}
        </button>
      ) : null}
    </div>
  );
}
