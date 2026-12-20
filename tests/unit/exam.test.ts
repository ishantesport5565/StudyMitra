import { describe, expect, it } from "vitest";
import { allocateCountsByWeightage, assembleExamPaper } from "../../src/lib/exam/question-assembly";
import { computeExamAnalytics, gradeObjectiveQuestion } from "../../src/lib/exam/scoring";
import { createDemoSubjectBundle, DEMO_USER_ID } from "../../src/lib/data/seed-data";

describe("Exam Question Assembly & Scoring Logic", () => {
  const bundle = createDemoSubjectBundle(DEMO_USER_ID);
  const enQuestions = bundle.questions.filter((q) => q.language === "en");

  it("assembles a Topic Exam totaling exactly 20 marks with 6+3+2 sections", () => {
    const topic1 = bundle.topics[0];
    const paper = assembleExamPaper({
      examId: "exam_topic_test",
      userId: DEMO_USER_ID,
      subjectId: bundle.subject.id,
      topicId: topic1.id,
      examType: "topic_20",
      language: "en",
      topics: [topic1],
      questionBank: enQuestions,
    });

    expect(paper.totalMarks).toBe(20);
    expect(paper.sections.map((s) => s.code)).toEqual(["A", "B", "C"]);
    expect(paper.sections[0].questions).toHaveLength(6); // 6 x 1 = 6
    expect(paper.sections[1].questions).toHaveLength(3); // 3 x 2 = 6
    expect(paper.sections[2].questions).toHaveLength(2); // 2 x 4 = 8
  });

  it("assembles a Full Syllabus Exam totaling exactly 80 marks with 20+10+5+4 sections", () => {
    const paper = assembleExamPaper({
      examId: "exam_full_test",
      userId: DEMO_USER_ID,
      subjectId: bundle.subject.id,
      examType: "full_80",
      language: "en",
      topics: bundle.topics,
      questionBank: enQuestions,
    });

    expect(paper.totalMarks).toBe(80);
    expect(paper.sections.map((s) => s.code)).toEqual(["A", "B", "C", "D"]);
    expect(paper.sections[0].questions).toHaveLength(20); // 20 x 1 = 20
    expect(paper.sections[1].questions).toHaveLength(10); // 10 x 2 = 20
    expect(paper.sections[2].questions).toHaveLength(5); // 5 x 4 = 20
    expect(paper.sections[3].questions).toHaveLength(4); // 4 x 5 = 20
  });

  it("allocates questions proportionally by topic weightage", () => {
    const counts = allocateCountsByWeightage(
      [
        { id: "high", weightage: 9 },
        { id: "low", weightage: 1 },
      ],
      10
    );
    expect(counts.get("high")).toBe(9);
    expect(counts.get("low")).toBe(1);
  });

  it("avoids repeating previously attempted questions when generating a fresh paper", () => {
    const topic1 = bundle.topics[0];
    const paper1 = assembleExamPaper({
      examId: "exam_1",
      userId: DEMO_USER_ID,
      subjectId: bundle.subject.id,
      topicId: topic1.id,
      examType: "topic_20",
      language: "en",
      topics: [topic1],
      questionBank: enQuestions,
    });

    const usedIds = new Set(paper1.sections[0].questions.map((q) => q.id));
    const paper2 = assembleExamPaper({
      examId: "exam_2",
      userId: DEMO_USER_ID,
      subjectId: bundle.subject.id,
      topicId: topic1.id,
      examType: "topic_20",
      language: "en",
      topics: [topic1],
      questionBank: enQuestions,
      avoidQuestionIds: usedIds,
    });

    // At least the 7th unseen MCQ from topic 1 must appear in paper 2
    const p2Ids = paper2.sections[0].questions.map((q) => q.id);
    const hasFreshUnseen = p2Ids.some((id) => !usedIds.has(id));
    expect(hasFreshUnseen).toBe(true);
  });

  it("accurately scores MCQs, section totals, and identifies weak topics (<60%)", () => {
    const paper = assembleExamPaper({
      examId: "exam_score_test",
      userId: DEMO_USER_ID,
      subjectId: bundle.subject.id,
      examType: "topic_20",
      language: "en",
      topics: [bundle.topics[0]],
      questionBank: enQuestions,
    });

    const answers = paper.sections.flatMap((sec) =>
      sec.questions.map((q, idx) => {
        if (sec.code === "A") {
          const studentAns = idx < 4 ? q.correctAnswer : "Wrong Answer";
          const res = gradeObjectiveQuestion(q, studentAns);
          return {
            questionId: q.id,
            sectionCode: sec.code,
            topicId: q.topicId,
            maxMarks: q.marks,
            studentAnswerText: studentAns,
            marksAwarded: res.marksAwarded,
            whatWasGood: "",
            whatWasMissing: "",
            modelAnswer: "",
          };
        }
        return {
          questionId: q.id,
          sectionCode: sec.code,
          topicId: q.topicId,
          maxMarks: q.marks,
          studentAnswerText: "Sample response",
          marksAwarded: sec.code === "B" ? 1 : 2,
          whatWasGood: "Partial",
          whatWasMissing: "More detail",
          modelAnswer: "Model",
        };
      })
    );

    const summary = computeExamAnalytics(paper, answers, bundle.topics);
    // Sec A: 4/6, Sec B: 3*1 = 3/6, Sec C: 2*2 = 4/8 => Total = 11 / 20 (55% < 60%)
    expect(summary.totalScore).toBe(11);
    expect(summary.totalMarks).toBe(20);
    expect(summary.sectionScores[0].scored).toBe(4);
    expect(summary.sectionScores[1].scored).toBe(3);
    expect(summary.sectionScores[2].scored).toBe(4);
    expect(summary.weakTopicIds).toContain(bundle.topics[0].id);
  });
});
