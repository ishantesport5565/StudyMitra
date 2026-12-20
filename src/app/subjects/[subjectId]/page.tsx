import { notFound } from "next/navigation";
import { requireSessionUser } from "@/lib/auth/session";
import { repo } from "@/lib/data/repository";
import { AppShell } from "@/components/layout/AppShell";
import { SubjectWorkspace } from "@/components/subjects/SubjectWorkspace";

export const dynamic = "force-dynamic";

export default async function SubjectDetailPage({
  params,
}: {
  params: Promise<{ subjectId: string }>;
}) {
  const user = await requireSessionUser();
  const { subjectId } = await params;

  const subjects = await repo.getSubjects(user.id);
  const subject = subjects.find((s) => s.id === subjectId);
  if (!subject) notFound();

  const [{ chapters, topics }, documents, pages, jobs] = await Promise.all([
    repo.getSyllabus(user.id, subjectId),
    repo.getDocuments(user.id, subjectId),
    repo.getDocumentPages(user.id, subjectId),
    repo.getJobs(user.id, subjectId),
  ]);

  return (
    <AppShell
      user={user}
      subjectId={subject.id}
      subjectTitle={subject.title}
      chapters={chapters}
      topics={topics}
    >
      <SubjectWorkspace
        subject={subject}
        initialChapters={chapters}
        initialTopics={topics}
        initialDocuments={documents}
        initialPages={pages}
        initialJobs={jobs}
      />
    </AppShell>
  );
}
