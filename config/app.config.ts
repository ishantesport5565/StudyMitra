export const APP_CONFIG = {
  /** Change this single field to rebrand the entire product across UI, metadata, PWA & legal pages. */
  appName: process.env.NEXT_PUBLIC_APP_NAME || "StudyMitra AI",
  shortName: "StudyMitra",
  tagline: "Turn any textbook PDF or note photo into simple explanations, quizzes, games & quick exams.",
  supportEmail: process.env.NEXT_PUBLIC_SUPPORT_EMAIL || "support@studymitra.in",
  legalEntityName: "StudyMitra EdTech",
  country: "India",
  defaultLanguage: "en" as const,
  supportedLanguages: ["en", "hi", "hinglish"] as const,
  upload: {
    maxPdfSizeMb: 30,
    maxImageSizeMb: 10,
    maxFilesPerUpload: 12,
    allowedPdfMimeTypes: ["application/pdf"] as const,
    allowedImageMimeTypes: ["image/jpeg", "image/png", "image/webp", "image/heic"] as const,
  },
  ai: {
    provider: process.env.AI_PROVIDER || "gemini",
    defaultModel: process.env.AI_MODEL || "gemini-4-hydrogen",
    fastModel: process.env.AI_FAST_MODEL || "gemini-3.5-flash-lite",
    maxJsonRetries: 2,
    estimatedCostPer1kInputInr: 0.015,
    estimatedCostPer1kOutputInr: 0.06,
  },
  notices: {
    uploadRights: "Upload only material you own or have the right to study from.",
    aiDisclaimer: "AI can make mistakes; verify important concepts and exam facts with your textbook.",
  },
} as const;

export type SupportedLanguage = (typeof APP_CONFIG.supportedLanguages)[number];
