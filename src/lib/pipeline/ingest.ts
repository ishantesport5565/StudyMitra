import crypto from "node:crypto";
import { getAIProvider } from "../ai/provider";
import { repo } from "../data/repository";
import type { Chapter, DocumentPage, JobStage, Topic } from "../types";

const STAGE_PROGRESS: Record<JobStage, { pct: number; msg: string }> = {
  queued: { pct: 5, msg: "Queued for processing..." },
  reading: { pct: 25, msg: "Reading uploaded PDFs and images..." },
  understanding: { pct: 55, msg: "Understanding handwriting, formulas & diagrams..." },
  structuring: { pct: 80, msg: "Finding chapters and topics..." },
  preparing: { pct: 94, msg: "Preparing study material..." },
  completed: { pct: 100, msg: "Syllabus ready!" },
  failed: { pct: 0, msg: "Processing failed. You can retry safely." },
};

export async function processDocumentJob(jobId: string): Promise<void> {
  const job = await repo.getJobByIdSystem(jobId);
  if (!job) return;

  const [subject, profile, allDocs] = await Promise.all([
    repo.getSubjectById(job.userId, job.subjectId),
    repo.getProfile(job.userId),
    repo.getDocuments(job.userId, job.subjectId),
  ]);
  const docs = allDocs.filter((d) => job.documentIds.includes(d.id));

  if (!subject || docs.length === 0) {
    await repo.updateJob(jobId, {
      stage: "failed",
      progressPct: 0,
      errorMessage: "Subject or uploaded documents could not be located.",
    });
    return;
  }

  try {
    await repo.updateJob(jobId, {
      stage: "reading",
      progressPct: STAGE_PROGRESS.reading.pct,
      message: STAGE_PROGRESS.reading.msg,
    });

    const filesForAi = await Promise.all(
      docs.map(async (d) => {
        const buffer = await repo.downloadPrivateFile("study-materials", d.storagePath);
        if (!buffer) throw new Error(`Missing stored file for "${d.fileName}"`);
        return { fileName: d.fileName, mimeType: d.mimeType, buffer };
      })
    );

    await repo.updateJob(jobId, {
      stage: "understanding",
      progressPct: STAGE_PROGRESS.understanding.pct,
      message: STAGE_PROGRESS.understanding.msg,
    });

    const ai = getAIProvider();
    const { data, usage } = await ai.ingestFiles(filesForAi, {
      subjectTitle: subject.title,
      classLevel: profile?.classLevel ?? subject.classLevel,
      examGoal: subject.examGoal,
      userId: job.userId,
    });

    await repo.updateJob(jobId, {
      stage: "structuring",
      progressPct: STAGE_PROGRESS.structuring.pct,
      message: STAGE_PROGRESS.structuring.msg,
    });

    const pageRecords: DocumentPage[] = data.pages.map((p, idx) => {
      const ownerDoc = docs[idx % docs.length];
      return {
        id: crypto.randomUUID(),
        documentId: ownerDoc.id,
        userId: job.userId,
        pageNumber: p.pageNumber,
        extractedText: p.extractedText,
        hasDiagrams: p.hasDiagrams,
        hasFormulas: p.hasFormulas,
        languageDetected: p.languageDetected,
      };
    });

    await repo.updateJob(jobId, {
      stage: "preparing",
      progressPct: STAGE_PROGRESS.preparing.pct,
      message: STAGE_PROGRESS.preparing.msg,
    });

    const { chapters: existingChapters } = await repo.getSyllabus(job.userId, subject.id);
    let chapterOrder = existingChapters.length;

    const newChapters: Chapter[] = [];
    const newTopics: Topic[] = [];

    for (const ch of data.chapters) {
      const chId = crypto.randomUUID();
      newChapters.push({
        id: chId,
        subjectId: subject.id,
        userId: job.userId,
        title: ch.title,
        summary: ch.summary,
        orderIndex: chapterOrder++,
      });

      ch.topics.forEach((tp, tIdx) => {
        newTopics.push({
          id: crypto.randomUUID(),
          chapterId: chId,
          subjectId: subject.id,
          userId: job.userId,
          title: tp.title,
          subtopics: tp.subtopics,
          sourcePages: tp.sourcePages,
          weightage: tp.weightage,
          orderIndex: tIdx,
          isCompleted: false,
        });
      });
    }

    await repo.completeIngestion({
      userId: job.userId,
      subjectId: subject.id,
      docs,
      pages: pageRecords,
      chapters: newChapters,
      topics: newTopics,
    });

    await repo.logUsage({
      userId: job.userId,
      action: "ingest_documents",
      model: usage.model,
      inputTokens: usage.inputTokens,
      outputTokens: usage.outputTokens,
      estimatedCostInr: usage.estimatedCostInr,
    });

    await repo.updateJob(jobId, {
      stage: "completed",
      progressPct: 100,
      message: `Prepared ${newChapters.length} chapter(s) and ${newTopics.length} topic(s).`,
      completedAt: new Date().toISOString(),
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Could not process document";
    await repo.failDocuments(
      docs.map((d) => d.id),
      msg
    );
    await repo.updateJob(jobId, {
      stage: "failed",
      progressPct: 0,
      errorMessage: msg,
      message: msg,
    });
  }
}
