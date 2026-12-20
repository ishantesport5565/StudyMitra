"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Award, CheckCircle2, Flame, MessageSquare, Sparkles, Timer, Trophy, Wrench } from "lucide-react";
import type { QuestionItem } from "@/lib/types";
import { useApp } from "@/components/providers/AppProviders";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { MathText } from "@/components/common/MathText";

interface FixMistakeItem {
  id: string;
  statement: string;
  options: string[];
  correctFix: string;
  explanation: string;
}

interface LeaderboardEntry {
  rank: number;
  nickname: string;
  xp: number;
  level: number;
  streakDays: number;
  isMe: boolean;
}

export function ChallengeHub({
  topicId,
  topicTitle,
  referenceSummary = "",
}: {
  topicId?: string;
  topicTitle?: string;
  referenceSummary?: string;
}) {
  const { language, toast } = useApp();
  const router = useRouter();

  const [mode, setMode] = useState<"daily" | "timed" | "fix" | "explain">("daily");
  const [dailyFive, setDailyFive] = useState<QuestionItem[]>([]);
  const [timedPool, setTimedPool] = useState<QuestionItem[]>([]);
  const [fixItems, setFixItems] = useState<FixMistakeItem[]>([]);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);

  // Daily & Timed state
  const [qIdx, setQIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [done, setDone] = useState(false);
  const [timeLeft, setTimeLeft] = useState(60);
  const [timedRunning, setTimedRunning] = useState(false);

  // Fix the Mistake state
  const [fixIdx, setFixIdx] = useState(0);
  const [fixFeedback, setFixFeedback] = useState<string | null>(null);

  // Explain It Back state
  const [explainText, setExplainText] = useState("");
  const [explainLoading, setExplainLoading] = useState(false);
  const [explainResult, setExplainResult] = useState<{
    scoreOutOf10: number;
    feedback: string;
    missingPoint: string;
  } | null>(null);

  const loadChallenges = useCallback(async () => {
    const params = new URLSearchParams({ lang: language });
    if (topicId) params.set("topicId", topicId);
    const res = await fetch(`/api/challenges?${params.toString()}`);
    if (!res.ok) return;
    const data = await res.json();
    setDailyFive(data.dailyFive ?? []);
    setTimedPool(data.timedPool ?? []);
    setFixItems(data.fixMistakeItems ?? []);
    setLeaderboard(data.leaderboard ?? []);
  }, [language, topicId]);

  useEffect(() => {
    loadChallenges();
  }, [loadChallenges]);

  useEffect(() => {
    if (!timedRunning || mode !== "timed") return;
    if (timeLeft <= 0) {
      setTimedRunning(false);
      setDone(true);
      fetch("/api/challenges", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "complete_challenge",
          challengeType: "timed",
          score,
          total: Math.max(1, timedPool.length),
        }),
      }).then(() => router.refresh());
      return;
    }
    const timer = setTimeout(() => setTimeLeft((t) => t - 1), 1000);
    return () => clearTimeout(timer);
  }, [timedRunning, timeLeft, mode, score, timedPool.length, router]);

  function resetPlay(nextMode: "daily" | "timed" | "fix" | "explain") {
    setMode(nextMode);
    setQIdx(0);
    setScore(0);
    setDone(false);
    setTimeLeft(60);
    setTimedRunning(nextMode === "timed");
    setFixFeedback(null);
  }

  async function answerObjective(opt: string, pool: QuestionItem[], type: "daily" | "timed") {
    const cur = pool[qIdx];
    if (!cur) return;
    const right = opt.trim().toLowerCase() === cur.correctAnswer.trim().toLowerCase();
    const nextScore = right ? score + 1 : score;
    setScore(nextScore);

    if (qIdx + 1 < pool.length) {
      setQIdx((i) => i + 1);
    } else {
      setDone(true);
      setTimedRunning(false);
      const res = await fetch("/api/challenges", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "complete_challenge",
          challengeType: type,
          score: nextScore,
          total: pool.length,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        toast(`Challenge complete! +${data.xpEarned} XP`, "success");
        router.refresh();
      }
    }
  }

  async function handleExplainSubmit(e: React.FormEvent) {
    e.preventDefault();
    setExplainLoading(true);
    try {
      const res = await fetch("/api/challenges", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "explain_back",
          topicId,
          topicTitle: topicTitle || "Core Science Concepts",
          referenceSummary,
          studentExplanation: explainText,
          language,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast(data.error || "Could not grade explanation", "error");
        return;
      }
      setExplainResult(data.result);
      toast(`Scored ${data.result.scoreOutOf10}/10! +${data.xpEarned} XP`, "success");
      router.refresh();
    } finally {
      setExplainLoading(false);
    }
  }

  const activePool = mode === "daily" ? dailyFive : timedPool;
  const activeQ = activePool[qIdx];
  const curFix = fixItems[fixIdx];

  return (
    <div className="space-y-6" data-testid="challenge-hub">
      {/* Mode Switcher */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {[
          { id: "daily" as const, label: "Daily 5", icon: Sparkles },
          { id: "timed" as const, label: "60s Speed Blitz", icon: Timer },
          { id: "fix" as const, label: "Fix the Mistake", icon: Wrench },
          { id: "explain" as const, label: "Explain It Back", icon: MessageSquare },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => resetPlay(item.id)}
              data-testid={`challenge-mode-${item.id}`}
              className={`flex min-h-[48px] items-center justify-center gap-2 rounded-2xl border px-3 py-2 text-xs font-bold transition-all cursor-pointer ${
                mode === item.id
                  ? "border-indigo-600 bg-indigo-600 text-white shadow-sm"
                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* Daily 5 & 60s Timed */}
      {(mode === "daily" || mode === "timed") && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>
                {mode === "daily" ? "Daily 5 Mixed Challenge" : "60-Second Timed Challenge"}
              </CardTitle>
              <CardDescription>
                {done
                  ? `Final Score: ${score} / ${activePool.length}`
                  : `Question ${qIdx + 1} of ${activePool.length} • Score: ${score}`}
              </CardDescription>
            </div>
            {mode === "timed" && (
              <Badge variant={timeLeft <= 10 ? "destructive" : "warning"} className="text-sm px-3 py-1">
                {timeLeft}s
              </Badge>
            )}
          </CardHeader>
          <CardContent>
            {done || !activeQ ? (
              <div className="space-y-4 py-4 text-center">
                <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-500" />
                <div className="text-xl font-extrabold">
                  Score: {score} / {activePool.length}
                </div>
                <Button onClick={() => resetPlay(mode)}>Play Again</Button>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="text-base font-bold">
                  <MathText text={activeQ.prompt} />
                </div>
                <div className="grid gap-2">
                  {(activeQ.qType === "tf" ? ["true", "false"] : activeQ.options ?? []).map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => answerObjective(opt, activePool, mode)}
                      className="min-h-[44px] rounded-xl border border-slate-200 px-4 py-2 text-left text-sm font-medium hover:border-indigo-500 hover:bg-indigo-50/50 dark:border-slate-800 dark:hover:bg-indigo-950/30 cursor-pointer"
                    >
                      <MathText text={opt} />
                    </button>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Fix the Mistake */}
      {mode === "fix" && curFix && (
        <Card>
          <CardHeader>
            <CardTitle>Spot & Fix the Mistake</CardTitle>
            <CardDescription>Read this student note carefully — something is factually wrong:</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-4 text-sm font-semibold text-rose-950 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-200">
              &ldquo;{curFix.statement}&rdquo;
            </div>

            <div className="space-y-2">
              {curFix.options.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={async () => {
                    const ok = opt === curFix.correctFix;
                    setFixFeedback(
                      ok ? `Spot on! ${curFix.explanation}` : `Not quite — ${curFix.explanation}`
                    );
                    if (ok) {
                      await fetch("/api/challenges", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({
                          action: "complete_challenge",
                          challengeType: "fix_mistake",
                          score: 1,
                          total: 1,
                        }),
                      });
                      router.refresh();
                    }
                  }}
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 px-4 py-2.5 text-left text-sm font-medium hover:border-indigo-500 hover:bg-indigo-50/40 dark:border-slate-800 cursor-pointer"
                >
                  {opt}
                </button>
              ))}
            </div>

            {fixFeedback && (
              <div className="rounded-xl bg-emerald-50 p-3 text-xs font-medium text-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-200">
                {fixFeedback}
              </div>
            )}

            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setFixIdx((i) => (i + 1) % fixItems.length);
                setFixFeedback(null);
              }}
            >
              Next Mistake Card
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Explain It Back */}
      {mode === "explain" && (
        <Card>
          <CardHeader>
            <CardTitle>Explain It Back (AI Coach)</CardTitle>
            <CardDescription>
              Explain <strong>{topicTitle || "what you just studied"}</strong> in 2–3 simple lines in your own words.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <form onSubmit={handleExplainSubmit} className="space-y-3">
              <textarea
                rows={4}
                required
                value={explainText}
                onChange={(e) => setExplainText(e.target.value)}
                data-testid="explain-back-textarea"
                placeholder="Write your 2–3 line explanation in English, Hindi, or Hinglish..."
                className="w-full rounded-xl border border-slate-200 bg-white p-3 text-sm focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950"
              />
              <Button type="submit" disabled={explainLoading} data-testid="explain-back-submit">
                {explainLoading ? "AI is scoring..." : "Check My Explanation"}
              </Button>
            </form>

            {explainResult && (
              <div
                data-testid="explain-back-result"
                className="space-y-2 rounded-xl border border-indigo-200 bg-indigo-50/70 p-4 text-sm dark:border-indigo-900 dark:bg-indigo-950/30"
              >
                <div className="flex items-center gap-2 font-extrabold text-indigo-700 dark:text-indigo-300">
                  <Award className="h-5 w-5" />
                  Score: {explainResult.scoreOutOf10} / 10
                </div>
                <p>{explainResult.feedback}</p>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  <strong>Tip to level up:</strong> {explainResult.missingPoint}
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Opt-In Nickname Leaderboard */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Trophy className="h-5 w-5 text-amber-500" />
            Opt-In Student Leaderboard (Nicknames Only)
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {leaderboard.map((row) => (
            <div
              key={`${row.rank}-${row.nickname}`}
              className={`flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm ${
                row.isMe
                  ? "border border-indigo-300 bg-indigo-50/70 font-bold dark:border-indigo-800 dark:bg-indigo-950/40"
                  : "bg-slate-50 dark:bg-slate-900"
              }`}
            >
              <div className="flex items-center gap-3">
                <span className="w-6 text-center font-extrabold text-indigo-600">#{row.rank}</span>
                <span>{row.nickname}</span>
                {row.isMe && <Badge>You</Badge>}
              </div>
              <div className="flex items-center gap-3 text-xs">
                <span className="flex items-center gap-1 text-amber-600">
                  <Flame className="h-3.5 w-3.5" /> {row.streakDays}d
                </span>
                <Badge variant="outline">Lv.{row.level} • {row.xp} XP</Badge>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
