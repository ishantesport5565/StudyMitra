import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth/session";
import { getAIProvider } from "@/lib/ai/provider";
import { repo } from "@/lib/data/repository";
import { checkDailyAiQuota } from "@/lib/security/quotas";
import { checkRateLimit } from "@/lib/security/rate-limit";
import type { Language } from "@/lib/types";

export const maxDuration = 60;

const doubtRequestSchema = z.object({
  question: z.string().trim().min(2).max(500),
  language: z.enum(["en", "hi", "hinglish"]).optional(),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ topicId: string }> }
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const rate = checkRateLimit(`doubt:${user.id}`, 20, 60_000);
  if (!rate.ok) {
    return NextResponse.json(
      { error: `Too many questions. Please wait ${rate.retryAfterSec}s.` },
      { status: 429 }
    );
  }

  const parsed = doubtRequestSchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Please type a valid doubt (2 to 500 characters)." },
      { status: 400 }
    );
  }

  const { topicId } = await context.params;
  const topic = await repo.getTopic(user.id, topicId);
  if (!topic) return NextResponse.json({ error: "Topic not found" }, { status: 404 });

  const quota = await checkDailyAiQuota(user);
  if (!quota.allowed) {
    return NextResponse.json(
      { error: quota.reason, upgradeRequired: true },
      { status: 403 }
    );
  }

  const lang: Language = parsed.data.language ?? user.preferredLanguage;
  const [cachedContent, allPages] = await Promise.all([
    repo.getTopicContent(user.id, topicId, lang),
    repo.getDocumentPages(user.id, topic.subjectId),
  ]);

  const sourceSet = new Set(topic.sourcePages);
  let matched = allPages.filter((p) => sourceSet.size === 0 || sourceSet.has(p.pageNumber));
  if (matched.length === 0 && allPages.length > 0) {
    matched = allPages.slice(0, 8);
  }
  const pageText = matched
    .map((p) => `[Page ${p.pageNumber}] ${p.extractedText}`)
    .join("\n")
    .slice(0, 4500);

  const learnText = cachedContent
    ? [
        ...cachedContent.sections.map((b) => `${b.heading}: ${b.explanation}`),
        ...cachedContent.summary.keyPoints,
      ]
        .join("\n")
        .slice(0, 2500)
    : "";

  const contextText = [pageText, learnText].filter(Boolean).join("\n\n") || topic.title;

  const ai = getAIProvider();
  const { data, usage } = await ai.answerTopicDoubt({
    topicTitle: topic.title,
    question: parsed.data.question,
    contextText,
    language: lang,
    userId: user.id,
  });

  await repo.logUsage({
    userId: user.id,
    action: "topic_doubt",
    model: usage.model,
    inputTokens: usage.inputTokens,
    outputTokens: usage.outputTokens,
    estimatedCostInr: usage.estimatedCostInr,
  });

  return NextResponse.json({
    answer: data.answer,
    example: data.example,
    sourcePages: data.sourcePages,
  });
}
