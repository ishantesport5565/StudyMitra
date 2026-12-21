import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/session";
import { getAIProvider } from "@/lib/ai/provider";
import { localRepo } from "@/lib/data/local-repo";
import { repo } from "@/lib/data/repository";
import { checkDailyAiQuota, getUserPlanLimits } from "@/lib/security/quotas";
import type { Language, TopicContent } from "@/lib/types";

export const maxDuration = 60;

export async function GET(
  req: Request,
  context: { params: Promise<{ topicId: string }> }
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { topicId } = await context.params;
  const url = new URL(req.url);
  const langParam = url.searchParams.get("lang");
  const lang: Language =
    langParam === "hi" || langParam === "hinglish" || langParam === "en"
      ? langParam
      : user.preferredLanguage;
  const regenerate = url.searchParams.get("regenerate") === "true";

  const topic = await repo.getTopic(user.id, topicId);
  if (!topic) return NextResponse.json({ error: "Topic not found" }, { status: 404 });

  const planLimits = await getUserPlanLimits(user);

  // Lazy cache lookup: never regenerate unless student explicitly clicks Regenerate
  if (!regenerate) {
    const cached = await repo.getTopicContent(user.id, topicId, lang);
    if (cached) {
      return NextResponse.json({ content: cached, cached: true, pdfExportAllowed: planLimits.pdfExport });
    }
  }

  const aiQuota = await checkDailyAiQuota(user);
  if (!aiQuota.allowed) {
    return NextResponse.json(
      { error: aiQuota.reason, upgradeRequired: true },
      { status: 403 }
    );
  }

  const allPages = await repo.getDocumentPages(user.id, topic.subjectId);
  const sourcePageSet = new Set(topic.sourcePages);
  let matchedPages = allPages
    .filter((p) => sourcePageSet.size === 0 || sourcePageSet.has(p.pageNumber))
    .map((p) => ({ pageNumber: p.pageNumber, text: p.extractedText }));
  if (matchedPages.length === 0 && allPages.length > 0) {
    matchedPages = allPages.slice(0, 8).map((p) => ({ pageNumber: p.pageNumber, text: p.extractedText }));
  }

  const ai = getAIProvider();
  const { data, usage } = await ai.generateTopicContent({
    topicTitle: topic.title,
    subtopics: topic.subtopics,
    sourcePages: matchedPages,
    language: lang,
    classLevel: user.classLevel,
    userId: user.id,
  });

  const existing = await repo.getTopicContent(user.id, topicId, lang);
  const saved: TopicContent = await repo.saveTopicContent({
    id: existing?.id ?? crypto.randomUUID(),
    topicId,
    userId: user.id,
    language: lang,
    whyItMatters: data.whyItMatters,
    sections: data.sections,
    keyTerms: data.keyTerms,
    diagrams: data.diagrams,
    summary: data.summary,
    groundingNotice: data.groundingNotice,
    version: (existing?.version ?? 0) + 1,
    updatedAt: new Date().toISOString(),
  });

  await repo.logUsage({
    userId: user.id,
    action: regenerate ? "regenerate_topic_content" : "generate_topic_content",
    model: usage.model,
    inputTokens: usage.inputTokens,
    outputTokens: usage.outputTokens,
    estimatedCostInr: usage.estimatedCostInr,
  });

  return NextResponse.json({
    content: saved,
    cached: false,
    pdfExportAllowed: planLimits.pdfExport,
  });
}
