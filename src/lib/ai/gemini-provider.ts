import { GoogleGenAI } from "@google/genai";
import { z } from "zod";
import { APP_CONFIG } from "../../../config/app.config";
import type {
  AIProvider,
  AIUsageMetrics,
  ExplainBackResult,
  FileInput,
  GeneratedQuestionPayload,
  IngestResult,
  WrittenGradeResult,
} from "./provider";
import {
  explainBackScoreSchema,
  extractedPageSchema,
  generatedQuestionsSchema,
  ingestResponseSchema,
  syllabusStructureSchema,
  topicContentResponseSchema,
  topicDoubtSchema,
  writtenGradeSchema,
} from "./schemas";
import {
  buildIngestPrompt,
  buildQuestionGenerationPrompt,
  buildTopicLearnPrompt,
  getLanguageStyleInstruction,
} from "./prompts";
import { ANTI_INJECTION_SYSTEM_RULE, sanitizeAiText, wrapUntrustedDocumentText } from "./sanitize";
import { extractPdfPages } from "@/lib/pdf/extract";
import { FallbackAIProvider } from "./fallback-provider";
import type { Language } from "@/lib/types";

type ContentPart =
  | { type: "text"; text: string }
  | { type: "document"; data?: string; uri?: string; mime_type: string }
  | { type: "image"; data: string; mime_type: string };

export class GeminiProvider implements AIProvider {
  readonly name = "gemini";
  private client: GoogleGenAI;
  private fallback = new FallbackAIProvider();

  constructor() {
    this.client = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: {
        apiVersion: "v1beta",
        timeout: 14_000,
        retryOptions: { attempts: 1 },
      },
    });
  }

  private toCleanJsonSchema(zodSchema: z.ZodTypeAny): Record<string, unknown> {
    const raw = z.toJSONSchema(zodSchema) as Record<string, unknown>;
    Reflect.deleteProperty(raw, "$schema");
    return raw;
  }

  private getModelChain(preferredModel: string): string[] {
    const candidates = [
      preferredModel,
      APP_CONFIG.ai.fastModel,
      "gemini-4-hydrogen",
      "gemini-3.5-flash-lite",
      "gemini-3.1-flash-lite",
    ];
    return Array.from(new Set(candidates.filter(Boolean)));
  }

  private async runStructured<T extends z.ZodTypeAny>(
    preferredModel: string,
    input: string | ContentPart[],
    zodSchema: T,
    jsonSchema: Record<string, unknown>,
    deadlineMs?: number
  ): Promise<{ parsed: z.infer<T>; usage: AIUsageMetrics }> {
    const models = this.getModelChain(preferredModel);
    let lastError: unknown;

    for (const model of models) {
      if (deadlineMs && Date.now() > deadlineMs) {
        throw new Error("AI processing budget exceeded");
      }
      for (let attempt = 0; attempt <= 1; attempt++) {
        if (deadlineMs && Date.now() > deadlineMs) {
          throw new Error("AI processing budget exceeded");
        }
        try {
          const interaction = await this.client.interactions.create({
            model,
            input:
              attempt === 0
                ? input
                : typeof input === "string"
                  ? `${input}\n\nIMPORTANT: Return ONLY strictly valid JSON matching the schema.`
                  : [
                      ...input,
                      {
                        type: "text",
                        text: "IMPORTANT: Return ONLY strictly valid JSON matching the schema.",
                      },
                    ],
            response_format: {
              type: "text",
              mime_type: "application/json",
              schema: jsonSchema,
            },
            store: false,
          });

          const rawText = interaction.output_text ?? "{}";
          const parsedJson = JSON.parse(rawText);
          const validated = zodSchema.parse(parsedJson);

          const inputTokens = interaction.usage?.total_input_tokens ?? 1200;
          const outputTokens = interaction.usage?.total_output_tokens ?? 800;
          const costInr =
            (inputTokens / 1000) * APP_CONFIG.ai.estimatedCostPer1kInputInr +
            (outputTokens / 1000) * APP_CONFIG.ai.estimatedCostPer1kOutputInr;

          return {
            parsed: validated,
            usage: {
              model,
              inputTokens,
              outputTokens,
              estimatedCostInr: Number(costInr.toFixed(4)),
            },
          };
        } catch (err) {
          lastError = err;
          const msg = err instanceof Error ? err.message : String(err);
          // On quota/rate-limit/unavailable/timeout/invalid-input errors, switch model or escape immediately
          if (/429|RESOURCE_EXHAUSTED|503|404|NOT_FOUND|400|INVALID_ARGUMENT|invalid_request|timeout|abort|ETIMEDOUT/i.test(msg)) {
            break;
          }
        }
      }
    }

    throw new Error(
      `Gemini models failed: ${lastError instanceof Error ? lastError.message : "Unknown error"}`
    );
  }

  async ingestFiles(
    files: FileInput[],
    options: { subjectTitle: string; classLevel: string; examGoal: string; userId: string }
  ): Promise<{ data: IngestResult; usage: AIUsageMetrics }> {
    const uploadedGeminiFileNames: string[] = [];
    const deadlineMs = Date.now() + 42_000;
    const promptText = buildIngestPrompt(options.subjectTitle, options.classLevel, options.examGoal);
    const textSections: string[] = [promptText];
    const mediaParts: ContentPart[] = [];
    const ocrMediaParts: ContentPart[] = [];
    const preExtractedPages: IngestResult["pages"] = [];
    let needsVisionOcr = false;
    let nextPageNum = 1;

    try {
      for (const file of files) {
        if (file.mimeType === "application/pdf") {
          const digitalPages = await extractPdfPages(file.buffer);
          const totalChars = digitalPages.reduce((s, p) => s + p.text.length, 0);

          if (totalChars >= 80 && digitalPages.length > 0) {
            const mappedPages = digitalPages.map((p) => {
              const pageNum = nextPageNum++;
              const hasHindi = /[\u0900-\u097F]/.test(p.text);
              const hasMath = /[=∑∫√±×÷^]|\\[a-zA-Z]+/.test(p.text);
              return {
                pageNumber: pageNum,
                extractedText: sanitizeAiText(p.text),
                hasDiagrams: /figure|diagram|fig\.|graph|chart|image/i.test(p.text),
                hasFormulas: hasMath,
                languageDetected: hasHindi ? "hi+en" : "en",
              };
            });
            preExtractedPages.push(...mappedPages);

            const pageTextDump = mappedPages
              .slice(0, 60)
              .map((p) => `--- PAGE ${p.pageNumber} ---\n${p.extractedText.slice(0, 3500)}`)
              .join("\n\n");
            textSections.push(wrapUntrustedDocumentText(file.fileName, pageTextDump));

            // Attach native PDF when small so Gemini also sees diagrams/tables without hurting latency
            if (file.buffer.length <= 2 * 1024 * 1024) {
              mediaParts.push({
                type: "document",
                data: file.buffer.toString("base64"),
                mime_type: "application/pdf",
              });
            }
          } else {
            needsVisionOcr = true;
            if (file.buffer.length <= 8 * 1024 * 1024) {
              const part: ContentPart = {
                type: "document",
                data: file.buffer.toString("base64"),
                mime_type: "application/pdf",
              };
              mediaParts.push(part);
              ocrMediaParts.push(part);
            } else {
              const uploaded = await this.client.files.upload({
                file: new Blob([new Uint8Array(file.buffer)], { type: "application/pdf" }),
                config: { mimeType: "application/pdf", displayName: file.fileName },
              });
              if (uploaded.name) uploadedGeminiFileNames.push(uploaded.name);
              if (uploaded.uri) {
                const part: ContentPart = {
                  type: "document",
                  uri: uploaded.uri,
                  mime_type: "application/pdf",
                };
                mediaParts.push(part);
                ocrMediaParts.push(part);
              }
            }
          }
        } else if (file.mimeType.startsWith("image/")) {
          needsVisionOcr = true;
          const part: ContentPart = {
            type: "image",
            data: file.buffer.toString("base64"),
            mime_type: file.mimeType,
          };
          mediaParts.push(part);
          ocrMediaParts.push(part);
        } else {
          const rawTxt = sanitizeAiText(file.buffer.toString("utf8").slice(0, 60_000));
          const pageNum = nextPageNum++;
          preExtractedPages.push({
            pageNumber: pageNum,
            extractedText: rawTxt,
            hasDiagrams: false,
            hasFormulas: false,
            languageDetected: /[\u0900-\u097F]/.test(rawTxt) ? "hi+en" : "en",
          });
          textSections.push(wrapUntrustedDocumentText(file.fileName, `--- PAGE ${pageNum} ---\n${rawTxt}`));
        }
      }

      // If a batch mixes digital PDFs + photos/scanned PDFs, OCR only the visual files so we don't re-echo already extracted PDF text
      if (needsVisionOcr && preExtractedPages.length > 0 && ocrMediaParts.length > 0) {
        const ocrOnlySchemaObj = z.object({ pages: z.array(extractedPageSchema).min(1) });
        const ocrJsonSchema = this.toCleanJsonSchema(ocrOnlySchemaObj);
        try {
          const ocrRes = await this.runStructured(
            APP_CONFIG.ai.fastModel,
            [
              {
                type: "text",
                text: "Extract ALL visible text, formulas ($...$), and diagram descriptions page-by-page from these scanned PDFs/images in order.",
              },
              ...ocrMediaParts,
            ],
            ocrOnlySchemaObj,
            ocrJsonSchema,
            deadlineMs
          );
          const ocrMapped = ocrRes.parsed.pages.map((p) => {
            const pNum = nextPageNum++;
            return {
              ...p,
              pageNumber: pNum,
              extractedText: sanitizeAiText(p.extractedText),
            };
          });
          preExtractedPages.push(...ocrMapped);
          textSections.push(
            wrapUntrustedDocumentText(
              "Uploaded Photos & Scans",
              ocrMapped.map((p) => `--- PAGE ${p.pageNumber} ---\n${p.extractedText.slice(0, 3500)}`).join("\n\n")
            )
          );
        } catch (ocrErr) {
          console.error("[GeminiProvider.ingestFiles] visual OCR batch step failed:", ocrErr);
        }
        needsVisionOcr = false;
      }

      const combinedText = textSections.join("\n\n");
      const textOnlyParts: ContentPart[] = [{ type: "text", text: combinedText }];
      const parts: ContentPart[] = [{ type: "text", text: combinedText }, ...mediaParts];

      // Fast path: when all pages already have clean extracted text, ask Gemini ONLY for syllabus chapters/topics
      if (!needsVisionOcr && preExtractedPages.length > 0) {
        const syllabusSchema = this.toCleanJsonSchema(syllabusStructureSchema);
        let sylRes: { parsed: z.infer<typeof syllabusStructureSchema>; usage: AIUsageMetrics };
        try {
          sylRes = await this.runStructured(
            APP_CONFIG.ai.defaultModel,
            ocrMediaParts.length > 0 ? textOnlyParts : parts,
            syllabusStructureSchema,
            syllabusSchema,
            deadlineMs
          );
        } catch (primaryErr) {
          console.error("[GeminiProvider.ingestFiles] multimodal syllabus failed, retrying text-only:", primaryErr);
          sylRes = await this.runStructured(
            APP_CONFIG.ai.fastModel,
            textOnlyParts,
            syllabusStructureSchema,
            syllabusSchema,
            deadlineMs
          );
        }

        return {
          data: {
            pages: preExtractedPages,
            chapters: sylRes.parsed.chapters.map((ch) => ({
              ...ch,
              title: sanitizeAiText(ch.title),
              summary: sanitizeAiText(ch.summary),
              topics: ch.topics.map((t) => ({
                ...t,
                title: sanitizeAiText(t.title),
                subtopics: t.subtopics.map(sanitizeAiText),
              })),
            })),
          },
          usage: sylRes.usage,
        };
      }

      const jsonSchema = this.toCleanJsonSchema(ingestResponseSchema);
      let res: { parsed: IngestResult; usage: AIUsageMetrics };
      try {
        res = await this.runStructured(
          APP_CONFIG.ai.defaultModel,
          parts,
          ingestResponseSchema,
          jsonSchema,
          deadlineMs
        );
      } catch (primaryErr) {
        console.error("[GeminiProvider.ingestFiles] multimodal vision call failed:", primaryErr);
        if (preExtractedPages.length === 0) throw primaryErr;
        res = await this.runStructured(
          APP_CONFIG.ai.fastModel,
          textOnlyParts,
          ingestResponseSchema,
          jsonSchema,
          deadlineMs
        );
      }

      return {
        data: {
          pages: res.parsed.pages.map((p) => ({
            ...p,
            extractedText: sanitizeAiText(p.extractedText),
          })),
          chapters: res.parsed.chapters.map((ch) => ({
            ...ch,
            title: sanitizeAiText(ch.title),
            summary: sanitizeAiText(ch.summary),
            topics: ch.topics.map((t) => ({
              ...t,
              title: sanitizeAiText(t.title),
              subtopics: t.subtopics.map(sanitizeAiText),
            })),
          })),
        },
        usage: res.usage,
      };
    } catch (err) {
      console.error("[GeminiProvider.ingestFiles] falling back to local parser:", err);
      return this.fallback.ingestFiles(files, options);
    } finally {
      await Promise.allSettled(
        uploadedGeminiFileNames.map((name) => this.client.files.delete({ name }))
      );
    }
  }

  async generateTopicContent(input: {
    topicTitle: string;
    subtopics: string[];
    sourcePages: Array<{ pageNumber: number; text: string }>;
    language: Language;
    classLevel: string;
    userId: string;
  }) {
    try {
      const contextDocs = input.sourcePages
        .map((p) => wrapUntrustedDocumentText(`Page ${p.pageNumber}`, p.text))
        .join("\n\n");
      const prompt = `${buildTopicLearnPrompt(input.topicTitle, input.subtopics, input.language, input.classLevel)}\n\nSource Material:\n${contextDocs || "No raw page text available — provide clearly labeled Extra Help starter explanation."}`;

      const jsonSchema = this.toCleanJsonSchema(topicContentResponseSchema);
      const res = await this.runStructured(
        APP_CONFIG.ai.defaultModel,
        prompt,
        topicContentResponseSchema,
        jsonSchema
      );
      const d = res.parsed;

      return {
        data: {
          ...d,
          whyItMatters: sanitizeAiText(d.whyItMatters),
          groundingNotice: d.groundingNotice ? sanitizeAiText(d.groundingNotice) : undefined,
          sections: d.sections.map((s) => ({
            ...s,
            heading: sanitizeAiText(s.heading),
            explanation: sanitizeAiText(s.explanation),
            analogy: s.analogy ? sanitizeAiText(s.analogy) : undefined,
            steps: s.steps?.map(sanitizeAiText),
          })),
          keyTerms: d.keyTerms.map((k) => ({
            term: sanitizeAiText(k.term),
            definition: sanitizeAiText(k.definition),
          })),
        },
        usage: res.usage,
      };
    } catch {
      return this.fallback.generateTopicContent(input);
    }
  }

  async generateQuestions(input: {
    topicTitle: string;
    sourcePages: Array<{ pageNumber: number; text: string }>;
    language: Language;
    userId: string;
  }): Promise<{ data: GeneratedQuestionPayload[]; usage: AIUsageMetrics }> {
    try {
      const contextDocs = input.sourcePages
        .map((p) => wrapUntrustedDocumentText(`Page ${p.pageNumber}`, p.text))
        .join("\n\n");
      const prompt = `${buildQuestionGenerationPrompt(input.topicTitle, input.language)}\n\nSource Material:\n${contextDocs}`;
      const jsonSchema = this.toCleanJsonSchema(generatedQuestionsSchema);
      const res = await this.runStructured(
        APP_CONFIG.ai.fastModel,
        prompt,
        generatedQuestionsSchema,
        jsonSchema
      );
      return {
        data: res.parsed.questions.map((q) => ({
          ...q,
          prompt: sanitizeAiText(q.prompt),
          explanation: sanitizeAiText(q.explanation),
          modelAnswer: q.modelAnswer ? sanitizeAiText(q.modelAnswer) : undefined,
        })),
        usage: res.usage,
      };
    } catch {
      return this.fallback.generateQuestions(input);
    }
  }

  async gradeWrittenAnswer(input: {
    questionPrompt: string;
    rubricPoints: string[];
    modelAnswer: string;
    maxMarks: number;
    studentAnswerText: string;
    handwrittenImage?: { buffer: Buffer; mimeType: string };
    language: Language;
    userId: string;
  }): Promise<{ data: WrittenGradeResult; usage: AIUsageMetrics }> {
    try {
      const parts: ContentPart[] = [
        {
          type: "text",
          text: `${ANTI_INJECTION_SYSTEM_RULE}
${getLanguageStyleInstruction(input.language)}

Grade this student's exam answer strictly against the rubric out of ${input.maxMarks} marks.
Question: ${input.questionPrompt}
Rubric Points: ${input.rubricPoints.join(" | ")}
Reference Model Answer: ${input.modelAnswer}

Student Typed Answer:
${wrapUntrustedDocumentText("StudentAnswer", input.studentAnswerText || "(No typed text; check attached handwritten image if provided)")}`,
        },
      ];

      if (input.handwrittenImage) {
        parts.push({
          type: "image",
          data: input.handwrittenImage.buffer.toString("base64"),
          mime_type: input.handwrittenImage.mimeType,
        });
      }

      const jsonSchema = this.toCleanJsonSchema(writtenGradeSchema);
      const res = await this.runStructured(
        APP_CONFIG.ai.fastModel,
        parts,
        writtenGradeSchema,
        jsonSchema
      );
      return {
        data: {
          marksAwarded: Math.max(0, Math.min(input.maxMarks, res.parsed.marksAwarded)),
          whatWasGood: sanitizeAiText(res.parsed.whatWasGood),
          whatWasMissing: sanitizeAiText(res.parsed.whatWasMissing),
          modelAnswer: sanitizeAiText(res.parsed.modelAnswer),
        },
        usage: res.usage,
      };
    } catch {
      return this.fallback.gradeWrittenAnswer(input);
    }
  }

  async scoreExplainBack(input: {
    topicTitle: string;
    referenceSummary: string;
    studentExplanation: string;
    language: Language;
    userId: string;
  }): Promise<{ data: ExplainBackResult; usage: AIUsageMetrics }> {
    try {
      const prompt = `${ANTI_INJECTION_SYSTEM_RULE}
${getLanguageStyleInstruction(input.language)}

Score the student's 2-3 line "Explain It Back" answer out of 10 for topic "${input.topicTitle}".
Reference points: ${input.referenceSummary}
${wrapUntrustedDocumentText("StudentExplanation", input.studentExplanation)}`;

      const jsonSchema = this.toCleanJsonSchema(explainBackScoreSchema);
      const res = await this.runStructured(
        APP_CONFIG.ai.fastModel,
        prompt,
        explainBackScoreSchema,
        jsonSchema
      );
      return {
        data: {
          scoreOutOf10: Math.max(0, Math.min(10, Math.round(res.parsed.scoreOutOf10))),
          feedback: sanitizeAiText(res.parsed.feedback),
          missingPoint: sanitizeAiText(res.parsed.missingPoint),
        },
        usage: res.usage,
      };
    } catch {
      return this.fallback.scoreExplainBack(input);
    }
  }

  async answerTopicDoubt(input: {
    topicTitle: string;
    question: string;
    contextText: string;
    language: Language;
    userId: string;
  }) {
    try {
      const prompt = `${ANTI_INJECTION_SYSTEM_RULE}
${getLanguageStyleInstruction(input.language)}

Answer the student's doubt clearly and concisely in 3–5 short sentences for topic "${input.topicTitle}".
Ground your answer in the study notes below. Include one concrete mini-example if helpful and cite source page numbers if visible.

Study Notes Context:
${wrapUntrustedDocumentText("TopicNotes", input.contextText.slice(0, 8000))}

Student Doubt:
${wrapUntrustedDocumentText("StudentDoubt", input.question.slice(0, 600))}`;

      const jsonSchema = this.toCleanJsonSchema(topicDoubtSchema);
      const res = await this.runStructured(
        APP_CONFIG.ai.fastModel,
        prompt,
        topicDoubtSchema,
        jsonSchema
      );
      return {
        data: {
          answer: sanitizeAiText(res.parsed.answer),
          example: res.parsed.example ? sanitizeAiText(res.parsed.example) : undefined,
          sourcePages: res.parsed.sourcePages ?? [],
        },
        usage: res.usage,
      };
    } catch {
      return this.fallback.answerTopicDoubt(input);
    }
  }
}
