import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth/session";
import { localRepo } from "@/lib/data/local-repo";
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
  const db = localRepo.readDb();
  const room = (db.examRooms ?? []).find(
    (r) => r.roomCode.toUpperCase() === roomCode.toUpperCase()
  );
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
  const db = localRepo.readDb();
  const room = (db.examRooms ?? []).find(
    (r) => r.roomCode.toUpperCase() === roomCode.toUpperCase()
  );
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

  // Refresh DB reference after gradeExamPaperSubmission persisted attempt & XP
  const updatedDb = localRepo.readDb();
  const targetRoom = (updatedDb.examRooms ?? []).find(
    (r) => r.roomCode.toUpperCase() === roomCode.toUpperCase()
  );
  if (targetRoom) {
    const alreadySubmitted = targetRoom.entries.some((e) => e.userId === user.id);
    if (!alreadySubmitted) {
      targetRoom.entries.push({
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
      targetRoom.entries.sort((a, b) => b.score - a.score || a.timeTakenSec - b.timeTakenSec);
      localRepo.writeDb(updatedDb);
    }
  }

  return NextResponse.json({
    ok: true,
    attempt,
    room: targetRoom ?? room,
    profile,
  });
}
