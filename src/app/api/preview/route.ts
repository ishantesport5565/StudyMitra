import { NextResponse } from "next/server";
import { getAIProvider } from "@/lib/ai/provider";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { validateUploadedFile } from "@/lib/security/upload-validator";
import type { Language } from "@/lib/types";

export const maxDuration = 60;

const SAMPLE_SOURCE_PAGES = [
  {
    pageNumber: 1,
    text:
      "Ohm's Law & Resistance (Class 10 Science): At constant temperature, current (I) flowing through a metallic conductor is directly proportional to potential difference (V) across its ends: V = I * R. Resistance R = V / I is measured in Ohms (Omega). Factors affecting resistance: length L (R proportional to L), cross-sectional area A (R proportional to 1/A), and nature of material (resistivity rho). In series, R_eq = R1 + R2. In parallel, 1/R_eq = 1/R1 + 1/R2.",
  },
];

type PreviewPayload = {
  mode: "file" | "sample";
  language: Language;
  subjectTitle: string;
  topicTitle: string;
  pagesScanned: number;
  chapters: Array<{ title: string; topics: Array<{ title: string; sourcePages: number[] }> }>;
  summary: {
    keyPoints: string[];
    mnemonic: string;
    sixtySecondCard: { headline: string; bullets: string[] };
  };
  sections: Array<{
    heading: string;
    explanation: string;
    analogy?: string;
    sourcePages: number[];
  }>;
  keyTerms: Array<{ term: string; definition: string }>;
  sampleQuestions: Array<{
    prompt: string;
    options: string[];
    correctAnswer: string;
    explanation: string;
  }>;
};

const samplePreviewCache = new Map<Language, PreviewPayload>();

function parseLang(value: unknown): Language {
  return value === "hi" || value === "hinglish" || value === "en" ? value : "en";
}

export async function POST(req: Request) {
  const forwarded = req.headers.get("x-forwarded-for") ?? "local";
  const ip = forwarded.split(",")[0]?.trim() || "local";
  const rate = checkRateLimit(`preview:${ip}`, 15, 60_000);
  if (!rate.ok) {
    return NextResponse.json(
      { error: `Too many preview attempts. Try again in ${rate.retryAfterSec}s.` },
      { status: 429 }
    );
  }

  try {
    const contentType = req.headers.get("content-type") || "";
    let lang: Language = "en";
    let uploadedFile: File | null = null;

    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      lang = parseLang(formData.get("language"));
      const maybeFile = formData.get("file");
      if (maybeFile instanceof File && maybeFile.size > 0) {
        uploadedFile = maybeFile;
      }
    } else {
      const body = (await req.json().catch(() => ({}))) as { language?: string };
      lang = parseLang(body.language);
    }

    const ai = getAIProvider();

    if (!uploadedFile) {
      const cachedSample = samplePreviewCache.get(lang);
      if (cachedSample) {
        return NextResponse.json({ preview: cachedSample, cached: true });
      }

      const topicTitle =
        lang === "hi"
          ? "ओम का नियम और प्रतिरोध (Ohm's Law & Resistance)"
          : lang === "hinglish"
            ? "Ohm's Law aur Resistance (Current Electricity)"
            : "Ohm's Law & Electrical Resistance";

      const [{ data: content }, { data: questions }] = await Promise.all([
        ai.generateTopicContent({
          topicTitle,
          subtopics: ["V = I * R Formula", "Factors Affecting Resistance", "Series vs Parallel"],
          sourcePages: SAMPLE_SOURCE_PAGES,
          language: lang,
          classLevel: "Class 10",
          userId: "guest-preview",
        }),
        ai.generateQuestions({
          topicTitle,
          sourcePages: SAMPLE_SOURCE_PAGES,
          language: lang,
          userId: "guest-preview",
        }),
      ]);

      const preview: PreviewPayload = {
        mode: "sample",
        language: lang,
        subjectTitle: "Class 10 Science — Sample Chapter",
        topicTitle,
        pagesScanned: 1,
        chapters: [
          {
            title: "Chapter 12: Electricity",
            topics: [
              { title: topicTitle, sourcePages: [1] },
              { title: "Heating Effect of Current (Joule's Law)", sourcePages: [1] },
            ],
          },
        ],
        summary: {
          keyPoints: content.summary.keyPoints.slice(0, 5),
          mnemonic: content.summary.mnemonic,
          sixtySecondCard: content.summary.sixtySecondCard,
        },
        sections: content.sections.slice(0, 2).map((s) => ({
          heading: s.heading,
          explanation: s.explanation,
          analogy: s.analogy,
          sourcePages: s.sourcePages,
        })),
        keyTerms: content.keyTerms.slice(0, 4),
        sampleQuestions: questions
          .filter((q) => q.qType === "mcq" && (q.options?.length ?? 0) >= 2)
          .slice(0, 2)
          .map((q) => ({
            prompt: q.prompt,
            options: q.options ?? [],
            correctAnswer: q.correctAnswer,
            explanation: q.explanation,
          })),
      };

      samplePreviewCache.set(lang, preview);
      return NextResponse.json({ preview, cached: false });
    }

    const buffer = Buffer.from(await uploadedFile.arrayBuffer());
    const validation = validateUploadedFile(uploadedFile.name, uploadedFile.type, buffer, {
      maxPdfMb: 10,
      maxImageMb: 5,
    });
    if (!validation.ok) {
      return NextResponse.json({ error: validation.error ?? "Invalid file" }, { status: 400 });
    }

    const { data: ingested } = await ai.ingestFiles(
      [
        {
          fileName: validation.sanitizedName || uploadedFile.name,
          mimeType: uploadedFile.type || "application/octet-stream",
          buffer,
        },
      ],
      {
        subjectTitle: uploadedFile.name.replace(/\.[^.]+$/, ""),
        classLevel: "Class 10 / College",
        examGoal: "Quick Study Preview",
        userId: "guest-preview",
      }
    );

    const firstChapter = ingested.chapters[0];
    const firstTopic = firstChapter?.topics[0];
    const topicTitle = firstTopic?.title || firstChapter?.title || uploadedFile.name;
    const sourceSet = new Set(firstTopic?.sourcePages ?? []);
    const matchedPages = ingested.pages
      .filter((p) => sourceSet.size === 0 || sourceSet.has(p.pageNumber))
      .slice(0, 4)
      .map((p) => ({ pageNumber: p.pageNumber, text: p.extractedText }));

    const [{ data: content }, { data: questions }] = await Promise.all([
      ai.generateTopicContent({
        topicTitle,
        subtopics: firstTopic?.subtopics ?? [],
        sourcePages: matchedPages,
        language: lang,
        classLevel: "Class 10 / College",
        userId: "guest-preview",
      }),
      ai.generateQuestions({
        topicTitle,
        sourcePages: matchedPages,
        language: lang,
        userId: "guest-preview",
      }),
    ]);

    const preview: PreviewPayload = {
      mode: "file",
      language: lang,
      subjectTitle: uploadedFile.name.replace(/\.[^.]+$/, ""),
      topicTitle,
      pagesScanned: ingested.pages.length || 1,
      chapters: ingested.chapters.slice(0, 3).map((ch) => ({
        title: ch.title,
        topics: ch.topics.slice(0, 4).map((t) => ({
          title: t.title,
          sourcePages: t.sourcePages,
        })),
      })),
      summary: {
        keyPoints: content.summary.keyPoints.slice(0, 5),
        mnemonic: content.summary.mnemonic,
        sixtySecondCard: content.summary.sixtySecondCard,
      },
      sections: content.sections.slice(0, 2).map((s) => ({
        heading: s.heading,
        explanation: s.explanation,
        analogy: s.analogy,
        sourcePages: s.sourcePages,
      })),
      keyTerms: content.keyTerms.slice(0, 4),
      sampleQuestions: questions
        .filter((q) => q.qType === "mcq" && (q.options?.length ?? 0) >= 2)
        .slice(0, 2)
        .map((q) => ({
          prompt: q.prompt,
          options: q.options ?? [],
          correctAnswer: q.correctAnswer,
          explanation: q.explanation,
        })),
    };

    return NextResponse.json({ preview, cached: false });
  } catch (err) {
    console.error("Zero-signup preview error:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Could not analyze this file in preview mode. Try a clearer PDF or sample page.",
      },
      { status: 500 }
    );
  }
}
