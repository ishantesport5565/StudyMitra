import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth/session";
import { repo } from "@/lib/data/repository";

const actionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("rename_chapter"), chapterId: z.string(), title: z.string().min(1).max(160) }),
  z.object({ action: z.literal("rename_topic"), topicId: z.string(), title: z.string().min(1).max(160) }),
  z.object({ action: z.literal("reorder_topic"), topicId: z.string(), direction: z.enum(["up", "down"]) }),
  z.object({ action: z.literal("merge_topics"), sourceTopicId: z.string(), targetTopicId: z.string() }),
  z.object({ action: z.literal("split_topic"), topicId: z.string(), firstTitle: z.string().min(1), secondTitle: z.string().min(1) }),
  z.object({ action: z.literal("delete_topic"), topicId: z.string() }),
  z.object({ action: z.literal("delete_chapter"), chapterId: z.string() }),
  z.object({ action: z.literal("add_topic"), chapterId: z.string(), title: z.string().min(1).max(160) }),
  z.object({ action: z.literal("delete_document"), documentId: z.string() }),
]);

export async function POST(
  req: Request,
  context: { params: Promise<{ subjectId: string }> }
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { subjectId } = await context.params;
  const subject = await repo.getSubjectById(user.id, subjectId);
  if (!subject) return NextResponse.json({ error: "Subject not found" }, { status: 404 });

  const json = await req.json().catch(() => null);
  const parsed = actionSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid syllabus action" }, { status: 400 });
  }

  const result = await repo.applySyllabusAction(user.id, subjectId, parsed.data);
  return NextResponse.json({ ok: true, ...result });
}
