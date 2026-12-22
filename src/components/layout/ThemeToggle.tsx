"use client";

import { useApp } from "@/components/providers/AppProviders";
import { Moon, Sun } from "lucide-react";

export function ThemeToggle() {
  const { theme, toggleTheme } = useApp();
  return (
    <button
      type="button"
      onClick={toggleTheme}
      data-testid="theme-toggle"
      aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
      className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-sky-200/80 bg-white/80 text-slate-700 backdrop-blur-md transition-colors hover:bg-sky-50 dark:border-sky-500/25 dark:bg-slate-900/75 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
    >
      {theme === "dark" ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4" />}
    </button>
  );
}
