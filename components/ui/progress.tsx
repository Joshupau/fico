"use client"

import * as React from "react"
import { Progress as ProgressPrimitive } from "radix-ui"

import { fillStyle } from "@/lib/motion"
import { cn } from "@/lib/utils"

function Progress({
  className,
  value,
  variant = "default",
  ...props
}: React.ComponentProps<typeof ProgressPrimitive.Root> & {
  variant?: "default" | "success" | "warning" | "destructive"
}) {
  return (
    <ProgressPrimitive.Root
      data-slot="progress"
      className={cn(
        "relative h-3 w-full overflow-hidden bg-secondary",
        className
      )}
      {...props}
    >
      <ProgressPrimitive.Indicator
        data-slot="progress-indicator"
        className={cn(
          "fill-bar h-full flex-1",
          {
            "bg-primary": variant === "default",
            "bg-success": variant === "success",
            "bg-warning": variant === "warning",
            "bg-destructive": variant === "destructive",
          }
        )}
        style={fillStyle(value || 0)}
      />
    </ProgressPrimitive.Root>
  )
}

export { Progress }
