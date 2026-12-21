import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { EXAM_BLUEPRINTS } from "../../../../config/plans.config";
import { getSessionUser } from "@/lib/auth/session";
import { getAIProvider, mapGeneratedQuestionsToItems } from "@/lib/ai/provider";
import { repo } from "@/lib/data/repository";
import { assembleExamPaper } from "@/lib/exam/question-assembly";
import { checkDailyAiQuota, checkMonthlyExamQuota } from "@/lib/security/quotas";
import type { Language } from "@/lib/types";

export const maxDuration = 60;

export async function GET(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const url = new URL(req.url);
  const subjectId = url.searchParams.get("subjectId") ?? undefined;
  const attempts = await repo.getExamAttempts(user.id, subjectId);
  return NextResponse.json({ attempts });
}

const createExamSchema = z.object({
  subjectId: z.string().min(1),
  topicId: z.string().optional(),
  chapterIds: z.array(z.string()).optional(),
  examType: z.enum(["topic_20", "chapter_20", "full_80"]),
  language: z.enum(["en", "hi", "hinglish"]).optional(),
  durationMinutes: z.number().int().min(5).max(240).optional(),
  fresh: z.boolean().optional().default(true),
});

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const examQuota = await checkMonthlyExamQuota(user);
  if (!examQuota.allowed) {
    return NextResponse.json(
      { error: examQuota.reason, upgradeRequired: true },
      { status: 403 }
    );
  }

  const json = await req.json().catch(() => null);
  const parsed = createExamSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid exam configuration" }, { status: 400 });
  }

  const d = parsed.data;
  const lang: Language = d.language ?? user.preferredLanguage;
  const { topics } = await repo.getSyllabus(user.id, d.subjectId);

  let selectedTopics = topics;
  if (d.examType === "topic_20" && d.topicId) {
    selectedTopics = topics.filter((t) => t.id === d.topicId);
  } else if (d.examType === "chapter_20" && d.chapterIds && d.chapterIds.length > 0) {
    const chSet = new Set(d.chapterIds);
    selectedTopics = topics.filter((t) => chSet.has(t.chapterId));
  }

  // Ensure each selected topic has questions cached in the chosen language
  const allSubjectPages =
    selectedTopics.length > 0 ? await repo.getDocumentPages(user.id, d.subjectId) : [];

  for (const tp of selectedTopics) {
    const existing = await repo.getQuestions(user.id, { topicId: tp.id, language: lang });
    if (existing.length < 6) {
      const aiQuota = await checkDailyAiQuota(user);
      if (aiQuota.allowed) {
        const sourceSet = new Set(tp.sourcePages);
        let pages = allSubjectPages
          .filter((p) => sourceSet.size === 0 || sourceSet.has(p.pageNumber))
          .map((p) => ({ pageNumber: p.pageNumber, text: p.extractedText }));
        if (pages.length === 0 && allSubjectPages.length > 0) {
          pages = allSubjectPages
            .slice(0, 8)
            .map((p) => ({ pageNumber: p.pageNumber, text: p.extractedText }));
        }
        const ai = getAIProvider();
        const { data, usage } = await ai.generateQuestions({
          topicTitle: tp.title,
          sourcePages: pages,
          language: lang,
          userId: user.id,
        });
        const items = mapGeneratedQuestionsToItems(data, {
          topicId: tp.id,
          subjectId: tp.subjectId,
          userId: user.id,
          language: lang,
        });
        await repo.addQuestions(items);
        await repo.logUsage({
          userId: user.id,
          action: "exam_question_bank_fill",
          model: usage.model,
          inputTokens: usage.inputTokens,
          outputTokens: usage.outputTokens,
          estimatedCostInr: usage.estimatedCostInr,
        });
      }
    }
  }

  const questionBank = await repo.getQuestions(user.id, {
    subjectId: d.subjectId,
    language: lang,
  });

  // Avoid repeats from previous attempts when generating a fresh paper
  const avoidIds = new Set<string>();
  if (d.fresh) {
    const pastAttempts = await repo.getExamAttempts(user.id, d.subjectId);
    pastAttempts.slice(0, 3).forEach((att) => {
      att.answers.forEach((ans) => avoidIds.add(ans.questionId));
    });
  }

  const examId = crypto.randomUUID();
  const paper = assembleExamPaper({
    examId,
    userId: user.id,
    subjectId: d.subjectId,
    topicId: d.topicId,
    chapterIds: d.chapterIds,
    examType: d.examType,
    language: lang,
    durationMinutes: d.durationMinutes ?? EXAM_BLUEPRINTS[d.examType].defaultDurationMinutes,
    topics: selectedTopics,
    questionBank,
    avoidQuestionIds: avoidIds,
  });

  await repo.saveExamPaper(paper);
  return NextResponse.json({ ok: true, exam: paper }, { status: 201 });
}
