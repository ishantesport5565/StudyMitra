import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-semibold transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 active:scale-[0.98] cursor-pointer min-h-[42px]",
  {
    variants: {
      variant: {
        default:
          "bg-gradient-to-r from-blue-600 via-sky-500 to-cyan-500 text-white shadow-[0_8px_20px_-6px_rgba(14,165,233,0.55)] hover:brightness-105 dark:from-sky-400 dark:via-cyan-400 dark:to-emerald-400 dark:text-slate-950 dark:font-bold dark:shadow-[0_8px_22px_-6px_rgba(56,189,248,0.45)]",
        secondary:
          "border border-sky-200/80 bg-sky-50/90 text-slate-900 hover:bg-sky-100/90 dark:border-sky-500/25 dark:bg-slate-800/80 dark:text-slate-100 dark:hover:bg-slate-800",
        outline:
          "border border-sky-200/80 bg-white/75 text-slate-800 backdrop-blur-md hover:bg-sky-50/80 dark:border-sky-500/25 dark:bg-slate-900/65 dark:text-slate-100 dark:hover:bg-slate-800/80",
        ghost:
          "text-slate-700 hover:bg-sky-50/80 dark:text-slate-200 dark:hover:bg-slate-800/70",
        destructive:
          "bg-gradient-to-r from-rose-600 to-pink-600 text-white shadow-sm hover:brightness-105 dark:from-rose-500 dark:to-pink-500",
        success:
          "bg-gradient-to-r from-emerald-600 to-teal-500 text-white shadow-sm hover:brightness-105 dark:from-emerald-400 dark:to-teal-400 dark:text-slate-950 dark:font-bold",
      },
      size: {
        default: "px-4 py-2.5",
        sm: "min-h-[36px] rounded-lg px-3 text-xs",
        lg: "min-h-[48px] px-6 text-base",
        icon: "h-10 w-10 min-h-[40px] p-0",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, ...props }, ref) => (
    <button
      ref={ref}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
);
Button.displayName = "Button";
