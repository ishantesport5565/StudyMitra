"use client";

import { useApp } from "@/components/providers/AppProviders";
import { LANGUAGE_LABELS } from "@/lib/i18n/strings";
import type { Language } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Languages } from "lucide-react";

const ORDER: Language[] = ["en", "hi", "hinglish"];

export function LanguageSwitcher({
  compact = false,
  onSelect,
}: {
  compact?: boolean;
  onSelect?: (lang: Language) => void;
}) {
  const { language, setLanguage } = useApp();

  return (
    <div
      role="group"
      aria-label="Study language selector"
      className="inline-flex items-center gap-0.5 rounded-xl border border-sky-200/80 bg-sky-50/80 p-1 backdrop-blur-md dark:border-sky-500/20 dark:bg-slate-900/75"
    >
      {!compact && <Languages className="mx-1.5 hidden h-4 w-4 text-slate-500 sm:block dark:text-slate-400" />}
      {ORDER.map((lang) => {
        const active = language === lang;
        return (
          <button
            key={lang}
            type="button"
            data-testid={`lang-switch-${lang}`}
            onClick={() => {
              setLanguage(lang);
              onSelect?.(lang);
            }}
            className={cn(
              "min-h-[32px] rounded-lg px-2.5 py-1 text-xs font-semibold transition-all cursor-pointer",
              active
                ? "bg-white text-sky-700 shadow-xs dark:bg-sky-500/20 dark:text-sky-300"
                : "text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
            )}
          >
            {compact ? LANGUAGE_LABELS[lang].short : LANGUAGE_LABELS[lang].native}
          </button>
        );
      })}
    </div>
  );
}
