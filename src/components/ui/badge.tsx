import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold transition-colors",
  {
    variants: {
      variant: {
        default: "border border-sky-200/80 bg-sky-100/80 text-sky-900 dark:border-sky-400/25 dark:bg-sky-500/15 dark:text-sky-200",
        secondary: "bg-slate-100/90 text-slate-700 dark:bg-slate-800/90 dark:text-slate-200",
        success: "border border-emerald-200/80 bg-emerald-100/80 text-emerald-800 dark:border-emerald-400/25 dark:bg-emerald-500/15 dark:text-emerald-300",
        warning: "border border-amber-200/80 bg-amber-100/80 text-amber-800 dark:border-amber-400/25 dark:bg-amber-500/15 dark:text-amber-200",
        destructive: "border border-rose-200/80 bg-rose-100/80 text-rose-800 dark:border-rose-400/25 dark:bg-rose-500/15 dark:text-rose-200",
        outline: "border border-sky-200/80 text-slate-700 dark:border-sky-500/25 dark:text-slate-300",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
