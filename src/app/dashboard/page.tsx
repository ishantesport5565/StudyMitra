import { requireSessionUser } from "@/lib/auth/session";
import { repo } from "@/lib/data/repository";
import { AppShell } from "@/components/layout/AppShell";
import { DashboardClient } from "@/components/dashboard/DashboardClient";
import type { Topic, TopicProgress } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const user = await requireSessionUser();
  const [subjects, userTopics, progressList, quizAttempts, examAttempts] = await Promise.all([
    repo.getSubjects(user.id),
    repo.getAllTopicsForUser(user.id),
    repo.getProgress(user.id),
    repo.getQuizAttempts(user.id),
    repo.getExamAttempts(user.id),
  ]);

  const progressMap = new Map<string, TopicProgress>(progressList.map((p) => [p.topicId, p]));
  const topicsBySubject = new Map<string, Topic[]>();
  userTopics.forEach((t) => {
    const arr = topicsBySubject.get(t.subjectId) ?? [];
    arr.push(t);
    topicsBySubject.set(t.subjectId, arr);
  });

  const allTopics: Array<{ subjectTitle: string; topic: Topic }> = [];
  const subjectSummaries = subjects.map((subject) => {
    const topics = topicsBySubject.get(subject.id) ?? [];
    topics.forEach((t) => allTopics.push({ subjectTitle: subject.title, topic: t }));
    const completedTopics = topics.filter(
      (t) => t.isCompleted || progressMap.get(t.id)?.completed
    ).length;
    const percentage =
      topics.length > 0 ? Math.round((completedTopics / topics.length) * 100) : 0;
    return {
      subject,
      totalTopics: topics.length,
      completedTopics,
      percentage,
    };
  });

  const completedTopicsTotal = allTopics.filter(
    ({ topic }) => topic.isCompleted || progressMap.get(topic.id)?.completed
  ).length;

  const totalQuizQuestions = quizAttempts.reduce((acc, q) => acc + q.total, 0);
  const totalCorrect = quizAttempts.reduce((acc, q) => acc + q.score, 0);
  const quizAccuracy =
    totalQuizQuestions > 0 ? Math.round((totalCorrect / totalQuizQuestions) * 100) : 0;

  // Continue where you left off: most recently studied incomplete topic, or first topic
  const sortedProgress = [...progressList].sort((a, b) =>
    b.lastStudiedAt.localeCompare(a.lastStudiedAt)
  );
  let continueTopic: { subjectId: string; subjectTitle: string; topic: Topic } | null = null;
  for (const p of sortedProgress) {
    const match = allTopics.find((x) => x.topic.id === p.topicId && !x.topic.isCompleted);
    if (match) {
      continueTopic = {
        subjectId: match.topic.subjectId,
        subjectTitle: match.subjectTitle,
        topic: match.topic,
      };
      break;
    }
  }
  if (!continueTopic && allTopics.length > 0) {
    const first = allTopics.find((x) => !x.topic.isCompleted) ?? allTopics[0];
    continueTopic = {
      subjectId: first.topic.subjectId,
      subjectTitle: first.subjectTitle,
      topic: first.topic,
    };
  }

  const reviseToday = allTopics
    .filter(({ topic }) => {
      const p = progressMap.get(topic.id);
      return Boolean(p?.needsRevision || (p && p.masteryScore < 65));
    })
    .map(({ topic, subjectTitle }) => ({
      topic,
      subjectTitle,
      progress: progressMap.get(topic.id),
    }));

  return (
    <AppShell user={user}>
      <DashboardClient
        user={user}
        subjectSummaries={subjectSummaries}
        completedTopicsTotal={completedTopicsTotal}
        quizAccuracy={quizAccuracy}
        totalQuizQuestions={totalQuizQuestions}
        continueTopic={continueTopic}
        reviseToday={reviseToday}
        examAttempts={examAttempts}
      />
    </AppShell>
  );
}
