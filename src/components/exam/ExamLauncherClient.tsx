"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ClipboardCheck, Crown, Loader2, Sparkles } from "lucide-react";
import { EXAM_BLUEPRINTS } from "../../../config/plans.config";
import type { Chapter, ExamAttempt, ExamType, Subject } from "@/lib/types";
import { useApp } from "@/components/providers/AppProviders";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { ExamHistoryChart } from "./ExamHistoryChart";

interface ExamLauncherClientProps {
  subject: Subject;
  chapters: Chapter[];
  initialType: ExamType;
  initialChapterId?: string;
  initialTopicId?: string;
  pastAttempts: ExamAttempt[];
}

export function ExamLauncherClient({
  subject,
  chapters,
  initialType,
  initialChapterId,
  initialTopicId,
  pastAttempts,
}: ExamLauncherClientProps) {
  const { language, toast } = useApp();
  const router = useRouter();

  const [examType, setExamType] = useState<ExamType>(initialType);
  const [selectedChapters, setSelectedChapters] = useState<string[]>(
    initialChapterId ? [initialChapterId] : chapters.map((c) => c.id)
  );
  const [duration, setDuration] = useState<number>(
    EXAM_BLUEPRINTS[initialType].defaultDurationMinutes
  );
  const [creating, setCreating] = useState(false);
  const [upgradeErr, setUpgradeErr] = useState<string | null>(null);

  function switchType(next: ExamType) {
    setExamType(next);
    setDuration(EXAM_BLUEPRINTS[next].defaultDurationMinutes);
  }

  async function handleStartExam() {
    setCreating(true);
    setUpgradeErr(null);
    try {
      const res = await fetch("/api/exams", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subjectId: subject.id,
          topicId: examType === "topic_20" ? initialTopicId : undefined,
          chapterIds: examType === "chapter_20" ? selectedChapters : undefined,
          examType,
          language,
          durationMinutes: duration,
          fresh: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.upgradeRequired) setUpgradeErr(data.error);
        toast(data.error || "Could not prepare exam", "error");
        return;
      }
      router.push(`/exams/${data.exam.id}`);
    } finally {
      setCreating(false);
    }
  }

  const bp = EXAM_BLUEPRINTS[examType];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <Link href={`/subjects/${subject.id}`} className="text-xs font-bold text-indigo-600 hover:underline">
            ← Back to {subject.title}
          </Link>
          <h1 className="mt-1 text-2xl font-extrabold">Quick Exam Setup</h1>
        </div>
      </div>

      {upgradeErr && (
        <Card className="border-amber-300 bg-amber-50 p-4 dark:border-amber-800 dark:bg-amber-950/30">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-sm font-medium">{upgradeErr}</span>
            <Link href="/pricing">
              <Button size="sm">
                <Crown className="h-4 w-4" /> Upgrade to Pro
              </Button>
            </Link>
          </div>
        </Card>
      )}

      <div className="grid gap-3 sm:grid-cols-3">
        {(["topic_20", "chapter_20", "full_80"] as const).map((typeKey) => {
          const item = EXAM_BLUEPRINTS[typeKey];
          return (
            <button
              key={typeKey}
              type="button"
              onClick={() => switchType(typeKey)}
              data-testid={`select-exam-${typeKey}`}
              className={`rounded-2xl border p-4 text-left transition-all cursor-pointer ${
                examType === typeKey
                  ? "border-indigo-600 bg-indigo-50 ring-2 ring-indigo-500/20 dark:border-indigo-400 dark:bg-indigo-950/40"
                  : "border-slate-200 bg-white hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900"
              }`}
            >
              <Badge className="mb-2">{item.totalMarks} Marks</Badge>
              <div className="text-sm font-extrabold">{item.label}</div>
              <div className="mt-1 text-xs text-slate-500">Default: {item.defaultDurationMinutes} mins</div>
            </button>
          );
        })}
      </div>

      {examType === "chapter_20" && chapters.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Select Chapters</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {chapters.map((ch) => {
              const checked = selectedChapters.includes(ch.id);
              return (
                <label
                  key={ch.id}
                  className="flex cursor-pointer items-center gap-3 rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-medium dark:border-slate-800"
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() =>
                      setSelectedChapters((prev) =>
                        checked ? prev.filter((id) => id !== ch.id) : [...prev, ch.id]
                      )
                    }
                  />
                  <span>{ch.title}</span>
                </label>
              );
            })}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Paper Blueprint & Timer</CardTitle>
          <CardDescription>
            Questions are drawn from your cached bank without repeats and weighted by topic importance.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-2.5 sm:grid-cols-2">
            {bp.sections.map((s) => (
              <div key={s.code} className="rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs dark:bg-slate-950">
                <strong>Section {s.code}:</strong> {s.title} — {s.count} × {s.marksPerQuestion} ={" "}
                <strong>{s.count * s.marksPerQuestion} marks</strong>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-end gap-4">
            <div className="w-48">
              <label className="mb-1 block text-xs font-bold">Duration (minutes)</label>
              <Input
                type="number"
                min={5}
                max={240}
                value={duration}
                onChange={(e) => setDuration(Number(e.target.value) || bp.defaultDurationMinutes)}
              />
            </div>

            <Button
              size="lg"
              disabled={creating}
              onClick={handleStartExam}
              data-testid="launch-exam-btn"
            >
              {creating ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" /> Assembling Paper...
                </>
              ) : (
                <>
                  <ClipboardCheck className="h-4 w-4" /> Start {bp.totalMarks}-Mark Exam
                </>
              )}
            </Button>
          </div>
        </CardContent>
      </Card>

      {pastAttempts.length > 0 && (
        <div className="space-y-4">
          <ExamHistoryChart attempts={pastAttempts} />
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Sparkles className="h-4 w-4 text-indigo-600" />
                Recent Exam History
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {pastAttempts.slice(0, 6).map((att) => (
                <Link
                  key={att.id}
                  href={`/exams/${att.examId}`}
                  className="flex items-center justify-between rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-900"
                >
                  <span className="font-bold uppercase">{att.examType.replace("_", " ")}</span>
                  <Badge variant="default">
                    {att.totalScore} / {att.totalMarks}
                  </Badge>
                </Link>
              ))}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
