import { z } from "zod";

export const extractedPageSchema = z.object({
  pageNumber: z.number().int().min(1),
  extractedText: z.string(),
  hasDiagrams: z.boolean().default(false),
  hasFormulas: z.boolean().default(false),
  languageDetected: z.string().default("en"),
});

export const syllabusStructureSchema = z.object({
  chapters: z
    .array(
      z.object({
        title: z.string().min(1).max(160),
        summary: z.string().max(400).default(""),
        topics: z
          .array(
            z.object({
              title: z.string().min(1).max(160),
              subtopics: z.array(z.string()).default([]),
              sourcePages: z.array(z.number().int().min(1)).default([1]),
              weightage: z.number().int().min(1).max(10).default(5),
            })
          )
          .min(1),
      })
    )
    .min(1),
});

export const ingestResponseSchema = z.object({
  pages: z.array(extractedPageSchema).min(1),
  chapters: syllabusStructureSchema.shape.chapters,
});

export const topicContentResponseSchema = z.object({
  whyItMatters: z.string().min(10),
  sections: z
    .array(
      z.object({
        heading: z.string().min(1),
        explanation: z.string().min(10),
        analogy: z.string().optional(),
        steps: z.array(z.string()).optional(),
        formulaLatex: z.string().optional(),
        table: z
          .object({
            headers: z.array(z.string()),
            rows: z.array(z.array(z.string())),
          })
          .optional(),
        sourcePages: z.array(z.number().int().min(1)).default([]),
        isExtraHelp: z.boolean().optional(),
      })
    )
    .min(1),
  keyTerms: z
    .array(
      z.object({
        term: z.string().min(1),
        definition: z.string().min(2),
      })
    )
    .default([]),
  diagrams: z
    .array(
      z.object({
        title: z.string().min(1),
        caption: z.string().optional(),
        mermaidCode: z.string().optional(),
        svgSteps: z
          .array(
            z.object({
              label: z.string(),
              detail: z.string(),
            })
          )
          .optional(),
      })
    )
    .default([]),
  summary: z.object({
    keyPoints: z.array(z.string()).min(3).max(10),
    definitionsAndFormulas: z
      .array(
        z.object({
          label: z.string(),
          detail: z.string(),
          formulaLatex: z.string().optional(),
        })
      )
      .default([]),
    mnemonic: z.string().min(3),
    likelyExamQuestions: z.array(z.string()).min(2).max(6),
    sixtySecondCard: z.object({
      headline: z.string(),
      bullets: z.array(z.string()).min(2).max(6),
    }),
  }),
  groundingNotice: z.string().optional(),
});

export const generatedQuestionsSchema = z.object({
  questions: z
    .array(
      z.object({
        qType: z.enum(["mcq", "tf", "fill", "match", "short", "long", "case"]),
        difficulty: z.enum(["easy", "medium", "hard"]).default("medium"),
        marks: z.number().int().min(1).max(5),
        prompt: z.string().min(4),
        options: z.array(z.string()).optional(),
        matchPairs: z
          .array(z.object({ left: z.string(), right: z.string() }))
          .optional(),
        correctAnswer: z.string(),
        hint: z.string().optional(),
        explanation: z.string(),
        rubricPoints: z.array(z.string()).optional(),
        modelAnswer: z.string().optional(),
        sourcePage: z.number().int().min(1).optional(),
      })
    )
    .min(1),
});

export const writtenGradeSchema = z.object({
  marksAwarded: z.number().min(0),
  whatWasGood: z.string(),
  whatWasMissing: z.string(),
  modelAnswer: z.string(),
});

export const explainBackScoreSchema = z.object({
  scoreOutOf10: z.number().min(0).max(10),
  feedback: z.string(),
  missingPoint: z.string(),
});

export const topicDoubtSchema = z.object({
  answer: z.string().min(8),
  example: z.string().optional(),
  sourcePages: z.array(z.number().int().min(1)).default([]),
});

