import { NextResponse } from "next/server";
import { z } from "zod";
import { GAMIFICATION_CONFIG } from "../../../../config/plans.config";
import { getSessionUser } from "@/lib/auth/session";
import { getAIProvider } from "@/lib/ai/provider";
import { repo } from "@/lib/data/repository";
import { checkDailyAiQuota } from "@/lib/security/quotas";
import type { Language } from "@/lib/types";

export const maxDuration = 60;

export async function GET(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const url = new URL(req.url);
  const langParam = url.searchParams.get("lang");
  const topicId = url.searchParams.get("topicId");
  const lang: Language =
    langParam === "hi" || langParam === "hinglish" || langParam === "en"
      ? langParam
      : user.preferredLanguage;

  const allQuestions = await repo.getQuestions(user.id, {
    language: lang,
    topicId: topicId || undefined,
  });
  const objective = allQuestions.filter((q) => ["mcq", "tf"].includes(q.qType));
  const dailyFive = objective.slice(0, 5);
  const timedPool = objective.slice(0, 12);

  // Opt-in nickname-only leaderboard
  const leaderboard = await repo.getGlobalLeaderboard(user.id, 10);

  // Build "Fix the Mistake" cards from the student's uploaded PDF questions when available
  const tfOrMcq = allQuestions.filter((q) => q.qType === "tf" || q.qType === "mcq").slice(0, 3);
  const dynamicFixMistake = tfOrMcq
    .map((q, idx) => {
      if (q.qType === "tf") {
        const isTrue = q.correctAnswer.trim().toLowerCase() === "true";
        const wrongClaim = isTrue
          ? `False statement check: "${q.prompt}" — This statement is FALSE.`
          : q.prompt;
        const rightFix = isTrue
          ? `Actually TRUE: ${q.explanation}`
          : `Actually FALSE: ${q.explanation}`;
        return {
          id: `fm_dyn_${idx}`,
          statement: wrongClaim,
          options: [
            rightFix,
            "No change needed — the claim as written is completely accurate.",
            "Swap the main values so the opposite holds true.",
          ],
          correctFix: rightFix,
          explanation: q.explanation,
        };
      }
      const wrongOpt = q.options?.find((o) => o !== q.correctAnswer);
      if (!wrongOpt || !q.correctAnswer) return null;
      return {
        id: `fm_dyn_${idx}`,
        statement: `${q.prompt} → Wrong claim: "${wrongOpt}"`,
        options: [q.correctAnswer, wrongOpt, ...(q.options?.filter((o) => o !== q.correctAnswer && o !== wrongOpt).slice(0, 1) ?? [])],
        correctFix: q.correctAnswer,
        explanation: q.explanation,
      };
    })
    .filter((x): x is NonNullable<typeof x> => Boolean(x));

  const fixMistakeItems =
    dynamicFixMistake.length > 0
      ? dynamicFixMistake
      : [
    {
      id: "fm_1",
      statement:
        lang === "hi"
          ? "दर्पण सूत्र में बीच में ऋण चिह्न होता है: 1/f = 1/v - 1/u, जबकि अवतल दर्पण की फोकस दूरी धनात्मक होती है।"
          : lang === "hinglish"
            ? "Mirror formula mein beech mein MINUS sign hota hai (1/f = 1/v - 1/u) aur concave mirror ka focal length positive hota hai."
            : "The mirror formula uses a MINUS sign (1/f = 1/v - 1/u), and a concave mirror always has a positive focal length.",
      options: [
        "Mirror formula uses PLUS (1/v + 1/u = 1/f) and concave f is negative",
        "Mirror formula uses PLUS, and convex f is negative",
        "Only u is positive for concave mirrors",
      ],
      correctFix: "Mirror formula uses PLUS (1/v + 1/u = 1/f) and concave f is negative",
      explanation: "Lens formula has minus; mirror formula has plus, and concave focal length is negative.",
    },
    {
      id: "fm_2",
      statement:
        lang === "hi"
          ? "अम्ल लाल लिटमस को नीला कर देते हैं और इनका pH मान हमेशा 7 से अधिक होता है।"
          : lang === "hinglish"
            ? "Acids red litmus ko blue karte hain aur unka pH hamesha 7 se zyada hota hai."
            : "Acids turn red litmus paper blue and always have a pH value greater than 7.",
      options: [
        "Acids turn BLUE litmus RED and have pH less than 7",
        "Acids turn blue litmus red and have pH equal to 14",
        "Acids have no effect on litmus and pH is 7",
      ],
      correctFix: "Acids turn BLUE litmus RED and have pH less than 7",
      explanation: "Bases turn red litmus blue (pH > 7); acids turn blue litmus red (pH < 7).",
    },
  ];

  return NextResponse.json({
    dailyFive,
    timedPool,
    fixMistakeItems,
    leaderboard,
  });
}

const challengeActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("explain_back"),
    topicId: z.string().optional(),
    topicTitle: z.string().min(1),
    referenceSummary: z.string().default(""),
    studentExplanation: z.string().trim().min(8).max(1000),
    language: z.enum(["en", "hi", "hinglish"]),
  }),
  z.object({
    action: z.literal("complete_challenge"),
    challengeType: z.enum(["daily", "timed", "fix_mistake"]),
    score: z.number().int().min(0),
    total: z.number().int().min(1),
  }),
]);

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const json = await req.json().catch(() => null);
  const parsed = challengeActionSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "Please write at least a short explanation (8+ chars)." }, { status: 400 });
  }

  if (parsed.data.action === "explain_back") {
    const quota = await checkDailyAiQuota(user);
    if (!quota.allowed) {
      return NextResponse.json({ error: quota.reason, upgradeRequired: true }, { status: 403 });
    }

    const ai = getAIProvider();
    const { data, usage } = await ai.scoreExplainBack({
      topicTitle: parsed.data.topicTitle,
      referenceSummary: parsed.data.referenceSummary || parsed.data.topicTitle,
      studentExplanation: parsed.data.studentExplanation,
      language: parsed.data.language,
      userId: user.id,
    });

    await repo.logUsage({
      userId: user.id,
      action: "score_explain_back",
      model: usage.model,
      inputTokens: usage.inputTokens,
      outputTokens: usage.outputTokens,
      estimatedCostInr: usage.estimatedCostInr,
    });

    const xpEarned = Math.max(10, Math.round((data.scoreOutOf10 / 10) * GAMIFICATION_CONFIG.xpRewards.explainBack));
    const profile = await repo.awardXp(user.id, "explain_back", xpEarned);

    return NextResponse.json({ ok: true, result: data, xpEarned, profile });
  }

  const d = parsed.data;
  const rewardMap = {
    daily: GAMIFICATION_CONFIG.xpRewards.dailyChallenge,
    timed: GAMIFICATION_CONFIG.xpRewards.timedChallenge,
    fix_mistake: GAMIFICATION_CONFIG.xpRewards.fixMistake,
  };
  const xpEarned = Math.max(10, Math.round((d.score / d.total) * rewardMap[d.challengeType]));
  const profile = await repo.awardXp(user.id, `challenge_${d.challengeType}`, xpEarned);

  return NextResponse.json({ ok: true, xpEarned, profile });
}
