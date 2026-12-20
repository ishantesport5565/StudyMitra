import { EXAM_BLUEPRINTS } from "../../../config/plans.config";
import type { ExamPaper, ExamSection, ExamType, Language, QuestionItem, QuestionType, Topic } from "@/lib/types";

export interface AssembleExamInput {
  examId: string;
  userId: string;
  subjectId: string;
  topicId?: string;
  chapterIds?: string[];
  examType: ExamType;
  language: Language;
  durationMinutes?: number;
  topics: Topic[];
  questionBank: QuestionItem[];
  avoidQuestionIds?: Set<string>;
}

/**
 * Computes how many questions of a section should come from each topic
 * in proportion to topic.weightage using Largest Remainder (Hamilton) apportionment.
 */
export function allocateCountsByWeightage(
  topics: Pick<Topic, "id" | "weightage">[],
  totalNeeded: number
): Map<string, number> {
  const result = new Map<string, number>();
  if (topics.length === 0 || totalNeeded <= 0) return result;

  const totalWeight = topics.reduce((sum, t) => sum + Math.max(1, t.weightage), 0);
  const quotas = topics.map((t) => {
    const exact = (Math.max(1, t.weightage) / totalWeight) * totalNeeded;
    const base = Math.floor(exact);
    return { id: t.id, base, remainder: exact - base };
  });

  let assigned = 0;
  for (const q of quotas) {
    result.set(q.id, q.base);
    assigned += q.base;
  }

  // Distribute remaining slots to highest remainders
  const sorted = [...quotas].sort((a, b) => b.remainder - a.remainder);
  let i = 0;
  while (assigned < totalNeeded) {
    const target = sorted[i % sorted.length];
    result.set(target.id, (result.get(target.id) ?? 0) + 1);
    assigned += 1;
    i += 1;
  }

  return result;
}

function makeFallbackQuestion(
  topic: Topic,
  qType: QuestionType,
  marks: number,
  language: Language,
  index: number
): QuestionItem {
  const title = topic.title;
  if (qType === "mcq") {
    const prompt =
      language === "hi"
        ? `(${title}) प्रश्न ${index + 1}: इस टॉपिक में पढ़े गए मुख्य नियम का सबसे सही तरीका कौन-सा है?`
        : language === "hinglish"
          ? `(${title}) Q${index + 1}: Is topic ke core rule ko solve karne ka sahi tarika kya hai?`
          : `(${title}) Question ${index + 1}: Which approach best reflects the core rule studied in this topic?`;
    const correctOpt =
      language === "hi"
        ? `${title} की सटीक परिभाषा और चरणबद्ध सूत्र का उपयोग करना`
        : language === "hinglish"
          ? `${title} ki sahi definition aur formula steps lagana`
          : `Applying the verified definition & formula of ${title}`;
    return {
      id: `exam_gen_${topic.id}_${qType}_${index}_${Date.now()}`,
      topicId: topic.id,
      subjectId: topic.subjectId,
      userId: topic.userId,
      language,
      qType: "mcq",
      difficulty: "medium",
      marks,
      prompt,
      options: [
        correctOpt,
        language === "hi" ? "चिह्न परिपाटी और मात्रक छोड़ देना" : "Ignoring sign conventions and units",
        language === "hi" ? "किसी अन्य अध्याय का असंबद्ध सूत्र लगाना" : "Using an unrelated chapter formula",
        language === "hi" ? "बिना तर्क के अनुमान लगाना" : "Skipping step-by-step reasoning",
      ],
      correctAnswer: correctOpt,
      explanation: `Review core definitions for ${title}.`,
      sourcePage: topic.sourcePages[0] ?? 1,
    };
  }

  return {
    id: `exam_gen_${topic.id}_${qType}_${index}_${Date.now()}`,
    topicId: topic.id,
    subjectId: topic.subjectId,
    userId: topic.userId,
    language,
    qType,
    difficulty: qType === "short" ? "medium" : "hard",
    marks,
    prompt:
      language === "hi"
        ? qType === "short"
          ? `"${title}" का एक मुख्य सिद्धांत उदाहरण सहित लिखिए। (${marks} अंक)`
          : `"${title}" का चरण-दर-चरण वर्णन, सूत्र/आरेख तथा दो उपयोग लिखिए। (${marks} अंक)`
        : qType === "short"
          ? `Define a key principle from "${title}" and illustrate with one example. (${marks} marks)`
          : qType === "long"
            ? `Explain "${title}" in detail with step-by-step reasoning, formula/diagram, and applications. (${marks} marks)`
            : `Case Study on "${title}": A student applies this concept in a practical scenario. (a) Identify the governing rule (1m). (b) Derive or explain the steps (2m). (c) State two real-world implications (2m).`,
    correctAnswer: `Core explanation, steps, and applications of ${title}.`,
    explanation: `Grounded in ${title} notes.`,
    rubricPoints: [
      `Clear definition of ${title}`,
      "Accurate formula, steps, or reasoning",
      "Relevant practical example",
    ],
    modelAnswer: `${title}: State the core definition clearly, outline the exact steps or formula, and support your answer with one concrete example from your notes.`,
    sourcePage: topic.sourcePages[0] ?? 1,
  };
}

/**
 * Assembles an exam paper guaranteed to match the exact section counts and total marks
 * (20 marks for topic_20 / chapter_20, 80 marks for full_80), avoiding repeats where possible.
 */
export function assembleExamPaper(input: AssembleExamInput): ExamPaper {
  const blueprint = EXAM_BLUEPRINTS[input.examType];
  const avoid = input.avoidQuestionIds ?? new Set<string>();
  const pickedGlobally = new Set<string>();

  const eligibleTopics =
    input.topics.length > 0
      ? input.topics
      : [
          {
            id: input.topicId ?? "default_topic",
            chapterId: "default_ch",
            subjectId: input.subjectId,
            userId: input.userId,
            title: "Subject Core",
            subtopics: [],
            sourcePages: [1],
            weightage: 5,
            orderIndex: 0,
            isCompleted: false,
          },
        ];

  const sections: ExamSection[] = blueprint.sections.map((secSpec) => {
    const perTopicCounts = allocateCountsByWeightage(eligibleTopics, secSpec.count);
    const sectionQuestions: QuestionItem[] = [];

    // First pass: pick proportionally per topic, prioritizing unseen questions
    for (const topic of eligibleTopics) {
      const needed = perTopicCounts.get(topic.id) ?? 0;
      if (needed <= 0) continue;

      const candidates = input.questionBank.filter(
        (q) => q.topicId === topic.id && q.qType === secSpec.qType && !pickedGlobally.has(q.id)
      );
      const freshFirst = [
        ...candidates.filter((q) => !avoid.has(q.id)),
        ...candidates.filter((q) => avoid.has(q.id)),
      ];

      for (const q of freshFirst.slice(0, needed)) {
        sectionQuestions.push({ ...q, marks: secSpec.marksPerQuestion });
        pickedGlobally.add(q.id);
      }
    }

    // Second pass: if any topic ran short, borrow unseen matching qType from other eligible topics
    if (sectionQuestions.length < secSpec.count) {
      const eligibleIds = new Set(eligibleTopics.map((t) => t.id));
      const backupPool = input.questionBank.filter(
        (q) => eligibleIds.has(q.topicId) && q.qType === secSpec.qType && !pickedGlobally.has(q.id)
      );
      const freshBackup = [
        ...backupPool.filter((q) => !avoid.has(q.id)),
        ...backupPool.filter((q) => avoid.has(q.id)),
      ];

      for (const q of freshBackup) {
        if (sectionQuestions.length >= secSpec.count) break;
        sectionQuestions.push({ ...q, marks: secSpec.marksPerQuestion });
        pickedGlobally.add(q.id);
      }
    }

    // Third pass: guarantee exact section count & marks by generating structured fallback questions
    let genIdx = 0;
    while (sectionQuestions.length < secSpec.count) {
      const topic = eligibleTopics[genIdx % eligibleTopics.length];
      sectionQuestions.push(
        makeFallbackQuestion(topic, secSpec.qType, secSpec.marksPerQuestion, input.language, genIdx)
      );
      genIdx += 1;
    }

    return {
      code: secSpec.code as "A" | "B" | "C" | "D",
      title: secSpec.title,
      marksPerQuestion: secSpec.marksPerQuestion,
      questions: sectionQuestions,
    };
  });

  const computedTotalMarks = sections.reduce(
    (sum, s) => sum + s.questions.reduce((qSum, q) => qSum + q.marks, 0),
    0
  );

  return {
    id: input.examId,
    userId: input.userId,
    subjectId: input.subjectId,
    topicId: input.topicId,
    chapterIds: input.chapterIds,
    examType: input.examType,
    language: input.language,
    durationMinutes: input.durationMinutes ?? blueprint.defaultDurationMinutes,
    totalMarks: computedTotalMarks,
    sections,
    createdAt: new Date().toISOString(),
  };
}
