"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { Language } from "@/lib/types";
import { UI_STRINGS, type UIStrings } from "@/lib/i18n/strings";
import { CheckCircle2, AlertTriangle, X } from "lucide-react";
import { createBrowserSupabaseClient, isSupabaseConfigured } from "@/lib/supabase/client";

type Theme = "light" | "dark";

interface ToastMessage {
  id: string;
  title: string;
  variant: "success" | "error" | "info";
}

interface AppContextValue {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: UIStrings;
  theme: Theme;
  toggleTheme: () => void;
  toast: (title: string, variant?: ToastMessage["variant"]) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProviders({
  children,
  initialLanguage = "en",
}: {
  children: React.ReactNode;
  initialLanguage?: Language;
}) {
  const router = useRouter();
  const [language, setLanguageState] = useState<Language>(initialLanguage);
  const [theme, setTheme] = useState<Theme>("light");
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  useEffect(() => {
    const savedTheme = window.localStorage.getItem("sm_theme");
    const prefersDark = window.matchMedia?.("(prefers-color-scheme: dark)").matches;
    const resolved: Theme =
      savedTheme === "dark" || savedTheme === "light"
        ? savedTheme
        : prefersDark
          ? "dark"
          : "light";
    queueMicrotask(() => {
      setTheme(resolved);
    });
    document.documentElement.classList.toggle("dark", resolved === "dark");

    const cookieLang = document.cookie
      .split("; ")
      .find((row) => row.startsWith("sm_lang="))
      ?.split("=")[1];
    const savedLang = window.localStorage.getItem("sm_lang") || cookieLang;
    if (savedLang === "en" || savedLang === "hi" || savedLang === "hinglish") {
      queueMicrotask(() => {
        setLanguageState(savedLang);
      });
      document.documentElement.lang = savedLang === "hi" ? "hi" : "en";
    }

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }

    // Handle implicit Supabase email/OAuth hash fragments (#access_token=...) if redirected to root
    if (isSupabaseConfigured() && window.location.hash.includes("access_token=")) {
      const hashParams = new URLSearchParams(window.location.hash.slice(1));
      const accessToken = hashParams.get("access_token");
      const refreshToken = hashParams.get("refresh_token");
      if (accessToken && refreshToken) {
        const supa = createBrowserSupabaseClient();
        supa.auth
          .setSession({ access_token: accessToken, refresh_token: refreshToken })
          .then(async ({ data }) => {
            if (data.session) {
              const profRes = await fetch("/api/profile").catch(() => null);
              const profJson = profRes?.ok ? await profRes.json().catch(() => ({})) : {};
              router.replace(profJson.profile?.onboardingCompleted ? "/dashboard" : "/onboarding");
              router.refresh();
            }
          })
          .catch(() => {});
      }
    }
  }, [router]);

  const setLanguage = useCallback(
    (lang: Language) => {
      setLanguageState(lang);
      document.documentElement.lang = lang === "hi" ? "hi" : "en";
      document.cookie = `sm_lang=${lang}; path=/; max-age=31536000; samesite=lax`;
      window.localStorage.setItem("sm_lang", lang);
      // Sync language cookie + server profile (if signed in) without triggering 401 on public pages
      fetch("/api/preferences/language", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ preferredLanguage: lang }),
      })
        .then(() => router.refresh())
        .catch(() => {});
    },
    [router]
  );

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next: Theme = prev === "dark" ? "light" : "dark";
      window.localStorage.setItem("sm_theme", next);
      document.documentElement.classList.toggle("dark", next === "dark");
      return next;
    });
  }, []);

  const toast = useCallback((title: string, variant: ToastMessage["variant"] = "info") => {
    const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-2), { id, title, variant }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 3500);
  }, []);

  return (
    <AppContext.Provider
      value={{
        language,
        setLanguage,
        t: UI_STRINGS[language],
        theme,
        toggleTheme,
        toast,
      }}
    >
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed right-4 bottom-20 z-50 flex flex-col gap-2 sm:bottom-5"
      >
        {toasts.map((item) => (
          <div
            key={item.id}
            className="pointer-events-auto flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-900 shadow-lg dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          >
            {item.variant === "success" && <CheckCircle2 className="h-4 w-4 text-emerald-500" />}
            {item.variant === "error" && <AlertTriangle className="h-4 w-4 text-rose-500" />}
            <span>{item.title}</span>
            <button
              type="button"
              onClick={() => setToasts((prev) => prev.filter((x) => x.id !== item.id))}
              className="ml-1 rounded p-0.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              aria-label="Close notification"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProviders");
  return ctx;
}
