"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Sparkles } from "lucide-react";
import { APP_CONFIG } from "../../../config/app.config";
import type { ClassLevel, Language } from "@/lib/types";
import { useApp } from "@/components/providers/AppProviders";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

const CLASS_LEVELS: Array<{ value: ClassLevel; label: string }> = [
  { value: "class_6", label: "Class 6" },
  { value: "class_7", label: "Class 7" },
  { value: "class_8", label: "Class 8" },
  { value: "class_9", label: "Class 9" },
  { value: "class_10", label: "Class 10 (Boards)" },
  { value: "class_11", label: "Class 11" },
  { value: "class_12", label: "Class 12 (Boards)" },
  { value: "graduation", label: "Graduation / College" },
  { value: "competitive", label: "Competitive Exams Beginner" },
];

export default function OnboardingPage() {
  const router = useRouter();
  const { language, setLanguage, toast } = useApp();
  const [classLevel, setClassLevel] = useState<ClassLevel>("class_10");
  const [selectedLang, setSelectedLang] = useState<Language>(language);
  const [examGoal, setExamGoal] = useState("CBSE Board Exam");
  const [nickname, setNickname] = useState("Learner");
  const [saving, setSaving] = useState(false);

  async function handleFinish(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      setLanguage(selectedLang);
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          classLevel,
          preferredLanguage: selectedLang,
          examGoal,
          nickname: nickname.trim() || "Learner",
          onboardingCompleted: true,
        }),
      });
      if (!res.ok) throw new Error("Could not save onboarding preferences");
      toast("Your study workspace is ready!", "success");
      const rawNext =
        typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("next") : null;
      const safeNext = rawNext && rawNext.startsWith("/") && !rawNext.startsWith("//") ? rawNext : null;
      router.push(safeNext || "/dashboard");
      router.refresh();
    } catch {
      toast("Please sign in first to save preferences.", "error");
      router.push("/login");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-10 dark:bg-slate-950">
      <Card className="w-full max-w-xl p-2 shadow-xl">
        <CardHeader>
          <div className="mb-2 flex items-center gap-2 text-indigo-600 dark:text-indigo-400">
            <Sparkles className="h-5 w-5" />
            <span className="text-xs font-bold uppercase tracking-wider">{APP_CONFIG.appName} Setup</span>
          </div>
          <CardTitle className="text-2xl">Personalize Your Study Workspace</CardTitle>
          <CardDescription>
            Tell us your class and preferred explanation language. You can switch languages anytime from the top bar.
          </CardDescription>
        </CardHeader>

        <CardContent>
          <form onSubmit={handleFinish} className="space-y-6">
            <div>
              <label className="mb-2 block text-sm font-bold">1. Preferred Study Language</label>
              <div className="grid gap-2.5 sm:grid-cols-3">
                {[
                  { id: "en" as const, title: "English", sub: "Simple, clear English" },
                  { id: "hi" as const, title: "हिंदी", sub: "सरल देवनागरी हिंदी" },
                  { id: "hinglish" as const, title: "Hinglish", sub: "Hindi in Roman script" },
                ].map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSelectedLang(item.id)}
                    className={cn(
                      "rounded-xl border p-3 text-left transition-all cursor-pointer",
                      selectedLang === item.id
                        ? "border-indigo-600 bg-indigo-50 ring-2 ring-indigo-500/20 dark:border-indigo-400 dark:bg-indigo-950/50"
                        : "border-slate-200 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-900"
                    )}
                  >
                    <div className="text-sm font-bold">{item.title}</div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">{item.sub}</div>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="mb-2 block text-sm font-bold">2. Class / Level</label>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {CLASS_LEVELS.map((lvl) => (
                  <button
                    key={lvl.value}
                    type="button"
                    onClick={() => setClassLevel(lvl.value)}
                    className={cn(
                      "min-h-[42px] rounded-xl border px-3 py-2 text-xs font-semibold transition-all cursor-pointer",
                      classLevel === lvl.value
                        ? "border-indigo-600 bg-indigo-600 text-white"
                        : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
                    )}
                  >
                    {lvl.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-bold text-slate-600 dark:text-slate-300">
                  3. Exam Goal (Optional)
                </label>
                <Input
                  value={examGoal}
                  onChange={(e) => setExamGoal(e.target.value)}
                  placeholder="e.g. Board Exams, CUET, Semester 2"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-bold text-slate-600 dark:text-slate-300">
                  Leaderboard Nickname
                </label>
                <Input
                  value={nickname}
                  onChange={(e) => setNickname(e.target.value)}
                  placeholder="e.g. ScienceStar"
                />
              </div>
            </div>

            <Button type="submit" size="lg" className="w-full" disabled={saving}>
              {saving ? "Saving..." : "Open My Study Dashboard"}
              <ArrowRight className="h-4 w-4" />
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
