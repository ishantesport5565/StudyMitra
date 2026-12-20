import { redirect } from "next/navigation";
import { requireSessionUser } from "@/lib/auth/session";
import { repo } from "@/lib/data/repository";
import { AppShell } from "@/components/layout/AppShell";
import { ExamLauncherClient } from "@/components/exam/ExamLauncherClient";
import type { ExamType } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function NewExamPage({
  searchParams,
}: {
  searchParams: Promise<{ subjectId?: string; chapterId?: string; topicId?: string; type?: string }>;
}) {
  const user = await requireSessionUser();
  const sp = await searchParams;
  const subjects = await repo.getSubjects(user.id);
  const subject = subjects.find((s) => s.id === sp.subjectId) ?? subjects[0];
  if (!subject) redirect("/subjects");

  const [{ chapters }, pastAttempts] = await Promise.all([
    repo.getSyllabus(user.id, subject.id),
    repo.getExamAttempts(user.id, subject.id),
  ]);

  const initialType: ExamType =
    sp.type === "full_80" || sp.type === "chapter_20" || sp.type === "topic_20"
      ? sp.type
      : "full_80";

  return (
    <AppShell user={user} subjectId={subject.id} subjectTitle={subject.title}>
      <ExamLauncherClient
        subject={subject}
        chapters={chapters}
        initialType={initialType}
        initialChapterId={sp.chapterId}
        initialTopicId={sp.topicId}
        pastAttempts={pastAttempts}
      />
    </AppShell>
  );
}
