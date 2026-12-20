import { getAIProvider } from "../ai/provider";
import { localRepo } from "../data/local-repo";
import { repo } from "../data/repository";
import type { Chapter, DocumentJob, DocumentPage, JobStage, Topic } from "../types";

function updateJob(jobId: string, patch: Partial<DocumentJob>) {
  const db = localRepo.readDb();
  const idx = db.documentJobs.findIndex((j) => j.id === jobId);
  if (idx < 0) return;
  db.documentJobs[idx] = { ...db.documentJobs[idx], ...patch };
  localRepo.writeDb(db);
}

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
  const db = localRepo.readDb();
  const job = db.documentJobs.find((j) => j.id === jobId);
  if (!job) return;

  const subject = db.subjects.find((s) => s.id === job.subjectId && s.userId === job.userId);
  const profile = db.profiles.find((p) => p.id === job.userId);
  const docs = db.documents.filter((d) => job.documentIds.includes(d.id) && d.userId === job.userId);

  if (!subject || docs.length === 0) {
    updateJob(jobId, {
      stage: "failed",
      progressPct: 0,
      errorMessage: "Subject or uploaded documents could not be located.",
    });
    return;
  }

  try {
    updateJob(jobId, { stage: "reading", progressPct: STAGE_PROGRESS.reading.pct, message: STAGE_PROGRESS.reading.msg });

    const filesForAi = docs.map((d) => {
      const buffer = localRepo.readUploadedFile(d.storagePath);
      if (!buffer) throw new Error(`Missing stored file for "${d.fileName}"`);
      return { fileName: d.fileName, mimeType: d.mimeType, buffer };
    });

    updateJob(jobId, {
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

    updateJob(jobId, {
      stage: "structuring",
      progressPct: STAGE_PROGRESS.structuring.pct,
      message: STAGE_PROGRESS.structuring.msg,
    });

    const freshDb = localRepo.readDb();
    // Mark documents ready and save extracted pages
    const pageRecords: DocumentPage[] = data.pages.map((p, idx) => {
      const ownerDoc = docs[idx % docs.length];
      return {
        id: `dp_${Date.now()}_${idx}`,
        documentId: ownerDoc.id,
        userId: job.userId,
        pageNumber: p.pageNumber,
        extractedText: p.extractedText,
        hasDiagrams: p.hasDiagrams,
        hasFormulas: p.hasFormulas,
        languageDetected: p.languageDetected,
      };
    });
    freshDb.documentPages.push(...pageRecords);

    for (const d of docs) {
      const docIdx = freshDb.documents.findIndex((x) => x.id === d.id);
      if (docIdx >= 0) {
        freshDb.documents[docIdx].status = "ready";
        freshDb.documents[docIdx].pageCount = Math.max(
          1,
          pageRecords.filter((p) => p.documentId === d.id).length
        );
      }
    }

    updateJob(jobId, {
      stage: "preparing",
      progressPct: STAGE_PROGRESS.preparing.pct,
      message: STAGE_PROGRESS.preparing.msg,
    });

    // Append new chapters & topics cleanly after existing ones
    const existingChapters = freshDb.chapters.filter(
      (c) => c.subjectId === subject.id && c.userId === job.userId
    );
    let chapterOrder = existingChapters.length;

    const newChapters: Chapter[] = [];
    const newTopics: Topic[] = [];

    for (const ch of data.chapters) {
      const chId = `ch_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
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
          id: `top_${Date.now()}_${Math.random().toString(36).slice(2, 7)}_${tIdx}`,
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

    freshDb.chapters.push(...newChapters);
    freshDb.topics.push(...newTopics);
    localRepo.writeDb(freshDb);

    await repo.logUsage({
      userId: job.userId,
      action: "ingest_documents",
      model: usage.model,
      inputTokens: usage.inputTokens,
      outputTokens: usage.outputTokens,
      estimatedCostInr: usage.estimatedCostInr,
    });

    updateJob(jobId, {
      stage: "completed",
      progressPct: 100,
      message: `Prepared ${newChapters.length} chapter(s) and ${newTopics.length} topic(s).`,
      completedAt: new Date().toISOString(),
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Could not process document";
    const errDb = localRepo.readDb();
    for (const d of docs) {
      const idx = errDb.documents.findIndex((x) => x.id === d.id);
      if (idx >= 0) {
        errDb.documents[idx].status = "failed";
        errDb.documents[idx].errorMessage = msg;
      }
    }
    localRepo.writeDb(errDb);
    updateJob(jobId, {
      stage: "failed",
      progressPct: 0,
      errorMessage: msg,
      message: msg,
    });
  }
}
