import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { EXAM_BLUEPRINTS } from "../../../../../config/plans.config";
import { getSessionUser } from "@/lib/auth/session";
import { getAIProvider, mapGeneratedQuestionsToItems } from "@/lib/ai/provider";
import { localRepo } from "@/lib/data/local-repo";
import { repo } from "@/lib/data/repository";
import { assembleExamPaper } from "@/lib/exam/question-assembly";
import { checkDailyAiQuota } from "@/lib/security/quotas";
import type { ExamPaper, ExamRoom, Language } from "@/lib/types";

const createExamRoomSchema = z.object({
  examId: z.string().optional(),
  subjectId: z.string().optional(),
  examType: z.enum(["topic_20", "chapter_20", "full_80"]).optional().default("topic_20"),
  title: z.string().trim().min(2).max(120).optional(),
  squadId: z.string().optional(),
  language: z.enum(["en", "hi", "hinglish"]).optional(),
});

export async function GET(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const url = new URL(req.url);
  const code = url.searchParams.get("code")?.trim().toUpperCase();
  const db = localRepo.readDb();
  const rooms = db.examRooms ?? [];

  if (code) {
    const match = rooms.find((r) => r.roomCode.toUpperCase() === code);
    if (!match) {
      return NextResponse.json({ error: `Exam Room "${code}" not found` }, { status: 404 });
    }
    return NextResponse.json({ room: match });
  }

  return NextResponse.json({ examRooms: rooms.slice(0, 20) });
}

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const parsed = createExamRoomSchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid exam room request" }, { status: 400 });
  }

  const d = parsed.data;
  const lang: Language = d.language ?? user.preferredLanguage;
  let paper: ExamPaper | null = null;
  let subjectTitle = "StudyMitra Subject";

  if (d.examId) {
    paper = await repo.getExamPaper(user.id, d.examId);
    if (!paper) {
      return NextResponse.json({ error: "Exam paper not found" }, { status: 404 });
    }
    const subjects = await repo.getSubjects(user.id);
    subjectTitle = subjects.find((s) => s.id === paper?.subjectId)?.title ?? subjectTitle;
  } else if (d.subjectId) {
    const subjects = await repo.getSubjects(user.id);
    const subj = subjects.find((s) => s.id === d.subjectId);
    if (!subj) {
      return NextResponse.json({ error: "Subject not found" }, { status: 404 });
    }
    subjectTitle = subj.title;
    const { topics } = await repo.getSyllabus(user.id, d.subjectId);

    for (const tp of topics.slice(0, 4)) {
      const existing = await repo.getQuestions(user.id, { topicId: tp.id, language: lang });
      if (existing.length < 6) {
        const aiQuota = await checkDailyAiQuota(user);
        if (aiQuota.allowed) {
          const pages = (await repo.getDocumentPages(user.id, tp.subjectId)).map((p) => ({
            pageNumber: p.pageNumber,
            text: p.extractedText,
          }));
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
            action: "exam_room_question_fill",
            model: usage.model,
            inputTokens: usage.inputTokens,
            outputTokens: usage.outputTokens,
            estimatedCostInr: usage.estimatedCostInr,
          });
        }
      }
    }

    const bank = await repo.getQuestions(user.id, { subjectId: d.subjectId, language: lang });
    const examId = `exam_room_${Date.now()}_${crypto.randomBytes(2).toString("hex")}`;
    paper = assembleExamPaper({
      examId,
      userId: user.id,
      subjectId: d.subjectId,
      examType: d.examType,
      language: lang,
      durationMinutes: EXAM_BLUEPRINTS[d.examType].defaultDurationMinutes,
      topics,
      questionBank: bank,
    });
    await repo.saveExamPaper(paper);
  } else {
    return NextResponse.json(
      { error: "Provide an examId or subjectId to launch an Exam Room." },
      { status: 400 }
    );
  }

  const roomCode = `EX-${crypto.randomBytes(2).toString("hex").toUpperCase()}`;
  const db = localRepo.readDb();
  const hostAttempt = db.examAttempts.find(
    (a) => a.examId === paper!.id && a.userId === user.id
  );

  const entries = hostAttempt
    ? [
        {
          userId: user.id,
          nickname: user.nickname || user.fullName || "Host",
          score: hostAttempt.totalScore,
          totalMarks: hostAttempt.totalMarks,
          accuracyPct:
            hostAttempt.totalMarks > 0
              ? Math.round((hostAttempt.totalScore / hostAttempt.totalMarks) * 100)
              : 0,
          timeTakenSec: hostAttempt.timeTakenSec,
          submittedAt: hostAttempt.submittedAt ?? new Date().toISOString(),
          attemptId: hostAttempt.id,
        },
      ]
    : [];

  const room: ExamRoom = {
    id: `room_${Date.now()}`,
    roomCode,
    title: d.title || `${subjectTitle} — ${paper.totalMarks}-Mark Friend Battle`,
    hostUserId: user.id,
    hostNickname: user.nickname || user.fullName || "Host",
    subjectTitle,
    squadId: d.squadId,
    paper,
    entries,
    createdAt: new Date().toISOString(),
  };

  const list = db.examRooms ?? [];
  list.unshift(room);
  db.examRooms = list.slice(0, 100);
  localRepo.writeDb(db);

  return NextResponse.json(
    {
      ok: true,
      room,
      sharePath: `/friends/exam/${roomCode}`,
    },
    { status: 201 }
  );
}
