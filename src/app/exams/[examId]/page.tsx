import { notFound } from "next/navigation";
import { requireSessionUser } from "@/lib/auth/session";
import { repo } from "@/lib/data/repository";
import { AppShell } from "@/components/layout/AppShell";
import { ExamRunner } from "@/components/exam/ExamRunner";

export const dynamic = "force-dynamic";

export default async function ExamPage({
  params,
}: {
  params: Promise<{ examId: string }>;
}) {
  const user = await requireSessionUser();
  const { examId } = await params;

  const paper = await repo.getExamPaper(user.id, examId);
  if (!paper) notFound();

  const subjects = await repo.getSubjects(user.id);
  const subject = subjects.find((s) => s.id === paper.subjectId);
  const pastAttempts = await repo.getExamAttempts(user.id, paper.subjectId);
  const existingAttempt = pastAttempts.find((a) => a.examId === paper.id) ?? null;

  return (
    <AppShell user={user} subjectId={paper.subjectId} subjectTitle={subject?.title ?? "Quick Exam"}>
      <ExamRunner
        paper={paper}
        subjectTitle={subject?.title ?? "Subject"}
        pastAttempts={pastAttempts.filter((a) => a.examId !== paper.id)}
        initialAttempt={existingAttempt}
      />
    </AppShell>
  );
}
