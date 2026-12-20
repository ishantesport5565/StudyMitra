import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth/session";
import { type SharedChallenge } from "@/lib/data/local-repo";
import { repo } from "@/lib/data/repository";
import type { QuestionItem } from "@/lib/types";

const shareQuestionSchema = z.object({
  id: z.string(),
  topicId: z.string(),
  subjectId: z.string(),
  language: z.enum(["en", "hi", "hinglish"]),
  qType: z.enum(["mcq", "tf", "fill", "match", "short", "long", "case"]),
  difficulty: z.enum(["easy", "medium", "hard"]),
  marks: z.number(),
  prompt: z.string().min(3),
  options: z.array(z.string()).default([]),
  correctAnswer: z.string(),
  explanation: z.string(),
  hint: z.string().optional(),
  sourcePage: z.number().optional(),
});

const createShareSchema = z.object({
  topicTitle: z.string().min(1).max(160),
  creatorScore: z.number().int().min(0).max(100),
  totalQuestions: z.number().int().min(1).max(20),
  language: z.enum(["en", "hi", "hinglish"]),
  questions: z.array(shareQuestionSchema).min(1).max(15),
});

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const parsed = createShareSchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid challenge payload" }, { status: 400 });
  }

  const id = crypto.randomBytes(5).toString("hex");
  const entry: SharedChallenge & { creatorUserId?: string } = {
    id,
    creatorUserId: user.id,
    creatorNickname: user.nickname || user.fullName || "StudyMitra Learner",
    creatorScore: parsed.data.creatorScore,
    totalQuestions: parsed.data.totalQuestions,
    topicTitle: parsed.data.topicTitle,
    language: parsed.data.language,
    questions: parsed.data.questions.map(
      (q): QuestionItem => ({
        ...q,
        userId: user.id,
        rubricPoints: [],
        modelAnswer: q.correctAnswer,
      })
    ),
    createdAt: new Date().toISOString(),
  };

  await repo.createSharedChallenge(entry);

  return NextResponse.json({
    id,
    sharePath: `/challenge/${id}`,
    challenge: entry,
  });
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  const id = url.searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Missing challenge id" }, { status: 400 });
  }

  const found = await repo.getSharedChallenge(id);
  if (!found) {
    return NextResponse.json({ error: "Challenge not found or expired" }, { status: 404 });
  }

  return NextResponse.json({ challenge: found });
}
