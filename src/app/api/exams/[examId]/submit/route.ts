import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth/session";
import { repo } from "@/lib/data/repository";
import { gradeExamPaperSubmission } from "@/lib/exam/grade-paper";

const submitExamSchema = z.object({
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

export async function POST(
  req: Request,
  context: { params: Promise<{ examId: string }> }
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { examId } = await context.params;
  const paper = await repo.getExamPaper(user.id, examId);
  if (!paper) return NextResponse.json({ error: "Exam paper not found" }, { status: 404 });

  const json = await req.json().catch(() => null);
  const parsed = submitExamSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid exam submission" }, { status: 400 });
  }

  const { topics } = await repo.getSyllabus(user.id, paper.subjectId);
  const { attempt, profile } = await gradeExamPaperSubmission({
    paper,
    user,
    timeTakenSec: parsed.data.timeTakenSec,
    answers: parsed.data.answers,
    topics,
  });

  return NextResponse.json({ ok: true, attempt, profile });
}
