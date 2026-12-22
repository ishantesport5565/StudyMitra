"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Award,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  Flame,
  Plus,
  RefreshCw,
  Sparkles,
  Target,
  WifiOff,
} from "lucide-react";
import { GAMIFICATION_CONFIG } from "../../../config/plans.config";
import type { ExamAttempt, Subject, Topic, TopicProgress, UserProfile } from "@/lib/types";
import { useApp } from "@/components/providers/AppProviders";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ProgressRing } from "./ProgressRing";
import { FirstTimeTour } from "./FirstTimeTour";
import { ExamHistoryChart } from "@/components/exam/ExamHistoryChart";
import { TiltCard3D } from "@/components/three/TiltCard3D";

interface SubjectSummary {
  subject: Subject;
  totalTopics: number;
  completedTopics: number;
  percentage: number;
}

interface DashboardClientProps {
  user: UserProfile;
  subjectSummaries: SubjectSummary[];
  completedTopicsTotal: number;
  quizAccuracy: number;
  totalQuizQuestions: number;
  continueTopic: { subjectId: string; subjectTitle: string; topic: Topic } | null;
  reviseToday: Array<{ topic: Topic; subjectTitle: string; progress?: TopicProgress }>;
  examAttempts: ExamAttempt[];
}

export function DashboardClient({
  user,
  subjectSummaries,
  completedTopicsTotal,
  quizAccuracy,
  totalQuizQuestions,
  continueTopic,
  reviseToday,
  examAttempts,
}: DashboardClientProps) {
  const { t } = useApp();
  const router = useRouter();
  const [isOffline, setIsOffline] = useState(false);
  const [cachedTopicCount, setCachedTopicCount] = useState(0);
  const [loadingDemo, setLoadingDemo] = useState(false);

  async function handleLoadDemo() {
    setLoadingDemo(true);
    try {
      const res = await fetch("/api/subjects/demo", { method: "POST" });
      if (res.ok) {
        const data = await res.json();
        router.push(`/subjects/${data.subject.id}`);
        router.refresh();
      }
    } finally {
      setLoadingDemo(false);
    }
  }

  useEffect(() => {
    setIsOffline(!navigator.onLine);
    const onOffline = () => setIsOffline(true);
    const onOnline = () => setIsOffline(false);
    window.addEventListener("offline", onOffline);
    window.addEventListener("online", onOnline);

    let count = 0;
    for (let i = 0; i < window.localStorage.length; i++) {
      if (window.localStorage.key(i)?.startsWith("sm_offline_topic_")) count += 1;
    }
    setCachedTopicCount(count);

    return () => {
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("online", onOnline);
    };
  }, []);

  // Build 14-day streak calendar based on user.streakDays & lastActiveDate
  const streakCalendar = Array.from({ length: 14 }, (_, idx) => {
    const daysAgo = 13 - idx;
    const d = new Date(Date.now() - daysAgo * 86400_000);
    const label = d.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
    const active = daysAgo < user.streakDays;
    return { label, active, isToday: daysAgo === 0 };
  });

  const xpIntoLevel = user.xp % GAMIFICATION_CONFIG.xpPerLevel;
  const levelPct = Math.round((xpIntoLevel / GAMIFICATION_CONFIG.xpPerLevel) * 100);

  return (
    <div className="space-y-6">
      {isOffline && (
        <div className="flex items-center justify-between gap-2 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
          <span className="flex items-center gap-2">
            <WifiOff className="h-4 w-4" />
            Offline mode active — {cachedTopicCount} opened topic(s) remain readable offline.
          </span>
        </div>
      )}

      <FirstTimeTour initialCompleted={user.tourCompleted} />

      {/* Welcome Banner (Option 2 Studio Gradient) */}
      <div className="relative overflow-hidden rounded-3xl border border-sky-300/60 bg-gradient-to-r from-blue-600 via-sky-500 to-emerald-500 p-6 text-white shadow-[0_18px_45px_-16px_rgba(14,165,233,0.55)] sm:flex sm:items-center sm:justify-between dark:border-sky-400/25 dark:from-slate-900 dark:via-sky-950/90 dark:to-emerald-950/70">
        <div
          aria-hidden
          className="pointer-events-none absolute -top-16 -right-12 h-52 w-52 rounded-full bg-white/15 blur-2xl dark:bg-sky-400/15"
        />
        <div className="relative space-y-1.5">
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-wider text-sky-100">
            <Sparkles className="h-4 w-4 text-emerald-200 dark:text-sky-300" />
            <span>
              {t.dashboard.level} {user.level} ({user.xp} XP) • {user.examGoal || "Daily Mastery"}
            </span>
          </div>
          <h1 className="text-2xl font-extrabold sm:text-3xl">
            {t.dashboard.welcomeBack}, {user.fullName.split(" ")[0]}!
          </h1>
          <div className="max-w-xs space-y-1 pt-1">
            <div className="h-2 w-full overflow-hidden rounded-full bg-white/20">
              <div className="h-full rounded-full bg-gradient-to-r from-amber-300 to-emerald-300" style={{ width: `${levelPct}%` }} />
            </div>
            <div className="text-[11px] text-sky-100">
              {GAMIFICATION_CONFIG.xpPerLevel - xpIntoLevel} XP to Level {user.level + 1}
            </div>
          </div>
        </div>

        <div className="relative mt-4 flex flex-wrap gap-2 sm:mt-0">
          <Link href="/subjects">
            <Button className="bg-white text-blue-700 hover:bg-sky-50 dark:bg-sky-400 dark:text-slate-950 dark:hover:bg-sky-300">
              <Plus className="h-4 w-4" /> {t.dashboard.uploadNotes}
            </Button>
          </Link>
        </div>
      </div>

      {/* Top 3 Stat Cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        <TiltCard3D intensity={5}>
          <Card className="p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">{t.dashboard.currentStreak}</span>
              <Flame className="h-4 w-4 text-amber-500" />
            </div>
            <div className="mt-2 text-2xl font-extrabold">
              {user.streakDays} {t.dashboard.days}
            </div>
          </Card>
        </TiltCard3D>
        <TiltCard3D intensity={5}>
          <Card className="p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">{t.dashboard.topicsDone}</span>
              <BookOpen className="h-4 w-4 text-sky-600 dark:text-sky-400" />
            </div>
            <div className="mt-2 text-2xl font-extrabold">{completedTopicsTotal}</div>
          </Card>
        </TiltCard3D>
        <TiltCard3D intensity={5}>
          <Card className="p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">{t.dashboard.quizAccuracy}</span>
              <Target className="h-4 w-4 text-emerald-500" />
            </div>
            <div className="mt-2 text-2xl font-extrabold">
              {totalQuizQuestions > 0 ? `${quizAccuracy}%` : "—"}
            </div>
          </Card>
        </TiltCard3D>
      </div>

      {/* Continue Studying & Revise Today */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card className="border-indigo-200/80 dark:border-indigo-900">
          <CardHeader>
            <CardTitle className="text-base">{t.dashboard.continueStudying}</CardTitle>
            <CardDescription>Jump right back into your active topic</CardDescription>
          </CardHeader>
          <CardContent>
            {continueTopic ? (
              <div className="flex items-center justify-between gap-3 rounded-xl bg-indigo-50/70 p-4 dark:bg-indigo-950/30">
                <div className="min-w-0">
                  <div className="text-xs font-bold text-indigo-600 dark:text-indigo-400">
                    {continueTopic.subjectTitle}
                  </div>
                  <div className="truncate text-sm font-extrabold">{continueTopic.topic.title}</div>
                </div>
                <Link href={`/subjects/${continueTopic.subjectId}/topics/${continueTopic.topic.id}`}>
                  <Button size="sm">
                    Resume <ArrowRight className="h-3.5 w-3.5" />
                  </Button>
                </Link>
              </div>
            ) : (
              <p className="text-sm text-slate-500">Create a subject or open the Demo subject to begin!</p>
            )}
          </CardContent>
        </Card>

        <Card className="border-amber-200/80 dark:border-amber-900">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <RefreshCw className="h-4 w-4 text-amber-500" />
              {t.dashboard.reviseToday}
            </CardTitle>
            <CardDescription>Topics flagged from games, quizzes, or exams</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {reviseToday.length === 0 ? (
              <div className="flex items-center gap-2 text-sm text-emerald-700 dark:text-emerald-300">
                <CheckCircle2 className="h-4 w-4" /> All caught up! Try a Daily Challenge to stay sharp.
              </div>
            ) : (
              reviseToday.slice(0, 3).map((item) => (
                <Link
                  key={item.topic.id}
                  href={`/subjects/${item.topic.subjectId}/topics/${item.topic.id}`}
                  className="flex items-center justify-between rounded-xl border border-amber-200 bg-amber-50/70 px-3.5 py-2.5 text-xs hover:bg-amber-100 dark:border-amber-900/50 dark:bg-amber-950/25"
                >
                  <div className="min-w-0">
                    <div className="truncate font-bold text-slate-900 dark:text-slate-100">
                      {item.topic.title}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {item.subjectTitle}
                      {item.progress?.weakConcepts[0] ? ` • Focus: ${item.progress.weakConcepts[0]}` : ""}
                    </div>
                  </div>
                  <Badge variant="warning">Revise →</Badge>
                </Link>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      {/* Subjects with Progress Rings */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-extrabold">{t.dashboard.yourSubjects}</h2>
          <Link href="/subjects" className="text-xs font-bold text-indigo-600 hover:underline">
            Manage all →
          </Link>
        </div>

        {subjectSummaries.length === 0 ? (
          <Card className="border-dashed border-2 border-indigo-200 p-6 text-center space-y-3 dark:border-indigo-900">
            <h3 className="text-base font-extrabold">Add your first subject & upload PDFs or note photos</h3>
            <p className="mx-auto max-w-md text-xs text-slate-600 dark:text-slate-400">
              Your workspace starts clean. Create a subject for your textbook or notes and let AI structure every chapter and topic.
            </p>
            <div className="flex flex-wrap justify-center gap-2 pt-1">
              <Link href="/subjects">
                <Button data-testid="empty-create-subject-cta">
                  <Plus className="h-4 w-4" /> Create Subject & Upload PDF
                </Button>
              </Link>
              <Button
                variant="outline"
                onClick={handleLoadDemo}
                disabled={loadingDemo}
                data-testid="dashboard-load-demo-btn"
              >
                <Sparkles className="h-4 w-4 text-indigo-600" />
                {loadingDemo ? "Loading..." : "Or Load Sample Demo"}
              </Button>
            </div>
          </Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {subjectSummaries.map(({ subject, totalTopics, completedTopics, percentage }) => (
              <TiltCard3D key={subject.id} intensity={6}>
                <Card className="p-5 transition-shadow hover:shadow-lg">
                  <div className="flex items-center justify-between gap-4">
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2">
                        <h3 className="truncate text-base font-extrabold">{subject.title}</h3>
                        {subject.isDemo && <Badge variant="success">{t.dashboard.demoTag}</Badge>}
                      </div>
                      <p className="text-xs text-slate-500">
                        {completedTopics} / {totalTopics} topics completed
                      </p>
                      <div className="pt-2">
                        <Link href={`/subjects/${subject.id}`}>
                          <Button variant="outline" size="sm">
                            {t.dashboard.openSubject} <ArrowRight className="h-3.5 w-3.5" />
                          </Button>
                        </Link>
                      </div>
                    </div>

                    <ProgressRing
                      percentage={percentage}
                      color={subject.accentColor || "#0ea5e9"}
                    />
                  </div>
                </Card>
              </TiltCard3D>
            ))}
          </div>
        )}
      </div>

      {/* Exam Trend Chart */}
      {examAttempts.length > 0 && <ExamHistoryChart attempts={examAttempts} />}

      {/* Streak Calendar & Badges */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <CalendarDays className="h-4 w-4 text-amber-500" />
              14-Day Study Streak Calendar
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-7 gap-2">
              {streakCalendar.map((day) => (
                <div
                  key={day.label}
                  className={`flex flex-col items-center justify-center rounded-xl border p-2 text-center text-[10px] font-bold ${
                    day.active
                      ? "border-emerald-400 bg-emerald-100 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200"
                      : "border-slate-200 bg-slate-50 text-slate-400 dark:border-slate-800 dark:bg-slate-900"
                  } ${day.isToday ? "ring-2 ring-indigo-500" : ""}`}
                >
                  <Flame className={`mb-0.5 h-3.5 w-3.5 ${day.active ? "text-amber-500" : "opacity-30"}`} />
                  <span>{day.label.split(" ")[0]}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Award className="h-4 w-4 text-indigo-600" />
              Achievement Badges ({user.badges.length}/{GAMIFICATION_CONFIG.badges.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {GAMIFICATION_CONFIG.badges.map((b) => {
              const unlocked = user.badges.includes(b.code);
              return (
                <div
                  key={b.code}
                  className={`rounded-xl border p-2.5 text-xs ${
                    unlocked
                      ? "border-indigo-300 bg-indigo-50/70 dark:border-indigo-800 dark:bg-indigo-950/40"
                      : "border-slate-200 opacity-50 dark:border-slate-800"
                  }`}
                >
                  <div className="font-extrabold">{b.title}</div>
                  <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                    {b.description}
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
