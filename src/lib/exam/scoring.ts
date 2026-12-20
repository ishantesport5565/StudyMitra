import type { ExamAnswerRecord, ExamPaper, QuestionItem, Topic } from "@/lib/types";

export function gradeObjectiveQuestion(
  question: Pick<QuestionItem, "qType" | "correctAnswer" | "marks">,
  studentAnswer: string
): { isCorrect: boolean; marksAwarded: number } {
  const cleanUser = studentAnswer.trim().toLowerCase();
  const cleanExpected = question.correctAnswer.trim().toLowerCase();
  const isCorrect = cleanUser.length > 0 && cleanUser === cleanExpected;
  return {
    isCorrect,
    marksAwarded: isCorrect ? question.marks : 0,
  };
}

export function computeExamAnalytics(
  paper: ExamPaper,
  answers: ExamAnswerRecord[],
  topics: Pick<Topic, "id" | "title">[]
) {
  const answerMap = new Map(answers.map((a) => [a.questionId, a]));
  const topicTitleMap = new Map(topics.map((t) => [t.id, t.title]));

  const sectionScores = paper.sections.map((sec) => {
    const max = sec.questions.reduce((s, q) => s + q.marks, 0);
    const scored = sec.questions.reduce((s, q) => {
      const ans = answerMap.get(q.id);
      return s + (ans?.marksAwarded ?? 0);
    }, 0);
    return {
      code: sec.code,
      title: sec.title,
      scored: Number(scored.toFixed(2)),
      max,
    };
  });

  const topicStats = new Map<string, { scored: number; max: number }>();
  for (const sec of paper.sections) {
    for (const q of sec.questions) {
      const ans = answerMap.get(q.id);
      const prev = topicStats.get(q.topicId) ?? { scored: 0, max: 0 };
      topicStats.set(q.topicId, {
        scored: prev.scored + (ans?.marksAwarded ?? 0),
        max: prev.max + q.marks,
      });
    }
  }

  const topicBreakdown = Array.from(topicStats.entries()).map(([topicId, stat]) => ({
    topicId,
    topicTitle: topicTitleMap.get(topicId) ?? "Topic",
    scored: Number(stat.scored.toFixed(2)),
    max: stat.max,
  }));

  const weakTopicIds = topicBreakdown
    .filter((tb) => tb.max > 0 && tb.scored / tb.max < 0.6)
    .map((tb) => tb.topicId);

  const totalScore = Number(
    sectionScores.reduce((sum, s) => sum + s.scored, 0).toFixed(2)
  );

  return {
    totalScore,
    totalMarks: paper.totalMarks,
    sectionScores,
    topicBreakdown,
    weakTopicIds,
  };
}
