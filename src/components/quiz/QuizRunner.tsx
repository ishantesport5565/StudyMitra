"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, HelpCircle, Lightbulb, RefreshCw, Share2, Sparkles, XCircle } from "lucide-react";
import type { DifficultyLevel, QuestionItem } from "@/lib/types";
import { useApp } from "@/components/providers/AppProviders";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { MathText } from "@/components/common/MathText";

interface QuizRunnerProps {
  subjectId: string;
  topicId?: string;
  chapterId?: string;
  scope: "topic" | "chapter" | "subject";
  title?: string;
}

export function QuizRunner({ subjectId, topicId, chapterId, scope, title }: QuizRunnerProps) {
  const { language, toast } = useApp();
  const router = useRouter();

  const [difficulty, setDifficulty] = useState<DifficultyLevel | "adaptive">("adaptive");
  const [effectiveDiff, setEffectiveDiff] = useState<DifficultyLevel>("medium");
  const [questions, setQuestions] = useState<QuestionItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [currentIdx, setCurrentIdx] = useState(0);
  const [selectedOption, setSelectedOption] = useState("");
  const [fillInput, setFillInput] = useState("");
  const [matchSelection, setMatchSelection] = useState<Record<string, string>>({});
  const [activeLeftTerm, setActiveLeftTerm] = useState<string | null>(null);

  const [hintShown, setHintShown] = useState(false);
  const [checked, setChecked] = useState(false);
  const [isCorrect, setIsCorrect] = useState(false);
  const [wrongIds, setWrongIds] = useState<string[]>([]);
  const [score, setScore] = useState(0);
  const [finished, setFinished] = useState(false);
  const [xpEarned, setXpEarned] = useState<number | null>(null);
  const [sharingLink, setSharingLink] = useState(false);
  const [sharedPath, setSharedPath] = useState<string | null>(null);

  const loadQuiz = useCallback(
    async (diff: DifficultyLevel | "adaptive" = difficulty) => {
      setLoading(true);
      setFinished(false);
      setCurrentIdx(0);
      setScore(0);
      setWrongIds([]);
      setXpEarned(null);
      setChecked(false);
      setHintShown(false);
      setSelectedOption("");
      setFillInput("");
      setMatchSelection({});
      try {
        const params = new URLSearchParams({
          subjectId,
          lang: language,
          difficulty: diff,
        });
        if (topicId) params.set("topicId", topicId);
        if (chapterId) params.set("chapterId", chapterId);

        const res = await fetch(`/api/quiz?${params.toString()}`);
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Could not load quiz");
        setQuestions(data.questions ?? []);
        setEffectiveDiff(data.effectiveDifficulty ?? "medium");
      } catch (e) {
        toast(e instanceof Error ? e.message : "Failed to load quiz", "error");
      } finally {
        setLoading(false);
      }
    },
    [subjectId, topicId, chapterId, language, difficulty, toast]
  );

  useEffect(() => {
    loadQuiz(difficulty);
  }, [language, difficulty, loadQuiz]);

  const currentQ = questions[currentIdx];

  async function handleRevealHint() {
    if (hintShown) return;
    setHintShown(true);
    await fetch("/api/quiz", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "use_hint" }),
    }).catch(() => {});
    toast("Hint unlocked (-5 XP)", "info");
  }

  function handleCheckAnswer() {
    if (!currentQ || checked) return;
    let correct = false;

    if (currentQ.qType === "mcq" || currentQ.qType === "tf") {
      correct =
        selectedOption.trim().toLowerCase() === currentQ.correctAnswer.trim().toLowerCase();
    } else if (currentQ.qType === "fill") {
      const normalize = (s: string) => s.trim().toLowerCase().replace(/[.,!?;:'"`\s]+/g, "");
      const normalizedUser = normalize(fillInput);
      const normalizedExpected = normalize(currentQ.correctAnswer);
      correct = normalizedUser === normalizedExpected && normalizedUser.length > 0;
    } else if (currentQ.qType === "match") {
      const pairs = currentQ.matchPairs ?? [];
      correct =
        pairs.length > 0 &&
        pairs.every((p) => matchSelection[p.left] === p.right);
    }

    setChecked(true);
    setIsCorrect(correct);
    if (correct) setScore((s) => s + 1);
    else setWrongIds((prev) => [...prev, currentQ.id]);
  }

  async function handleNext() {
    if (currentIdx + 1 < questions.length) {
      setCurrentIdx((i) => i + 1);
      setChecked(false);
      setHintShown(false);
      setSelectedOption("");
      setFillInput("");
      setMatchSelection({});
      setActiveLeftTerm(null);
      return;
    }

    setFinished(true);
    try {
      const res = await fetch("/api/quiz", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "submit",
          subjectId,
          topicId,
          scope,
          language,
          difficulty: effectiveDiff,
          score,
          total: Math.max(1, questions.length),
          wrongQuestionIds: wrongIds,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setXpEarned(data.earnedXp ?? 0);
        router.refresh();
      }
    } catch {
      // Ignore offline quiz save
    }
  }

  function handleRetryWrongOnly() {
    const wrongSet = new Set(wrongIds);
    const wrongOnly = questions.filter((q) => wrongSet.has(q.id));
    if (wrongOnly.length === 0) return;
    setQuestions(wrongOnly);
    setCurrentIdx(0);
    setScore(0);
    setWrongIds([]);
    setFinished(false);
    setSharedPath(null);
    setChecked(false);
    setHintShown(false);
    setSelectedOption("");
    setFillInput("");
    setMatchSelection({});
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-14 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (questions.length === 0) {
    return (
      <Card className="p-6 text-center">
        <p className="text-sm text-slate-600 dark:text-slate-400">
          No quiz questions available yet. Try regenerating the topic or uploading notes.
        </p>
      </Card>
    );
  }

  async function handleShareChallenge() {
    if (sharingLink) return;
    setSharingLink(true);
    try {
      const playable = questions.filter((q) => q.qType !== "match");
      const toShare = (playable.length > 0 ? playable : questions).slice(0, 10);
      const res = await fetch("/api/challenges/share", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          topicTitle: title || "StudyMitra Quiz",
          creatorScore: score,
          totalQuestions: toShare.length,
          language,
          questions: toShare,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast(json.error || "Could not create challenge link", "error");
        return;
      }
      setSharedPath(json.sharePath);
      const fullUrl = `${window.location.origin}${json.sharePath}`;
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(fullUrl).catch(() => {});
      }
      toast("Challenge link copied! Send it to a friend on WhatsApp.", "success");
    } catch {
      toast("Could not share challenge.", "error");
    } finally {
      setSharingLink(false);
    }
  }

  if (finished) {
    const pct = Math.round((score / questions.length) * 100);
    return (
      <Card className="p-6 text-center space-y-5" data-testid="quiz-summary-card">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-100 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-300">
          <Sparkles className="h-7 w-7" />
        </div>
        <div>
          <h3 className="text-2xl font-extrabold">
            Quiz Complete: {score} / {questions.length} ({pct}%)
          </h3>
          {xpEarned !== null && (
            <Badge variant="success" className="mt-2">
              +{xpEarned} XP Earned
            </Badge>
          )}
        </div>
        <div className="flex flex-wrap justify-center gap-3">
          {wrongIds.length > 0 && (
            <Button onClick={handleRetryWrongOnly} data-testid="retry-wrong-btn">
              <RefreshCw className="h-4 w-4" />
              Retry Wrong Questions ({wrongIds.length})
            </Button>
          )}
          <Button
            variant="secondary"
            onClick={handleShareChallenge}
            disabled={sharingLink}
            data-testid="challenge-friend-btn"
          >
            <Share2 className="h-4 w-4" />
            {sharingLink ? "Creating link..." : "Challenge a Friend"}
          </Button>
          <Button variant="outline" onClick={() => loadQuiz(difficulty)}>
            New Quiz
          </Button>
        </div>
        {sharedPath && (
          <div
            data-testid="shared-challenge-link"
            className="mx-auto max-w-md rounded-xl border border-indigo-200 bg-indigo-50/70 p-3 text-xs dark:border-indigo-900 dark:bg-indigo-950/30"
          >
            <p className="font-semibold text-indigo-900 dark:text-indigo-200">
              Friend Challenge Link Ready:
            </p>
            <a
              href={sharedPath}
              className="mt-1 block break-all font-mono text-indigo-600 underline dark:text-indigo-400"
            >
              {sharedPath}
            </a>
          </div>
        )}
      </Card>
    );
  }

  const rightOptions = (currentQ.matchPairs ?? []).map((p) => p.right);

  return (
    <div className="space-y-4" data-testid="quiz-runner">
      {/* Top Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          {title && <h2 className="text-lg font-extrabold">{title}</h2>}
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <span>
              Question {currentIdx + 1} of {questions.length}
            </span>
            <Badge variant="outline">Difficulty: {effectiveDiff}</Badge>
          </div>
        </div>

        <div className="flex gap-1 rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-slate-900">
          {(["adaptive", "easy", "medium", "hard"] as const).map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setDifficulty(d)}
              className={`rounded-lg px-2.5 py-1 text-xs font-semibold capitalize cursor-pointer ${
                difficulty === d
                  ? "bg-indigo-600 text-white"
                  : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
              }`}
            >
              {d}
            </button>
          ))}
        </div>
      </div>

      <Progress value={((currentIdx + (checked ? 1 : 0)) / questions.length) * 100} />

      {/* Question Card */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between gap-2">
            <Badge variant="secondary" className="uppercase">
              {currentQ.qType === "tf"
                ? "True / False"
                : currentQ.qType === "fill"
                  ? "Fill in the Blank"
                  : currentQ.qType === "match"
                    ? "Match the Following"
                    : "Multiple Choice"}
            </Badge>
            {currentQ.hint && !checked && (
              <Button type="button" variant="ghost" size="sm" onClick={handleRevealHint}>
                <Lightbulb className="h-3.5 w-3.5 text-amber-500" />
                Hint (-5 XP)
              </Button>
            )}
          </div>
          <CardTitle className="pt-2 text-base leading-relaxed">
            <MathText text={currentQ.prompt} />
          </CardTitle>
        </CardHeader>

        <CardContent className="space-y-4">
          {hintShown && currentQ.hint && (
            <div className="rounded-xl bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
              <strong>Hint:</strong> <MathText text={currentQ.hint} />
            </div>
          )}

          {/* MCQ */}
          {currentQ.qType === "mcq" && (
            <div className="grid gap-2.5">
              {(currentQ.options ?? []).map((opt) => {
                const chosen = selectedOption === opt;
                const isAnswer = opt === currentQ.correctAnswer;
                return (
                  <button
                    key={opt}
                    type="button"
                    disabled={checked}
                    onClick={() => setSelectedOption(opt)}
                    className={`flex min-h-[46px] items-center justify-between rounded-xl border px-4 py-2.5 text-left text-sm font-medium transition-all cursor-pointer ${
                      checked
                        ? isAnswer
                          ? "border-emerald-500 bg-emerald-50 text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200"
                          : chosen
                            ? "border-rose-500 bg-rose-50 text-rose-900 dark:bg-rose-950/40 dark:text-rose-200"
                            : "border-slate-200 opacity-70 dark:border-slate-800"
                        : chosen
                          ? "border-indigo-600 bg-indigo-50 ring-2 ring-indigo-500/20 dark:border-indigo-400 dark:bg-indigo-950/40"
                          : "border-slate-200 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/50"
                    }`}
                  >
                    <MathText text={opt} />
                  </button>
                );
              })}
            </div>
          )}

          {/* True / False */}
          {currentQ.qType === "tf" && (
            <div className="grid grid-cols-2 gap-3">
              {["true", "false"].map((val) => {
                const chosen = selectedOption === val;
                return (
                  <button
                    key={val}
                    type="button"
                    disabled={checked}
                    onClick={() => setSelectedOption(val)}
                    className={`min-h-[48px] rounded-xl border text-sm font-bold capitalize cursor-pointer ${
                      checked
                        ? val === currentQ.correctAnswer.toLowerCase()
                          ? "border-emerald-500 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200"
                          : chosen
                            ? "border-rose-500 bg-rose-50 text-rose-800 dark:bg-rose-950/40"
                            : "border-slate-200 dark:border-slate-800"
                        : chosen
                          ? "border-indigo-600 bg-indigo-50 text-indigo-700 dark:bg-indigo-950/40"
                          : "border-slate-200 hover:bg-slate-50 dark:border-slate-800"
                    }`}
                  >
                    {val}
                  </button>
                );
              })}
            </div>
          )}

          {/* Fill in the Blank */}
          {currentQ.qType === "fill" && (
            <div className="space-y-2">
              <Input
                disabled={checked}
                value={fillInput}
                onChange={(e) => setFillInput(e.target.value)}
                placeholder="Type your exact answer..."
                data-testid="quiz-fill-input"
              />
            </div>
          )}

          {/* Match the Following */}
          {currentQ.qType === "match" && currentQ.matchPairs && (
            <div className="space-y-3">
              <p className="text-xs text-slate-500">
                Tap a left item, then tap its matching right item:
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-2">
                  {currentQ.matchPairs.map((pair) => (
                    <button
                      key={pair.left}
                      type="button"
                      disabled={checked}
                      onClick={() => setActiveLeftTerm(pair.left)}
                      className={`flex w-full min-h-[42px] items-center justify-between rounded-xl border px-3 py-2 text-xs font-bold cursor-pointer ${
                        activeLeftTerm === pair.left
                          ? "border-indigo-600 bg-indigo-50 dark:bg-indigo-950/50"
                          : "border-slate-200 dark:border-slate-800"
                      }`}
                    >
                      <MathText text={pair.left} />
                      {matchSelection[pair.left] && (
                        <Badge variant="default" className="ml-2 max-w-[120px] truncate">
                          → {matchSelection[pair.left]}
                        </Badge>
                      )}
                    </button>
                  ))}
                </div>
                <div className="space-y-2">
                  {rightOptions.map((right) => (
                    <button
                      key={right}
                      type="button"
                      disabled={checked || !activeLeftTerm}
                      onClick={() => {
                        if (!activeLeftTerm) return;
                        setMatchSelection((prev) => ({ ...prev, [activeLeftTerm]: right }));
                        setActiveLeftTerm(null);
                      }}
                      className="flex w-full min-h-[42px] items-center rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium hover:bg-slate-50 disabled:opacity-60 dark:border-slate-800 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <MathText text={right} />
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Instant Feedback */}
          {checked && (
            <div
              data-testid="quiz-feedback"
              className={`flex items-start gap-2.5 rounded-xl p-3.5 text-sm ${
                isCorrect
                  ? "bg-emerald-50 text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200"
                  : "bg-rose-50 text-rose-900 dark:bg-rose-950/40 dark:text-rose-200"
              }`}
            >
              {isCorrect ? (
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
              ) : (
                <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
              )}
              <div>
                <div className="font-bold">
                  {isCorrect ? "Correct!" : `Correct Answer: ${currentQ.correctAnswer}`}
                </div>
                <div className="mt-1 text-xs opacity-90">
                  <MathText text={currentQ.explanation} />
                </div>
              </div>
            </div>
          )}

          {/* Action Footer */}
          <div className="flex justify-end gap-2 pt-2">
            {!checked ? (
              <Button
                onClick={handleCheckAnswer}
                data-testid="quiz-check-btn"
                disabled={
                  (currentQ.qType === "mcq" || currentQ.qType === "tf")
                    ? !selectedOption
                    : currentQ.qType === "fill"
                      ? !fillInput.trim()
                      : Object.keys(matchSelection).length < (currentQ.matchPairs?.length ?? 0)
                }
              >
                <HelpCircle className="h-4 w-4" />
                Check Answer
              </Button>
            ) : (
              <Button onClick={handleNext} data-testid="quiz-next-btn">
                {currentIdx + 1 < questions.length ? "Next Question" : "Finish Quiz"}
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
