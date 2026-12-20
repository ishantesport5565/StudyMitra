import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/session";
import { localRepo } from "@/lib/data/local-repo";
import { repo } from "@/lib/data/repository";

export async function GET(
  _req: Request,
  context: { params: Promise<{ subjectId: string }> }
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { subjectId } = await context.params;
  const subjects = await repo.getSubjects(user.id);
  const subject = subjects.find((s) => s.id === subjectId);
  if (!subject) return NextResponse.json({ error: "Subject not found" }, { status: 404 });

  const [{ chapters, topics }, documents, pages, jobs, progress] = await Promise.all([
    repo.getSyllabus(user.id, subjectId),
    repo.getDocuments(user.id, subjectId),
    repo.getDocumentPages(user.id, subjectId),
    repo.getJobs(user.id, subjectId),
    repo.getProgress(user.id, subjectId),
  ]);

  return NextResponse.json({ subject, chapters, topics, documents, pages, jobs, progress });
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ subjectId: string }> }
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { subjectId } = await context.params;
  const db = localRepo.readDb();
  const target = db.subjects.find((s) => s.id === subjectId && s.userId === user.id);
  if (!target) return NextResponse.json({ error: "Subject not found" }, { status: 404 });

  const docs = db.documents.filter((d) => d.subjectId === subjectId && d.userId === user.id);
  docs.forEach((d) => localRepo.deleteUploadedFile(d.storagePath));
  const docIds = new Set(docs.map((d) => d.id));
  const topicIds = new Set(db.topics.filter((t) => t.subjectId === subjectId).map((t) => t.id));

  db.subjects = db.subjects.filter((s) => s.id !== subjectId);
  db.documents = db.documents.filter((d) => d.subjectId !== subjectId);
  db.documentPages = db.documentPages.filter((p) => !docIds.has(p.documentId));
  db.documentJobs = db.documentJobs.filter((j) => j.subjectId !== subjectId);
  db.chapters = db.chapters.filter((c) => c.subjectId !== subjectId);
  db.topics = db.topics.filter((t) => t.subjectId !== subjectId);
  db.topicContents = db.topicContents.filter((tc) => !topicIds.has(tc.topicId));
  db.questionBank = db.questionBank.filter((q) => q.subjectId !== subjectId);
  db.progress = db.progress.filter((pr) => pr.subjectId !== subjectId);
  localRepo.writeDb(db);

  return NextResponse.json({ ok: true });
}
