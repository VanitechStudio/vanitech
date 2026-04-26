import type { ReactNode } from "react";

export type ContainerSize = "default" | "large" | "ultra";

const containerMaxWidths: Record<ContainerSize, number> = {
  default: 1280,
  large: 1440,
  ultra: 1600,
};

export function getContainerMaxWidth(size: ContainerSize) {
  return containerMaxWidths[size];
}

interface ContainerProps {
  children: ReactNode;
  className?: string;
  size?: ContainerSize;
}

export default function Container({
  children,
  className = "",
  size = "default",
}: ContainerProps) {
  return (
    <div
      className={`mx-auto w-full px-[var(--page-padding-x)] py-[var(--page-padding-y)] ${className}`.trim()}
      style={{ maxWidth: getContainerMaxWidth(size) }}
    >
      {children}
    </div>
  );
}
