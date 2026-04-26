interface LoadingStateProps {
  rows?: number;
}

export default function LoadingState({ rows = 5 }: LoadingStateProps) {
  return (
    <div className="space-y-3">
      <div className="h-9 w-52 animate-pulse rounded-lg bg-[color:var(--color-bg-hover)]" />

      {Array.from({ length: rows }).map((_, index) => (
        <div
          key={`loading-row-${index}`}
          className="h-12 animate-pulse rounded-lg bg-[color:var(--color-bg-hover)]"
        />
      ))}
    </div>
  );
}
