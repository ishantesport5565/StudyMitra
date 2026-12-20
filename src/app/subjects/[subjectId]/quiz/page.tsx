import { notFound } from "next/navigation";
import Link from "next/link";
import { requireSessionUser } from "@/lib/auth/session";
import { repo } from "@/lib/data/repository";
import { AppShell } from "@/components/layout/AppShell";
import { QuizRunner } from "@/components/quiz/QuizRunner";

export const dynamic = "force-dynamic";

export default async function SubjectQuizPage({
  params,
  searchParams,
}: {
  params: Promise<{ subjectId: string }>;
  searchParams: Promise<{ chapterId?: string }>;
}) {
  const user = await requireSessionUser();
  const { subjectId } = await params;
  const { chapterId } = await searchParams;

  const subjects = await repo.getSubjects(user.id);
  const subject = subjects.find((s) => s.id === subjectId);
  if (!subject) notFound();

  const { chapters, topics } = await repo.getSyllabus(user.id, subjectId);

  return (
    <AppShell
      user={user}
      subjectId={subject.id}
      subjectTitle={subject.title}
      chapters={chapters}
      topics={topics}
    >
      <div className="space-y-4">
        <Link href={`/subjects/${subject.id}`} className="text-xs font-bold text-indigo-600 hover:underline">
          ← Back to {subject.title}
        </Link>
        <QuizRunner
          subjectId={subject.id}
          chapterId={chapterId}
          scope={chapterId ? "chapter" : "subject"}
          title={chapterId ? "Chapter Quiz" : `Full Subject Quiz — ${subject.title}`}
        />
      </div>
    </AppShell>
  );
}
