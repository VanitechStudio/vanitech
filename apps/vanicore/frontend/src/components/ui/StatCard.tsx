import Card from "./Card";

interface StatCardProps {
  title: string;
  value: string;
  detail?: string;
  icon?: string;
}

export default function StatCard({
  title,
  value,
  detail,
  icon,
}: StatCardProps) {
  return (
    <Card className="p-[var(--stat-card-padding)]">
      <div className="flex items-start justify-between gap-5">
        <div>
          <p className="text-[0.72rem] font-semibold uppercase tracking-[0.14em] text-[color:var(--color-text-secondary)]">
            {title}
          </p>
          <p className="mt-3 text-[clamp(2.25rem,3.2vw,3.15rem)] font-extrabold leading-none text-[color:var(--color-text-primary)]">
            {value}
          </p>
          {detail ? (
            <p className="mt-2 text-sm font-medium text-[color:var(--color-text-secondary)]">
              {detail}
            </p>
          ) : null}
        </div>

        {icon ? (
          <span className="inline-flex h-12 w-12 items-center justify-center rounded-xl border border-[color:var(--color-border)] bg-[color:var(--color-bg-hover)] text-sm font-semibold text-[color:var(--accent)]">
            {icon}
          </span>
        ) : null}
      </div>
    </Card>
  );
}
