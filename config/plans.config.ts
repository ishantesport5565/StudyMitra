export type PlanSlug = "free" | "exam_pass" | "pro_monthly" | "pro_yearly";

export interface PlanLimits {
  maxSubjects: number;
  monthlyUploads: number;
  dailyAiCalls: number;
  monthlyExams: number;
  pdfExport: boolean;
  examAnalytics: boolean;
  maxPdfMb: number;
  maxImageMb: number;
}

export interface PlanDefinition {
  slug: PlanSlug;
  name: string;
  tagline: string;
  priceInr: number;
  billingCycle: "free" | "weekly" | "monthly" | "yearly";
  badge?: string;
  highlighted?: boolean;
  limits: PlanLimits;
  features: string[];
}

export const DEFAULT_PLANS: Record<PlanSlug, PlanDefinition> = {
  free: {
    slug: "free",
    name: "Free Starter",
    tagline: "Try everything with 1 active subject",
    priceInr: 0,
    billingCycle: "free",
    limits: {
      maxSubjects: 1,
      monthlyUploads: 5,
      dailyAiCalls: 20,
      monthlyExams: 3,
      pdfExport: false,
      examAnalytics: false,
      maxPdfMb: 30,
      maxImageMb: 10,
    },
    features: [
      "1 custom subject (+ Demo subject always free)",
      "Up to 5 file uploads per month (PDFs & photos)",
      "Learn + Quick Summary in Hindi, English & Hinglish",
      "Up to 3 Quick Exams per month",
      "Daily AI usage cap (20 generations/day)",
      "Watermark-free reading & core games",
    ],
  },
  exam_pass: {
    slug: "exam_pass",
    name: "Exam Week Pass",
    tagline: "7-day full Pro burst before tests",
    priceInr: 49,
    billingCycle: "weekly",
    badge: "Quick UPI Pass",
    limits: {
      maxSubjects: 8,
      monthlyUploads: 40,
      dailyAiCalls: 150,
      monthlyExams: 999,
      pdfExport: true,
      examAnalytics: true,
      maxPdfMb: 30,
      maxImageMb: 10,
    },
    features: [
      "7 days of full Pro access (easy ₹49 UPI pass)",
      "Up to 8 subjects & 40 PDF/photo uploads",
      "Unlimited 20-mark & 80-mark Quick Exams",
      "Inline AI Doubt Solver + Audio Listen Mode",
      "PDF & High-Res Revision Card Exports",
    ],
  },
  pro_monthly: {
    slug: "pro_monthly",
    name: "Pro Monthly",
    tagline: "Full syllabus power for exams",
    priceInr: 149,
    billingCycle: "monthly",
    badge: "Most Popular",
    highlighted: true,
    limits: {
      maxSubjects: 15,
      monthlyUploads: 100,
      dailyAiCalls: 250,
      monthlyExams: 999,
      pdfExport: true,
      examAnalytics: true,
      maxPdfMb: 30,
      maxImageMb: 10,
    },
    features: [
      "Up to 15 subjects across semesters/classes",
      "100 PDF & note photo uploads per month",
      "Unlimited Topic, Chapter & 80-mark Full Exams",
      "Unlimited Quizzes, Challenges & Boss Battles",
      "Detailed Exam Analytics & weak-topic coaching",
      "PDF & Card Export of Quick Summaries",
    ],
  },
  pro_yearly: {
    slug: "pro_yearly",
    name: "Pro Yearly",
    tagline: "Best value for full academic year (Save 44%)",
    priceInr: 999,
    billingCycle: "yearly",
    badge: "Best Value",
    limits: {
      maxSubjects: 30,
      monthlyUploads: 300,
      dailyAiCalls: 500,
      monthlyExams: 999,
      pdfExport: true,
      examAnalytics: true,
      maxPdfMb: 30,
      maxImageMb: 10,
    },
    features: [
      "Everything in Pro Monthly",
      "Up to 30 subjects & 300 monthly uploads",
      "Priority AI generation & 500 daily AI calls",
      "Full year exam history & progress archive",
      "PDF & Image revision card exports",
    ],
  },
};

export const EXAM_BLUEPRINTS = {
  topic_20: {
    type: "topic_20" as const,
    label: "Topic Quick Exam (20 Marks)",
    defaultDurationMinutes: 30,
    totalMarks: 20,
    sections: [
      { code: "A", title: "Objective MCQs", count: 6, marksPerQuestion: 1, qType: "mcq" as const },
      { code: "B", title: "Short Answer Questions", count: 3, marksPerQuestion: 2, qType: "short" as const },
      { code: "C", title: "Long Answer Questions", count: 2, marksPerQuestion: 4, qType: "long" as const },
    ],
  },
  chapter_20: {
    type: "chapter_20" as const,
    label: "Chapter Quick Exam (20 Marks)",
    defaultDurationMinutes: 30,
    totalMarks: 20,
    sections: [
      { code: "A", title: "Objective MCQs", count: 6, marksPerQuestion: 1, qType: "mcq" as const },
      { code: "B", title: "Short Answer Questions", count: 3, marksPerQuestion: 2, qType: "short" as const },
      { code: "C", title: "Long Answer Questions", count: 2, marksPerQuestion: 4, qType: "long" as const },
    ],
  },
  full_80: {
    type: "full_80" as const,
    label: "Full Syllabus Exam (80 Marks)",
    defaultDurationMinutes: 120,
    totalMarks: 80,
    sections: [
      { code: "A", title: "Objective MCQs", count: 20, marksPerQuestion: 1, qType: "mcq" as const },
      { code: "B", title: "Short Answer Questions", count: 10, marksPerQuestion: 2, qType: "short" as const },
      { code: "C", title: "Long Answer Questions", count: 5, marksPerQuestion: 4, qType: "long" as const },
      { code: "D", title: "Detailed / Case-Based Answers", count: 4, marksPerQuestion: 5, qType: "case" as const },
    ],
  },
} as const;

export const GAMIFICATION_CONFIG = {
  xpRewards: {
    completeTopic: 30,
    quizCorrect: 5,
    quizPerfectBonus: 25,
    hintCost: 5,
    dailyChallenge: 40,
    timedChallenge: 35,
    explainBack: 30,
    fixMistake: 25,
    gameComplete: 25,
    examComplete: 50,
  },
  xpPerLevel: 200,
  badges: [
    { code: "first_step", title: "First Step", description: "Complete your first topic", icon: "Sparkles" },
    { code: "trilingual", title: "Trilingual Learner", description: "Study in Hindi, English & Hinglish", icon: "Languages" },
    { code: "quiz_ace", title: "Quiz Ace", description: "Score 80%+ in a topic quiz", icon: "Target" },
    { code: "streak_3", title: "3-Day Streak", description: "Study 3 days in a row", icon: "Flame" },
    { code: "boss_slayer", title: "Boss Slayer", description: "Win a Topic Boss Battle", icon: "ShieldCheck" },
    { code: "exam_ready", title: "Exam Ready", description: "Finish a 20-mark or 80-mark exam", icon: "Award" },
  ],
} as const;
