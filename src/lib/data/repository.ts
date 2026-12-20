import type {
  Chapter,
  ContentReport,
  DocumentJob,
  DocumentPage,
  ExamAttempt,
  ExamPaper,
  GameSession,
  Language,
  PlanRecord,
  QuestionItem,
  QuizAttempt,
  StudyDocument,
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
import { localRepo } from "./local-repo";

/**
 * Unified repository facade.
 * Uses local JSON store in demo/sandbox mode and seamlessly switches to Supabase Postgres
 * when NEXT_PUBLIC_SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY are configured (and DEMO_MODE !== 'true').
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
        id: `xp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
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
    const supa = createServiceRoleSupabaseClient();
    const { data } = await supa.from("plans").select("*").order("price_inr", { ascending: true });
    if (!data || data.length === 0) return localRepo.getPlans();
    return data.map((p) => ({
      slug: p.slug as PlanSlug,
      name: p.name,
      tagline: p.tagline,
      priceInr: p.price_inr,
      billingCycle: p.billing_cycle,
      limits: p.limits_json,
      features: p.features_json,
      isActive: p.is_active,
    }));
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

  async getSyllabus(userId: string, subjectId: string): Promise<{ chapters: Chapter[]; topics: Topic[] }> {
    return localRepo.getSyllabus(userId, subjectId);
  },

  async getTopic(userId: string, topicId: string): Promise<Topic | null> {
    return localRepo.getTopic(userId, topicId);
  },

  async getTopicContent(userId: string, topicId: string, language: Language): Promise<TopicContent | null> {
    return localRepo.getTopicContent(userId, topicId, language);
  },

  async saveTopicContent(content: TopicContent): Promise<TopicContent> {
    return localRepo.saveTopicContent(content);
  },

  async getQuestions(userId: string, filter: { subjectId?: string; topicId?: string; language?: Language }): Promise<QuestionItem[]> {
    return localRepo.getQuestions(userId, filter);
  },

  async addQuestions(items: QuestionItem[]): Promise<void> {
    localRepo.addQuestions(items);
  },

  async getProgress(userId: string, subjectId?: string): Promise<TopicProgress[]> {
    const db = localRepo.readDb();
    return db.progress.filter((p) => p.userId === userId && (!subjectId || p.subjectId === subjectId));
  },

  async upsertProgress(entry: TopicProgress): Promise<TopicProgress> {
    const db = localRepo.readDb();
    const idx = db.progress.findIndex((p) => p.userId === entry.userId && p.topicId === entry.topicId);
    if (idx >= 0) db.progress[idx] = entry;
    else db.progress.push(entry);

    const tIdx = db.topics.findIndex((t) => t.id === entry.topicId && t.userId === entry.userId);
    if (tIdx >= 0) db.topics[tIdx].isCompleted = entry.completed;

    localRepo.writeDb(db);
    return entry;
  },

  async logUsage(entry: Omit<UsageLog, "id" | "createdAt">): Promise<void> {
    const db = localRepo.readDb();
    db.usageLogs.unshift({
      ...entry,
      id: `use_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      createdAt: new Date().toISOString(),
    });
    localRepo.writeDb(db);
  },

  async getDocuments(userId: string, subjectId: string): Promise<StudyDocument[]> {
    return localRepo.readDb().documents.filter((d) => d.userId === userId && d.subjectId === subjectId);
  },

  async getDocumentPages(userId: string, subjectId: string): Promise<DocumentPage[]> {
    const db = localRepo.readDb();
    const docIds = new Set(db.documents.filter((d) => d.userId === userId && d.subjectId === subjectId).map((d) => d.id));
    return db.documentPages.filter((p) => p.userId === userId && docIds.has(p.documentId));
  },

  async getJobs(userId: string, subjectId?: string): Promise<DocumentJob[]> {
    return localRepo
      .readDb()
      .documentJobs.filter((j) => j.userId === userId && (!subjectId || j.subjectId === subjectId))
      .sort((a, b) => b.startedAt.localeCompare(a.startedAt));
  },

  async getQuizAttempts(userId: string, subjectId?: string): Promise<QuizAttempt[]> {
    return localRepo
      .readDb()
      .quizAttempts.filter((q) => q.userId === userId && (!subjectId || q.subjectId === subjectId));
  },

  async saveQuizAttempt(attempt: QuizAttempt): Promise<QuizAttempt> {
    const db = localRepo.readDb();
    db.quizAttempts.unshift(attempt);
    localRepo.writeDb(db);
    return attempt;
  },

  async getGameSessions(userId: string, topicId?: string): Promise<GameSession[]> {
    return localRepo
      .readDb()
      .gameSessions.filter((g) => g.userId === userId && (!topicId || g.topicId === topicId));
  },

  async saveGameSession(session: GameSession): Promise<GameSession> {
    const db = localRepo.readDb();
    db.gameSessions.unshift(session);
    localRepo.writeDb(db);
    return session;
  },

  async saveExamPaper(paper: ExamPaper): Promise<ExamPaper> {
    const db = localRepo.readDb();
    db.exams.unshift(paper);
    localRepo.writeDb(db);
    return paper;
  },

  async getExamPaper(userId: string, examId: string): Promise<ExamPaper | null> {
    return localRepo.readDb().exams.find((e) => e.id === examId && e.userId === userId) ?? null;
  },

  async saveExamAttempt(attempt: ExamAttempt): Promise<ExamAttempt> {
    const db = localRepo.readDb();
    const idx = db.examAttempts.findIndex((a) => a.id === attempt.id);
    if (idx >= 0) db.examAttempts[idx] = attempt;
    else db.examAttempts.unshift(attempt);
    localRepo.writeDb(db);
    return attempt;
  },

  async getExamAttempts(userId: string, subjectId?: string): Promise<ExamAttempt[]> {
    return localRepo
      .readDb()
      .examAttempts.filter((a) => a.userId === userId && (!subjectId || a.subjectId === subjectId));
  },

  async createReport(report: Omit<ContentReport, "id" | "status" | "createdAt">): Promise<ContentReport> {
    const item: ContentReport = {
      ...report,
      id: `rep_${Date.now()}`,
      status: "open",
      createdAt: new Date().toISOString(),
    };
    const db = localRepo.readDb();
    db.contentReports.unshift(item);
    localRepo.writeDb(db);
    return item;
  },

  async createSubscription(sub: Omit<SubscriptionRecord, "id" | "createdAt">): Promise<SubscriptionRecord> {
    const rec: SubscriptionRecord = {
      ...sub,
      id: `sub_${Date.now()}`,
      createdAt: new Date().toISOString(),
    };
    const db = localRepo.readDb();
    db.subscriptions.unshift(rec);
    localRepo.writeDb(db);
    return rec;
  },
};
