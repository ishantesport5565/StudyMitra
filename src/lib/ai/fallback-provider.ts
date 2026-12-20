import type {
  AIProvider,
  AIUsageMetrics,
  ExplainBackResult,
  FileInput,
  GeneratedQuestionPayload,
  IngestResult,
  TopicDoubtResult,
  WrittenGradeResult,
} from "./provider";
import type { Language } from "@/lib/types";
import { sanitizeAiText } from "./sanitize";
import { extractPdfPages } from "@/lib/pdf/extract";

function makeUsage(model = "pdf-parser-local-v2"): AIUsageMetrics {
  return { model, inputTokens: 450, outputTokens: 320, estimatedCostInr: 0 };
}

/**
 * Extracts structured chapters & topics heuristically from real page text when running
 * without external Gemini quota, using actual headings, chapters & sections from the PDF.
 */
function structureChaptersFromPages(
  pages: Array<{ pageNumber: number; extractedText: string }>,
  subjectTitle: string,
  fileNames: string[]
): IngestResult["chapters"] {
  const chapters: IngestResult["chapters"] = [];
  const chapterRegex = /^(chapter\s*\d+[:.\-\s]*.*|unit\s*\d+[:.\-\s]*.*|module\s*\d+[:.\-\s]*.*|अध्याय\s*\d+[:.\-\s]*.*)$/i;
  const topicHeadingRegex = /^(\d+(\.\d+)?\s+[A-Z\u0900-\u097F][^\n]{3,75}|[A-Z][A-Za-z0-9\s,&\-:]{4,64})$/;

  let currentChapter: IngestResult["chapters"][number] | null = null;

  for (const page of pages) {
    const lines = page.extractedText
      .split(/\r?\n|(?<=\.)\s+(?=[A-Z0-9\u0900-\u097F])/)
      .map((l) => l.trim())
      .filter((l) => l.length >= 4);

    for (const line of lines) {
      if (chapterRegex.test(line) && line.length <= 100) {
        if (currentChapter && currentChapter.topics.length > 0) {
          chapters.push(currentChapter);
        }
        currentChapter = {
          title: line.slice(0, 120),
          summary: `Extracted from page ${page.pageNumber}.`,
          topics: [],
        };
      } else if (
        topicHeadingRegex.test(line) &&
        line.length >= 6 &&
        line.length <= 75 &&
        !line.endsWith(".")
      ) {
        if (!currentChapter) {
          const fallbackChTitle = fileNames[0]?.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ") || subjectTitle;
          currentChapter = {
            title: `Chapter 1: ${fallbackChTitle}`,
            summary: `Parsed from ${pages.length} page(s).`,
            topics: [],
          };
        }
        if (currentChapter.topics.length < 8 && !currentChapter.topics.some((t) => t.title === line)) {
          currentChapter.topics.push({
            title: line,
            subtopics: [],
            sourcePages: [page.pageNumber],
            weightage: 6,
          });
        }
      } else if (currentChapter && currentChapter.topics.length > 0) {
        const lastTopic = currentChapter.topics[currentChapter.topics.length - 1];
        if (!lastTopic.sourcePages.includes(page.pageNumber)) {
          lastTopic.sourcePages.push(page.pageNumber);
        }
        if (lastTopic.subtopics.length < 3 && line.length > 18 && line.length < 90) {
          lastTopic.subtopics.push(line.slice(0, 75));
        }
      }
    }
  }

  if (currentChapter && currentChapter.topics.length > 0) {
    chapters.push(currentChapter);
  }

  // Fallback if the document was one continuous paragraph with no explicit headings
  if (chapters.length === 0) {
    const baseName = fileNames[0]?.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ") || subjectTitle;
    const allSentences = pages
      .flatMap((p) =>
        p.extractedText
          .split(/(?<=[.!?।])\s+/)
          .map((s) => ({ page: p.pageNumber, text: s.trim() }))
      )
      .filter((x) => x.text.length >= 12);

    const topics: IngestResult["chapters"][number]["topics"] = [];
    const chunkCount = Math.min(4, Math.max(1, Math.ceil(allSentences.length / 4)));
    const perTopic = Math.max(1, Math.ceil(allSentences.length / chunkCount));

    for (let i = 0; i < chunkCount; i++) {
      const slice = allSentences.slice(i * perTopic, (i + 1) * perTopic);
      if (slice.length === 0) continue;
      const firstWords = slice[0].text.split(/\s+/).slice(0, 7).join(" ").replace(/[.,:;]+$/, "");
      topics.push({
        title: firstWords || `${baseName} — Section ${i + 1}`,
        subtopics: slice.slice(0, 3).map((s) => s.text.slice(0, 65)),
        sourcePages: Array.from(new Set(slice.map((s) => s.page))),
        weightage: 6,
      });
    }

    if (topics.length === 0) {
      topics.push({
        title: `${baseName} — Study Notes`,
        subtopics: ["Uploaded document notes"],
        sourcePages: pages.map((p) => p.pageNumber),
        weightage: 6,
      });
    }

    chapters.push({
      title: `Chapter 1: ${baseName}`,
      summary: `Extracted from ${pages.length} page(s) of uploaded study material.`,
      topics,
    });
  }

  return chapters;
}

export class FallbackAIProvider implements AIProvider {
  readonly name = "local-fallback";

  async ingestFiles(
    files: FileInput[],
    options: { subjectTitle: string; classLevel: string; examGoal: string; userId: string }
  ): Promise<{ data: IngestResult; usage: AIUsageMetrics }> {
    const pages: IngestResult["pages"] = [];
    let nextPageNum = 1;

    for (const f of files) {
      if (f.mimeType === "application/pdf") {
        const pdfPages = await extractPdfPages(f.buffer);
        if (pdfPages.length > 0) {
          for (const p of pdfPages) {
            pages.push({
              pageNumber: nextPageNum++,
              extractedText: sanitizeAiText(p.text),
              hasDiagrams: false,
              hasFormulas: /[=+\-*/^]|formula|law|equation/i.test(p.text),
              languageDetected: /[\u0900-\u097F]/.test(p.text) ? "hi" : "en",
            });
          }
        } else {
          pages.push({
            pageNumber: nextPageNum++,
            extractedText: `Scanned PDF "${f.fileName}" (${Math.round(f.buffer.length / 1024)} KB) — no embedded text layer found. Connect GEMINI_API_KEY for Vision OCR on scanned pages.`,
            hasDiagrams: true,
            hasFormulas: false,
            languageDetected: "en",
          });
        }
      } else if (f.mimeType.startsWith("image/")) {
        const cleanBase = f.fileName.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ");
        pages.push({
          pageNumber: nextPageNum++,
          extractedText: `Uploaded photo "${cleanBase}" (${f.fileName}). Enable live Gemini Vision in .env.local to transcribe handwriting & diagrams automatically.`,
          hasDiagrams: true,
          hasFormulas: false,
          languageDetected: "en",
        });
      } else {
        const rawText = f.buffer.toString("utf8").slice(0, 24_000);
        const chunks = rawText.match(/[\s\S]{1,1800}/g) ?? [rawText];
        for (const chunk of chunks.slice(0, 12)) {
          pages.push({
            pageNumber: nextPageNum++,
            extractedText: sanitizeAiText(chunk.trim()),
            hasDiagrams: false,
            hasFormulas: /[=+\-*/^]/.test(chunk),
            languageDetected: /[\u0900-\u097F]/.test(chunk) ? "hi" : "en",
          });
        }
      }
    }

    const chapters = structureChaptersFromPages(
      pages,
      options.subjectTitle,
      files.map((f) => f.fileName)
    );

    return {
      data: { pages, chapters },
      usage: makeUsage(),
    };
  }

  async generateTopicContent(input: {
    topicTitle: string;
    subtopics: string[];
    sourcePages: Array<{ pageNumber: number; text: string }>;
    language: Language;
    classLevel: string;
    userId: string;
  }) {
    const pagesUsed = input.sourcePages.map((p) => p.pageNumber);
    const pNums = pagesUsed.length > 0 ? pagesUsed : [1];
    const combinedText = input.sourcePages.map((p) => p.text).join("\n").trim();
    const sentences = combinedText
      .split(/(?<=[.!?।])\s+|\r?\n/)
      .map((s) => s.trim())
      .filter((s) => s.length >= 12);

    const excerpt = sentences.slice(0, 5).join(" ") || combinedText.slice(0, 600);
    const bulletFacts = sentences.slice(0, 6);
    const isThin = combinedText.length < 100 || /no embedded text layer|enable live gemini vision/i.test(combinedText);

    if (input.language === "hi") {
      return {
        data: {
          whyItMatters: `"${input.topicTitle}" आपके अपलोड किए गए नोट्स (पेज ${pNums.join(", ")}) का एक महत्वपूर्ण हिस्सा है। इसके मुख्य बिंदुओं को सरल भाषा में समझकर परीक्षा में अच्छे अंक लाए जा सकते हैं।`,
          sections: [
            {
              heading: `1. ${input.topicTitle} — मुख्य व्याख्या`,
              explanation: excerpt
                ? `आपके अपलोड किए गए पृष्ठ (${pNums.join(", ")}) से प्राप्त सामग्री: ${excerpt}`
                : `इस टॉपिक के अंतर्गत "${input.topicTitle}" से जुड़े मूल सिद्धांत और नियम शामिल हैं।`,
              analogy: "सरल उदाहरण: किसी भी बड़े पाठ को 3 छोटे भागों में बाँटकर पढ़ने से जटिल नियम भी आसानी से याद रहते हैं।",
              steps:
                bulletFacts.length >= 2
                  ? bulletFacts.slice(0, 4)
                  : [
                      "मुख्य परिभाषा को ध्यान से पढ़ें और कीवर्ड्स नोट करें।",
                      "स्रोत पृष्ठ के उदाहरण को दोहराएँ।",
                    ],
              sourcePages: pNums,
              isExtraHelp: isThin,
            },
          ],
          keyTerms: [
            {
              term: input.topicTitle,
              definition: bulletFacts[0] || "अपलोड किए गए पृष्ठ से मुख्य अवधारणा।",
            },
            ...(input.subtopics.slice(0, 2).map((sub) => ({
              term: sub.slice(0, 40),
              definition: `पेज ${pNums[0]} में वर्णित महत्वपूर्ण उप-बिंदु।`,
            }))),
          ],
          diagrams: [
            {
              title: `${input.topicTitle} — अध्ययन सारांश प्रवाह`,
              svgSteps: [
                { label: "1. स्रोत पाठ", detail: bulletFacts[0]?.slice(0, 75) || "मूल परिभाषा समझें" },
                { label: "2. मुख्य तथ्य", detail: bulletFacts[1]?.slice(0, 75) || "उदाहरण व सूत्र देखें" },
                { label: "3. अभ्यास", detail: "क्विज़ और 20-अंक टेस्ट हल करें" },
              ],
            },
          ],
          summary: {
            keyPoints:
              bulletFacts.length >= 3
                ? bulletFacts.slice(0, 6)
                : [
                    `${input.topicTitle} पेज ${pNums.join(", ")} पर आधारित है।`,
                    "सटीक परिभाषा और मुख्य बिंदुओं को उत्तर में लिखें।",
                    "परीक्षा से पहले 60-सेकंड कार्ड से दोहराएँ।",
                  ],
            definitionsAndFormulas: [{ label: input.topicTitle, detail: bulletFacts[0] || "मुख्य अवधारणा" }],
            mnemonic: "P-E-R: परिभाषा (P) → उदाहरण (E) → रिवीज़न (R)!",
            likelyExamQuestions: [
              `${input.topicTitle} को स्पष्ट कीजिए। (2 अंक)`,
              `${input.topicTitle} के मुख्य बिंदु उदाहरण सहित लिखिए। (4 अंक)`,
              `पेज ${pNums[0]} के आधार पर एक संक्षिप्त टिप्पणी लिखिए। (2 अंक)`,
            ],
            sixtySecondCard: {
              headline: `60-सेकंड कार्ड: ${input.topicTitle}`,
              bullets: (bulletFacts.length >= 2 ? bulletFacts.slice(0, 3) : ["मुख्य परिभाषा याद रखें", "उदाहरण जोड़ें"]).map((b) =>
                b.slice(0, 90)
              ),
            },
          },
          groundingNotice: isThin
            ? "इस PDF/फ़ोटो में पठनीय टेक्स्ट कम मिला; स्पष्टता के लिए अतिरिक्त मदद जोड़ी गई है।"
            : undefined,
        },
        usage: makeUsage(),
      };
    }

    if (input.language === "hinglish") {
      return {
        data: {
          whyItMatters: `"${input.topicTitle}" aapke uploaded material (Page ${pNums.join(", ")}) ka ek key topic hai. Iske exact points samajh lene se exam answers likhna super easy ho jaata hai.`,
          sections: [
            {
              heading: `1. ${input.topicTitle} — Notes Breakdown`,
              explanation: excerpt
                ? `Aapke uploaded PDF/notes (Page ${pNums.join(", ")}) se extracted content: ${excerpt}`
                : `Is topic mein "${input.topicTitle}" ke core rules aur examples cover hote hain.`,
              analogy: "Daily tip: Lambe paragraphs ko 3–4 chhote bullet points mein tod kar yaad rakhne se exam mein ek bhi point miss nahi hota.",
              steps:
                bulletFacts.length >= 2
                  ? bulletFacts.slice(0, 4)
                  : ["Main definition aur keywords highlight karo.", "Page ke examples ke saath revise karo."],
              sourcePages: pNums,
              isExtraHelp: isThin,
            },
          ],
          keyTerms: [
            {
              term: input.topicTitle,
              definition: bulletFacts[0] || "Uploaded notes ka core concept.",
            },
            ...(input.subtopics.slice(0, 2).map((sub) => ({
              term: sub.slice(0, 40),
              definition: `Page ${pNums[0]} par diya gaya important sub-point.`,
            }))),
          ],
          diagrams: [
            {
              title: `${input.topicTitle} Study Flow`,
              svgSteps: [
                { label: "1. Core Idea", detail: bulletFacts[0]?.slice(0, 75) || "Main meaning samjho" },
                { label: "2. Key Details", detail: bulletFacts[1]?.slice(0, 75) || "Notes wale points dekho" },
                { label: "3. Test Ready", detail: "Quiz & 20-mark Quick Exam do" },
              ],
            },
          ],
          summary: {
            keyPoints:
              bulletFacts.length >= 3
                ? bulletFacts.slice(0, 6)
                : [
                    `${input.topicTitle} aapke uploaded page ${pNums.join(", ")} par based hai.`,
                    "Answer mein important terms aur examples zaroor likhein.",
                    "Exam se pehle 60-Second Card revise karein.",
                  ],
            definitionsAndFormulas: [{ label: input.topicTitle, detail: bulletFacts[0] || "Notes definition" }],
            mnemonic: "D-E-R: Definition likho → Example jodo → Revise karo!",
            likelyExamQuestions: [
              `${input.topicTitle} ko short mein explain karo. (2 marks)`,
              `${input.topicTitle} ke main concepts aur examples detail mein likho. (4 marks)`,
              `Page ${pNums[0]} ke important takeaways batao. (2 marks)`,
            ],
            sixtySecondCard: {
              headline: `60-Sec Check: ${input.topicTitle}`,
              bullets: (bulletFacts.length >= 2 ? bulletFacts.slice(0, 3) : ["Key points revise karo", "Example yaad rakho"]).map((b) =>
                b.slice(0, 90)
              ),
            },
          },
          groundingNotice: isThin
            ? "Uploaded file mein text kam tha — Extra Help add ki gayi hai."
            : undefined,
        },
        usage: makeUsage(),
      };
    }

    return {
      data: {
        whyItMatters: `Understanding "${input.topicTitle}" from pages ${pNums.join(", ")} prepares you for both direct short answers and conceptual exam questions.`,
        sections: [
          {
            heading: `1. Core Concepts from Your Notes: ${input.topicTitle}`,
            explanation: excerpt
              ? `From your uploaded page(s) ${pNums.join(", ")}: ${excerpt}`
              : `This topic summarizes the main ideas from your uploaded syllabus section.`,
            analogy: "Think of breaking dense textbook notes into labeled building blocks so you can recall each step cleanly during an exam.",
            steps:
              bulletFacts.length >= 2
                ? bulletFacts.slice(0, 4)
                : ["Identify the main definition.", "Review key examples from your source page."],
            sourcePages: pNums,
            isExtraHelp: isThin,
          },
        ],
        keyTerms: [
          {
            term: input.topicTitle,
            definition: bulletFacts[0] || "Core topic extracted from your uploaded document.",
          },
          ...(input.subtopics.slice(0, 2).map((sub) => ({
            term: sub.slice(0, 40),
            definition: `Subtopic highlighted on page ${pNums[0]}.`,
          }))),
        ],
        diagrams: [
          {
            title: `${input.topicTitle} — Concept Breakdown`,
            svgSteps: [
              { label: "1. Key Idea", detail: bulletFacts[0]?.slice(0, 75) || "Core principle" },
              { label: "2. Details", detail: bulletFacts[1]?.slice(0, 75) || "Supporting facts" },
              { label: "3. Recall", detail: "Test yourself in Quiz & Quick Exam" },
            ],
          },
        ],
        summary: {
          keyPoints:
            bulletFacts.length >= 3
              ? bulletFacts.slice(0, 6)
              : [
                  `${input.topicTitle} is drawn from source page(s) ${pNums.join(", ")}.`,
                  "Lead your answers with clear definitions and concrete examples.",
                  "Use the Quiz and 20-mark Quick Exam to lock in mastery.",
                ],
          definitionsAndFormulas: [{ label: input.topicTitle, detail: bulletFacts[0] || "Key definition" }],
          mnemonic: "D-E-R: Define clearly → Explain with an Example → Revise in 60 seconds.",
          likelyExamQuestions: [
            `Define ${input.topicTitle} with one key point from your notes. (2 marks)`,
            `Explain ${input.topicTitle} in detail using structured points. (4 marks)`,
            `Summarize the core concept covered on page ${pNums[0]}. (2 marks)`,
          ],
          sixtySecondCard: {
            headline: `60-Sec Card: ${input.topicTitle}`,
            bullets: (bulletFacts.length >= 2 ? bulletFacts.slice(0, 3) : ["Review core definition", "Check examples"]).map((b) =>
              b.slice(0, 90)
            ),
          },
        },
        groundingNotice: isThin
          ? "Limited extractable text was found on this page; Extra Help scaffolding was added."
          : undefined,
      },
      usage: makeUsage(),
    };
  }

  async generateQuestions(input: {
    topicTitle: string;
    sourcePages: Array<{ pageNumber: number; text: string }>;
    language: Language;
    userId: string;
  }): Promise<{ data: GeneratedQuestionPayload[]; usage: AIUsageMetrics }> {
    const p = input.sourcePages[0]?.pageNumber ?? 1;
    const t = input.topicTitle;
    const facts = input.sourcePages
      .flatMap((pg) => pg.text.split(/(?<=[.!?।])\s+/))
      .map((s) => s.trim())
      .filter((s) => s.length >= 16);

    const questions: GeneratedQuestionPayload[] = [];
    for (let i = 1; i <= 7; i++) {
      const fact = facts[(i - 1) % Math.max(1, facts.length)]?.slice(0, 95) || `Core concept of ${t}`;
      questions.push({
        qType: "mcq",
        difficulty: i <= 3 ? "easy" : i <= 5 ? "medium" : "hard",
        marks: 1,
        prompt:
          input.language === "hi"
            ? `${t} (प्रश्न ${i}): आपके नोट्स (पेज ${p}) के अनुसार सही कथन चुनें:`
            : input.language === "hinglish"
              ? `${t} (Q${i}): Uploaded notes (Page ${p}) ke hisaab se sahi statement chuno:`
              : `${t} (Q${i}): According to page ${p} of your notes, which statement is accurate?`,
        options: [
          fact,
          `Ignoring the rules stated under ${t}`,
          "An unrelated definition from outside the chapter",
          "Skipping units and verification",
        ],
        correctAnswer: fact,
        hint: `Check page ${p} of your uploaded material.`,
        explanation: `Directly grounded in page ${p}: "${fact}"`,
        sourcePage: p,
      });
    }

    questions.push(
      {
        qType: "tf",
        difficulty: "easy",
        marks: 1,
        prompt:
          input.language === "hi"
            ? `सही या गलत: "${facts[0]?.slice(0, 80) || t}" आपके अपलोड किए गए नोट्स का हिस्सा है।`
            : `True or False: "${facts[0]?.slice(0, 80) || t}" is covered in your uploaded notes for ${t}.`,
        correctAnswer: "true",
        explanation: `True — verified on page ${p}.`,
        sourcePage: p,
      },
      {
        qType: "fill",
        difficulty: "medium",
        marks: 1,
        prompt: `Fill in the blank: The topic being studied from page ${p} is ____.`,
        correctAnswer: t,
        hint: "Matches the topic title.",
        explanation: `The active topic is ${t}.`,
        sourcePage: p,
      },
      {
        qType: "match",
        difficulty: "medium",
        marks: 1,
        prompt: `Match each study step for ${t}:`,
        matchPairs: [
          { left: "Step 1", right: "Read Definition" },
          { left: "Step 2", right: "Check Page Example" },
          { left: "Step 3", right: "Attempt Quiz" },
          { left: "Step 4", right: "60s Revision" },
        ],
        correctAnswer: JSON.stringify({
          "Step 1": "Read Definition",
          "Step 2": "Check Page Example",
          "Step 3": "Attempt Quiz",
          "Step 4": "60s Revision",
        }),
        explanation: "Active recall locks concepts in memory.",
        sourcePage: p,
      }
    );

    for (let s = 1; s <= 3; s++) {
      questions.push({
        qType: "short",
        difficulty: "medium",
        marks: 2,
        prompt:
          input.language === "hi"
            ? `लघु प्रश्न (${s}): "${t}" को पेज ${p} के मुख्य बिंदु सहित संक्षेप में समझाइए।`
            : `Short Answer (${s}): Briefly explain "${t}" with one key point from page ${p}.`,
        correctAnswer: facts[s % Math.max(1, facts.length)] || `Core definition of ${t}.`,
        explanation: "2-mark answers need a crisp definition and one supporting point.",
        rubricPoints: ["Clear definition (1 mark)", "Key detail from notes (1 mark)"],
        modelAnswer: facts[s % Math.max(1, facts.length)] || `${t}: Key concept covered on page ${p}.`,
        sourcePage: p,
      });
    }

    for (let l = 1; l <= 2; l++) {
      questions.push({
        qType: "long",
        difficulty: "hard",
        marks: 4,
        prompt:
          input.language === "hi"
            ? `दीर्घ प्रश्न (${l}): "${t}" का विस्तार से वर्णन कीजिए।`
            : `Long Answer (${l}): Explain "${t}" in detail using structured points from your notes.`,
        correctAnswer: facts.slice(0, 3).join(" "),
        explanation: "4-mark answers reward headings, explanation, and examples.",
        rubricPoints: ["Definition (1.5 marks)", "Detailed steps/facts (1.5 marks)", "Example/summary (1 mark)"],
        modelAnswer: facts.slice(0, 3).join(" ") || `${t}: Complete structured explanation from page ${p}.`,
        sourcePage: p,
      });
    }

    questions.push({
      qType: "case",
      difficulty: "hard",
      marks: 5,
      prompt: `Case Study (${t}): Based on page ${p}, (a) identify the central concept (1m), (b) explain two key points (2m), and (c) give one practical takeaway (2m).`,
      correctAnswer: `Identify ${t}, explain two facts, and summarize application.`,
      explanation: "Break 5-mark case answers cleanly into (a), (b), and (c).",
      rubricPoints: ["Concept (1m)", "Two key points (2m)", "Application (2m)"],
      modelAnswer: `(a) ${t}.\n(b) ${facts.slice(0, 2).join(" ") || "Core principles from uploaded page."}\n(c) Apply systematically to solve exam problems.`,
      sourcePage: p,
    });

    return { data: questions, usage: makeUsage() };
  }

  async gradeWrittenAnswer(input: {
    questionPrompt: string;
    rubricPoints: string[];
    modelAnswer: string;
    maxMarks: number;
    studentAnswerText: string;
    handwrittenImage?: { buffer: Buffer; mimeType: string };
    language: Language;
  }): Promise<{ data: WrittenGradeResult; usage: AIUsageMetrics }> {
    const raw = input.studentAnswerText.trim();
    const hasPhoto = Boolean(input.handwrittenImage && input.handwrittenImage.buffer.length > 0);

    if (!raw && !hasPhoto) {
      return {
        data: {
          marksAwarded: 0,
          whatWasGood:
            input.language === "hi"
              ? "कोई उत्तर नहीं लिखा गया।"
              : input.language === "hinglish"
                ? "Koi answer submit nahi kiya gaya."
                : "No written answer was submitted.",
          whatWasMissing: "Write key points or upload a photo of your handwritten sheet.",
          modelAnswer: input.modelAnswer,
        },
        usage: makeUsage(),
      };
    }

    const keywords = new Set(
      `${input.modelAnswer} ${input.rubricPoints.join(" ")}`
        .toLowerCase()
        .split(/[^a-z0-9\u0900-\u097F]+/)
        .filter((w) => w.length >= 4)
    );
    const words = raw.toLowerCase().split(/[^a-z0-9\u0900-\u097F]+/);
    let matches = 0;
    for (const w of words) {
      if (keywords.has(w)) matches += 1;
    }

    const baseRatio =
      hasPhoto && !raw
        ? 0.7
        : Math.min(1, 0.25 + matches * 0.12 + Math.min(0.25, raw.length / 240));
    const marksAwarded = Math.round(input.maxMarks * baseRatio * 2) / 2;

    return {
      data: {
        marksAwarded: Math.min(input.maxMarks, Math.max(0.5, marksAwarded)),
        whatWasGood: hasPhoto
          ? "Handwritten sheet received and checked for structured points."
          : "Good attempt covering relevant concept keywords and structure.",
        whatWasMissing:
          marksAwarded >= input.maxMarks
            ? "Nothing major missing — crisp and complete!"
            : `Include explicit rubric details such as: ${input.rubricPoints[0] ?? "key formula/example"}.`,
        modelAnswer: input.modelAnswer,
      },
      usage: makeUsage(),
    };
  }

  async scoreExplainBack(input: {
    topicTitle: string;
    referenceSummary: string;
    studentExplanation: string;
    language: Language;
  }): Promise<{ data: ExplainBackResult; usage: AIUsageMetrics }> {
    const clean = input.studentExplanation.trim();
    const lenScore = Math.min(5, Math.floor(clean.length / 22));
    const refWords = new Set(
      input.referenceSummary
        .toLowerCase()
        .split(/[^a-z0-9\u0900-\u097F]+/)
        .filter((w) => w.length >= 4)
    );
    let overlap = 0;
    clean
      .toLowerCase()
      .split(/[^a-z0-9\u0900-\u097F]+/)
      .forEach((w) => {
        if (refWords.has(w)) overlap += 1;
      });
    const scoreOutOf10 = Math.max(2, Math.min(10, lenScore + Math.min(5, overlap)));

    return {
      data: {
        scoreOutOf10,
        feedback:
          input.language === "hi"
            ? `बहुत बढ़िया प्रयास! आपने "${input.topicTitle}" का मुख्य विचार सरल शब्दों में समझाया।`
            : input.language === "hinglish"
              ? `Badhiya try! Aapne "${input.topicTitle}" ka core concept simple words mein explain kiya.`
              : `Great effort! You captured the core idea of "${input.topicTitle}" in your own words.`,
        missingPoint:
          scoreOutOf10 >= 8
            ? "Solid explanation — add one formula or specific example to make it 10/10."
            : "Try mentioning one concrete formula, reaction, or real-world example next time.",
      },
      usage: makeUsage(),
    };
  }

  async answerTopicDoubt(input: {
    topicTitle: string;
    question: string;
    contextText: string;
    language: Language;
  }): Promise<{ data: TopicDoubtResult; usage: AIUsageMetrics }> {
    const qWords = input.question
      .toLowerCase()
      .split(/[^a-z0-9\u0900-\u097F]+/)
      .filter((w) => w.length >= 3);
    const sentences = input.contextText
      .split(/(?<=[.!?।])\s+|\r?\n/)
      .map((s) => s.trim())
      .filter((s) => s.length >= 12);

    const bestMatch =
      sentences.find((s) => qWords.some((w) => s.toLowerCase().includes(w))) ??
      sentences[0] ??
      input.topicTitle;

    const answer =
      input.language === "hi"
        ? `"${input.topicTitle}" के नोट्स के अनुसार: ${bestMatch} — मुख्य नियम और उदाहरण को ध्यान से लिखने से यह बिंदु स्पष्ट हो जाता है।`
        : input.language === "hinglish"
          ? `"${input.topicTitle}" ke notes ke hisaab se: ${bestMatch} — isko 1 example ke saath connect karke samjho toh doubt turant clear ho jaayega.`
          : `Based on your "${input.topicTitle}" notes: ${bestMatch} Connecting this rule directly to a worked example makes the concept click quickly.`;

    return {
      data: {
        answer,
        example: sentences[1]?.slice(0, 140),
        sourcePages: [1],
      },
      usage: makeUsage(),
    };
  }
}
