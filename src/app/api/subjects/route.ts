import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth/session";
import { repo } from "@/lib/data/repository";
import { checkSubjectQuota } from "@/lib/security/quotas";

const createSubjectSchema = z.object({
  title: z.string().trim().min(2).max(100),
  description: z.string().trim().max(300).optional().default(""),
  classLevel: z
    .enum([
      "class_6",
      "class_7",
      "class_8",
      "class_9",
      "class_10",
      "class_11",
      "class_12",
      "graduation",
      "competitive",
    ])
    .optional(),
  examGoal: z.string().trim().max(100).optional().default(""),
  accentColor: z.string().trim().max(20).optional().default("#4F46E5"),
});

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const subjects = await repo.getSubjects(user.id);
  const quota = await checkSubjectQuota(user);
  return NextResponse.json({ subjects, quota });
}

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const quota = await checkSubjectQuota(user);
  if (!quota.allowed) {
    return NextResponse.json(
      { error: quota.reason, upgradeRequired: true, quota },
      { status: 403 }
    );
  }

  const json = await req.json().catch(() => null);
  const parsed = createSubjectSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "Please enter a valid subject title (2–100 chars)." }, { status: 400 });
  }

  const subject = await repo.createSubject({
    userId: user.id,
    title: parsed.data.title,
    description: parsed.data.description,
    classLevel: parsed.data.classLevel ?? user.classLevel,
    examGoal: parsed.data.examGoal || user.examGoal,
    accentColor: parsed.data.accentColor,
    isDemo: false,
  });

  return NextResponse.json({ subject }, { status: 201 });
}
