import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { GAMIFICATION_CONFIG } from "../../../../config/plans.config";
import { getSessionUser } from "@/lib/auth/session";
import { getAIProvider, mapGeneratedQuestionsToItems } from "@/lib/ai/provider";
import { repo } from "@/lib/data/repository";
import { checkDailyAiQuota } from "@/lib/security/quotas";
import type { DifficultyLevel, Language, QuestionItem } from "@/lib/types";

export const maxDuration = 60;

export async function GET(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const url = new URL(req.url);
  const subjectId = url.searchParams.get("subjectId") ?? "";
  const topicId = url.searchParams.get("topicId") ?? "";
  const chapterId = url.searchParams.get("chapterId") ?? "";
  const langParam = url.searchParams.get("lang");
  const difficultyParam = url.searchParams.get("difficulty") as DifficultyLevel | "adaptive" | null;
  const lang: Language =
    langParam === "hi" || langParam === "hinglish" || langParam === "en"
      ? langParam
      : user.preferredLanguage;

  if (!subjectId && !topicId) {
    return NextResponse.json({ error: "Provide subjectId or topicId" }, { status: 400 });
  }

  // Compute adaptive recommended difficulty from past attempts
  const pastAttempts = await repo.getQuizAttempts(user.id, subjectId || undefined);
  const relevantAttempts = topicId
    ? pastAttempts.filter((a) => a.topicId === topicId)
    : pastAttempts;
  let recommendedDifficulty: DifficultyLevel = "medium";
  if (relevantAttempts.length > 0) {
    const latest = relevantAttempts[0];
    const pct = latest.total > 0 ? (latest.score / latest.total) * 100 : 50;
    if (pct >= 80) recommendedDifficulty = "hard";
    else if (pct <= 45) recommendedDifficulty = "easy";
    else recommendedDifficulty = "medium";
  }

  let targetTopicIds: string[] = [];
  if (topicId) {
    targetTopicIds = [topicId];
  } else if (chapterId) {
    const { topics } = await repo.getSyllabus(user.id, subjectId);
    targetTopicIds = topics.filter((t) => t.chapterId === chapterId).map((t) => t.id);
  } else if (subjectId) {
    const { topics } = await repo.getSyllabus(user.id, subjectId);
    targetTopicIds = topics.map((t) => t.id);
  }

  let pool: QuestionItem[] = [];
  for (const tid of targetTopicIds) {
    let qs = await repo.getQuestions(user.id, { topicId: tid, language: lang });
    if (qs.length < 6) {
      // Lazy generate question bank if topic was newly uploaded
      const topic = await repo.getTopic(user.id, tid);
      if (topic) {
        const quota = await checkDailyAiQuota(user);
        if (quota.allowed) {
          const allPages = await repo.getDocumentPages(user.id, topic.subjectId);
          const sourceSet = new Set(topic.sourcePages);
          let pages = allPages
            .filter((p) => sourceSet.size === 0 || sourceSet.has(p.pageNumber))
            .map((p) => ({ pageNumber: p.pageNumber, text: p.extractedText }));
          if (pages.length === 0 && allPages.length > 0) {
            pages = allPages.slice(0, 8).map((p) => ({ pageNumber: p.pageNumber, text: p.extractedText }));
          }
          const ai = getAIProvider();
          const { data, usage } = await ai.generateQuestions({
            topicTitle: topic.title,
            sourcePages: pages,
            language: lang,
            userId: user.id,
          });
          const mapped = mapGeneratedQuestionsToItems(data, {
            topicId: tid,
            subjectId: topic.subjectId,
            userId: user.id,
            language: lang,
          });
          await repo.addQuestions(mapped);
          await repo.logUsage({
            userId: user.id,
            action: "generate_questions",
            model: usage.model,
            inputTokens: usage.inputTokens,
            outputTokens: usage.outputTokens,
            estimatedCostInr: usage.estimatedCostInr,
          });
          qs = mapped;
        }
      }
    }
    pool.push(...qs);
  }

  // Filter quiz-compatible objective types (mcq, tf, fill, match)
  const objectivePool = pool.filter((q) =>
    ["mcq", "tf", "fill", "match"].includes(q.qType)
  );

  const effectiveDiff =
    difficultyParam && difficultyParam !== "adaptive"
      ? difficultyParam
      : recommendedDifficulty;

  // Prioritize matching difficulty, then pad up to 10 questions ensuring mixed types
  const prioritized = [
    ...objectivePool.filter((q) => q.difficulty === effectiveDiff),
    ...objectivePool.filter((q) => q.difficulty !== effectiveDiff),
  ];

  // Pick a balanced mix of mcq, tf, fill, match up to 10
  const selected: QuestionItem[] = [];
  const usedIds = new Set<string>();

  for (const kind of ["tf", "fill", "match"] as const) {
    const pick = prioritized.find((q) => q.qType === kind && !usedIds.has(q.id));
    if (pick) {
      selected.push(pick);
      usedIds.add(pick.id);
    }
  }
  for (const q of prioritized) {
    if (selected.length >= 10) break;
    if (!usedIds.has(q.id)) {
      selected.push(q);
      usedIds.add(q.id);
    }
  }

  return NextResponse.json({
    questions: selected,
    recommendedDifficulty,
    effectiveDifficulty: effectiveDiff,
    pastAttempts: relevantAttempts.slice(0, 5),
  });
}

const postSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("use_hint") }),
  z.object({
    action: z.literal("submit"),
    subjectId: z.string(),
    topicId: z.string().optional(),
    scope: z.enum(["topic", "chapter", "subject"]),
    language: z.enum(["en", "hi", "hinglish"]),
    difficulty: z.enum(["easy", "medium", "hard"]),
    score: z.number().int().min(0),
    total: z.number().int().min(1),
    wrongQuestionIds: z.array(z.string()),
  }),
]);

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const json = await req.json().catch(() => null);
  const parsed = postSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid quiz payload" }, { status: 400 });
  }

  if (parsed.data.action === "use_hint") {
    const updated = await repo.awardXp(
      user.id,
      "quiz_hint",
      -GAMIFICATION_CONFIG.xpRewards.hintCost
    );
    return NextResponse.json({ ok: true, xp: updated?.xp ?? user.xp });
  }

  const d = parsed.data;
  const attempt = await repo.saveQuizAttempt({
    id: crypto.randomUUID(),
    userId: user.id,
    topicId: d.topicId,
    subjectId: d.subjectId,
    scope: d.scope,
    language: d.language,
    difficulty: d.difficulty,
    score: d.score,
    total: d.total,
    wrongQuestionIds: d.wrongQuestionIds,
    createdAt: new Date().toISOString(),
  });

  const pct = Math.round((d.score / d.total) * 100);
  const earnedXp =
    d.score * GAMIFICATION_CONFIG.xpRewards.quizCorrect +
    (pct === 100 ? GAMIFICATION_CONFIG.xpRewards.quizPerfectBonus : 0);
  const badge = pct >= 80 ? "quiz_ace" : undefined;
  const updatedProfile = await repo.awardXp(user.id, "quiz_submit", earnedXp, badge);

  if (d.topicId) {
    const existing = (await repo.getProgress(user.id, d.subjectId)).find(
      (p) => p.topicId === d.topicId
    );
    await repo.upsertProgress({
      id: existing?.id ?? `pr_${d.topicId}`,
      userId: user.id,
      subjectId: d.subjectId,
      topicId: d.topicId,
      completed: existing?.completed ?? false,
      masteryScore: Math.max(existing?.masteryScore ?? 0, pct),
      needsRevision: pct < 60,
      weakConcepts: existing?.weakConcepts ?? [],
      lastStudiedAt: new Date().toISOString(),
    });
  }

  return NextResponse.json({
    ok: true,
    attempt,
    earnedXp,
    profile: updatedProfile,
  });
}
