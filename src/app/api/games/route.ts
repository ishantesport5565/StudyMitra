import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { GAMIFICATION_CONFIG } from "../../../../config/plans.config";
import { getSessionUser } from "@/lib/auth/session";
import { repo } from "@/lib/data/repository";

const gameSubmitSchema = z.object({
  topicId: z.string().min(1),
  subjectId: z.string().min(1),
  gameType: z.enum([
    "flashcards",
    "match_pairs",
    "word_scramble",
    "tf_blitz",
    "sequence_builder",
    "boss_battle",
  ]),
  score: z.number().int().min(0),
  maxScore: z.number().int().min(1),
  weakTerms: z.array(z.string()).default([]),
  wonBoss: z.boolean().optional(),
});

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const json = await req.json().catch(() => null);
  const parsed = gameSubmitSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid game session payload" }, { status: 400 });
  }

  const d = parsed.data;
  const ratio = d.score / d.maxScore;
  const stars: 1 | 2 | 3 = ratio >= 0.85 ? 3 : ratio >= 0.5 ? 2 : 1;

  const session = await repo.saveGameSession({
    id: crypto.randomUUID(),
    userId: user.id,
    topicId: d.topicId,
    subjectId: d.subjectId,
    gameType: d.gameType,
    score: d.score,
    maxScore: d.maxScore,
    stars,
    weakTerms: d.weakTerms,
    createdAt: new Date().toISOString(),
  });

  // Feed weak terms back into the student's revision list
  if (d.weakTerms.length > 0 || stars === 1) {
    const existing = (await repo.getProgress(user.id, d.subjectId)).find(
      (p) => p.topicId === d.topicId
    );
    const mergedWeak = Array.from(
      new Set([...(existing?.weakConcepts ?? []), ...d.weakTerms])
    ).slice(0, 12);

    await repo.upsertProgress({
      id: existing?.id ?? crypto.randomUUID(),
      userId: user.id,
      subjectId: d.subjectId,
      topicId: d.topicId,
      completed: existing?.completed ?? false,
      masteryScore: Math.max(existing?.masteryScore ?? 0, Math.round(ratio * 100)),
      needsRevision: true,
      weakConcepts: mergedWeak,
      lastStudiedAt: new Date().toISOString(),
    });
  }

  const badge = d.gameType === "boss_battle" && d.wonBoss ? "boss_slayer" : undefined;
  const xpEarned = Math.max(10, Math.round(ratio * GAMIFICATION_CONFIG.xpRewards.gameComplete));
  const profile = await repo.awardXp(user.id, `game_${d.gameType}`, xpEarned, badge);

  return NextResponse.json({ ok: true, session, stars, xpEarned, profile });
}
