import Image from "next/image";

import { cn } from "@/lib/utils";

interface LogoMarkProps {
  compact?: boolean;
  className?: string;
  full?: boolean;
  tone?: "dark" | "light";
}

export function LogoMark({
  className,
  compact = false,
  full = false,
  tone = "dark",
}: LogoMarkProps) {
  if (full) {
    return (
      <div className={cn("flex items-center", className)}>
        <div
          className={cn(
            "overflow-hidden rounded-[1.8rem] border p-2 shadow-[0_28px_60px_-42px_rgba(0,0,0,0.68)] backdrop-blur-sm",
            tone === "light" ? "border-white/10 bg-white/10" : "border-black/8 bg-white/88",
          )}
        >
          <Image
            alt="PECS Storage Entity Cloud logo"
            className="h-auto w-full max-w-[19rem] rounded-[1.2rem] object-contain"
            height={1024}
            priority
            src="/branding/pecs-logo-full.png"
            width={1536}
          />
        </div>
      </div>
    );
  }

  return (
    <div className={cn("flex items-center gap-3", className)}>
      <div
        className={cn(
          "relative shrink-0 overflow-hidden rounded-[1.3rem] border shadow-[0_18px_45px_-18px_rgba(249,115,22,0.48)]",
          compact ? "size-12" : "size-[3.25rem]",
          tone === "light" ? "border-white/10 bg-white/10" : "border-black/8 bg-white/88",
        )}
      >
        <Image
          alt="PECS icon"
          className="object-cover"
          fill
          priority
          sizes={compact ? "48px" : "52px"}
          src="/branding/pecs-logo-icon.png"
        />
      </div>
      {compact ? null : (
        <div className="space-y-1">
          <p
            className={cn(
              "text-[0.68rem] font-semibold uppercase tracking-[0.28em]",
              tone === "light" ? "text-orange-400/90" : "text-orange-700",
            )}
            >
              Vanitech
            </p>
            <div>
              <p
                className={cn("text-lg font-semibold", tone === "light" ? "text-white" : "text-foreground")}
              >
                PECS Workspace
              </p>
            <p
              className={cn(
                "text-xs",
                tone === "light" ? "text-white/55" : "text-muted-foreground",
              )}
            >
              Storage Entity Cloud Service
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
