import * as React from "react"

import { cn } from "@/lib/utils"

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        "h-10 w-full min-w-0 rounded-2xl border border-input bg-input px-3.5 py-2 text-base text-foreground shadow-sm shadow-black/20 transition-[transform,box-shadow,border-color,background-color,color] duration-200 ease-out outline-none hover:border-[var(--input-hover-border)] hover:bg-[var(--input-hover-bg)] hover:shadow-[var(--input-hover-shadow)] focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:cursor-not-allowed disabled:bg-input/50 disabled:text-[var(--text-disabled)] disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 file:inline-flex file:h-6 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-muted-foreground md:text-sm",
        className
      )}
      {...props}
    />
  )
}

export { Input }
