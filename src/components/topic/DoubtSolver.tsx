"use client";

import React, { useState } from "react";
import { MessageCircleQuestion, Send, Sparkles, Loader2, ChevronDown, ChevronUp } from "lucide-react";
import { useApp } from "@/components/providers/AppProviders";
import { MathText } from "@/components/common/MathText";

interface DoubtSolverProps {
  topicId: string;
  topicTitle: string;
}

interface DoubtAnswer {
  question: string;
  answer: string;
  example?: string;
  sourcePages: number[];
}

export function DoubtSolver({ topicId, topicTitle }: DoubtSolverProps) {
  const { language, toast } = useApp();
  const [open, setOpen] = useState(true);
  const [question, setQuestion] = useState("");
  const [loading, setLoading] = useState(false);
  const [history, setHistory] = useState<DoubtAnswer[]>([]);

  const quickPrompts =
    language === "hi"
      ? [
          `"${topicTitle}" को 2 लाइन में समझाओ`,
          "इसमें सबसे ज़्यादा पूछा जाने वाला सवाल कौन सा है?",
          "एक आसान रोज़मर्रा का उदाहरण दो",
        ]
      : language === "hinglish"
        ? [
            `"${topicTitle}" ko ekdum simple 2 lines mein samjhao`,
            "Exam mein isse sabse common mistake kya hoti hai?",
            "Ek real-life example do",
          ]
        : [
            `Explain "${topicTitle}" like I'm in a hurry`,
            "What common mistake do students make here?",
            "Give me one real-life example",
          ];

  async function askDoubt(qText: string) {
    const trimmed = qText.trim();
    if (trimmed.length < 2 || loading) return;

    setLoading(true);
    try {
      const res = await fetch(`/api/topics/${topicId}/doubt`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: trimmed, language }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast(json.error || "Could not answer doubt right now", "error");
        return;
      }
      setHistory((prev) => [
        {
          question: trimmed,
          answer: json.answer,
          example: json.example,
          sourcePages: json.sourcePages ?? [],
        },
        ...prev,
      ]);
      setQuestion("");
    } catch {
      toast("Network error while asking StudyMitra.", "error");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section
      data-testid="doubt-solver-card"
      className="mt-6 rounded-2xl border border-indigo-200 bg-gradient-to-br from-indigo-50/80 via-white to-violet-50/60 p-4 shadow-xs dark:border-indigo-900/70 dark:from-indigo-950/40 dark:via-slate-900 dark:to-slate-900 sm:p-5"
    >
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between gap-2 text-left"
      >
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white">
            <MessageCircleQuestion className="h-4.5 w-4.5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              {language === "hi"
                ? "StudyMitra से डाउट पूछें (Ask AI Tutor)"
                : language === "hinglish"
                  ? "Koi Doubt Hai? StudyMitra se Poochein"
                  : "Ask StudyMitra a Doubt"}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {language === "hi"
                ? "आपकी किताब/नोट्स के आधार पर तुरंत सरल जवाब"
                : language === "hinglish"
                  ? "Aapke notes se grounded instant simple answer"
                  : "Instant clarification grounded in your uploaded notes"}
            </p>
          </div>
        </div>
        {open ? (
          <ChevronUp className="h-4 w-4 text-slate-500" />
        ) : (
          <ChevronDown className="h-4 w-4 text-slate-500" />
        )}
      </button>

      {open && (
        <div className="mt-4 space-y-3">
          <div className="flex flex-wrap gap-2">
            {quickPrompts.map((p, idx) => (
              <button
                key={idx}
                type="button"
                disabled={loading}
                onClick={() => askDoubt(p)}
                className="rounded-full border border-indigo-200 bg-white px-3 py-1 text-xs font-medium text-indigo-700 transition hover:bg-indigo-50 disabled:opacity-50 dark:border-indigo-800 dark:bg-slate-950 dark:text-indigo-300"
              >
                <Sparkles className="mr-1 inline h-3 w-3" />
                {p}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void askDoubt(question);
            }}
            className="flex gap-2"
          >
            <input
              data-testid="doubt-input"
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder={
                language === "hi"
                  ? "अपना सवाल लिखें (जैसे: यह फॉर्मूला कब लगाते हैं?)..."
                  : language === "hinglish"
                    ? "Apna doubt likho (jaise: ye formula kab lagta hai?)..."
                    : "Type any question about this topic..."
              }
              className="flex-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
            <button
              data-testid="doubt-submit-btn"
              type="submit"
              disabled={loading || question.trim().length < 2}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              <span className="hidden sm:inline">Ask</span>
            </button>
          </form>

          {history.length > 0 && (
            <div className="space-y-3 pt-1">
              {history.map((item, i) => (
                <div
                  key={i}
                  data-testid="doubt-answer-box"
                  className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-950"
                >
                  <p className="text-xs font-bold text-indigo-600 dark:text-indigo-400">
                    Q: {item.question}
                  </p>
                  <div className="mt-1.5 text-sm leading-relaxed text-slate-800 dark:text-slate-100">
                    <MathText text={item.answer} />
                  </div>
                  {item.example && (
                    <div className="mt-2 rounded-lg bg-amber-50/70 px-3 py-2 text-xs text-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
                      <span className="font-bold">Example: </span>
                      <MathText text={item.example} />
                    </div>
                  )}
                  {item.sourcePages.length > 0 && (
                    <p className="mt-2 text-[11px] font-medium text-slate-400">
                      From page {item.sourcePages.join(", ")}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
