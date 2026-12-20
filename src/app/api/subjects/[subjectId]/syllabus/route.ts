import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth/session";
import { localRepo } from "@/lib/data/local-repo";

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
  const subject = localRepo.getSubjectById(user.id, subjectId);
  if (!subject) return NextResponse.json({ error: "Subject not found" }, { status: 404 });

  const json = await req.json().catch(() => null);
  const parsed = actionSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid syllabus action" }, { status: 400 });
  }

  const db = localRepo.readDb();
  const payload = parsed.data;

  switch (payload.action) {
    case "rename_chapter": {
      const ch = db.chapters.find((c) => c.id === payload.chapterId && c.subjectId === subjectId && c.userId === user.id);
      if (ch) ch.title = payload.title.trim();
      break;
    }
    case "rename_topic": {
      const tp = db.topics.find((t) => t.id === payload.topicId && t.subjectId === subjectId && t.userId === user.id);
      if (tp) tp.title = payload.title.trim();
      break;
    }
    case "reorder_topic": {
      const target = db.topics.find((t) => t.id === payload.topicId && t.subjectId === subjectId && t.userId === user.id);
      if (!target) break;
      const siblings = db.topics
        .filter((t) => t.chapterId === target.chapterId && t.userId === user.id)
        .sort((a, b) => a.orderIndex - b.orderIndex);
      const pos = siblings.findIndex((t) => t.id === target.id);
      const swapPos = payload.direction === "up" ? pos - 1 : pos + 1;
      if (swapPos >= 0 && swapPos < siblings.length) {
        const tmp = siblings[pos].orderIndex;
        siblings[pos].orderIndex = siblings[swapPos].orderIndex;
        siblings[swapPos].orderIndex = tmp;
      }
      break;
    }
    case "merge_topics": {
      const src = db.topics.find((t) => t.id === payload.sourceTopicId && t.subjectId === subjectId && t.userId === user.id);
      const dst = db.topics.find((t) => t.id === payload.targetTopicId && t.subjectId === subjectId && t.userId === user.id);
      if (src && dst && src.id !== dst.id) {
        dst.title = `${dst.title} & ${src.title}`.slice(0, 160);
        dst.subtopics = Array.from(new Set([...dst.subtopics, ...src.subtopics]));
        dst.sourcePages = Array.from(new Set([...dst.sourcePages, ...src.sourcePages])).sort((a, b) => a - b);
        dst.weightage = Math.min(10, Math.max(dst.weightage, src.weightage));
        db.topics = db.topics.filter((t) => t.id !== src.id);
        db.topicContents = db.topicContents.filter((tc) => tc.topicId !== src.id);
      }
      break;
    }
    case "split_topic": {
      const orig = db.topics.find((t) => t.id === payload.topicId && t.subjectId === subjectId && t.userId === user.id);
      if (orig) {
        const half = Math.ceil(orig.subtopics.length / 2);
        const secondSubtopics = orig.subtopics.slice(half);
        orig.title = payload.firstTitle.trim();
        orig.subtopics = orig.subtopics.slice(0, half);
        db.topics.push({
          id: `top_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          chapterId: orig.chapterId,
          subjectId,
          userId: user.id,
          title: payload.secondTitle.trim(),
          subtopics: secondSubtopics.length > 0 ? secondSubtopics : ["Part 2 key concepts"],
          sourcePages: [...orig.sourcePages],
          weightage: orig.weightage,
          orderIndex: orig.orderIndex + 1,
          isCompleted: false,
        });
        db.topicContents = db.topicContents.filter((tc) => tc.topicId !== orig.id);
      }
      break;
    }
    case "delete_topic": {
      db.topics = db.topics.filter((t) => !(t.id === payload.topicId && t.userId === user.id));
      db.topicContents = db.topicContents.filter((tc) => tc.topicId !== payload.topicId);
      db.questionBank = db.questionBank.filter((q) => q.topicId !== payload.topicId);
      break;
    }
    case "delete_chapter": {
      const removedIds = new Set(db.topics.filter((t) => t.chapterId === payload.chapterId).map((t) => t.id));
      db.chapters = db.chapters.filter((c) => !(c.id === payload.chapterId && c.userId === user.id));
      db.topics = db.topics.filter((t) => t.chapterId !== payload.chapterId);
      db.topicContents = db.topicContents.filter((tc) => !removedIds.has(tc.topicId));
      break;
    }
    case "add_topic": {
      const siblings = db.topics.filter((t) => t.chapterId === payload.chapterId);
      db.topics.push({
        id: `top_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        chapterId: payload.chapterId,
        subjectId,
        userId: user.id,
        title: payload.title.trim(),
        subtopics: ["Core overview"],
        sourcePages: [1],
        weightage: 5,
        orderIndex: siblings.length,
        isCompleted: false,
      });
      break;
    }
    case "delete_document": {
      const doc = db.documents.find((d) => d.id === payload.documentId && d.userId === user.id);
      if (doc) {
        localRepo.deleteUploadedFile(doc.storagePath);
        db.documents = db.documents.filter((d) => d.id !== doc.id);
        db.documentPages = db.documentPages.filter((dp) => dp.documentId !== doc.id);
      }
      break;
    }
  }

  localRepo.writeDb(db);
  return NextResponse.json({ ok: true, ...localRepo.getSyllabus(user.id, subjectId) });
}
