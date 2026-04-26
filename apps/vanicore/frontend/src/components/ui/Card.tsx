import type { ElementType, ReactNode } from "react";

interface CardProps {
  children: ReactNode;
  className?: string;
  as?: ElementType;
}

export default function Card({
  children,
  className = "",
  as: Component = "section",
}: CardProps) {
  return (
    <Component
      className={`rounded-[var(--card-radius)] border border-[color:var(--color-border)] bg-[color:var(--color-bg-card)] shadow-[var(--card-shadow)] ${className}`.trim()}
    >
      {children}
    </Component>
  );
}
