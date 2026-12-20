import { notFound } from "next/navigation";
import { getPreferredLanguage, requireSessionUser } from "@/lib/auth/session";
import { repo } from "@/lib/data/repository";
import { getUserPlanLimits } from "@/lib/security/quotas";
import { AppShell } from "@/components/layout/AppShell";
import { TopicWorkspace } from "@/components/topic/TopicWorkspace";

export const dynamic = "force-dynamic";

export default async function TopicPage({
  params,
}: {
  params: Promise<{ subjectId: string; topicId: string }>;
}) {
  const user = await requireSessionUser();
  const { subjectId, topicId } = await params;
  const lang = await getPreferredLanguage();

  const subjects = await repo.getSubjects(user.id);
  const subject = subjects.find((s) => s.id === subjectId);
  if (!subject) notFound();

  const { chapters, topics } = await repo.getSyllabus(user.id, subjectId);
  const orderedTopics = chapters.flatMap((ch) =>
    topics.filter((t) => t.chapterId === ch.id).sort((a, b) => a.orderIndex - b.orderIndex)
  );
  const idx = orderedTopics.findIndex((t) => t.id === topicId);
  if (idx < 0) notFound();

  const topic = orderedTopics[idx];
  const prevTopic = idx > 0 ? orderedTopics[idx - 1] : null;
  const nextTopic = idx < orderedTopics.length - 1 ? orderedTopics[idx + 1] : null;

  const [initialContent, planLimits, initialQuestions] = await Promise.all([
    repo.getTopicContent(user.id, topicId, lang),
    getUserPlanLimits(user),
    repo.getQuestions(user.id, { topicId, language: lang }),
  ]);

  return (
    <AppShell
      user={user}
      subjectId={subject.id}
      subjectTitle={subject.title}
      chapters={chapters}
      topics={topics}
      activeTopicId={topic.id}
    >
      <TopicWorkspace
        subjectId={subject.id}
        topic={topic}
        prevTopic={prevTopic}
        nextTopic={nextTopic}
        initialContent={initialContent}
        initialContentLang={lang}
        initialPdfExportAllowed={planLimits.pdfExport}
        initialQuestions={initialQuestions}
      />
    </AppShell>
  );
}
