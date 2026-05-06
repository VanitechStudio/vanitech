import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { Slot } from "radix-ui"

import { cn } from "@/lib/utils"

const badgeVariants = cva(
  "group/badge inline-flex h-6 w-fit shrink-0 items-center justify-center gap-1 overflow-hidden rounded-full border border-white/8 px-2.5 py-0.5 text-[0.72rem] font-semibold whitespace-nowrap shadow-sm shadow-black/15 transition-all backdrop-blur-sm focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 aria-invalid:border-destructive aria-invalid:ring-destructive/20 [&>svg]:pointer-events-none [&>svg]:size-3!",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground [a]:hover:bg-primary/80",
        secondary:
          "bg-secondary text-secondary-foreground [a]:hover:bg-secondary/80",
        destructive:
          "bg-destructive/10 text-destructive focus-visible:ring-destructive/20 [a]:hover:bg-destructive/20",
        outline:
          "border-white/10 bg-white/6 text-[var(--text-strong)] [a]:hover:bg-white/10 [a]:hover:text-[var(--text-strong)]",
        ghost:
          "bg-transparent text-[var(--text-subtle)] shadow-none hover:bg-white/6 hover:text-[var(--text-strong)]",
        link: "text-primary underline-offset-4 hover:underline",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

const toneVariants = cva("", {
  variants: {
    tone: {
      default: "",
      neutral: "border-slate-400/20 bg-slate-500/12 text-[var(--text-strong)]",
      info: "border-sky-400/24 bg-sky-500/14 text-sky-700 dark:text-sky-100",
      success: "border-emerald-400/24 bg-emerald-500/14 text-emerald-700 dark:text-emerald-100",
      warning: "border-amber-400/24 bg-amber-500/14 text-amber-700 dark:text-amber-100",
      danger: "border-red-400/24 bg-red-500/14 text-red-700 dark:text-red-100",
    },
  },
  defaultVariants: {
    tone: "default",
  },
})

function Badge({
  className,
  variant = "default",
  tone = "default",
  asChild = false,
  ...props
}: React.ComponentProps<"span"> &
  VariantProps<typeof badgeVariants> &
  VariantProps<typeof toneVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot.Root : "span"

  return (
    <Comp
      data-slot="badge"
      data-variant={variant}
      data-tone={tone}
      className={cn(badgeVariants({ variant }), toneVariants({ tone }), className)}
      {...props}
    />
  )
}

export { Badge, badgeVariants }
