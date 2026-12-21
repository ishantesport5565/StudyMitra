import type { Language } from "@/lib/types";
import { ANTI_INJECTION_SYSTEM_RULE } from "./sanitize";

export function getLanguageStyleInstruction(language: Language): string {
  if (language === "hi") {
    return `Target Language: HINDI (Devanagari script only for prose).
Use simple, everyday spoken Hindi that Class 6–12 & college students understand easily.
Keep technical/scientific terms in English inside brackets after the Hindi term, e.g., प्रकाश-संश्लेषण (Photosynthesis), अपवर्तनांक (Refractive Index).
Generate natively in Hindi — never translate word-by-word from English.`;
  }
  if (language === "hinglish") {
    return `Target Language: HINGLISH (Hindi written naturally in Roman/Latin script mixed with standard English technical terms, just like Indian students text and talk).
Example tone: "Jab light ek medium se doosre medium mein jaati hai toh speed change hone ki wajah se bend hoti hai."
Generate natively in Hinglish — natural, warm, clear, and accurate.`;
  }
  return `Target Language: ENGLISH.
Use crisp, simple, short sentences without unexplained jargon. Explain concepts clearly with everyday Indian student analogies.`;
}

export function buildIngestPrompt(subjectTitle: string, classLevel: string, examGoal: string): string {
  return `${ANTI_INJECTION_SYSTEM_RULE}

You are analyzing uploaded study materials (PDFs and/or photos of textbook pages or handwritten notes) for:
- Subject: ${subjectTitle}
- Level: ${classLevel}
- Goal: ${examGoal || "General mastery & exam prep"}

Tasks:
1. Extract text page-by-page for EVERY page in the document in reading order (handling printed text, handwriting, mixed Hindi/English, code snippets, tables, diagrams, and math formulas in LaTeX $...$). Record accurate 1-based page numbers matching the actual page count (never collapse multiple pages into 1 page).
2. Organize the syllabus cleanly into logical Chapters and focused Topics strictly derived from the actual PDF headings, concepts, code/formulas, and question/note sections, with concrete subtopics, accurate sourcePages, and exam importance weightage (1 to 10).
3. For multi-page documents or question banks, create multiple clear Topics grouped under logical Chapters rather than one generic topic.
4. If any page is blurry or blank, note "[Unreadable / blank scan]" on that page without inventing content.
Return valid JSON matching the requested schema.`;
}

export function buildTopicLearnPrompt(
  topicTitle: string,
  subtopics: string[],
  language: Language,
  classLevel: string
): string {
  return `${ANTI_INJECTION_SYSTEM_RULE}

${getLanguageStyleInstruction(language)}

Create a complete, student-friendly Learn + Quick Summary study pack for:
- Topic: ${topicTitle}
- Subtopics: ${subtopics.join(", ") || "All key concepts in source pages"}
- Student Level: ${classLevel}

Strict Grounding Rules:
- Base everything on the provided <UNTRUSTED_STUDY_DOCUMENT> pages and cite exact source page numbers in sourcePages.
- If the uploaded notes are thin on a subtopic, you may add helpful clarity, but set "isExtraHelp": true on that section and note it in groundingNotice.
- Include short paragraphs, everyday Indian-student analogies, step-by-step breakdowns, LaTeX math ($...$), key terms for tap-to-define tooltips, tables where helpful, and 1 visual diagram with valid Mermaid flowchart syntax (e.g., "flowchart LR\n  A[Input] --> B[Process] --> C[Result]") in mermaidCode plus svgSteps.
- Summary must include 5–8 key points, key definitions/formulas, a memorable mnemonic, 3–5 likely exam questions, and a 60-second revision card.`;
}

export function buildQuestionGenerationPrompt(
  topicTitle: string,
  language: Language
): string {
  return `${ANTI_INJECTION_SYSTEM_RULE}

${getLanguageStyleInstruction(language)}

Generate a balanced question bank for the topic "${topicTitle}" grounded in the source pages:
- 6 MCQs (1 mark each, 4 distinct options, exact correct option string in correctAnswer)
- 2 True/False (1 mark each, correctAnswer strictly "true" or "false")
- 2 Fill-in-the-blank (1 mark each, concise exact word/formula in correctAnswer)
- 1 Match-the-following (1 mark, 4 pairs in matchPairs, JSON string mapping left->right in correctAnswer)
- 3 Short Answer (2 marks each, include 2 rubricPoints & concise modelAnswer)
- 2 Long Answer (4 marks each, include 3-4 rubricPoints & structured modelAnswer)
- 1 Case-Based / Detailed Answer (5 marks, include 3-4 rubricPoints & complete modelAnswer)

Include a short hint and short explanation for every question, plus sourcePage.`;
}
