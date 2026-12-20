"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, Heart, RotateCcw, Shield, Star, Swords } from "lucide-react";
import type { GameType, QuestionItem, TopicContent } from "@/lib/types";
import { useApp } from "@/components/providers/AppProviders";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { MathText } from "@/components/common/MathText";

interface GamesArcadeProps {
  subjectId: string;
  topicId: string;
  topicTitle: string;
  content: TopicContent;
  questions: QuestionItem[];
  questionsLoading?: boolean;
}

const GAMES: Array<{ id: GameType; title: string; subtitle: string }> = [
  { id: "flashcards", title: "Flashcard Flip", subtitle: "Spaced repetition: Know it / Almost / Don't know" },
  { id: "match_pairs", title: "Match the Pairs", subtitle: "Drag or tap terms to their meanings" },
  { id: "word_scramble", title: "Word Scramble", subtitle: "Unscramble key terms & formulas" },
  { id: "tf_blitz", title: "True or False Blitz", subtitle: "Swipe left/right or tap fast" },
  { id: "sequence_builder", title: "Sequence Builder", subtitle: "Arrange steps in the right order" },
  { id: "boss_battle", title: "Boss Battle", subtitle: "Defeat the Topic Boss with 3 lives!" },
];

export function GamesArcade({
  subjectId,
  topicId,
  topicTitle,
  content,
  questions,
  questionsLoading = false,
}: GamesArcadeProps) {
  const { toast } = useApp();
  const router = useRouter();
  const [activeGame, setActiveGame] = useState<GameType>("flashcards");
  const [result, setResult] = useState<{ score: number; maxScore: number; stars: number; weakTerms: string[] } | null>(null);

  // Build reusable decks from topic content
  const flashcardsDeck = useMemo(() => {
    const terms = content.keyTerms.map((k) => ({ front: k.term, back: k.definition }));
    const formulaCards = content.summary.definitionsAndFormulas.map((d) => ({
      front: d.label,
      back: d.formulaLatex ? `${d.detail} — $${d.formulaLatex}$` : d.detail,
    }));
    const combined = [...terms, ...formulaCards];
    return combined.length > 0 ? combined : [{ front: topicTitle, back: content.whyItMatters }];
  }, [content, topicTitle]);

  const sequenceSteps = useMemo(() => {
    const fromSections = content.sections.flatMap((s) => s.steps ?? []);
    if (fromSections.length >= 3) return fromSections.slice(0, 4);
    const fromDiag = content.diagrams[0]?.svgSteps?.map((s) => `${s.label}: ${s.detail}`) ?? [];
    if (fromDiag.length >= 2) return fromDiag;
    return [
      "Read core definition from notes",
      "Understand everyday analogy",
      "Check formula & units",
      "Solve 20-mark Quick Exam",
    ];
  }, [content]);

  async function finishGame(
    gameType: GameType,
    score: number,
    maxScore: number,
    weakTerms: string[],
    wonBoss?: boolean
  ) {
    const res = await fetch("/api/games", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        topicId,
        subjectId,
        gameType,
        score,
        maxScore: Math.max(1, maxScore),
        weakTerms,
        wonBoss,
      }),
    });
    const data = await res.json();
    const stars = data.stars ?? (score / maxScore >= 0.85 ? 3 : score / maxScore >= 0.5 ? 2 : 1);
    setResult({ score, maxScore, stars, weakTerms });
    toast(`Game finished! ${stars}★ (+${data.xpEarned ?? 15} XP)`, "success");
    router.refresh();
  }

  return (
    <div className="space-y-5" data-testid="games-arcade">
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
        {GAMES.map((g) => (
          <button
            key={g.id}
            type="button"
            data-testid={`game-select-${g.id}`}
            onClick={() => {
              setActiveGame(g.id);
              setResult(null);
            }}
            className={`rounded-2xl border p-3 text-left transition-all cursor-pointer ${
              activeGame === g.id
                ? "border-indigo-600 bg-indigo-50 ring-2 ring-indigo-500/20 dark:border-indigo-400 dark:bg-indigo-950/40"
                : "border-slate-200 bg-white hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900"
            }`}
          >
            <div className="text-xs font-extrabold sm:text-sm">{g.title}</div>
            <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">{g.subtitle}</div>
          </button>
        ))}
      </div>

      {result && (
        <Card className="border-amber-300 bg-amber-50/70 p-6 text-center dark:border-amber-800 dark:bg-amber-950/25" data-testid="game-result-card">
          <div className="mb-2 flex justify-center gap-1">
            {[1, 2, 3].map((s) => (
              <Star
                key={s}
                className={`h-8 w-8 ${s <= result.stars ? "fill-amber-400 text-amber-500" : "text-slate-300"}`}
              />
            ))}
          </div>
          <h3 className="text-xl font-extrabold">
            Score: {result.score} / {result.maxScore}
          </h3>
          {result.weakTerms.length > 0 && (
            <p className="mt-2 text-xs text-slate-700 dark:text-slate-300">
              Added to your Revise Today list: <strong>{result.weakTerms.join(", ")}</strong>
            </p>
          )}
          <Button className="mt-4" onClick={() => setResult(null)}>
            <RotateCcw className="h-4 w-4" /> Play Again
          </Button>
        </Card>
      )}

      {!result && activeGame === "flashcards" && (
        <FlashcardsGame
          deck={flashcardsDeck}
          onComplete={(score, weak) => finishGame("flashcards", score, flashcardsDeck.length, weak)}
        />
      )}

      {!result && activeGame === "match_pairs" && (
        <MatchPairsGame
          pairs={flashcardsDeck.slice(0, 4).map((c) => ({ left: c.front, right: c.back }))}
          onComplete={(score, total, weak) => finishGame("match_pairs", score, total, weak)}
        />
      )}

      {!result && activeGame === "word_scramble" && (
        <WordScrambleGame
          terms={flashcardsDeck.map((d) => d.front.replace(/\([^)]*\)/g, "").trim()).filter((w) => w.length >= 4)}
          onComplete={(score, total, weak) => finishGame("word_scramble", score, total, weak)}
        />
      )}

      {!result && activeGame === "tf_blitz" && (
        <TrueFalseBlitzGame
          items={[
            ...questions
              .filter((q) => q.qType === "tf")
              .map((q) => ({ statement: q.prompt, answer: q.correctAnswer.toLowerCase() === "true" })),
            ...content.summary.keyPoints.slice(0, 3).map((pt) => ({
              statement: pt,
              answer: true,
            })),
          ]}
          onComplete={(score, total, weak) => finishGame("tf_blitz", score, total, weak)}
        />
      )}

      {!result && activeGame === "sequence_builder" && (
        <SequenceBuilderGame
          correctSteps={sequenceSteps}
          onComplete={(score, total, weak) => finishGame("sequence_builder", score, total, weak)}
        />
      )}

      {!result && activeGame === "boss_battle" && (
        <BossBattleGame
          topicTitle={topicTitle}
          questions={questions.filter((q) => q.qType === "mcq" || q.qType === "tf")}
          loading={questionsLoading}
          onComplete={(score, total, won, weak) => finishGame("boss_battle", score, total, weak, won)}
        />
      )}
    </div>
  );
}

/* 1. Flashcards SRS */
function FlashcardsGame({
  deck,
  onComplete,
}: {
  deck: Array<{ front: string; back: string }>;
  onComplete: (score: number, weak: string[]) => void;
}) {
  const [idx, setIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [score, setScore] = useState(0);
  const [weak, setWeak] = useState<string[]>([]);

  const card = deck[idx];
  function rate(kind: "know" | "almost" | "dont") {
    const nextScore = kind === "know" ? score + 1 : score;
    const nextWeak = kind === "dont" ? [...weak, card.front] : weak;
    setScore(nextScore);
    setWeak(nextWeak);
    setFlipped(false);
    if (idx + 1 < deck.length) setIdx(idx + 1);
    else onComplete(nextScore, nextWeak);
  }

  return (
    <Card className="p-5 text-center space-y-4">
      <div className="text-xs font-bold text-slate-500">
        Card {idx + 1} of {deck.length} • Tap card to flip
      </div>
      <button
        type="button"
        onClick={() => setFlipped((f) => !f)}
        className="flex min-h-[160px] w-full flex-col items-center justify-center rounded-2xl border-2 border-indigo-200 bg-gradient-to-br from-indigo-50 to-white p-6 text-base font-bold transition-transform active:scale-[0.99] dark:border-indigo-900 dark:from-indigo-950/40 dark:to-slate-900 cursor-pointer"
      >
        <Badge variant="outline" className="mb-2">
          {flipped ? "Definition / Answer" : "Key Term"}
        </Badge>
        <MathText text={flipped ? card.back : card.front} />
      </button>
      <div className="grid grid-cols-3 gap-2">
        <Button variant="destructive" size="sm" onClick={() => rate("dont")}>
          Don&apos;t know
        </Button>
        <Button variant="outline" size="sm" onClick={() => rate("almost")}>
          Almost
        </Button>
        <Button variant="success" size="sm" onClick={() => rate("know")}>
          Know it!
        </Button>
      </div>
    </Card>
  );
}

/* 2. Match the Pairs (Drag & Drop + Mobile Tap) */
function MatchPairsGame({
  pairs,
  onComplete,
}: {
  pairs: Array<{ left: string; right: string }>;
  onComplete: (score: number, total: number, weak: string[]) => void;
}) {
  const shuffledRight = useMemo(
    () => [...pairs].sort((a, b) => a.right.localeCompare(b.right)),
    [pairs]
  );
  const [selectedLeft, setSelectedLeft] = useState<string | null>(null);
  const [matched, setMatched] = useState<Record<string, boolean>>({});
  const [mistakes, setMistakes] = useState<string[]>([]);

  function tryMatch(left: string, right: string) {
    const target = pairs.find((p) => p.left === left);
    if (!target) return;
    if (target.right === right) {
      const next = { ...matched, [left]: true };
      setMatched(next);
      setSelectedLeft(null);
      if (Object.keys(next).length === pairs.length) {
        onComplete(Math.max(1, pairs.length - mistakes.length), pairs.length, mistakes);
      }
    } else {
      setMistakes((prev) => Array.from(new Set([...prev, left])));
      setSelectedLeft(null);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Match Terms to Definitions</CardTitle>
        <CardDescription>Drag a term onto its meaning, or tap left then right on mobile.</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-2">
          {pairs.map((p) => (
            <button
              key={p.left}
              type="button"
              draggable={!matched[p.left]}
              onDragStart={() => setSelectedLeft(p.left)}
              disabled={matched[p.left]}
              onClick={() => setSelectedLeft(p.left)}
              className={`w-full min-h-[44px] rounded-xl border px-3 py-2 text-left text-xs font-bold cursor-pointer ${
                matched[p.left]
                  ? "border-emerald-400 bg-emerald-50 text-emerald-700 opacity-60 dark:bg-emerald-950/30"
                  : selectedLeft === p.left
                    ? "border-indigo-600 bg-indigo-50 dark:bg-indigo-950/50"
                    : "border-slate-200 dark:border-slate-800"
              }`}
            >
              {p.left}
            </button>
          ))}
        </div>
        <div className="space-y-2">
          {shuffledRight.map((p) => {
            const isMatched = pairs.some((orig) => orig.right === p.right && matched[orig.left]);
            return (
              <button
                key={p.right}
                type="button"
                disabled={isMatched}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => selectedLeft && tryMatch(selectedLeft, p.right)}
                onClick={() => selectedLeft && tryMatch(selectedLeft, p.right)}
                className={`w-full min-h-[44px] rounded-xl border px-3 py-2 text-left text-xs cursor-pointer ${
                  isMatched
                    ? "border-emerald-400 bg-emerald-50 opacity-60 dark:bg-emerald-950/30"
                    : "border-slate-200 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800"
                }`}
              >
                <MathText text={p.right} />
              </button>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}

/* 3. Word Scramble */
function WordScrambleGame({
  terms,
  onComplete,
}: {
  terms: string[];
  onComplete: (score: number, total: number, weak: string[]) => void;
}) {
  const words = useMemo(() => {
    const clean = terms
      .map((t) => t.split(/\s+/)[0].replace(/[^a-zA-Z]/g, ""))
      .filter((w) => w.length >= 4);
    return clean.length > 0 ? clean.slice(0, 4) : ["Mirror", "Focus", "Light"];
  }, [terms]);

  const [idx, setIdx] = useState(0);
  const [guess, setGuess] = useState("");
  const [score, setScore] = useState(0);
  const [weak, setWeak] = useState<string[]>([]);

  const target = words[idx];
  const scrambled = useMemo(() => {
    return target.toUpperCase().split("").reverse().join(" ");
  }, [target]);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const ok = guess.trim().toLowerCase() === target.toLowerCase();
    const nextScore = ok ? score + 1 : score;
    const nextWeak = ok ? weak : [...weak, target];
    setScore(nextScore);
    setWeak(nextWeak);
    setGuess("");
    if (idx + 1 < words.length) setIdx(idx + 1);
    else onComplete(nextScore, words.length, nextWeak);
  }

  return (
    <Card className="p-5 space-y-4 text-center">
      <div className="text-xs font-bold text-slate-500">
        Word {idx + 1} of {words.length}
      </div>
      <div className="rounded-xl bg-slate-100 py-4 text-2xl font-black tracking-widest text-indigo-700 dark:bg-slate-800 dark:text-indigo-300">
        {scrambled}
      </div>
      <form onSubmit={handleSubmit} className="mx-auto flex max-w-sm gap-2">
        <Input
          value={guess}
          onChange={(e) => setGuess(e.target.value)}
          placeholder="Unscramble the word..."
          required
        />
        <Button type="submit">Check</Button>
      </form>
    </Card>
  );
}

/* 4. True / False Blitz (Touch Swipe + Tap) */
function TrueFalseBlitzGame({
  items,
  onComplete,
}: {
  items: Array<{ statement: string; answer: boolean }>;
  onComplete: (score: number, total: number, weak: string[]) => void;
}) {
  const [idx, setIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [weak, setWeak] = useState<string[]>([]);
  const [touchStartX, setTouchStartX] = useState<number | null>(null);

  const cur = items[idx];
  function answer(choice: boolean) {
    const ok = choice === cur.answer;
    const nextScore = ok ? score + 1 : score;
    const nextWeak = ok ? weak : [...weak, cur.statement.slice(0, 40)];
    setScore(nextScore);
    setWeak(nextWeak);
    if (idx + 1 < items.length) setIdx(idx + 1);
    else onComplete(nextScore, items.length, nextWeak);
  }

  return (
    <Card
      className="p-5 text-center space-y-4 select-none"
      onTouchStart={(e) => setTouchStartX(e.touches[0]?.clientX ?? null)}
      onTouchEnd={(e) => {
        if (touchStartX === null) return;
        const dx = (e.changedTouches[0]?.clientX ?? touchStartX) - touchStartX;
        if (dx > 50) answer(true);
        else if (dx < -50) answer(false);
        setTouchStartX(null);
      }}
    >
      <div className="text-xs font-bold text-slate-500">
        Blitz {idx + 1}/{items.length} • Swipe Left (False) / Right (True) or Tap
      </div>
      <div className="rounded-2xl border border-slate-200 bg-slate-50 p-6 text-base font-bold dark:border-slate-800 dark:bg-slate-950">
        <MathText text={cur.statement} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Button variant="destructive" onClick={() => answer(false)}>
          ← FALSE
        </Button>
        <Button variant="success" onClick={() => answer(true)}>
          TRUE →
        </Button>
      </div>
    </Card>
  );
}

/* 5. Sequence Builder */
function SequenceBuilderGame({
  correctSteps,
  onComplete,
}: {
  correctSteps: string[];
  onComplete: (score: number, total: number, weak: string[]) => void;
}) {
  const [items, setItems] = useState<string[]>(() => [...correctSteps].reverse());

  function move(i: number, dir: -1 | 1) {
    const j = i + dir;
    if (j < 0 || j >= items.length) return;
    const copy = [...items];
    [copy[i], copy[j]] = [copy[j], copy[i]];
    setItems(copy);
  }

  function checkOrder() {
    let matches = 0;
    items.forEach((it, i) => {
      if (it === correctSteps[i]) matches += 1;
    });
    const weak = matches === correctSteps.length ? [] : ["Step sequence order"];
    onComplete(matches, correctSteps.length, weak);
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Arrange Steps in Correct Order</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2.5">
        {items.map((step, i) => (
          <div
            key={`${step}-${i}`}
            className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold dark:border-slate-800 dark:bg-slate-950"
          >
            <span>
              {i + 1}. <MathText text={step} />
            </span>
            <div className="flex gap-1">
              <Button size="sm" variant="outline" disabled={i === 0} onClick={() => move(i, -1)} aria-label="Move up">
                <ArrowUp className="h-3.5 w-3.5" />
              </Button>
              <Button size="sm" variant="outline" disabled={i === items.length - 1} onClick={() => move(i, 1)} aria-label="Move down">
                <ArrowDown className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        ))}
        <Button className="mt-2 w-full" onClick={checkOrder}>
          Verify Sequence
        </Button>
      </CardContent>
    </Card>
  );
}

/* 6. Boss Battle (3 Lives!) */
function BossBattleGame({
  topicTitle,
  questions,
  loading = false,
  onComplete,
}: {
  topicTitle: string;
  questions: QuestionItem[];
  loading?: boolean;
  onComplete: (score: number, total: number, won: boolean, weak: string[]) => void;
}) {
  const rounds = questions.slice(0, 5);
  const [idx, setIdx] = useState(0);
  const [lives, setLives] = useState(3);
  const [hits, setHits] = useState(0);
  const [weak, setWeak] = useState<string[]>([]);

  if (rounds.length === 0) {
    return (
      <Card className="p-5 text-center text-sm text-slate-500">
        {loading
          ? "Preparing Boss Battle questions from your notes..."
          : "Open the Quiz tab first to populate Boss Battle questions!"}
      </Card>
    );
  }

  const cur = rounds[idx];
  const bossHpPct = Math.max(0, Math.round(((rounds.length - hits) / rounds.length) * 100));

  function attack(opt: string) {
    const right = opt.trim().toLowerCase() === cur.correctAnswer.trim().toLowerCase();
    const nextHits = right ? hits + 1 : hits;
    const nextLives = right ? lives : lives - 1;
    const nextWeak = right ? weak : [...weak, cur.prompt.slice(0, 42)];

    setHits(nextHits);
    setLives(nextLives);
    setWeak(nextWeak);

    if (nextLives <= 0 || idx + 1 >= rounds.length) {
      onComplete(nextHits, rounds.length, nextLives > 0 && nextHits >= Math.ceil(rounds.length / 2), nextWeak);
    } else {
      setIdx(idx + 1);
    }
  }

  return (
    <Card className="border-indigo-300 bg-gradient-to-b from-slate-900 to-indigo-950 text-white">
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-extrabold text-amber-300">
            <Swords className="h-5 w-5" />
            <span>Boss: Guardian of {topicTitle}</span>
          </div>
          <div className="flex items-center gap-1" aria-label={`Lives remaining: ${lives}`}>
            {[1, 2, 3].map((h) => (
              <Heart
                key={h}
                className={`h-5 w-5 ${h <= lives ? "fill-rose-500 text-rose-500" : "text-slate-600"}`}
              />
            ))}
          </div>
        </div>
        <div className="mt-2 space-y-1">
          <div className="flex justify-between text-xs text-slate-300">
            <span className="flex items-center gap-1"><Shield className="h-3.5 w-3.5" /> Boss HP</span>
            <span>{bossHpPct}%</span>
          </div>
          <div className="h-3 w-full overflow-hidden rounded-full bg-slate-800">
            <div className="h-full bg-rose-500 transition-all" style={{ width: `${bossHpPct}%` }} />
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="rounded-xl bg-white/10 p-4 text-sm font-semibold">
          <MathText text={cur.prompt} />
        </div>
        <div className="grid gap-2">
          {(cur.qType === "tf" ? ["true", "false"] : cur.options ?? []).map((opt) => (
            <button
              key={opt}
              type="button"
              onClick={() => attack(opt)}
              className="min-h-[44px] rounded-xl border border-white/20 bg-white/5 px-4 py-2 text-left text-sm font-medium hover:bg-indigo-600/50 cursor-pointer"
            >
              <MathText text={opt} />
            </button>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
