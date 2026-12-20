import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/session";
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
  const deleted = await repo.deleteSubject(user.id, subjectId);
  if (!deleted) return NextResponse.json({ error: "Subject not found" }, { status: 404 });

  return NextResponse.json({ ok: true });
}
