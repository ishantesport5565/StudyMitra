import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth/session";
import { repo } from "@/lib/data/repository";
import { gradeExamPaperSubmission } from "@/lib/exam/grade-paper";

const submitRoomExamSchema = z.object({
  timeTakenSec: z.number().int().min(0),
  answers: z.record(
    z.string(),
    z.object({
      text: z.string().default(""),
      imageBase64: z.string().optional(),
      imageMimeType: z.string().optional(),
    })
  ),
});

export async function GET(
  _req: Request,
  context: { params: Promise<{ roomCode: string }> }
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { roomCode } = await context.params;
  const room = await repo.getExamRoomByCode(roomCode);
  if (!room) {
    return NextResponse.json({ error: "Exam room not found" }, { status: 404 });
  }
  return NextResponse.json({ room });
}

export async function POST(
  req: Request,
  context: { params: Promise<{ roomCode: string }> }
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { roomCode } = await context.params;
  const room = await repo.getExamRoomByCode(roomCode);
  if (!room) {
    return NextResponse.json({ error: "Exam room not found" }, { status: 404 });
  }

  const parsed = submitRoomExamSchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid exam submission" }, { status: 400 });
  }

  const { topics } = await repo.getSyllabus(room.hostUserId, room.paper.subjectId);
  const { attempt, profile } = await gradeExamPaperSubmission({
    paper: room.paper,
    user,
    timeTakenSec: parsed.data.timeTakenSec,
    answers: parsed.data.answers,
    topics,
  });

  const updatedRoom = await repo.addExamRoomEntry(roomCode, {
    userId: user.id,
    nickname: user.nickname || user.fullName || "Learner",
    score: attempt.totalScore,
    totalMarks: attempt.totalMarks,
    accuracyPct:
      attempt.totalMarks > 0
        ? Math.round((attempt.totalScore / attempt.totalMarks) * 100)
        : 0,
    timeTakenSec: attempt.timeTakenSec,
    submittedAt: attempt.submittedAt ?? new Date().toISOString(),
    attemptId: attempt.id,
  });

  return NextResponse.json({
    ok: true,
    attempt,
    room: updatedRoom ?? room,
    profile,
  });
}
