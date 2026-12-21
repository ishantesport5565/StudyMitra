import Link from "next/link";
import { requireSessionUser } from "@/lib/auth/session";
import { repo } from "@/lib/data/repository";
import { AppShell } from "@/components/layout/AppShell";
import { SubjectWorkspace } from "@/components/subjects/SubjectWorkspace";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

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
  if (!subject) {
    const ephemeralVercel = Boolean(process.env.VERCEL) && !repo.isLiveSupabase();
    return (
      <AppShell user={user} subjectTitle="Subject Not Found">
        <Card className="mx-auto max-w-lg space-y-3 p-6 text-center">
          <h1 className="text-xl font-extrabold text-slate-900 dark:text-white">
            Subject Not Found
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            {ephemeralVercel
              ? "This Vercel deployment is currently running in ephemeral Demo mode without Supabase Environment Variables, so newly created subjects do not persist across serverless requests. Add NEXT_PUBLIC_DEMO_MODE=false and your Supabase keys in Vercel Settings → Environment Variables and redeploy."
              : "This subject could not be found or was deleted."}
          </p>
          <div>
            <Link href="/subjects">
              <Button>Back to My Subjects</Button>
            </Link>
          </div>
        </Card>
      </AppShell>
    );
  }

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
