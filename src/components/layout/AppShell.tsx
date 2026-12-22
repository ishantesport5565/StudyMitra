"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BookOpen,
  CheckCircle2,
  Crown,
  Flame,
  LayoutDashboard,
  LogOut,
  Menu,
  Search,
  Settings,
  Shield,
  Sparkles,
  Trophy,
  Users,
  X,
} from "lucide-react";
import { APP_CONFIG } from "../../../config/app.config";
import type { Chapter, Topic, UserProfile } from "@/lib/types";
import { useApp } from "@/components/providers/AppProviders";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { ThemeToggle } from "./ThemeToggle";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";

interface AppShellProps {
  user: UserProfile;
  children: React.ReactNode;
  subjectTitle?: string;
  subjectId?: string;
  chapters?: Chapter[];
  topics?: Topic[];
  activeTopicId?: string;
}

export function AppShell({
  user,
  children,
  subjectTitle,
  subjectId,
  chapters = [],
  topics = [],
  activeTopicId,
}: AppShellProps) {
  const { t } = useApp();
  const pathname = usePathname();
  const router = useRouter();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [topicSearch, setTopicSearch] = useState("");

  const filteredTopics = useMemo(() => {
    const q = topicSearch.trim().toLowerCase();
    if (!q) return topics;
    return topics.filter(
      (tp) =>
        tp.title.toLowerCase().includes(q) ||
        tp.subtopics.some((s) => s.toLowerCase().includes(q))
    );
  }, [topics, topicSearch]);

  const navItems = [
    { href: "/dashboard", label: t.nav.dashboard, icon: LayoutDashboard },
    { href: "/subjects", label: t.nav.subjects, icon: BookOpen },
    { href: "/challenges", label: t.nav.challenges, icon: Trophy },
    { href: "/friends", label: t.nav.friends, icon: Users },
    { href: "/pricing", label: t.nav.pricing, icon: Crown },
    { href: "/settings", label: t.nav.settings, icon: Settings },
  ];

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  const sidebarBody = (
    <div className="flex h-full flex-col justify-between gap-4 p-4">
      <div className="space-y-5 overflow-y-auto">
        <Link
          href="/dashboard"
          className="flex items-center gap-2.5 rounded-xl px-2 py-1.5"
          onClick={() => setDrawerOpen(false)}
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 via-sky-500 to-emerald-400 text-white shadow-[0_6px_16px_-4px_rgba(14,165,233,0.55)]">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <div className="text-base font-extrabold tracking-tight text-slate-900 dark:text-white">
              {APP_CONFIG.appName}
            </div>
            <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              {user.planSlug === "free" ? "Free Starter" : "Pro Member"}
            </div>
          </div>
        </Link>

        <nav className="space-y-1" aria-label="Main navigation">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active =
              pathname === item.href ||
              (item.href !== "/dashboard" && pathname.startsWith(item.href));
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setDrawerOpen(false)}
                className={cn(
                  "flex min-h-[42px] items-center gap-3 rounded-xl px-3 py-2 text-sm font-semibold transition-all",
                  active
                    ? "border border-sky-200/80 bg-gradient-to-r from-sky-50 to-blue-50 text-sky-700 shadow-xs dark:border-sky-400/25 dark:from-sky-500/15 dark:to-cyan-500/10 dark:text-sky-300"
                    : "text-slate-600 hover:bg-sky-50/60 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/70 dark:hover:text-white"
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
          {user.role === "admin" && (
            <Link
              href="/admin"
              onClick={() => setDrawerOpen(false)}
              className={cn(
                "flex min-h-[42px] items-center gap-3 rounded-xl px-3 py-2 text-sm font-semibold transition-colors",
                pathname.startsWith("/admin")
                  ? "bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
                  : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
              )}
            >
              <Shield className="h-4 w-4 shrink-0" />
              <span>{t.nav.admin}</span>
            </Link>
          )}
        </nav>

        {/* Subject Syllabus Topic Drawer Tree when inside a subject/topic */}
        {subjectId && chapters.length > 0 && (
          <div className="border-t border-slate-200 pt-4 dark:border-slate-800">
            <div className="mb-2 flex items-center justify-between px-1">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {subjectTitle ?? t.nav.syllabusTree}
              </span>
            </div>
            <div className="relative mb-3">
              <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
              <input
                type="search"
                value={topicSearch}
                onChange={(e) => setTopicSearch(e.target.value)}
                placeholder={t.nav.searchTopics}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-xs text-slate-800 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
            </div>
            <div className="space-y-3">
              {chapters.map((ch) => {
                const chTopics = filteredTopics.filter((tp) => tp.chapterId === ch.id);
                if (chTopics.length === 0) return null;
                return (
                  <div key={ch.id} className="space-y-1">
                    <div className="px-2 text-xs font-bold text-slate-500 dark:text-slate-400">
                      {ch.title}
                    </div>
                    {chTopics.map((tp) => {
                      const isActive = tp.id === activeTopicId;
                      return (
                        <Link
                          key={tp.id}
                          href={`/subjects/${subjectId}/topics/${tp.id}`}
                          onClick={() => setDrawerOpen(false)}
                          className={cn(
                            "flex items-start gap-2 rounded-xl px-2.5 py-2 text-xs font-medium transition-colors",
                            isActive
                              ? "bg-gradient-to-r from-blue-600 to-sky-500 text-white shadow-xs dark:from-sky-500 dark:to-cyan-400 dark:text-slate-950 dark:font-bold"
                              : "text-slate-700 hover:bg-sky-50/70 dark:text-slate-300 dark:hover:bg-slate-800/70"
                          )}
                        >
                          <CheckCircle2
                            className={cn(
                              "mt-0.5 h-3.5 w-3.5 shrink-0",
                              isActive
                                ? "text-white"
                                : tp.isCompleted
                                  ? "text-emerald-500"
                                  : "text-slate-300 dark:text-slate-600"
                            )}
                          />
                          <span className="leading-snug">{tp.title}</span>
                        </Link>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      <div className="space-y-3 border-t border-slate-200 pt-3 dark:border-slate-800">
        <div className="flex items-center justify-between rounded-xl bg-slate-100 px-3 py-2 text-xs dark:bg-slate-800/70">
          <div className="flex items-center gap-1.5 font-semibold text-amber-600 dark:text-amber-400">
            <Flame className="h-4 w-4" />
            <span>{user.streakDays}d streak</span>
          </div>
          <Badge variant="default">
            Lv.{user.level} • {user.xp} XP
          </Badge>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="flex min-h-[40px] w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-rose-50 hover:text-rose-700 dark:text-slate-400 dark:hover:bg-rose-950/40 dark:hover:text-rose-300 cursor-pointer"
        >
          <LogOut className="h-4 w-4" />
          <span>{t.nav.logout}</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="studio-bg flex min-h-screen text-slate-900 dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="hidden w-72 shrink-0 border-r border-sky-200/70 bg-white/75 backdrop-blur-xl lg:block dark:border-sky-500/15 dark:bg-slate-950/70">
        <div className="sticky top-0 h-screen overflow-y-auto">{sidebarBody}</div>
      </aside>

      {/* Mobile Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="relative z-10 flex h-full w-80 max-w-[85vw] flex-col border-r border-sky-200/70 bg-white/90 shadow-2xl backdrop-blur-xl dark:border-sky-500/20 dark:bg-slate-950/90">
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              aria-label="Close navigation menu"
              className="absolute top-3 right-3 rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="h-5 w-5" />
            </button>
            {sidebarBody}
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-2 border-b border-sky-200/70 bg-white/75 px-3 py-2.5 backdrop-blur-xl sm:px-6 dark:border-sky-500/15 dark:bg-slate-950/75">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open navigation menu"
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 lg:hidden dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 cursor-pointer"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="truncate text-sm font-bold text-slate-800 sm:text-base dark:text-slate-100">
              {subjectTitle || APP_CONFIG.appName}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="hidden sm:block">
              <LanguageSwitcher />
            </div>
            <div className="sm:hidden">
              <LanguageSwitcher compact />
            </div>
            <ThemeToggle />
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-3 py-5 pb-24 sm:px-6 lg:pb-10">
          {children}
        </main>

        <footer className="border-t border-sky-200/60 bg-white/55 px-4 py-3 text-center text-xs text-slate-500 backdrop-blur-md dark:border-sky-500/15 dark:bg-slate-950/55 dark:text-slate-400">
          {t.common.aiDisclaimer}
        </footer>
      </div>

      {/* Mobile Bottom Nav */}
      <nav
        aria-label="Mobile quick navigation"
        className="fixed right-0 bottom-0 left-0 z-30 flex items-center justify-around border-t border-sky-200/70 bg-white/85 px-2 py-1.5 backdrop-blur-xl lg:hidden dark:border-sky-500/20 dark:bg-slate-950/85"
      >
        {navItems.slice(0, 4).map((item) => {
          const Icon = item.icon;
          const active =
            pathname === item.href ||
            (item.href !== "/dashboard" && pathname.startsWith(item.href));
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex min-h-[44px] flex-col items-center justify-center gap-0.5 rounded-xl px-3 py-1 text-[11px] font-semibold",
                active
                  ? "text-indigo-600 dark:text-indigo-400"
                  : "text-slate-500 dark:text-slate-400"
              )}
            >
              <Icon className="h-4 w-4" />
              <span className="truncate max-w-[68px]">{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
