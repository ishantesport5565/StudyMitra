"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Trophy, Sparkles, CheckCircle2, XCircle, ArrowRight } from "lucide-react";
import { MathText } from "@/components/common/MathText";
import type { SharedChallenge } from "@/lib/data/local-repo";

export function SharedChallengeClient({ challenge }: { challenge: SharedChallenge }) {
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [submitted, setSubmitted] = useState(false);

  const score = challenge.questions.reduce((acc, q) => {
    const picked = (answers[q.id] ?? "").trim().toLowerCase();
    const expected = q.correctAnswer.trim().toLowerCase();
    return acc + (picked && picked === expected ? 1 : 0);
  }, 0);

  const beatFriend = submitted && score > challenge.creatorScore;
  const tiedFriend = submitted && score === challenge.creatorScore;

  return (
    <div className="mx-auto max-w-2xl px-4 py-8">
      <div className="rounded-3xl border border-indigo-200 bg-gradient-to-br from-indigo-600 to-violet-700 p-6 text-white shadow-lg">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-bold">
          <Trophy className="h-3.5 w-3.5 text-amber-300" />
          Beat My Score Challenge
        </div>
        <h1 className="mt-3 text-2xl font-extrabold">{challenge.topicTitle}</h1>
        <p className="mt-1 text-sm text-indigo-100">
          <span className="font-bold text-white">{challenge.creatorNickname}</span> scored{" "}
          <span className="rounded-md bg-white/20 px-1.5 py-0.5 font-extrabold text-amber-200">
            {challenge.creatorScore} / {challenge.totalQuestions}
          </span>
          . Can you beat them?
        </p>
      </div>

      <div className="mt-6 space-y-4">
        {challenge.questions.map((q, idx) => {
          const picked = answers[q.id] ?? "";
          const isCorrect =
            picked.trim().toLowerCase() === q.correctAnswer.trim().toLowerCase();

          return (
            <div
              key={q.id}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900"
            >
              <p className="text-xs font-bold text-slate-400">
                Question {idx + 1} of {challenge.questions.length}
              </p>
              <div className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">
                <MathText text={q.prompt} />
              </div>

              {(q.options?.length ?? 0) > 0 ? (
                <div className="mt-3 grid gap-2">
                  {(q.options ?? []).map((opt) => {
                    const selected = picked === opt;
                    return (
                      <button
                        key={opt}
                        type="button"
                        disabled={submitted}
                        onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: opt }))}
                        className={`rounded-xl border px-3.5 py-2.5 text-left text-sm transition ${
                          selected
                            ? "border-indigo-600 bg-indigo-50 font-semibold text-indigo-900 dark:bg-indigo-950/50 dark:text-indigo-200"
                            : "border-slate-200 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
                        }`}
                      >
                        <MathText text={opt} />
                      </button>
                    );
                  })}
                </div>
              ) : (
                <input
                  type="text"
                  disabled={submitted}
                  value={picked}
                  onChange={(e) => setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))}
                  placeholder="Type your answer..."
                  className="mt-3 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
              )}

              {submitted && (
                <div
                  className={`mt-3 flex items-start gap-2 rounded-xl p-3 text-xs ${
                    isCorrect
                      ? "bg-emerald-50 text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200"
                      : "bg-rose-50 text-rose-900 dark:bg-rose-950/40 dark:text-rose-200"
                  }`}
                >
                  {isCorrect ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                  ) : (
                    <XCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  )}
                  <div>
                    <p className="font-bold">
                      {isCorrect ? "Correct!" : `Correct answer: ${q.correctAnswer}`}
                    </p>
                    <p className="mt-0.5 opacity-90">{q.explanation}</p>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {!submitted ? (
        <button
          type="button"
          data-testid="submit-friend-challenge-btn"
          onClick={() => setSubmitted(true)}
          className="mt-6 w-full rounded-2xl bg-indigo-600 py-3.5 text-sm font-bold text-white shadow-sm hover:bg-indigo-700"
        >
          Check My Score vs {challenge.creatorNickname}
        </button>
      ) : (
        <div
          data-testid="friend-challenge-result"
          className="mt-6 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-5 text-center dark:border-emerald-900 dark:bg-emerald-950/30"
        >
          <p className="text-lg font-extrabold text-slate-900 dark:text-white">
            You scored {score} / {challenge.totalQuestions}!
          </p>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            {beatFriend
              ? `Awesome! You beat ${challenge.creatorNickname}'s score (${challenge.creatorScore}).`
              : tiedFriend
                ? `Dead tie with ${challenge.creatorNickname}!`
                : `${challenge.creatorNickname} still leads (${challenge.creatorScore}), try StudyMitra to level up!`}
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-3">
            <Link
              href="/signup"
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-indigo-700"
            >
              <Sparkles className="h-4 w-4" />
              Upload Your Own Notes Free
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
