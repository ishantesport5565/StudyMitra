import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { GAMIFICATION_CONFIG } from "../../../../../../config/plans.config";
import { getSessionUser } from "@/lib/auth/session";
import { repo } from "@/lib/data/repository";

export async function POST(
  req: Request,
  context: { params: Promise<{ topicId: string }> }
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { topicId } = await context.params;
  const topic = await repo.getTopic(user.id, topicId);
  if (!topic) return NextResponse.json({ error: "Topic not found" }, { status: 404 });

  const body = await req.json().catch(() => ({}));
  const completed = typeof body.completed === "boolean" ? body.completed : !topic.isCompleted;

  const existingProgress = (await repo.getProgress(user.id, topic.subjectId)).find(
    (p) => p.topicId === topicId
  );

  await repo.upsertProgress({
    id: existingProgress?.id ?? crypto.randomUUID(),
    userId: user.id,
    subjectId: topic.subjectId,
    topicId,
    completed,
    masteryScore: completed ? Math.max(existingProgress?.masteryScore ?? 0, 75) : existingProgress?.masteryScore ?? 25,
    needsRevision: completed ? false : existingProgress?.needsRevision ?? false,
    weakConcepts: existingProgress?.weakConcepts ?? [],
    lastStudiedAt: new Date().toISOString(),
  });

  let updatedProfile = user;
  if (completed && !topic.isCompleted) {
    updatedProfile =
      (await repo.awardXp(user.id, "topic_complete", GAMIFICATION_CONFIG.xpRewards.completeTopic, "first_step")) ??
      user;
  }

  return NextResponse.json({ ok: true, completed, profile: updatedProfile });
}
