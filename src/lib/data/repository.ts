import crypto from "node:crypto";
import type {
  Chapter,
  ContentReport,
  DocumentJob,
  DocumentPage,
  ExamAttempt,
  ExamPaper,
  ExamRoom,
  ExamRoomEntry,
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
} from "../types";
import { GAMIFICATION_CONFIG, type PlanSlug } from "../../../config/plans.config";
import { isSupabaseServerConfigured, createServiceRoleSupabaseClient } from "../supabase/server";
import { getFriendCodeForUser, localRepo, type SharedChallenge } from "./local-repo";
import { supabaseRepo } from "./supabase-repo";

export type SyllabusActionPayload =
  | { action: "rename_chapter"; chapterId: string; title: string }
  | { action: "rename_topic"; topicId: string; title: string }
  | { action: "reorder_topic"; topicId: string; direction: "up" | "down" }
  | { action: "merge_topics"; sourceTopicId: string; targetTopicId: string }
  | { action: "split_topic"; topicId: string; firstTitle: string; secondTitle: string }
  | { action: "delete_topic"; topicId: string }
  | { action: "delete_chapter"; chapterId: string }
  | { action: "add_topic"; chapterId: string; title: string }
  | { action: "delete_document"; documentId: string };

/**
 * Unified repository facade.
 * Uses local JSON store in demo/sandbox mode and seamlessly persists to Supabase Postgres
 * + private Storage buckets when NEXT_PUBLIC_SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY are configured
 * (and NEXT_PUBLIC_DEMO_MODE !== "true").
 */
export const repo = {
  isLiveSupabase(): boolean {
    return isSupabaseServerConfigured() && Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY);
  },

  async getProfile(userId: string): Promise<UserProfile | null> {
    if (!this.isLiveSupabase()) return localRepo.getProfile(userId);
    const supa = createServiceRoleSupabaseClient();
    const { data } = await supa.from("profiles").select("*").eq("id", userId).maybeSingle();
    if (!data) return null;
    return {
      id: data.id,
      email: data.email,
      fullName: data.full_name,
      nickname: data.nickname,
      classLevel: data.class_level,
      preferredLanguage: data.preferred_language,
      examGoal: data.exam_goal,
      role: data.role,
      planSlug: data.plan_slug,
      xp: data.xp,
      level: data.level,
      streakDays: data.streak_days,
      lastActiveDate: data.last_active_date,
      leaderboardOptIn: data.leaderboard_opt_in,
      onboardingCompleted: data.onboarding_completed,
      tourCompleted: data.tour_completed,
      badges: data.badges ?? [],
      createdAt: data.created_at,
    };
  },

  async ensureProfileRow(input: { id: string; email?: string; fullName?: string }): Promise<UserProfile | null> {
    if (!this.isLiveSupabase()) return localRepo.getProfile(input.id);
    return supabaseRepo.ensureProfileRow(input);
  },

  async updateProfile(userId: string, patch: Partial<UserProfile>): Promise<UserProfile | null> {
    if (!this.isLiveSupabase()) {
      const current = localRepo.getProfile(userId);
      if (!current) return null;
      return localRepo.upsertProfile({ ...current, ...patch });
    }
    const supa = createServiceRoleSupabaseClient();
    const mapped: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (patch.fullName !== undefined) mapped.full_name = patch.fullName;
    if (patch.nickname !== undefined) mapped.nickname = patch.nickname;
    if (patch.classLevel !== undefined) mapped.class_level = patch.classLevel;
    if (patch.preferredLanguage !== undefined) mapped.preferred_language = patch.preferredLanguage;
    if (patch.examGoal !== undefined) mapped.exam_goal = patch.examGoal;
    if (patch.planSlug !== undefined) mapped.plan_slug = patch.planSlug;
    if (patch.xp !== undefined) mapped.xp = patch.xp;
    if (patch.level !== undefined) mapped.level = patch.level;
    if (patch.streakDays !== undefined) mapped.streak_days = patch.streakDays;
    if (patch.lastActiveDate !== undefined) mapped.last_active_date = patch.lastActiveDate;
    if (patch.leaderboardOptIn !== undefined) mapped.leaderboard_opt_in = patch.leaderboardOptIn;
    if (patch.onboardingCompleted !== undefined) mapped.onboarding_completed = patch.onboardingCompleted;
    if (patch.tourCompleted !== undefined) mapped.tour_completed = patch.tourCompleted;
    if (patch.badges !== undefined) mapped.badges = patch.badges;
    await supa.from("profiles").update(mapped).eq("id", userId);
    return this.getProfile(userId);
  },

  async deleteUserAllData(userId: string): Promise<void> {
    if (!this.isLiveSupabase()) {
      localRepo.deleteUserAllData(userId);
      return;
    }
    await supabaseRepo.deleteUserAllData(userId);
  },

  async awardXp(userId: string, eventType: string, xpDelta: number, badgeCode?: string): Promise<UserProfile | null> {
    const profile = await this.getProfile(userId);
    if (!profile) return null;
    const today = new Date().toISOString().slice(0, 10);
    const yesterday = new Date(Date.now() - 86400_000).toISOString().slice(0, 10);
    let streakDays = profile.streakDays;
    if (profile.lastActiveDate === yesterday) streakDays += 1;
    else if (profile.lastActiveDate !== today) streakDays = 1;

    const nextXp = Math.max(0, profile.xp + xpDelta);
    const nextLevel = Math.max(1, Math.floor(nextXp / GAMIFICATION_CONFIG.xpPerLevel) + 1);
    const badges = new Set(profile.badges);
    if (badgeCode) badges.add(badgeCode);
    if (streakDays >= 3) badges.add("streak_3");

    if (!this.isLiveSupabase()) {
      const db = localRepo.readDb();
      db.xpEvents.unshift({
        id: crypto.randomUUID(),
        userId,
        eventType,
        xpDelta,
        badgeCode,
        createdAt: new Date().toISOString(),
      });
      localRepo.writeDb(db);
    } else {
      const supa = createServiceRoleSupabaseClient();
      await supa.from("xp_events").insert({
        user_id: userId,
        event_type: eventType,
        xp_delta: xpDelta,
        badge_code: badgeCode ?? null,
      });
    }

    return this.updateProfile(userId, {
      xp: nextXp,
      level: nextLevel,
      streakDays,
      lastActiveDate: today,
      badges: Array.from(badges),
    });
  },

  async getPlans(): Promise<PlanRecord[]> {
    if (!this.isLiveSupabase()) return localRepo.getPlans();
    return supabaseRepo.ensureDefaultPlans();
  },

  async updatePlan(slug: PlanSlug, patch: Partial<PlanRecord>, adminUserId: string): Promise<PlanRecord | null> {
    if (!this.isLiveSupabase()) return localRepo.updatePlan(slug, patch, adminUserId);
    return supabaseRepo.updatePlan(slug, patch, adminUserId);
  },

  async getSubjects(userId: string): Promise<Subject[]> {
    if (!this.isLiveSupabase()) return localRepo.getSubjects(userId);
    const supa = createServiceRoleSupabaseClient();
    const { data } = await supa
      .from("subjects")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false });
    return (data ?? []).map((s) => ({
      id: s.id,
      userId: s.user_id,
      title: s.title,
      description: s.description,
      classLevel: s.class_level,
      examGoal: s.exam_goal,
      accentColor: s.accent_color,
      isDemo: s.is_demo,
      createdAt: s.created_at,
    }));
  },

  async getSubjectById(userId: string, subjectId: string): Promise<Subject | null> {
    if (!this.isLiveSupabase()) return localRepo.getSubjectById(userId, subjectId);
    return supabaseRepo.getSubjectById(userId, subjectId);
  },

  async createSubject(input: Omit<Subject, "id" | "createdAt">): Promise<Subject> {
    const newSubject: Subject = {
      ...input,
      id: crypto.randomUUID(),
      createdAt: new Date().toISOString(),
    };
    if (!this.isLiveSupabase()) {
      const db = localRepo.readDb();
      db.subjects.unshift(newSubject);
      localRepo.writeDb(db);
      return newSubject;
    }
    const supa = createServiceRoleSupabaseClient();
    await supa.from("subjects").insert({
      id: newSubject.id,
      user_id: newSubject.userId,
      title: newSubject.title,
      description: newSubject.description,
      class_level: newSubject.classLevel,
      exam_goal: newSubject.examGoal,
      accent_color: newSubject.accentColor,
      is_demo: newSubject.isDemo,
    });
    return newSubject;
  },

  async deleteSubject(userId: string, subjectId: string): Promise<boolean> {
    if (!this.isLiveSupabase()) {
      const db = localRepo.readDb();
      const target = db.subjects.find((s) => s.id === subjectId && s.userId === userId);
      if (!target) return false;
      const docs = db.documents.filter((d) => d.subjectId === subjectId && d.userId === userId);
      docs.forEach((d) => localRepo.deleteUploadedFile(d.storagePath));
      const docIds = new Set(docs.map((d) => d.id));
      const topicIds = new Set(db.topics.filter((t) => t.subjectId === subjectId).map((t) => t.id));
      db.subjects = db.subjects.filter((s) => s.id !== subjectId);
      db.documents = db.documents.filter((d) => d.subjectId !== subjectId);
      db.documentPages = db.documentPages.filter((p) => !docIds.has(p.documentId));
      db.documentJobs = db.documentJobs.filter((j) => j.subjectId !== subjectId);
      db.chapters = db.chapters.filter((c) => c.subjectId !== subjectId);
      db.topics = db.topics.filter((t) => t.subjectId !== subjectId);
      db.topicContents = db.topicContents.filter((tc) => !topicIds.has(tc.topicId));
      db.questionBank = db.questionBank.filter((q) => q.subjectId !== subjectId);
      db.progress = db.progress.filter((pr) => pr.subjectId !== subjectId);
      localRepo.writeDb(db);
      return true;
    }
    return supabaseRepo.deleteSubject(userId, subjectId);
  },

  async loadDemoSubjectForUser(userId: string): Promise<Subject> {
    if (!this.isLiveSupabase()) return localRepo.loadDemoSubjectForUser(userId);
    return supabaseRepo.loadDemoSubjectForUser(userId);
  },

  async getSyllabus(userId: string, subjectId: string): Promise<{ chapters: Chapter[]; topics: Topic[] }> {
    if (!this.isLiveSupabase()) return localRepo.getSyllabus(userId, subjectId);
    return supabaseRepo.getSyllabus(userId, subjectId);
  },

  async getAllTopicsForUser(userId: string): Promise<Topic[]> {
    if (!this.isLiveSupabase()) return localRepo.getAllTopicsForUser(userId);
    return supabaseRepo.getAllTopicsForUser(userId);
  },

  async applySyllabusAction(
    userId: string,
    subjectId: string,
    payload: SyllabusActionPayload
  ): Promise<{ chapters: Chapter[]; topics: Topic[] }> {
    if (!this.isLiveSupabase()) {
      const db = localRepo.readDb();
      switch (payload.action) {
        case "rename_chapter": {
          const ch = db.chapters.find(
            (c) => c.id === payload.chapterId && c.subjectId === subjectId && c.userId === userId
          );
          if (ch) ch.title = payload.title.trim();
          break;
        }
        case "rename_topic": {
          const tp = db.topics.find(
            (t) => t.id === payload.topicId && t.subjectId === subjectId && t.userId === userId
          );
          if (tp) tp.title = payload.title.trim();
          break;
        }
        case "reorder_topic": {
          const target = db.topics.find(
            (t) => t.id === payload.topicId && t.subjectId === subjectId && t.userId === userId
          );
          if (!target) break;
          const siblings = db.topics
            .filter((t) => t.chapterId === target.chapterId && t.userId === userId)
            .sort((a, b) => a.orderIndex - b.orderIndex);
          const pos = siblings.findIndex((t) => t.id === target.id);
          const swapPos = payload.direction === "up" ? pos - 1 : pos + 1;
          if (swapPos >= 0 && swapPos < siblings.length) {
            const tmp = siblings[pos].orderIndex;
            siblings[pos].orderIndex = siblings[swapPos].orderIndex;
            siblings[swapPos].orderIndex = tmp;
          }
          break;
        }
        case "merge_topics": {
          const src = db.topics.find(
            (t) => t.id === payload.sourceTopicId && t.subjectId === subjectId && t.userId === userId
          );
          const dst = db.topics.find(
            (t) => t.id === payload.targetTopicId && t.subjectId === subjectId && t.userId === userId
          );
          if (src && dst && src.id !== dst.id) {
            dst.title = `${dst.title} & ${src.title}`.slice(0, 160);
            dst.subtopics = Array.from(new Set([...dst.subtopics, ...src.subtopics]));
            dst.sourcePages = Array.from(new Set([...dst.sourcePages, ...src.sourcePages])).sort(
              (a, b) => a - b
            );
            dst.weightage = Math.min(10, Math.max(dst.weightage, src.weightage));
            db.topics = db.topics.filter((t) => t.id !== src.id);
            db.topicContents = db.topicContents.filter((tc) => tc.topicId !== src.id);
          }
          break;
        }
        case "split_topic": {
          const orig = db.topics.find(
            (t) => t.id === payload.topicId && t.subjectId === subjectId && t.userId === userId
          );
          if (orig) {
            const half = Math.ceil(orig.subtopics.length / 2);
            const secondSubtopics = orig.subtopics.slice(half);
            orig.title = payload.firstTitle.trim();
            orig.subtopics = orig.subtopics.slice(0, half);
            db.topics.push({
              id: crypto.randomUUID(),
              chapterId: orig.chapterId,
              subjectId,
              userId,
              title: payload.secondTitle.trim(),
              subtopics: secondSubtopics.length > 0 ? secondSubtopics : ["Part 2 key concepts"],
              sourcePages: [...orig.sourcePages],
              weightage: orig.weightage,
              orderIndex: orig.orderIndex + 1,
              isCompleted: false,
            });
            db.topicContents = db.topicContents.filter((tc) => tc.topicId !== orig.id);
          }
          break;
        }
        case "delete_topic": {
          db.topics = db.topics.filter((t) => !(t.id === payload.topicId && t.userId === userId));
          db.topicContents = db.topicContents.filter((tc) => tc.topicId !== payload.topicId);
          db.questionBank = db.questionBank.filter((q) => q.topicId !== payload.topicId);
          break;
        }
        case "delete_chapter": {
          const removedIds = new Set(
            db.topics.filter((t) => t.chapterId === payload.chapterId).map((t) => t.id)
          );
          db.chapters = db.chapters.filter((c) => !(c.id === payload.chapterId && c.userId === userId));
          db.topics = db.topics.filter((t) => t.chapterId !== payload.chapterId);
          db.topicContents = db.topicContents.filter((tc) => !removedIds.has(tc.topicId));
          break;
        }
        case "add_topic": {
          const siblings = db.topics.filter((t) => t.chapterId === payload.chapterId);
          db.topics.push({
            id: crypto.randomUUID(),
            chapterId: payload.chapterId,
            subjectId,
            userId,
            title: payload.title.trim(),
            subtopics: ["Core overview"],
            sourcePages: [1],
            weightage: 5,
            orderIndex: siblings.length,
            isCompleted: false,
          });
          break;
        }
        case "delete_document": {
          const doc = db.documents.find((d) => d.id === payload.documentId && d.userId === userId);
          if (doc) {
            localRepo.deleteUploadedFile(doc.storagePath);
            db.documents = db.documents.filter((d) => d.id !== doc.id);
            db.documentPages = db.documentPages.filter((dp) => dp.documentId !== doc.id);
          }
          break;
        }
      }
      localRepo.writeDb(db);
      return localRepo.getSyllabus(userId, subjectId);
    }
    return supabaseRepo.applySyllabusAction(userId, subjectId, payload);
  },

  async getTopic(userId: string, topicId: string): Promise<Topic | null> {
    if (!this.isLiveSupabase()) return localRepo.getTopic(userId, topicId);
    return supabaseRepo.getTopic(userId, topicId);
  },

  async getTopicContent(userId: string, topicId: string, language: Language): Promise<TopicContent | null> {
    if (!this.isLiveSupabase()) return localRepo.getTopicContent(userId, topicId, language);
    return supabaseRepo.getTopicContent(userId, topicId, language);
  },

  async saveTopicContent(content: TopicContent): Promise<TopicContent> {
    if (!this.isLiveSupabase()) return localRepo.saveTopicContent(content);
    return supabaseRepo.saveTopicContent(content);
  },

  async getQuestions(userId: string, filter: { subjectId?: string; topicId?: string; language?: Language }): Promise<QuestionItem[]> {
    if (!this.isLiveSupabase()) return localRepo.getQuestions(userId, filter);
    return supabaseRepo.getQuestions(userId, filter);
  },

  async addQuestions(items: QuestionItem[]): Promise<void> {
    if (!this.isLiveSupabase()) {
      localRepo.addQuestions(items);
      return;
    }
    await supabaseRepo.addQuestions(items);
  },

  async uploadPrivateFile(
    bucket: "study-materials" | "answer-sheets",
    storagePath: string,
    buffer: Buffer,
    mimeType: string
  ): Promise<void> {
    if (!this.isLiveSupabase()) {
      localRepo.saveUploadedFile(storagePath, buffer);
      return;
    }
    await supabaseRepo.uploadPrivateFile(bucket, storagePath, buffer, mimeType);
  },

  async downloadPrivateFile(
    bucket: "study-materials" | "answer-sheets",
    storagePath: string
  ): Promise<Buffer | null> {
    if (!this.isLiveSupabase()) return localRepo.readUploadedFile(storagePath);
    return supabaseRepo.downloadPrivateFile(bucket, storagePath);
  },

  async createDocumentsAndJob(docs: StudyDocument[], job: DocumentJob): Promise<void> {
    if (!this.isLiveSupabase()) {
      const db = localRepo.readDb();
      db.documents.unshift(...docs);
      db.documentJobs.unshift(job);
      localRepo.writeDb(db);
      return;
    }
    await supabaseRepo.createDocumentsAndJob(docs, job);
  },

  async getJob(userId: string, jobId: string): Promise<DocumentJob | null> {
    if (!this.isLiveSupabase()) {
      return localRepo.readDb().documentJobs.find((j) => j.id === jobId && j.userId === userId) ?? null;
    }
    return supabaseRepo.getJob(userId, jobId);
  },

  async getJobByIdSystem(jobId: string): Promise<DocumentJob | null> {
    if (!this.isLiveSupabase()) {
      return localRepo.readDb().documentJobs.find((j) => j.id === jobId) ?? null;
    }
    return supabaseRepo.getJobByIdSystem(jobId);
  },

  async updateJob(jobId: string, patch: Partial<DocumentJob>): Promise<void> {
    if (!this.isLiveSupabase()) {
      const db = localRepo.readDb();
      const idx = db.documentJobs.findIndex((j) => j.id === jobId);
      if (idx >= 0) {
        db.documentJobs[idx] = { ...db.documentJobs[idx], ...patch };
        localRepo.writeDb(db);
      }
      return;
    }
    await supabaseRepo.updateJob(jobId, patch);
  },

  async completeIngestion(input: {
    userId: string;
    subjectId: string;
    docs: StudyDocument[];
    pages: DocumentPage[];
    chapters: Chapter[];
    topics: Topic[];
  }): Promise<void> {
    if (!this.isLiveSupabase()) {
      const freshDb = localRepo.readDb();
      freshDb.documentPages.push(...input.pages);
      for (const d of input.docs) {
        const idx = freshDb.documents.findIndex((x) => x.id === d.id);
        if (idx >= 0) {
          freshDb.documents[idx].status = "ready";
          freshDb.documents[idx].pageCount = Math.max(
            1,
            input.pages.filter((p) => p.documentId === d.id).length
          );
        }
      }
      freshDb.chapters.push(...input.chapters);
      freshDb.topics.push(...input.topics);
      localRepo.writeDb(freshDb);
      return;
    }
    await supabaseRepo.completeIngestion(input);
  },

  async failDocuments(docIds: string[], errorMessage: string): Promise<void> {
    if (!this.isLiveSupabase()) {
      const errDb = localRepo.readDb();
      const set = new Set(docIds);
      for (const d of errDb.documents) {
        if (set.has(d.id)) {
          d.status = "failed";
          d.errorMessage = errorMessage;
        }
      }
      localRepo.writeDb(errDb);
      return;
    }
    await supabaseRepo.failDocuments(docIds, errorMessage);
  },

  async resetForReanalysis(userId: string, subjectId: string, job: DocumentJob): Promise<void> {
    if (!this.isLiveSupabase()) {
      const db = localRepo.readDb();
      const docSet = new Set(job.documentIds);
      const removedTopicIds = new Set(
        db.topics.filter((t) => t.subjectId === subjectId).map((t) => t.id)
      );
      db.documentPages = db.documentPages.filter((p) => !docSet.has(p.documentId));
      for (const d of db.documents) {
        if (docSet.has(d.id)) {
          d.status = "processing";
          d.errorMessage = undefined;
        }
      }
      db.chapters = db.chapters.filter((c) => c.subjectId !== subjectId);
      db.topics = db.topics.filter((t) => t.subjectId !== subjectId);
      db.topicContents = db.topicContents.filter((tc) => !removedTopicIds.has(tc.topicId));
      db.questionBank = db.questionBank.filter((q) => q.subjectId !== subjectId);
      db.documentJobs.unshift(job);
      localRepo.writeDb(db);
      return;
    }
    await supabaseRepo.resetForReanalysis(userId, subjectId, job);
  },

  async getProgress(userId: string, subjectId?: string): Promise<TopicProgress[]> {
    if (!this.isLiveSupabase()) {
      const db = localRepo.readDb();
      return db.progress.filter((p) => p.userId === userId && (!subjectId || p.subjectId === subjectId));
    }
    return supabaseRepo.getProgress(userId, subjectId);
  },

  async upsertProgress(entry: TopicProgress): Promise<TopicProgress> {
    if (!this.isLiveSupabase()) {
      const db = localRepo.readDb();
      const idx = db.progress.findIndex((p) => p.userId === entry.userId && p.topicId === entry.topicId);
      if (idx >= 0) db.progress[idx] = entry;
      else db.progress.push(entry);

      const tIdx = db.topics.findIndex((t) => t.id === entry.topicId && t.userId === entry.userId);
      if (tIdx >= 0) db.topics[tIdx].isCompleted = entry.completed;
      localRepo.writeDb(db);
      return entry;
    }
    return supabaseRepo.upsertProgress(entry);
  },

  async logUsage(entry: Omit<UsageLog, "id" | "createdAt">): Promise<void> {
    if (!this.isLiveSupabase()) {
      const db = localRepo.readDb();
      db.usageLogs.unshift({
        ...entry,
        id: crypto.randomUUID(),
        createdAt: new Date().toISOString(),
      });
      localRepo.writeDb(db);
      return;
    }
    await supabaseRepo.logUsage(entry);
  },

  async getQuotaCounts(userId: string): Promise<{
    monthlyUploads: number;
    dailyAiCalls: number;
    monthlyExams: number;
  }> {
    if (!this.isLiveSupabase()) {
      const db = localRepo.readDb();
      const monthPrefix = new Date().toISOString().slice(0, 7);
      const today = new Date().toISOString().slice(0, 10);
      return {
        monthlyUploads: db.documents.filter((d) => d.userId === userId && d.createdAt.startsWith(monthPrefix)).length,
        dailyAiCalls: db.usageLogs.filter((u) => u.userId === userId && u.createdAt.startsWith(today)).length,
        monthlyExams: db.exams.filter((e) => e.userId === userId && e.createdAt.startsWith(monthPrefix)).length,
      };
    }
    return supabaseRepo.getQuotaCounts(userId);
  },

  async getDocuments(userId: string, subjectId: string): Promise<StudyDocument[]> {
    if (!this.isLiveSupabase()) {
      return localRepo.readDb().documents.filter((d) => d.userId === userId && d.subjectId === subjectId);
    }
    return supabaseRepo.getDocuments(userId, subjectId);
  },

  async getDocumentPages(userId: string, subjectId: string): Promise<DocumentPage[]> {
    if (!this.isLiveSupabase()) {
      const db = localRepo.readDb();
      const docIds = new Set(db.documents.filter((d) => d.userId === userId && d.subjectId === subjectId).map((d) => d.id));
      return db.documentPages.filter((p) => p.userId === userId && docIds.has(p.documentId));
    }
    return supabaseRepo.getDocumentPages(userId, subjectId);
  },

  async getJobs(userId: string, subjectId?: string): Promise<DocumentJob[]> {
    if (!this.isLiveSupabase()) {
      return localRepo
        .readDb()
        .documentJobs.filter((j) => j.userId === userId && (!subjectId || j.subjectId === subjectId))
        .sort((a, b) => b.startedAt.localeCompare(a.startedAt));
    }
    return supabaseRepo.getJobs(userId, subjectId);
  },

  async getQuizAttempts(userId: string, subjectId?: string): Promise<QuizAttempt[]> {
    if (!this.isLiveSupabase()) {
      return localRepo
        .readDb()
        .quizAttempts.filter((q) => q.userId === userId && (!subjectId || q.subjectId === subjectId));
    }
    return supabaseRepo.getQuizAttempts(userId, subjectId);
  },

  async saveQuizAttempt(attempt: QuizAttempt): Promise<QuizAttempt> {
    if (!this.isLiveSupabase()) {
      const db = localRepo.readDb();
      db.quizAttempts.unshift(attempt);
      localRepo.writeDb(db);
      return attempt;
    }
    return supabaseRepo.saveQuizAttempt(attempt);
  },

  async getGameSessions(userId: string, topicId?: string): Promise<GameSession[]> {
    if (!this.isLiveSupabase()) {
      return localRepo
        .readDb()
        .gameSessions.filter((g) => g.userId === userId && (!topicId || g.topicId === topicId));
    }
    return supabaseRepo.getGameSessions(userId, topicId);
  },

  async saveGameSession(session: GameSession): Promise<GameSession> {
    if (!this.isLiveSupabase()) {
      const db = localRepo.readDb();
      db.gameSessions.unshift(session);
      localRepo.writeDb(db);
      return session;
    }
    return supabaseRepo.saveGameSession(session);
  },

  async saveExamPaper(paper: ExamPaper): Promise<ExamPaper> {
    if (!this.isLiveSupabase()) {
      const db = localRepo.readDb();
      db.exams.unshift(paper);
      localRepo.writeDb(db);
      return paper;
    }
    return supabaseRepo.saveExamPaper(paper);
  },

  async getExamPaper(userId: string, examId: string): Promise<ExamPaper | null> {
    if (!this.isLiveSupabase()) {
      return localRepo.readDb().exams.find((e) => e.id === examId && e.userId === userId) ?? null;
    }
    return supabaseRepo.getExamPaper(userId, examId);
  },

  async saveExamAttempt(attempt: ExamAttempt): Promise<ExamAttempt> {
    if (!this.isLiveSupabase()) {
      const db = localRepo.readDb();
      const idx = db.examAttempts.findIndex((a) => a.id === attempt.id);
      if (idx >= 0) db.examAttempts[idx] = attempt;
      else db.examAttempts.unshift(attempt);
      localRepo.writeDb(db);
      return attempt;
    }
    return supabaseRepo.saveExamAttempt(attempt);
  },

  async getExamAttempts(userId: string, subjectId?: string): Promise<ExamAttempt[]> {
    if (!this.isLiveSupabase()) {
      return localRepo
        .readDb()
        .examAttempts.filter((a) => a.userId === userId && (!subjectId || a.subjectId === subjectId));
    }
    return supabaseRepo.getExamAttempts(userId, subjectId);
  },

  async createReport(report: Omit<ContentReport, "id" | "status" | "createdAt">): Promise<ContentReport> {
    if (!this.isLiveSupabase()) {
      const item: ContentReport = {
        ...report,
        id: crypto.randomUUID(),
        status: "open",
        createdAt: new Date().toISOString(),
      };
      const db = localRepo.readDb();
      db.contentReports.unshift(item);
      localRepo.writeDb(db);
      return item;
    }
    return supabaseRepo.createReport(report);
  },

  async createSubscription(sub: Omit<SubscriptionRecord, "id" | "createdAt">): Promise<SubscriptionRecord> {
    if (!this.isLiveSupabase()) {
      const rec: SubscriptionRecord = {
        ...sub,
        id: crypto.randomUUID(),
        createdAt: new Date().toISOString(),
      };
      const db = localRepo.readDb();
      db.subscriptions.unshift(rec);
      localRepo.writeDb(db);
      return rec;
    }
    return supabaseRepo.createSubscription(sub);
  },

  async getGlobalLeaderboard(currentUserId: string, limit = 10) {
    if (!this.isLiveSupabase()) {
      const db = localRepo.readDb();
      return db.profiles
        .filter((p) => p.leaderboardOptIn)
        .sort((a, b) => b.xp - a.xp)
        .slice(0, limit)
        .map((p, idx) => ({
          rank: idx + 1,
          nickname: p.nickname || "Learner",
          xp: p.xp,
          level: p.level,
          streakDays: p.streakDays,
          isMe: p.id === currentUserId,
        }));
    }
    return supabaseRepo.getGlobalLeaderboard(currentUserId, limit);
  },

  async createSharedChallenge(entry: SharedChallenge & { creatorUserId?: string }): Promise<SharedChallenge> {
    if (!this.isLiveSupabase()) {
      const db = localRepo.readDb();
      const list = db.sharedChallenges ?? [];
      list.unshift(entry);
      db.sharedChallenges = list.slice(0, 200);
      localRepo.writeDb(db);
      return entry;
    }
    return supabaseRepo.createSharedChallenge(entry);
  },

  async getSharedChallenge(id: string): Promise<SharedChallenge | null> {
    if (!this.isLiveSupabase()) {
      return (localRepo.readDb().sharedChallenges ?? []).find((c) => c.id === id) ?? null;
    }
    return supabaseRepo.getSharedChallenge(id);
  },

  async getExamRoomByCode(code: string): Promise<ExamRoom | null> {
    if (!this.isLiveSupabase()) {
      return (
        (localRepo.readDb().examRooms ?? []).find(
          (r) => r.roomCode.toUpperCase() === code.trim().toUpperCase()
        ) ?? null
      );
    }
    return supabaseRepo.getExamRoomByCode(code);
  },

  async createExamRoom(room: ExamRoom): Promise<ExamRoom> {
    if (!this.isLiveSupabase()) {
      const db = localRepo.readDb();
      const list = db.examRooms ?? [];
      list.unshift(room);
      db.examRooms = list.slice(0, 100);
      localRepo.writeDb(db);
      return room;
    }
    return supabaseRepo.createExamRoom(room);
  },

  async addExamRoomEntry(roomCode: string, entry: ExamRoomEntry): Promise<ExamRoom | null> {
    if (!this.isLiveSupabase()) {
      const db = localRepo.readDb();
      const target = (db.examRooms ?? []).find(
        (r) => r.roomCode.toUpperCase() === roomCode.trim().toUpperCase()
      );
      if (!target) return null;
      if (!target.entries.some((e) => e.userId === entry.userId)) {
        target.entries.push(entry);
        target.entries.sort((a, b) => b.score - a.score || a.timeTakenSec - b.timeTakenSec);
        localRepo.writeDb(db);
      }
      return target;
    }
    return supabaseRepo.addExamRoomEntry(roomCode, entry);
  },

  async getFriendsHubData(user: UserProfile) {
    if (!this.isLiveSupabase()) {
      const db = localRepo.readDb();
      const friendships = db.friendships ?? [];
      const friendIdSet = new Set<string>();
      friendships.forEach((f) => {
        if (f.status !== "accepted") return;
        if (f.userId === user.id) friendIdSet.add(f.friendId);
        if (f.friendId === user.id) friendIdSet.add(f.userId);
      });

      const computeAvg = (uid: string) => {
        const atts = db.examAttempts.filter((a) => a.userId === uid && a.totalMarks > 0);
        if (atts.length === 0) return 0;
        return Math.round(
          atts.reduce((sum, a) => sum + (a.totalScore / a.totalMarks) * 100, 0) / atts.length
        );
      };

      const toPeer = (p: UserProfile) => ({
        id: p.id,
        nickname: p.nickname || p.fullName || "Learner",
        classLevel: p.classLevel,
        xp: p.xp,
        level: p.level,
        streakDays: p.streakDays,
        badges: p.badges,
        friendCode: getFriendCodeForUser(p.id),
        examAvgPct: computeAvg(p.id),
      });

      const friends = db.profiles.filter((p) => friendIdSet.has(p.id)).map(toPeer);
      const discoverablePeers = db.profiles
        .filter((p) => p.id !== user.id && !friendIdSet.has(p.id))
        .slice(0, 8)
        .map(toPeer);
      const leaderboard = [toPeer(user), ...friends]
        .sort((a, b) => b.xp - a.xp || b.streakDays - a.streakDays)
        .map((p, idx) => ({ ...p, rank: idx + 1, isMe: p.id === user.id }));
      const profileMap = new Map(db.profiles.map((p) => [p.id, p]));
      const squads = (db.studySquads ?? [])
        .filter((s) => s.memberIds.includes(user.id) || s.creatorId === user.id || s.id === "sq_demo_boards")
        .map((s) => ({
          ...s,
          isMember: s.memberIds.includes(user.id),
          members: s.memberIds
            .map((id) => profileMap.get(id))
            .filter((p): p is UserProfile => Boolean(p))
            .map(toPeer),
        }));
      const visibleHostIds = new Set([user.id, ...friendIdSet]);
      const examRooms = (db.examRooms ?? [])
        .filter((r) => visibleHostIds.has(r.hostUserId) || r.entries.some((e) => e.userId === user.id))
        .slice(0, 20);

      return {
        myFriendCode: getFriendCodeForUser(user.id),
        friends,
        discoverablePeers,
        leaderboard,
        squads,
        examRooms,
      };
    }
    return supabaseRepo.getFriendsHubData(user);
  },

  async addFriendByCode(userId: string, code: string) {
    if (!this.isLiveSupabase()) {
      const db = localRepo.readDb();
      const normalized = code.toUpperCase().replace(/\s+/g, "");
      const target = db.profiles.find(
        (p) =>
          p.id !== userId &&
          (getFriendCodeForUser(p.id) === normalized ||
            (p.nickname && p.nickname.toUpperCase() === normalized))
      );
      if (!target) return null;
      const list = db.friendships ?? [];
      if (
        !list.some(
          (f) =>
            (f.userId === userId && f.friendId === target.id) ||
            (f.userId === target.id && f.friendId === userId)
        )
      ) {
        list.unshift({
          id: crypto.randomUUID(),
          userId,
          friendId: target.id,
          status: "accepted",
          createdAt: new Date().toISOString(),
        });
        db.friendships = list;
        localRepo.writeDb(db);
      }
      return {
        id: target.id,
        nickname: target.nickname || target.fullName || "Learner",
        classLevel: target.classLevel,
        xp: target.xp,
        level: target.level,
        streakDays: target.streakDays,
        badges: target.badges,
        friendCode: getFriendCodeForUser(target.id),
        examAvgPct: 0,
      };
    }
    return supabaseRepo.addFriendByCode(userId, code);
  },

  async removeFriend(userId: string, friendId: string): Promise<void> {
    if (!this.isLiveSupabase()) {
      const db = localRepo.readDb();
      db.friendships = (db.friendships ?? []).filter(
        (f) =>
          !(
            (f.userId === userId && f.friendId === friendId) ||
            (f.userId === friendId && f.friendId === userId)
          )
      );
      localRepo.writeDb(db);
      return;
    }
    await supabaseRepo.removeFriend(userId, friendId);
  },

  async createStudySquad(
    user: UserProfile,
    name: string,
    goal: string,
    durationMinutes: number
  ): Promise<StudySquad> {
    if (!this.isLiveSupabase()) {
      const db = localRepo.readDb();
      const squad: StudySquad = {
        id: crypto.randomUUID(),
        code: `SQ-${crypto.randomBytes(2).toString("hex").toUpperCase()}`,
        name,
        goal,
        creatorId: user.id,
        memberIds: [user.id],
        focusTimer: { running: false, durationMinutes },
        nudges: [
          {
            id: crypto.randomUUID(),
            fromUserId: user.id,
            fromNickname: user.nickname || user.fullName || "Host",
            message: `Created squad "${name}" — share code to study together!`,
            createdAt: new Date().toISOString(),
          },
        ],
        createdAt: new Date().toISOString(),
      };
      const squads = db.studySquads ?? [];
      squads.unshift(squad);
      db.studySquads = squads;
      localRepo.writeDb(db);
      return squad;
    }
    return supabaseRepo.createStudySquad(user, name, goal, durationMinutes);
  },

  async joinStudySquad(userId: string, code: string): Promise<StudySquad | null> {
    if (!this.isLiveSupabase()) {
      const db = localRepo.readDb();
      const normalized = code.toUpperCase().replace(/\s+/g, "");
      const squad = (db.studySquads ?? []).find((s) => s.code.toUpperCase() === normalized);
      if (!squad) return null;
      if (!squad.memberIds.includes(userId)) {
        const prof = db.profiles.find((p) => p.id === userId);
        squad.memberIds.push(userId);
        squad.nudges.unshift({
          id: crypto.randomUUID(),
          fromUserId: userId,
          fromNickname: prof?.nickname || "Learner",
          message: "Joined the study squad!",
          createdAt: new Date().toISOString(),
        });
        squad.nudges = squad.nudges.slice(0, 20);
        localRepo.writeDb(db);
      }
      return squad;
    }
    return supabaseRepo.joinStudySquad(userId, code);
  },

  async toggleSquadTimer(
    userId: string,
    squadId: string,
    running: boolean,
    activeTopicTitle?: string
  ): Promise<StudySquad | null> {
    if (!this.isLiveSupabase()) {
      const db = localRepo.readDb();
      const squad = (db.studySquads ?? []).find((s) => s.id === squadId);
      if (!squad) return null;
      if (!squad.memberIds.includes(userId)) squad.memberIds.push(userId);
      squad.focusTimer = {
        ...squad.focusTimer,
        running,
        startedAt: running ? new Date().toISOString() : undefined,
        activeTopicTitle: activeTopicTitle ?? squad.focusTimer.activeTopicTitle,
      };
      localRepo.writeDb(db);
      return squad;
    }
    return supabaseRepo.toggleSquadTimer(userId, squadId, running, activeTopicTitle);
  },

  async sendSquadNudge(user: UserProfile, squadId: string, message: string): Promise<StudySquad | null> {
    if (!this.isLiveSupabase()) {
      const db = localRepo.readDb();
      const squad = (db.studySquads ?? []).find((s) => s.id === squadId);
      if (!squad) return null;
      if (!squad.memberIds.includes(user.id)) squad.memberIds.push(user.id);
      squad.nudges.unshift({
        id: crypto.randomUUID(),
        fromUserId: user.id,
        fromNickname: user.nickname || user.fullName || "Friend",
        message,
        createdAt: new Date().toISOString(),
      });
      squad.nudges = squad.nudges.slice(0, 20);
      localRepo.writeDb(db);
      return squad;
    }
    return supabaseRepo.sendSquadNudge(user, squadId, message);
  },

  async getAdminOverview() {
    if (!this.isLiveSupabase()) {
      const db = localRepo.readDb();
      const plans = localRepo.getPlans();
      const usageByUser = new Map<string, { calls: number; tokens: number; costInr: number }>();
      for (const log of db.usageLogs) {
        const prev = usageByUser.get(log.userId) ?? { calls: 0, tokens: 0, costInr: 0 };
        usageByUser.set(log.userId, {
          calls: prev.calls + 1,
          tokens: prev.tokens + log.inputTokens + log.outputTokens,
          costInr: Number((prev.costInr + log.estimatedCostInr).toFixed(4)),
        });
      }
      const users = db.profiles.map((p) => ({
        ...p,
        usage: usageByUser.get(p.id) ?? { calls: 0, tokens: 0, costInr: 0 },
      }));
      const totalRevenueInr = db.subscriptions
        .filter((s) => s.status === "active")
        .reduce((sum, s) => sum + s.amountInr, 0);
      const proCount = db.profiles.filter((p) => p.planSlug !== "free").length;
      const subjectCounts = new Map<string, number>();
      db.subjects.forEach((s) => subjectCounts.set(s.title, (subjectCounts.get(s.title) ?? 0) + 1));
      const popularSubjects = Array.from(subjectCounts.entries())
        .map(([title, count]) => ({ title, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 5);

      return {
        users,
        plans,
        reports: db.contentReports,
        auditLogs: db.adminAudit.slice(0, 20),
        analytics: {
          totalUsers: db.profiles.length,
          proUsers: proCount,
          conversionRatePct:
            db.profiles.length > 0 ? Math.round((proCount / db.profiles.length) * 100) : 0,
          totalSubjects: db.subjects.length,
          totalExamsTaken: db.examAttempts.length,
          totalRevenueInr,
          totalAiCalls: db.usageLogs.length,
          totalAiCostInr: Number(
            db.usageLogs.reduce((sum, l) => sum + l.estimatedCostInr, 0).toFixed(4)
          ),
          popularSubjects,
        },
      };
    }
    return supabaseRepo.getAdminOverview();
  },

  async logAdminAudit(entry: {
    adminUserId: string;
    action: string;
    targetType: string;
    targetId: string;
    details: Record<string, unknown>;
  }): Promise<void> {
    if (!this.isLiveSupabase()) {
      const db = localRepo.readDb();
      db.adminAudit.unshift({
        ...entry,
        id: crypto.randomUUID(),
        createdAt: new Date().toISOString(),
      });
      localRepo.writeDb(db);
      return;
    }
    await supabaseRepo.logAdminAudit(entry);
  },

  async resolveReportByAdmin(
    reportId: string,
    status: "reviewed" | "resolved",
    adminUserId: string
  ): Promise<void> {
    if (!this.isLiveSupabase()) {
      const db = localRepo.readDb();
      const rep = db.contentReports.find((r) => r.id === reportId);
      if (rep) rep.status = status;
      db.adminAudit.unshift({
        id: crypto.randomUUID(),
        adminUserId,
        action: "resolve_report",
        targetType: "content_report",
        targetId: reportId,
        details: { status },
        createdAt: new Date().toISOString(),
      });
      localRepo.writeDb(db);
      return;
    }
    await supabaseRepo.resolveReport(reportId, status, adminUserId);
  },
};
