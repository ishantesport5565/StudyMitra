import crypto from "node:crypto";
import { GAMIFICATION_CONFIG } from "../../../config/plans.config";
import { getAIProvider } from "@/lib/ai/provider";
import { repo } from "@/lib/data/repository";
import { computeExamAnalytics, gradeObjectiveQuestion } from "@/lib/exam/scoring";
import type { ExamAnswerRecord, ExamAttempt, ExamPaper, Topic, UserProfile } from "@/lib/types";

export interface SubmittedAnswerInput {
  text: string;
  imageBase64?: string;
  imageMimeType?: string;
}

export async function gradeExamPaperSubmission(params: {
  paper: ExamPaper;
  user: UserProfile;
  timeTakenSec: number;
  answers: Record<string, SubmittedAnswerInput>;
  topics: Topic[];
}): Promise<{ attempt: ExamAttempt; profile: UserProfile | null }> {
  const { paper, user, timeTakenSec, answers, topics } = params;
  const ai = getAIProvider();

  let totalInputTokens = 0;
  let totalOutputTokens = 0;
  let totalCostInr = 0;
  let modelUsed = "auto-objective";

  const flatItems = paper.sections.flatMap((section) =>
    section.questions.map((q) => ({ section, q }))
  );

  const gradedAnswers: ExamAnswerRecord[] = new Array(flatItems.length);
  const writtenJobs: Array<{
    idx: number;
    sectionCode: "A" | "B" | "C" | "D";
    q: (typeof flatItems)[number]["q"];
    submitted: SubmittedAnswerInput;
  }> = [];

  flatItems.forEach(({ section, q }, idx) => {
    const submitted = answers[q.id] ?? { text: "" };
    if (q.qType === "mcq") {
      const res = gradeObjectiveQuestion(q, submitted.text);
      gradedAnswers[idx] = {
        questionId: q.id,
        sectionCode: section.code,
        topicId: q.topicId,
        maxMarks: q.marks,
        studentAnswerText: submitted.text,
        marksAwarded: res.marksAwarded,
        whatWasGood: res.isCorrect ? "Correct option selected." : "Incorrect choice.",
        whatWasMissing: res.isCorrect ? "" : `Correct answer: ${q.correctAnswer}. ${q.explanation}`,
        modelAnswer: q.correctAnswer,
      };
    } else if (!submitted.text.trim() && !submitted.imageBase64) {
      gradedAnswers[idx] = {
        questionId: q.id,
        sectionCode: section.code,
        topicId: q.topicId,
        maxMarks: q.marks,
        studentAnswerText: "",
        marksAwarded: 0,
        whatWasGood:
          paper.language === "hi"
            ? "कोई उत्तर नहीं लिखा गया।"
            : paper.language === "hinglish"
              ? "Koi answer submit nahi kiya gaya."
              : "No written answer was submitted.",
        whatWasMissing: "Write key points or upload a photo of your handwritten sheet.",
        modelAnswer: q.modelAnswer ?? q.correctAnswer,
      };
    } else {
      writtenJobs.push({ idx, sectionCode: section.code, q, submitted });
    }
  });

  for (let start = 0; start < writtenJobs.length; start += 5) {
    const batch = writtenJobs.slice(start, start + 5);
    await Promise.all(
      batch.map(async ({ idx, sectionCode, q, submitted }) => {
        let handwrittenImage: { buffer: Buffer; mimeType: string } | undefined;
        let storedSheetPath: string | undefined;
        if (submitted.imageBase64 && submitted.imageMimeType) {
          const cleanB64 = submitted.imageBase64.replace(/^data:[^;]+;base64,/, "");
          const buf = Buffer.from(cleanB64, "base64");
          handwrittenImage = {
            buffer: buf,
            mimeType: submitted.imageMimeType,
          };
          const ext = submitted.imageMimeType.includes("png") ? "png" : "jpg";
          storedSheetPath = `${user.id}/${paper.id}/${q.id}.${ext}`;
          await repo
            .uploadPrivateFile("answer-sheets", storedSheetPath, buf, submitted.imageMimeType)
            .catch(() => {});
        }

        const { data, usage } = await ai.gradeWrittenAnswer({
          questionPrompt: q.prompt,
          rubricPoints: q.rubricPoints ?? ["Clear concept definition", "Relevant steps or example"],
          modelAnswer: q.modelAnswer ?? q.correctAnswer,
          maxMarks: q.marks,
          studentAnswerText: submitted.text,
          handwrittenImage,
          language: paper.language,
          userId: user.id,
        });

        totalInputTokens += usage.inputTokens;
        totalOutputTokens += usage.outputTokens;
        totalCostInr += usage.estimatedCostInr;
        modelUsed = usage.model;

        gradedAnswers[idx] = {
          questionId: q.id,
          sectionCode,
          topicId: q.topicId,
          maxMarks: q.marks,
          studentAnswerText: submitted.text,
          handwrittenImageBase64: storedSheetPath ?? (submitted.imageBase64 ? "[uploaded]" : undefined),
          marksAwarded: data.marksAwarded,
          whatWasGood: data.whatWasGood,
          whatWasMissing: data.whatWasMissing,
          modelAnswer: data.modelAnswer,
        };
      })
    );
  }

  if (totalInputTokens > 0) {
    await repo.logUsage({
      userId: user.id,
      action: "grade_exam_written",
      model: modelUsed,
      inputTokens: totalInputTokens,
      outputTokens: totalOutputTokens,
      estimatedCostInr: Number(totalCostInr.toFixed(4)),
    });
  }

  const analytics = computeExamAnalytics(paper, gradedAnswers, topics);

  const attempt: ExamAttempt = {
    id: crypto.randomUUID(),
    examId: paper.id,
    userId: user.id,
    subjectId: paper.subjectId,
    examType: paper.examType,
    language: paper.language,
    status: "graded",
    startedAt: new Date(Date.now() - timeTakenSec * 1000).toISOString(),
    submittedAt: new Date().toISOString(),
    timeTakenSec,
    totalScore: analytics.totalScore,
    totalMarks: analytics.totalMarks,
    sectionScores: analytics.sectionScores,
    topicBreakdown: analytics.topicBreakdown,
    weakTopicIds: analytics.weakTopicIds,
    answers: gradedAnswers,
  };

  await repo.saveExamAttempt(attempt);

  const existingProgress = await repo.getProgress(user.id, paper.subjectId);
  for (const tb of analytics.topicBreakdown) {
    const pct = tb.max > 0 ? Math.round((tb.scored / tb.max) * 100) : 0;
    const prev = existingProgress.find((p) => p.topicId === tb.topicId);
    await repo.upsertProgress({
      id: prev?.id ?? crypto.randomUUID(),
      userId: user.id,
      subjectId: paper.subjectId,
      topicId: tb.topicId,
      completed: prev?.completed ?? false,
      masteryScore: Math.max(prev?.masteryScore ?? 0, pct),
      needsRevision: pct < 60,
      weakConcepts: prev?.weakConcepts ?? [],
      lastStudiedAt: new Date().toISOString(),
    });
  }

  const profile = await repo.awardXp(
    user.id,
    "exam_complete",
    GAMIFICATION_CONFIG.xpRewards.examComplete,
    "exam_ready"
  );

  return { attempt, profile };
}
