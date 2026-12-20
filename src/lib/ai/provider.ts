import type { z } from "zod";
import type { Language, QuestionItem, TopicContent } from "@/lib/types";
import type {
  explainBackScoreSchema,
  generatedQuestionsSchema,
  ingestResponseSchema,
  topicContentResponseSchema,
  topicDoubtSchema,
  writtenGradeSchema,
} from "./schemas";

export interface AIUsageMetrics {
  model: string;
  inputTokens: number;
  outputTokens: number;
  estimatedCostInr: number;
}

export interface FileInput {
  fileName: string;
  mimeType: string;
  buffer: Buffer;
}

export type IngestResult = z.infer<typeof ingestResponseSchema>;
export type GeneratedTopicContent = Omit<
  TopicContent,
  "id" | "topicId" | "userId" | "language" | "version" | "updatedAt"
>;
export type GeneratedQuestionPayload = z.infer<typeof generatedQuestionsSchema>["questions"][number];
export type WrittenGradeResult = z.infer<typeof writtenGradeSchema>;
export type ExplainBackResult = z.infer<typeof explainBackScoreSchema>;
export type TopicDoubtResult = z.infer<typeof topicDoubtSchema>;

export interface AIProvider {
  readonly name: string;

  ingestFiles(
    files: FileInput[],
    options: { subjectTitle: string; classLevel: string; examGoal: string; userId: string }
  ): Promise<{ data: IngestResult; usage: AIUsageMetrics }>;

  generateTopicContent(input: {
    topicTitle: string;
    subtopics: string[];
    sourcePages: Array<{ pageNumber: number; text: string }>;
    language: Language;
    classLevel: string;
    userId: string;
  }): Promise<{ data: z.infer<typeof topicContentResponseSchema>; usage: AIUsageMetrics }>;

  generateQuestions(input: {
    topicTitle: string;
    sourcePages: Array<{ pageNumber: number; text: string }>;
    language: Language;
    userId: string;
  }): Promise<{ data: GeneratedQuestionPayload[]; usage: AIUsageMetrics }>;

  gradeWrittenAnswer(input: {
    questionPrompt: string;
    rubricPoints: string[];
    modelAnswer: string;
    maxMarks: number;
    studentAnswerText: string;
    handwrittenImage?: { buffer: Buffer; mimeType: string };
    language: Language;
    userId: string;
  }): Promise<{ data: WrittenGradeResult; usage: AIUsageMetrics }>;

  scoreExplainBack(input: {
    topicTitle: string;
    referenceSummary: string;
    studentExplanation: string;
    language: Language;
    userId: string;
  }): Promise<{ data: ExplainBackResult; usage: AIUsageMetrics }>;

  answerTopicDoubt(input: {
    topicTitle: string;
    question: string;
    contextText: string;
    language: Language;
    userId: string;
  }): Promise<{ data: TopicDoubtResult; usage: AIUsageMetrics }>;
}

import { GeminiProvider } from "./gemini-provider";
import { FallbackAIProvider } from "./fallback-provider";

export function getAIProvider(): AIProvider {
  if (process.env.AI_PROVIDER === "fallback") {
    return new FallbackAIProvider();
  }
  if (process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim().length > 10) {
    return new GeminiProvider();
  }
  return new FallbackAIProvider();
}

export function mapGeneratedQuestionsToItems(
  generated: GeneratedQuestionPayload[],
  meta: { topicId: string; subjectId: string; userId: string; language: Language }
): QuestionItem[] {
  return generated.map((q, idx) => ({
    id: `q_${meta.topicId}_${meta.language}_${Date.now()}_${idx}`,
    topicId: meta.topicId,
    subjectId: meta.subjectId,
    userId: meta.userId,
    language: meta.language,
    qType: q.qType,
    difficulty: q.difficulty,
    marks: q.marks,
    prompt: q.prompt,
    options: q.options,
    matchPairs: q.matchPairs,
    correctAnswer: q.correctAnswer,
    hint: q.hint,
    explanation: q.explanation,
    rubricPoints: q.rubricPoints,
    modelAnswer: q.modelAnswer,
    sourcePage: q.sourcePage,
  }));
}
