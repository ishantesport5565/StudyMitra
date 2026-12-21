"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  FileUp,
  Loader2,
  Sparkles,
  Timer,
  XCircle,
} from "lucide-react";
import { useApp } from "@/components/providers/AppProviders";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { MathText } from "@/components/common/MathText";
import type { Language } from "@/lib/types";

interface PreviewResponseData {
  mode: "file" | "sample";
  language: Language;
  subjectTitle: string;
  topicTitle: string;
  pagesScanned: number;
  chapters: Array<{ title: string; topics: Array<{ title: string; sourcePages: number[] }> }>;
  summary: {
    keyPoints: string[];
    mnemonic: string;
    sixtySecondCard: { headline: string; bullets: string[] };
  };
  sections: Array<{
    heading: string;
    explanation: string;
    analogy?: string;
    sourcePages: number[];
  }>;
  keyTerms: Array<{ term: string; definition: string }>;
  sampleQuestions: Array<{
    prompt: string;
    options: string[];
    correctAnswer: string;
    explanation: string;
  }>;
}

export function ZeroSignupPreview() {
  const { language, setLanguage, toast } = useApp();
  const [loading, setLoading] = useState(false);
  const [preview, setPreview] = useState<PreviewResponseData | null>(null);
  const [pickedAnswers, setPickedAnswers] = useState<Record<number, string>>({});

  async function runPreview(file?: File, overrideLang?: Language) {
    setLoading(true);
    setPickedAnswers({});
    const targetLang = overrideLang ?? language;
    try {
      let res: Response;
      if (file) {
        const fd = new FormData();
        fd.append("file", file);
        fd.append("language", targetLang);
        res = await fetch("/api/preview", { method: "POST", body: fd });
      } else {
        res = await fetch("/api/preview", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sample: true, language: targetLang }),
        });
      }
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        const msg =
          res.status === 413
            ? "Preview file exceeds 4.5 MB limit on Vercel. Try a smaller PDF or image."
            : json.error || `Could not generate instant preview (${res.status}).`;
        toast(msg, "error");
        return;
      }
      setPreview(json.preview);
    } catch {
      toast("Network error running instant preview.", "error");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section
      id="instant-try"
      data-testid="zero-signup-preview"
      className="mx-auto max-w-6xl px-4 pt-12 pb-6 sm:px-6"
    >
      <Card className="overflow-hidden border-2 border-indigo-200/90 bg-white shadow-md dark:border-indigo-900/70 dark:bg-slate-900">
        <CardHeader className="border-b border-slate-100 bg-gradient-to-r from-indigo-50/80 via-white to-sky-50/80 px-5 py-4 dark:border-slate-800 dark:from-indigo-950/40 dark:via-slate-900 dark:to-sky-950/30">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <Badge className="mb-1.5">Zero Signup Required • Instant Aha! Test</Badge>
              <CardTitle className="text-lg sm:text-xl">
                Upload 1 Page Right Now — See It Transform in 5 Seconds
              </CardTitle>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex gap-1 rounded-lg border border-slate-200 bg-white p-0.5 dark:border-slate-700 dark:bg-slate-800">
                {(["en", "hi", "hinglish"] as const).map((lang) => (
                  <button
                    key={lang}
                    type="button"
                    onClick={() => {
                      setLanguage(lang);
                      if (preview?.mode === "sample") {
                        void runPreview(undefined, lang);
                      }
                    }}
                    className={`rounded-md px-2.5 py-1 text-xs font-bold transition ${
                      language === lang
                        ? "bg-indigo-600 text-white"
                        : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-700"
                    }`}
                  >
                    {lang === "en" ? "English" : lang === "hi" ? "हिंदी" : "Hinglish"}
                  </button>
                ))}
              </div>

              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={loading}
                data-testid="instant-sample-preview-btn"
                onClick={() => runPreview()}
              >
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                Try Sample Page
              </Button>

              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-bold text-white shadow-xs hover:bg-indigo-700">
                <FileUp className="h-3.5 w-3.5" />
                <span>Upload PDF / Photo</span>
                <input
                  data-testid="instant-file-preview-input"
                  type="file"
                  accept=".pdf,image/*,.txt,.md"
                  className="sr-only"
                  disabled={loading}
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void runPreview(file);
                    e.target.value = "";
                  }}
                />
              </label>
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-5 devanagari-safe">
          {loading ? (
            <div className="flex flex-col items-center justify-center gap-2 py-8 text-center">
              <Loader2 className="h-7 w-7 animate-spin text-indigo-600" />
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                Reading pages, finding topics & preparing {language.toUpperCase()} preview...
              </p>
            </div>
          ) : !preview ? (
            <div className="grid gap-4 rounded-2xl border border-dashed border-slate-300 bg-slate-50/70 p-5 text-center sm:grid-cols-3 sm:text-left dark:border-slate-700 dark:bg-slate-950/50">
              <div>
                <div className="text-xs font-bold uppercase text-indigo-600 dark:text-indigo-400">
                  1. Drop Any Note
                </div>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                  Textbook PDF, coaching sheet, or mobile photo — no login needed to test.
                </p>
              </div>
              <div>
                <div className="text-xs font-bold uppercase text-emerald-600 dark:text-emerald-400">
                  2. Instant Topic Breakdown
                </div>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                  Get a crystal-clear explanation, 60-second card, and memory trick immediately.
                </p>
              </div>
              <div>
                <div className="text-xs font-bold uppercase text-amber-600 dark:text-amber-400">
                  3. Answer 2 Live Questions
                </div>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                  Test your understanding right here, then create a free account to save full progress.
                </p>
              </div>
            </div>
          ) : (
            <div data-testid="instant-preview-result" className="grid gap-5 lg:grid-cols-12">
              {/* Left: Explanation + 60s card */}
              <div className="space-y-4 lg:col-span-7">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="success">{preview.pagesScanned} Page(s) Analyzed</Badge>
                  <span className="text-xs font-semibold text-slate-500">
                    {preview.subjectTitle}
                  </span>
                </div>
                <h3 className="text-xl font-extrabold text-slate-900 dark:text-white">
                  {preview.topicTitle}
                </h3>

                {preview.sections[0] && (
                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-sm dark:border-slate-800 dark:bg-slate-950">
                    <div className="font-bold text-indigo-700 dark:text-indigo-300">
                      {preview.sections[0].heading}
                    </div>
                    <div className="mt-1.5 leading-relaxed text-slate-700 dark:text-slate-300">
                      <MathText text={preview.sections[0].explanation} />
                    </div>
                    {preview.sections[0].analogy && (
                      <div className="mt-2 rounded-lg bg-amber-50/80 px-3 py-2 text-xs text-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
                        <strong>Analogy: </strong>
                        <MathText text={preview.sections[0].analogy} />
                      </div>
                    )}
                  </div>
                )}

                <div className="rounded-xl bg-gradient-to-br from-indigo-700 to-sky-600 p-4 text-white">
                  <div className="flex items-center gap-1.5 text-xs font-bold uppercase text-amber-200">
                    <Timer className="h-3.5 w-3.5" />
                    60-Second Revision Card
                  </div>
                  <p className="mt-1 text-sm font-bold">{preview.summary.sixtySecondCard.headline}</p>
                  <ul className="mt-2 space-y-1 text-xs text-indigo-50">
                    {preview.summary.sixtySecondCard.bullets.slice(0, 3).map((b, i) => (
                      <li key={i}>
                        • <MathText text={b} />
                      </li>
                    ))}
                  </ul>
                  <p className="mt-2 text-xs font-semibold text-emerald-200">
                    Trick: {preview.summary.mnemonic}
                  </p>
                </div>
              </div>

              {/* Right: Live Mini Quiz + Signup CTA */}
              <div className="flex flex-col justify-between space-y-4 lg:col-span-5">
                <div className="space-y-3">
                  <div className="text-xs font-extrabold uppercase tracking-wide text-slate-500">
                    Try Instant Questions From This Page
                  </div>
                  {preview.sampleQuestions.map((q, qIdx) => {
                    const picked = pickedAnswers[qIdx];
                    const isCorrect =
                      picked !== undefined &&
                      picked.trim().toLowerCase() === q.correctAnswer.trim().toLowerCase();
                    return (
                      <div
                        key={qIdx}
                        className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-950"
                      >
                        <div className="text-xs font-bold text-slate-900 dark:text-white">
                          Q{qIdx + 1}. <MathText text={q.prompt} />
                        </div>
                        <div className="mt-2 grid gap-1.5">
                          {q.options.slice(0, 4).map((opt) => (
                            <button
                              key={opt}
                              type="button"
                              onClick={() =>
                                setPickedAnswers((prev) => ({ ...prev, [qIdx]: opt }))
                              }
                              className={`rounded-lg border px-2.5 py-1.5 text-left text-xs transition ${
                                picked === opt
                                  ? isCorrect
                                    ? "border-emerald-500 bg-emerald-50 font-semibold text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200"
                                    : "border-rose-500 bg-rose-50 font-semibold text-rose-900 dark:bg-rose-950/40 dark:text-rose-200"
                                  : "border-slate-200 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
                              }`}
                            >
                              <MathText text={opt} />
                            </button>
                          ))}
                        </div>
                        {picked !== undefined && (
                          <div className="mt-2 flex items-start gap-1.5 text-[11px] text-slate-600 dark:text-slate-300">
                            {isCorrect ? (
                              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                            ) : (
                              <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-600" />
                            )}
                            <span>{q.explanation}</span>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                <Link href="/signup" className="block">
                  <Button className="w-full">
                    Save Syllabus & Unlock All 6 Games
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </section>
  );
}
