import type { SupportedLanguage } from "../../config/app.config";
import type { PlanLimits, PlanSlug } from "../../config/plans.config";

export type Language = SupportedLanguage;

export type ClassLevel =
  | "class_6"
  | "class_7"
  | "class_8"
  | "class_9"
  | "class_10"
  | "class_11"
  | "class_12"
  | "graduation"
  | "competitive";

export interface UserProfile {
  id: string;
  email: string;
  fullName: string;
  nickname: string;
  classLevel: ClassLevel;
  preferredLanguage: Language;
  examGoal: string;
  role: "student" | "admin";
  planSlug: PlanSlug;
  xp: number;
  level: number;
  streakDays: number;
  lastActiveDate: string;
  leaderboardOptIn: boolean;
  onboardingCompleted: boolean;
  tourCompleted: boolean;
  badges: string[];
  createdAt: string;
}

export interface PlanRecord {
  slug: PlanSlug;
  name: string;
  tagline: string;
  priceInr: number;
  billingCycle: "free" | "weekly" | "monthly" | "yearly";
  limits: PlanLimits;
  features: string[];
  isActive: boolean;
}

export interface SubscriptionRecord {
  id: string;
  userId: string;
  planSlug: PlanSlug;
  status: "active" | "cancelled" | "expired" | "pending";
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  razorpaySubscriptionId?: string;
  amountInr: number;
  currentPeriodStart: string;
  currentPeriodEnd: string;
  createdAt: string;
}

export interface Subject {
  id: string;
  userId: string;
  title: string;
  description: string;
  classLevel: ClassLevel;
  examGoal: string;
  accentColor: string;
  isDemo: boolean;
  createdAt: string;
}

export type DocumentStatus = "pending" | "processing" | "ready" | "failed";

export interface StudyDocument {
  id: string;
  userId: string;
  subjectId: string;
  fileName: string;
  fileType: "pdf" | "image";
  mimeType: string;
  fileSizeBytes: number;
  storagePath: string;
  status: DocumentStatus;
  pageCount: number;
  errorMessage?: string;
  createdAt: string;
}

export interface DocumentPage {
  id: string;
  documentId: string;
  userId: string;
  pageNumber: number;
  extractedText: string;
  hasDiagrams: boolean;
  hasFormulas: boolean;
  languageDetected: string;
}

export type JobStage = "queued" | "reading" | "understanding" | "structuring" | "preparing" | "completed" | "failed";

export interface DocumentJob {
  id: string;
  userId: string;
  subjectId: string;
  documentIds: string[];
  stage: JobStage;
  progressPct: number;
  message: string;
  errorMessage?: string;
  startedAt: string;
  completedAt?: string;
}

export interface Chapter {
  id: string;
  subjectId: string;
  userId: string;
  title: string;
  summary: string;
  orderIndex: number;
}

export interface Topic {
  id: string;
  chapterId: string;
  subjectId: string;
  userId: string;
  title: string;
  subtopics: string[];
  sourcePages: number[];
  weightage: number; // 1 to 10 importance weight for full-syllabus exam proportional assembly
  orderIndex: number;
  isCompleted: boolean;
}

export interface KeyTerm {
  term: string;
  definition: string;
}

export interface LearnSectionBlock {
  heading: string;
  explanation: string;
  analogy?: string;
  steps?: string[];
  formulaLatex?: string;
  table?: { headers: string[]; rows: string[][] };
  sourcePages: number[];
  isExtraHelp?: boolean;
}

export interface TopicDiagram {
  title: string;
  caption?: string;
  mermaidCode?: string;
  svgSteps?: { label: string; detail: string }[];
}

export interface QuickSummaryData {
  keyPoints: string[]; // 5 to 8 points
  definitionsAndFormulas: { label: string; detail: string; formulaLatex?: string }[];
  mnemonic: string;
  likelyExamQuestions: string[]; // 3 to 5 questions
  sixtySecondCard: {
    headline: string;
    bullets: string[];
  };
}

export interface TopicContent {
  id: string;
  topicId: string;
  userId: string;
  language: Language;
  whyItMatters: string;
  sections: LearnSectionBlock[];
  keyTerms: KeyTerm[];
  diagrams: TopicDiagram[];
  summary: QuickSummaryData;
  groundingNotice?: string;
  version: number;
  updatedAt: string;
}

export type QuestionType = "mcq" | "tf" | "fill" | "match" | "short" | "long" | "case";
export type DifficultyLevel = "easy" | "medium" | "hard";

export interface MatchPair {
  left: string;
  right: string;
}

export interface QuestionItem {
  id: string;
  topicId: string;
  subjectId: string;
  userId: string;
  language: Language;
  qType: QuestionType;
  difficulty: DifficultyLevel;
  marks: number;
  prompt: string;
  options?: string[]; // for mcq
  matchPairs?: MatchPair[]; // for match the following
  correctAnswer: string; // text answer, 'true'|'false', exact option, or JSON mapping
  hint?: string;
  explanation: string;
  rubricPoints?: string[]; // marking scheme points for short/long/case answers
  modelAnswer?: string;
  sourcePage?: number;
}

export interface QuizAttempt {
  id: string;
  userId: string;
  topicId?: string;
  subjectId: string;
  scope: "topic" | "chapter" | "subject";
  language: Language;
  difficulty: DifficultyLevel;
  score: number;
  total: number;
  wrongQuestionIds: string[];
  createdAt: string;
}

export type GameType =
  | "flashcards"
  | "match_pairs"
  | "word_scramble"
  | "tf_blitz"
  | "sequence_builder"
  | "boss_battle";

export interface GameSession {
  id: string;
  userId: string;
  topicId: string;
  subjectId: string;
  gameType: GameType;
  score: number;
  maxScore: number;
  stars: 1 | 2 | 3;
  weakTerms: string[];
  createdAt: string;
}

export type ExamType = "topic_20" | "chapter_20" | "full_80";

export interface ExamSection {
  code: "A" | "B" | "C" | "D";
  title: string;
  marksPerQuestion: number;
  questions: QuestionItem[];
}

export interface ExamPaper {
  id: string;
  userId: string;
  subjectId: string;
  topicId?: string;
  chapterIds?: string[];
  examType: ExamType;
  language: Language;
  durationMinutes: number;
  totalMarks: number;
  sections: ExamSection[];
  createdAt: string;
}

export interface ExamAnswerRecord {
  questionId: string;
  sectionCode: "A" | "B" | "C" | "D";
  topicId: string;
  maxMarks: number;
  studentAnswerText: string;
  handwrittenImageBase64?: string;
  marksAwarded: number;
  whatWasGood: string;
  whatWasMissing: string;
  modelAnswer: string;
}

export interface ExamAttempt {
  id: string;
  examId: string;
  userId: string;
  subjectId: string;
  examType: ExamType;
  language: Language;
  status: "in_progress" | "graded";
  startedAt: string;
  submittedAt?: string;
  timeTakenSec: number;
  totalScore: number;
  totalMarks: number;
  sectionScores: {
    code: string;
    title: string;
    scored: number;
    max: number;
  }[];
  topicBreakdown: {
    topicId: string;
    topicTitle: string;
    scored: number;
    max: number;
  }[];
  weakTopicIds: string[];
  answers: ExamAnswerRecord[];
}

export interface TopicProgress {
  id: string;
  userId: string;
  subjectId: string;
  topicId: string;
  completed: boolean;
  masteryScore: number; // 0 to 100
  needsRevision: boolean;
  weakConcepts: string[];
  lastStudiedAt: string;
}

export interface XpEvent {
  id: string;
  userId: string;
  eventType: string;
  xpDelta: number;
  badgeCode?: string;
  createdAt: string;
}

export interface UsageLog {
  id: string;
  userId: string;
  action: string;
  model: string;
  inputTokens: number;
  outputTokens: number;
  estimatedCostInr: number;
  createdAt: string;
}

export interface ContentReport {
  id: string;
  userId: string;
  itemType: "topic_content" | "question" | "exam_grade" | "summary";
  itemId: string;
  reason: string;
  status: "open" | "reviewed" | "resolved";
  createdAt: string;
}

export interface AdminAuditLog {
  id: string;
  adminUserId: string;
  action: string;
  targetType: string;
  targetId: string;
  details: Record<string, unknown>;
  createdAt: string;
}

export interface Friendship {
  id: string;
  userId: string;
  friendId: string;
  status: "pending" | "accepted";
  createdAt: string;
}

export interface StudySquadNudge {
  id: string;
  fromUserId: string;
  fromNickname: string;
  message: string;
  createdAt: string;
}

export interface StudySquad {
  id: string;
  code: string;
  name: string;
  goal: string;
  creatorId: string;
  memberIds: string[];
  focusTimer: {
    running: boolean;
    durationMinutes: number;
    startedAt?: string;
    activeTopicTitle?: string;
  };
  nudges: StudySquadNudge[];
  createdAt: string;
}

export interface ExamRoomEntry {
  userId: string;
  nickname: string;
  score: number;
  totalMarks: number;
  accuracyPct: number;
  timeTakenSec: number;
  submittedAt: string;
  attemptId: string;
}

export interface ExamRoom {
  id: string;
  roomCode: string;
  title: string;
  hostUserId: string;
  hostNickname: string;
  subjectTitle: string;
  squadId?: string;
  paper: ExamPaper;
  entries: ExamRoomEntry[];
  createdAt: string;
}
