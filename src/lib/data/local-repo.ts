import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type {
  AdminAuditLog,
  Chapter,
  ContentReport,
  DocumentJob,
  DocumentPage,
  ExamAttempt,
  ExamPaper,
  ExamRoom,
  Friendship,
  GameSession,
  Language,
  PlanRecord,
  QuestionItem,
  QuizAttempt,
  StudyDocument,
  StudySquad,
  Subject,
  SubscriptionRecord,
  Topic,
  TopicContent,
  TopicProgress,
  UsageLog,
  UserProfile,
  XpEvent,
} from "../types";
import type { PlanSlug } from "../../../config/plans.config";
import {
  createDemoProfile,
  createDemoSubjectBundle,
  DEFAULT_PLAN_RECORDS,
  DEMO_SUBJECT_ID,
  DEMO_USER_ID,
} from "./seed-data";

export interface SharedChallenge {
  id: string;
  creatorNickname: string;
  creatorScore: number;
  totalQuestions: number;
  topicTitle: string;
  language: Language;
  questions: QuestionItem[];
  createdAt: string;
}

export interface LocalDatabase {
  profiles: UserProfile[];
  plans: PlanRecord[];
  subscriptions: SubscriptionRecord[];
  subjects: Subject[];
  documents: StudyDocument[];
  documentPages: DocumentPage[];
  documentJobs: DocumentJob[];
  chapters: Chapter[];
  topics: Topic[];
  topicContents: TopicContent[];
  questionBank: QuestionItem[];
  quizAttempts: QuizAttempt[];
  gameSessions: GameSession[];
  exams: ExamPaper[];
  examAttempts: ExamAttempt[];
  progress: TopicProgress[];
  xpEvents: XpEvent[];
  usageLogs: UsageLog[];
  contentReports: ContentReport[];
  adminAudit: AdminAuditLog[];
  sharedChallenges?: SharedChallenge[];
  friendships?: Friendship[];
  studySquads?: StudySquad[];
  examRooms?: ExamRoom[];
}

const DATA_DIR = process.env.VERCEL
  ? path.join(os.tmpdir(), "studymitra-local-data")
  : path.join(process.cwd(), ".local-data");
const DB_FILE = path.join(DATA_DIR, "studymitra-db.json");
const FILES_DIR = path.join(DATA_DIR, "uploads");

function buildInitialDatabase(includeDemoSubject = false): LocalDatabase {
  const demoUser: UserProfile = {
    ...createDemoProfile(DEMO_USER_ID),
    xp: includeDemoSubject ? 260 : 0,
    level: includeDemoSubject ? 2 : 1,
    streakDays: 1,
    badges: includeDemoSubject ? ["first_step", "streak_3"] : [],
  };

  const peer1: UserProfile = {
    ...createDemoProfile("00000000-0000-4000-8000-000000000002", "ananya@studymitra.example"),
    fullName: "Ananya Verma",
    nickname: "Ananya_Boards",
    role: "student",
    xp: 640,
    level: 4,
    streakDays: 9,
    preferredLanguage: "hi",
    leaderboardOptIn: true,
    badges: ["first_step", "streak_3", "quiz_ace"],
  };
  const peer2: UserProfile = {
    ...createDemoProfile("00000000-0000-4000-8000-000000000003", "rohan@studymitra.example"),
    fullName: "Rohan Patel",
    nickname: "Rohan_SciencePro",
    role: "student",
    xp: 480,
    level: 3,
    streakDays: 5,
    preferredLanguage: "hinglish",
    leaderboardOptIn: true,
    badges: ["first_step", "exam_ready"],
  };

  const demoBundle = includeDemoSubject ? createDemoSubjectBundle(DEMO_USER_ID) : null;

  return {
    profiles: [demoUser, peer1, peer2],
    plans: DEFAULT_PLAN_RECORDS,
    subscriptions: [],
    subjects: demoBundle ? [demoBundle.subject] : [],
    documents: [],
    documentPages: [],
    documentJobs: [],
    chapters: demoBundle ? demoBundle.chapters : [],
    topics: demoBundle ? demoBundle.topics : [],
    topicContents: demoBundle ? demoBundle.contents : [],
    questionBank: demoBundle ? demoBundle.questions : [],
    quizAttempts: [],
    gameSessions: [],
    exams: [],
    examAttempts: [],
    progress: demoBundle ? demoBundle.progress : [],
    xpEvents: [],
    usageLogs: [],
    contentReports: [],
    adminAudit: [],
    sharedChallenges: [],
    friendships: [
      {
        id: "fr_demo_ananya",
        userId: DEMO_USER_ID,
        friendId: peer1.id,
        status: "accepted",
        createdAt: new Date().toISOString(),
      },
    ],
    studySquads: [
      {
        id: "sq_demo_boards",
        code: "SQ-10AB",
        name: "Class 10 Board Smashers",
        goal: "Finish 2 topics + 1 20-mark mock test every evening",
        creatorId: peer1.id,
        memberIds: [DEMO_USER_ID, peer1.id],
        focusTimer: {
          running: false,
          durationMinutes: 25,
          activeTopicTitle: "Light Reflection & Numericals",
        },
        nudges: [
          {
            id: "nd_1",
            fromUserId: peer1.id,
            fromNickname: peer1.nickname || "Ananya_Boards",
            message: "Started 25m focus sprint — join in and beat my 16/20 score!",
            createdAt: new Date().toISOString(),
          },
        ],
        createdAt: new Date().toISOString(),
      },
    ],
    examRooms: [],
  };
}

export function getFriendCodeForUser(userId: string): string {
  const clean = userId.replace(/[^a-zA-Z0-9]/g, "").toUpperCase();
  return `SM-${clean.slice(-4).padStart(4, "0")}`;
}

function readDb(): LocalDatabase {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(FILES_DIR)) fs.mkdirSync(FILES_DIR, { recursive: true });

  if (!fs.existsSync(DB_FILE)) {
    const initial = buildInitialDatabase(false);
    writeDb(initial);
    return initial;
  }

  let lastErr: unknown;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const raw = fs.readFileSync(DB_FILE, "utf8");
      if (raw.trim().length > 0) {
        return JSON.parse(raw) as LocalDatabase;
      }
    } catch (err) {
      lastErr = err;
    }
  }

  throw new Error(
    `Failed to read local database cleanly: ${lastErr instanceof Error ? lastErr.message : "Corrupt JSON"}`
  );
}

function writeDb(db: LocalDatabase): void {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmpFile = path.join(
    DATA_DIR,
    `studymitra-db.tmp.${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2, 6)}.json`
  );
  fs.writeFileSync(tmpFile, JSON.stringify(db, null, 2), "utf8");
  fs.renameSync(tmpFile, DB_FILE);
}

export const localRepo = {
  readDb,
  writeDb,
  resetDemoSeed(includeDemoSubject = false): LocalDatabase {
    const initial = buildInitialDatabase(includeDemoSubject);
    writeDb(initial);
    return initial;
  },
  saveUploadedFile(storagePath: string, buffer: Buffer): string {
    const full = path.join(FILES_DIR, storagePath.replace(/\.\./g, "_"));
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, buffer);
    return full;
  },
  readUploadedFile(storagePath: string): Buffer | null {
    const full = path.join(FILES_DIR, storagePath.replace(/\.\./g, "_"));
    if (!fs.existsSync(full)) return null;
    return fs.readFileSync(full);
  },
  deleteUploadedFile(storagePath: string): void {
    const full = path.join(FILES_DIR, storagePath.replace(/\.\./g, "_"));
    if (fs.existsSync(full)) fs.unlinkSync(full);
  },
  getProfile(userId: string): UserProfile | null {
    const db = readDb();
    return db.profiles.find((p) => p.id === userId) ?? null;
  },
  upsertProfile(profile: UserProfile): UserProfile {
    const db = readDb();
    const idx = db.profiles.findIndex((p) => p.id === profile.id);
    if (idx >= 0) db.profiles[idx] = profile;
    else db.profiles.push(profile);
    writeDb(db);
    return profile;
  },
  loadDemoSubjectForUser(userId: string): Subject {
    const db = readDb();
    const existingDemo = db.subjects.find((s) => s.userId === userId && s.isDemo);
    if (existingDemo) return existingDemo;

    const bundle = createDemoSubjectBundle(userId);
    if (userId !== DEMO_USER_ID) {
      const subId = `sub_demo_${userId.slice(0, 8)}`;
      const chMap = new Map<string, string>();
      const topMap = new Map<string, string>();
      bundle.subject.id = subId;
      bundle.chapters.forEach((c) => {
        const nextId = `${c.id}_${userId.slice(0, 6)}`;
        chMap.set(c.id, nextId);
        c.id = nextId;
        c.subjectId = subId;
      });
      bundle.topics.forEach((t) => {
        const nextId = `${t.id}_${userId.slice(0, 6)}`;
        topMap.set(t.id, nextId);
        t.id = nextId;
        t.chapterId = chMap.get(t.chapterId) ?? t.chapterId;
        t.subjectId = subId;
      });
      bundle.contents.forEach((tc) => {
        tc.topicId = topMap.get(tc.topicId) ?? tc.topicId;
        tc.id = `tc_${tc.topicId}_${tc.language}`;
      });
      bundle.questions.forEach((q, idx) => {
        q.topicId = topMap.get(q.topicId) ?? q.topicId;
        q.subjectId = subId;
        q.id = `q_${q.topicId}_${q.language}_${idx}`;
      });
      bundle.progress.forEach((pr, idx) => {
        pr.topicId = topMap.get(pr.topicId) ?? pr.topicId;
        pr.subjectId = subId;
        pr.id = `pr_${userId.slice(0, 6)}_${idx}`;
      });
    } else {
      bundle.subject.id = DEMO_SUBJECT_ID;
    }

    db.subjects.push(bundle.subject);
    db.chapters.push(...bundle.chapters);
    db.topics.push(...bundle.topics);
    db.topicContents.push(...bundle.contents);
    db.questionBank.push(...bundle.questions);
    db.progress.push(...bundle.progress);
    writeDb(db);
    return bundle.subject;
  },
  getPlans(): PlanRecord[] {
    return readDb().plans;
  },
  updatePlan(slug: PlanSlug, patch: Partial<PlanRecord>, adminUserId: string): PlanRecord | null {
    const db = readDb();
    const idx = db.plans.findIndex((p) => p.slug === slug);
    if (idx < 0) return null;
    db.plans[idx] = { ...db.plans[idx], ...patch };
    db.adminAudit.unshift({
      id: `audit_${Date.now()}`,
      adminUserId,
      action: "update_plan",
      targetType: "plan",
      targetId: slug,
      details: patch as Record<string, unknown>,
      createdAt: new Date().toISOString(),
    });
    writeDb(db);
    return db.plans[idx];
  },
  getSubjects(userId: string): Subject[] {
    return readDb().subjects.filter((s) => s.userId === userId);
  },
  getSubjectById(userId: string, subjectId: string): Subject | null {
    return readDb().subjects.find((s) => s.id === subjectId && s.userId === userId) ?? null;
  },
  getSyllabus(userId: string, subjectId: string): { chapters: Chapter[]; topics: Topic[] } {
    const db = readDb();
    const chapters = db.chapters
      .filter((c) => c.subjectId === subjectId && c.userId === userId)
      .sort((a, b) => a.orderIndex - b.orderIndex);
    const topics = db.topics
      .filter((t) => t.subjectId === subjectId && t.userId === userId)
      .sort((a, b) => a.orderIndex - b.orderIndex);
    return { chapters, topics };
  },
  getAllTopicsForUser(userId: string): Topic[] {
    return readDb()
      .topics.filter((t) => t.userId === userId)
      .sort((a, b) => a.orderIndex - b.orderIndex);
  },
  getTopic(userId: string, topicId: string): Topic | null {
    return readDb().topics.find((t) => t.id === topicId && t.userId === userId) ?? null;
  },
  getTopicContent(userId: string, topicId: string, language: Language): TopicContent | null {
    return (
      readDb().topicContents.find(
        (tc) => tc.topicId === topicId && tc.userId === userId && tc.language === language
      ) ?? null
    );
  },
  saveTopicContent(content: TopicContent): TopicContent {
    const db = readDb();
    const idx = db.topicContents.findIndex(
      (tc) => tc.topicId === content.topicId && tc.userId === content.userId && tc.language === content.language
    );
    if (idx >= 0) db.topicContents[idx] = content;
    else db.topicContents.push(content);
    writeDb(db);
    return content;
  },
  getQuestions(userId: string, filter: { subjectId?: string; topicId?: string; language?: Language }): QuestionItem[] {
    return readDb().questionBank.filter((q) => {
      if (q.userId !== userId) return false;
      if (filter.subjectId && q.subjectId !== filter.subjectId) return false;
      if (filter.topicId && q.topicId !== filter.topicId) return false;
      if (filter.language && q.language !== filter.language) return false;
      return true;
    });
  },
  addQuestions(items: QuestionItem[]): void {
    const db = readDb();
    db.questionBank.push(...items);
    writeDb(db);
  },
  deleteUserAllData(userId: string): void {
    const db = readDb();
    const docs = db.documents.filter((d) => d.userId === userId);
    docs.forEach((d) => localRepo.deleteUploadedFile(d.storagePath));
    db.profiles = db.profiles.filter((p) => p.id !== userId);
    db.subscriptions = db.subscriptions.filter((s) => s.userId !== userId);
    db.subjects = db.subjects.filter((s) => s.userId !== userId);
    db.documents = db.documents.filter((d) => d.userId !== userId);
    db.documentPages = db.documentPages.filter((dp) => dp.userId !== userId);
    db.documentJobs = db.documentJobs.filter((dj) => dj.userId !== userId);
    db.chapters = db.chapters.filter((c) => c.userId !== userId);
    db.topics = db.topics.filter((t) => t.userId !== userId);
    db.topicContents = db.topicContents.filter((tc) => tc.userId !== userId);
    db.questionBank = db.questionBank.filter((q) => q.userId !== userId);
    db.quizAttempts = db.quizAttempts.filter((qa) => qa.userId !== userId);
    db.gameSessions = db.gameSessions.filter((gs) => gs.userId !== userId);
    db.exams = db.exams.filter((e) => e.userId !== userId);
    db.examAttempts = db.examAttempts.filter((ea) => ea.userId !== userId);
    db.progress = db.progress.filter((pr) => pr.userId !== userId);
    db.xpEvents = db.xpEvents.filter((xe) => xe.userId !== userId);
    db.usageLogs = db.usageLogs.filter((ul) => ul.userId !== userId);
    db.contentReports = db.contentReports.filter((cr) => cr.userId !== userId);
    writeDb(db);
  },
};
