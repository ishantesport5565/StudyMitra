import crypto from "node:crypto";
import type { PlanSlug } from "../../../config/plans.config";
import { createServiceRoleSupabaseClient } from "../supabase/server";
import { createDemoSubjectBundle, DEFAULT_PLAN_RECORDS } from "./seed-data";
import { getFriendCodeForUser, type SharedChallenge } from "./local-repo";
import type {
  AdminAuditLog,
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

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = Record<string, any>;

function mapProfile(r: Row): UserProfile {
  return {
    id: r.id,
    email: r.email ?? "",
    fullName: r.full_name ?? "Student",
    nickname: r.nickname ?? "Learner",
    classLevel: r.class_level ?? "class_10",
    preferredLanguage: (r.preferred_language ?? "en") as Language,
    examGoal: r.exam_goal ?? "",
    role: r.role ?? "student",
    planSlug: r.plan_slug ?? "free",
    xp: r.xp ?? 0,
    level: r.level ?? 1,
    streakDays: r.streak_days ?? 1,
    lastActiveDate: r.last_active_date ?? new Date().toISOString().slice(0, 10),
    leaderboardOptIn: Boolean(r.leaderboard_opt_in),
    onboardingCompleted: Boolean(r.onboarding_completed),
    tourCompleted: Boolean(r.tour_completed),
    badges: Array.isArray(r.badges) ? r.badges : [],
    createdAt: r.created_at ?? new Date().toISOString(),
  };
}

function mapSubject(r: Row): Subject {
  return {
    id: r.id,
    userId: r.user_id,
    title: r.title,
    description: r.description ?? "",
    classLevel: r.class_level ?? "class_10",
    examGoal: r.exam_goal ?? "",
    accentColor: r.accent_color ?? "#4F46E5",
    isDemo: Boolean(r.is_demo),
    createdAt: r.created_at ?? new Date().toISOString(),
  };
}

function mapTopic(r: Row): Topic {
  return {
    id: r.id,
    chapterId: r.chapter_id,
    subjectId: r.subject_id,
    userId: r.user_id,
    title: r.title,
    subtopics: Array.isArray(r.subtopics_json) ? r.subtopics_json : [],
    sourcePages: Array.isArray(r.source_pages_json) ? r.source_pages_json : [],
    weightage: Number(r.weightage ?? 5),
    orderIndex: Number(r.order_index ?? 0),
    isCompleted: Boolean(r.is_completed),
  };
}

function mapQuestion(r: Row): QuestionItem {
  return {
    id: r.id,
    topicId: r.topic_id,
    subjectId: r.subject_id,
    userId: r.user_id,
    language: r.language as Language,
    qType: r.q_type,
    difficulty: r.difficulty,
    marks: Number(r.marks ?? 1),
    prompt: r.prompt,
    options: r.options_json ?? undefined,
    matchPairs: r.match_pairs_json ?? undefined,
    correctAnswer: r.correct_answer_text,
    hint: r.hint ?? undefined,
    explanation: r.explanation ?? "",
    rubricPoints: r.rubric_json ?? undefined,
    modelAnswer: r.model_answer ?? undefined,
    sourcePage: r.source_page ?? undefined,
  };
}

function mapExamRoom(r: Row): ExamRoom {
  return {
    id: r.id,
    roomCode: r.room_code,
    title: r.title,
    hostUserId: r.host_user_id,
    hostNickname: r.host_nickname,
    subjectTitle: r.subject_title,
    squadId: r.squad_id ?? undefined,
    paper: r.paper_json as ExamPaper,
    entries: Array.isArray(r.entries_json) ? (r.entries_json as ExamRoomEntry[]) : [],
    createdAt: r.created_at ?? new Date().toISOString(),
  };
}

function mapStudySquad(r: Row): StudySquad {
  return {
    id: r.id,
    code: r.code,
    name: r.name,
    goal: r.goal ?? "",
    creatorId: r.creator_id,
    memberIds: Array.isArray(r.member_ids) ? r.member_ids : [],
    focusTimer: r.focus_timer ?? { running: false, durationMinutes: 25 },
    nudges: Array.isArray(r.nudges) ? r.nudges : [],
    createdAt: r.created_at ?? new Date().toISOString(),
  };
}

export const supabaseRepo = {
  async ensureProfileRow(input: { id: string; email?: string; fullName?: string }): Promise<UserProfile> {
    const supa = createServiceRoleSupabaseClient();
    const { data: existing } = await supa.from("profiles").select("*").eq("id", input.id).maybeSingle();
    if (existing) return mapProfile(existing);

    const row = {
      id: input.id,
      email: input.email ?? "",
      full_name: input.fullName ?? "Student",
      nickname: (input.email?.split("@")[0] || "Learner").slice(0, 24),
    };
    const { data } = await supa.from("profiles").upsert(row).select("*").single();
    return mapProfile(data ?? row);
  },

  async ensureDefaultPlans(): Promise<PlanRecord[]> {
    const supa = createServiceRoleSupabaseClient();
    const { data } = await supa.from("plans").select("*").order("price_inr", { ascending: true });
    if (data && data.length >= DEFAULT_PLAN_RECORDS.length) {
      return data.map((p: Row) => ({
        slug: p.slug as PlanSlug,
        name: p.name,
        tagline: p.tagline,
        priceInr: p.price_inr,
        billingCycle: p.billing_cycle,
        limits: p.limits_json,
        features: p.features_json ?? [],
        isActive: p.is_active,
      }));
    }

    await supa.from("plans").upsert(
      DEFAULT_PLAN_RECORDS.map((p) => ({
        slug: p.slug,
        name: p.name,
        tagline: p.tagline,
        price_inr: p.priceInr,
        billing_cycle: p.billingCycle,
        limits_json: p.limits,
        features_json: p.features,
        is_active: p.isActive,
      }))
    );
    return DEFAULT_PLAN_RECORDS;
  },

  async updatePlan(slug: PlanSlug, patch: Partial<PlanRecord>, adminUserId: string): Promise<PlanRecord | null> {
    const supa = createServiceRoleSupabaseClient();
    const plans = await this.ensureDefaultPlans();
    const current = plans.find((p) => p.slug === slug);
    if (!current) return null;

    const merged = { ...current, ...patch };
    await supa
      .from("plans")
      .update({
        name: merged.name,
        tagline: merged.tagline,
        price_inr: merged.priceInr,
        billing_cycle: merged.billingCycle,
        limits_json: merged.limits,
        features_json: merged.features,
        is_active: merged.isActive,
        updated_at: new Date().toISOString(),
      })
      .eq("slug", slug);

    await supa.from("admin_audit").insert({
      admin_user_id: adminUserId,
      action: "update_plan",
      target_type: "plan",
      target_id: slug,
      details_json: patch as Row,
    });

    return merged;
  },

  async uploadPrivateFile(
    bucket: "study-materials" | "answer-sheets",
    storagePath: string,
    buffer: Buffer,
    mimeType: string
  ): Promise<void> {
    const supa = createServiceRoleSupabaseClient();
    const { error } = await supa.storage.from(bucket).upload(storagePath, buffer, {
      contentType: mimeType || "application/octet-stream",
      upsert: true,
    });
    if (error) {
      throw new Error(`Private storage upload failed: ${error.message}`);
    }
  },

  async downloadPrivateFile(
    bucket: "study-materials" | "answer-sheets",
    storagePath: string
  ): Promise<Buffer | null> {
    const supa = createServiceRoleSupabaseClient();
    const { data, error } = await supa.storage.from(bucket).download(storagePath);
    if (error || !data) return null;
    return Buffer.from(await data.arrayBuffer());
  },

  async deletePrivateFile(bucket: "study-materials" | "answer-sheets", storagePath: string): Promise<void> {
    const supa = createServiceRoleSupabaseClient();
    await supa.storage.from(bucket).remove([storagePath]);
  },

  async getSubjectById(userId: string, subjectId: string): Promise<Subject | null> {
    const supa = createServiceRoleSupabaseClient();
    const { data } = await supa
      .from("subjects")
      .select("*")
      .eq("id", subjectId)
      .eq("user_id", userId)
      .maybeSingle();
    return data ? mapSubject(data) : null;
  },

  async deleteSubject(userId: string, subjectId: string): Promise<boolean> {
    const supa = createServiceRoleSupabaseClient();
    const subject = await this.getSubjectById(userId, subjectId);
    if (!subject) return false;

    const docs = await this.getDocuments(userId, subjectId);
    if (docs.length > 0) {
      await supa.storage.from("study-materials").remove(docs.map((d) => d.storagePath));
    }
    await supa.from("subjects").delete().eq("id", subjectId).eq("user_id", userId);
    return true;
  },

  async loadDemoSubjectForUser(userId: string): Promise<Subject> {
    const supa = createServiceRoleSupabaseClient();
    const { data: existingDemo } = await supa
      .from("subjects")
      .select("*")
      .eq("user_id", userId)
      .eq("is_demo", true)
      .maybeSingle();
    if (existingDemo) return mapSubject(existingDemo);

    const bundle = createDemoSubjectBundle(userId);
    // Generate fresh UUIDs per user so multiple users can load the demo subject without PK collisions
    const newSubjectId = crypto.randomUUID();
    const chapterIdMap = new Map<string, string>();
    const topicIdMap = new Map<string, string>();

    bundle.chapters.forEach((c) => chapterIdMap.set(c.id, crypto.randomUUID()));
    bundle.topics.forEach((t) => topicIdMap.set(t.id, crypto.randomUUID()));

    const subjectRow = {
      id: newSubjectId,
      user_id: userId,
      title: bundle.subject.title,
      description: bundle.subject.description,
      class_level: bundle.subject.classLevel,
      exam_goal: bundle.subject.examGoal,
      accent_color: bundle.subject.accentColor,
      is_demo: true,
    };
    await supa.from("subjects").insert(subjectRow);

    await supa.from("chapters").insert(
      bundle.chapters.map((c) => ({
        id: chapterIdMap.get(c.id)!,
        subject_id: newSubjectId,
        user_id: userId,
        title: c.title,
        summary: c.summary,
        order_index: c.orderIndex,
      }))
    );

    await supa.from("topics").insert(
      bundle.topics.map((t) => ({
        id: topicIdMap.get(t.id)!,
        chapter_id: chapterIdMap.get(t.chapterId)!,
        subject_id: newSubjectId,
        user_id: userId,
        title: t.title,
        subtopics_json: t.subtopics,
        source_pages_json: t.sourcePages,
        weightage: t.weightage,
        order_index: t.orderIndex,
        is_completed: t.isCompleted,
      }))
    );

    await supa.from("topic_content").insert(
      bundle.contents.map((tc) => ({
        id: crypto.randomUUID(),
        topic_id: topicIdMap.get(tc.topicId)!,
        user_id: userId,
        language: tc.language,
        why_it_matters: tc.whyItMatters,
        learn_json: tc.sections,
        key_terms_json: tc.keyTerms,
        diagrams_json: tc.diagrams,
        summary_json: tc.summary,
        grounding_notice: tc.groundingNotice ?? null,
        version: tc.version,
      }))
    );

    await supa.from("question_bank").insert(
      bundle.questions.map((q) => ({
        id: crypto.randomUUID(),
        topic_id: topicIdMap.get(q.topicId)!,
        subject_id: newSubjectId,
        user_id: userId,
        language: q.language,
        q_type: q.qType,
        difficulty: q.difficulty,
        marks: q.marks,
        prompt: q.prompt,
        options_json: q.options ?? null,
        match_pairs_json: q.matchPairs ?? null,
        correct_answer_text: q.correctAnswer,
        hint: q.hint ?? null,
        explanation: q.explanation,
        rubric_json: q.rubricPoints ?? null,
        model_answer: q.modelAnswer ?? null,
        source_page: q.sourcePage ?? null,
      }))
    );

    if (bundle.progress.length > 0) {
      await supa.from("progress").insert(
        bundle.progress.map((pr) => ({
          id: crypto.randomUUID(),
          user_id: userId,
          subject_id: newSubjectId,
          topic_id: topicIdMap.get(pr.topicId)!,
          completed: pr.completed,
          mastery_score: pr.masteryScore,
          needs_revision: pr.needsRevision,
          weak_concepts_json: pr.weakConcepts,
          last_studied_at: pr.lastStudiedAt,
        }))
      );
    }

    return mapSubject({ ...subjectRow, created_at: new Date().toISOString() });
  },

  async getSyllabus(userId: string, subjectId: string): Promise<{ chapters: Chapter[]; topics: Topic[] }> {
    const supa = createServiceRoleSupabaseClient();
    const [{ data: chRows }, { data: tpRows }] = await Promise.all([
      supa.from("chapters").select("*").eq("subject_id", subjectId).eq("user_id", userId).order("order_index"),
      supa.from("topics").select("*").eq("subject_id", subjectId).eq("user_id", userId).order("order_index"),
    ]);
    return {
      chapters: (chRows ?? []).map((c: Row) => ({
        id: c.id,
        subjectId: c.subject_id,
        userId: c.user_id,
        title: c.title,
        summary: c.summary ?? "",
        orderIndex: Number(c.order_index ?? 0),
      })),
      topics: (tpRows ?? []).map(mapTopic),
    };
  },

  async getAllTopicsForUser(userId: string): Promise<Topic[]> {
    const supa = createServiceRoleSupabaseClient();
    const { data } = await supa
      .from("topics")
      .select("*")
      .eq("user_id", userId)
      .order("order_index");
    return (data ?? []).map(mapTopic);
  },

  async getTopic(userId: string, topicId: string): Promise<Topic | null> {
    const supa = createServiceRoleSupabaseClient();
    const { data } = await supa.from("topics").select("*").eq("id", topicId).eq("user_id", userId).maybeSingle();
    return data ? mapTopic(data) : null;
  },

  async getTopicContent(userId: string, topicId: string, language: Language): Promise<TopicContent | null> {
    const supa = createServiceRoleSupabaseClient();
    const { data } = await supa
      .from("topic_content")
      .select("*")
      .eq("topic_id", topicId)
      .eq("user_id", userId)
      .eq("language", language)
      .maybeSingle();
    if (!data) return null;
    return {
      id: data.id,
      topicId: data.topic_id,
      userId: data.user_id,
      language: data.language,
      whyItMatters: data.why_it_matters,
      sections: data.learn_json ?? [],
      keyTerms: data.key_terms_json ?? [],
      diagrams: data.diagrams_json ?? [],
      summary: data.summary_json,
      groundingNotice: data.grounding_notice ?? undefined,
      version: data.version ?? 1,
      updatedAt: data.updated_at,
    };
  },

  async saveTopicContent(content: TopicContent): Promise<TopicContent> {
    const supa = createServiceRoleSupabaseClient();
    const row = {
      id: content.id,
      topic_id: content.topicId,
      user_id: content.userId,
      language: content.language,
      why_it_matters: content.whyItMatters,
      learn_json: content.sections,
      key_terms_json: content.keyTerms,
      diagrams_json: content.diagrams,
      summary_json: content.summary,
      grounding_notice: content.groundingNotice ?? null,
      version: content.version,
      updated_at: content.updatedAt,
    };
    await supa.from("topic_content").upsert(row, { onConflict: "topic_id,language" });
    return content;
  },

  async getQuestions(
    userId: string,
    filter: { subjectId?: string; topicId?: string; language?: Language }
  ): Promise<QuestionItem[]> {
    const supa = createServiceRoleSupabaseClient();
    let q = supa.from("question_bank").select("*").eq("user_id", userId);
    if (filter.subjectId) q = q.eq("subject_id", filter.subjectId);
    if (filter.topicId) q = q.eq("topic_id", filter.topicId);
    if (filter.language) q = q.eq("language", filter.language);
    const { data } = await q;
    return (data ?? []).map(mapQuestion);
  },

  async addQuestions(items: QuestionItem[]): Promise<void> {
    if (items.length === 0) return;
    const supa = createServiceRoleSupabaseClient();
    await supa.from("question_bank").insert(
      items.map((q) => ({
        id: q.id,
        topic_id: q.topicId,
        subject_id: q.subjectId,
        user_id: q.userId,
        language: q.language,
        q_type: q.qType,
        difficulty: q.difficulty,
        marks: q.marks,
        prompt: q.prompt,
        options_json: q.options ?? null,
        match_pairs_json: q.matchPairs ?? null,
        correct_answer_text: q.correctAnswer,
        hint: q.hint ?? null,
        explanation: q.explanation,
        rubric_json: q.rubricPoints ?? null,
        model_answer: q.modelAnswer ?? null,
        source_page: q.sourcePage ?? null,
      }))
    );
  },

  async getDocuments(userId: string, subjectId: string): Promise<StudyDocument[]> {
    const supa = createServiceRoleSupabaseClient();
    const { data } = await supa
      .from("documents")
      .select("*")
      .eq("user_id", userId)
      .eq("subject_id", subjectId)
      .order("created_at", { ascending: false });
    return (data ?? []).map((d: Row) => ({
      id: d.id,
      userId: d.user_id,
      subjectId: d.subject_id,
      fileName: d.file_name,
      fileType: d.file_type,
      mimeType: d.mime_type,
      fileSizeBytes: Number(d.file_size_bytes),
      storagePath: d.storage_path,
      status: d.status,
      pageCount: d.page_count,
      errorMessage: d.error_message ?? undefined,
      createdAt: d.created_at,
    }));
  },

  async getDocumentPages(userId: string, subjectId: string): Promise<DocumentPage[]> {
    const supa = createServiceRoleSupabaseClient();
    const docs = await this.getDocuments(userId, subjectId);
    const docIds = docs.map((d) => d.id);
    if (docIds.length === 0) return [];
    const { data } = await supa
      .from("document_pages")
      .select("*")
      .eq("user_id", userId)
      .in("document_id", docIds)
      .order("page_number");
    return (data ?? []).map((p: Row) => ({
      id: p.id,
      documentId: p.document_id,
      userId: p.user_id,
      pageNumber: p.page_number,
      extractedText: p.extracted_text,
      hasDiagrams: Boolean(p.has_diagrams),
      hasFormulas: Boolean(p.has_formulas),
      languageDetected: p.language_detected ?? "en",
    }));
  },

  async createDocumentsAndJob(docs: StudyDocument[], job: DocumentJob): Promise<void> {
    const supa = createServiceRoleSupabaseClient();
    await supa.from("documents").insert(
      docs.map((d) => ({
        id: d.id,
        user_id: d.userId,
        subject_id: d.subjectId,
        file_name: d.fileName,
        file_type: d.fileType,
        mime_type: d.mimeType,
        file_size_bytes: d.fileSizeBytes,
        storage_path: d.storagePath,
        status: d.status,
        page_count: d.pageCount,
        error_message: d.errorMessage ?? null,
      }))
    );
    await supa.from("document_jobs").insert({
      id: job.id,
      user_id: job.userId,
      subject_id: job.subjectId,
      document_ids: job.documentIds,
      stage: job.stage,
      progress_pct: job.progressPct,
      message: job.message,
      error_message: job.errorMessage ?? null,
      started_at: job.startedAt,
    });
  },

  async getJob(userId: string, jobId: string): Promise<DocumentJob | null> {
    const supa = createServiceRoleSupabaseClient();
    const { data } = await supa
      .from("document_jobs")
      .select("*")
      .eq("id", jobId)
      .eq("user_id", userId)
      .maybeSingle();
    if (!data) return null;
    return {
      id: data.id,
      userId: data.user_id,
      subjectId: data.subject_id,
      documentIds: data.document_ids ?? [],
      stage: data.stage,
      progressPct: data.progress_pct,
      message: data.message,
      errorMessage: data.error_message ?? undefined,
      startedAt: data.started_at,
      completedAt: data.completed_at ?? undefined,
    };
  },

  async getJobByIdSystem(jobId: string): Promise<DocumentJob | null> {
    const supa = createServiceRoleSupabaseClient();
    const { data } = await supa.from("document_jobs").select("*").eq("id", jobId).maybeSingle();
    if (!data) return null;
    return {
      id: data.id,
      userId: data.user_id,
      subjectId: data.subject_id,
      documentIds: data.document_ids ?? [],
      stage: data.stage,
      progressPct: data.progress_pct,
      message: data.message,
      errorMessage: data.error_message ?? undefined,
      startedAt: data.started_at,
      completedAt: data.completed_at ?? undefined,
    };
  },

  async getJobs(userId: string, subjectId?: string): Promise<DocumentJob[]> {
    const supa = createServiceRoleSupabaseClient();
    let q = supa.from("document_jobs").select("*").eq("user_id", userId);
    if (subjectId) q = q.eq("subject_id", subjectId);
    const { data } = await q.order("started_at", { ascending: false });
    return (data ?? []).map((j: Row) => ({
      id: j.id,
      userId: j.user_id,
      subjectId: j.subject_id,
      documentIds: j.document_ids ?? [],
      stage: j.stage,
      progressPct: j.progress_pct,
      message: j.message,
      errorMessage: j.error_message ?? undefined,
      startedAt: j.started_at,
      completedAt: j.completed_at ?? undefined,
    }));
  },

  async updateJob(jobId: string, patch: Partial<DocumentJob>): Promise<void> {
    const supa = createServiceRoleSupabaseClient();
    const mapped: Row = {};
    if (patch.stage !== undefined) mapped.stage = patch.stage;
    if (patch.progressPct !== undefined) mapped.progress_pct = patch.progressPct;
    if (patch.message !== undefined) mapped.message = patch.message;
    if (patch.errorMessage !== undefined) mapped.error_message = patch.errorMessage;
    if (patch.completedAt !== undefined) mapped.completed_at = patch.completedAt;
    await supa.from("document_jobs").update(mapped).eq("id", jobId);
  },

  async completeIngestion(input: {
    userId: string;
    subjectId: string;
    docs: StudyDocument[];
    pages: DocumentPage[];
    chapters: Chapter[];
    topics: Topic[];
  }): Promise<void> {
    const supa = createServiceRoleSupabaseClient();
    if (input.pages.length > 0) {
      await supa.from("document_pages").insert(
        input.pages.map((p) => ({
          id: p.id,
          document_id: p.documentId,
          user_id: p.userId,
          page_number: p.pageNumber,
          extracted_text: p.extractedText,
          has_diagrams: p.hasDiagrams,
          has_formulas: p.hasFormulas,
          language_detected: p.languageDetected,
        }))
      );
    }

    for (const d of input.docs) {
      const count = Math.max(1, input.pages.filter((p) => p.documentId === d.id).length);
      await supa
        .from("documents")
        .update({ status: "ready", page_count: count })
        .eq("id", d.id)
        .eq("user_id", input.userId);
    }

    if (input.chapters.length > 0) {
      await supa.from("chapters").insert(
        input.chapters.map((c) => ({
          id: c.id,
          subject_id: c.subjectId,
          user_id: c.userId,
          title: c.title,
          summary: c.summary,
          order_index: c.orderIndex,
        }))
      );
    }

    if (input.topics.length > 0) {
      await supa.from("topics").insert(
        input.topics.map((t) => ({
          id: t.id,
          chapter_id: t.chapterId,
          subject_id: t.subjectId,
          user_id: t.userId,
          title: t.title,
          subtopics_json: t.subtopics,
          source_pages_json: t.sourcePages,
          weightage: t.weightage,
          order_index: t.orderIndex,
          is_completed: t.isCompleted,
        }))
      );
    }
  },

  async failDocuments(docIds: string[], errorMessage: string): Promise<void> {
    if (docIds.length === 0) return;
    const supa = createServiceRoleSupabaseClient();
    await supa
      .from("documents")
      .update({ status: "failed", error_message: errorMessage })
      .in("id", docIds);
  },

  async resetForReanalysis(userId: string, subjectId: string, job: DocumentJob): Promise<void> {
    const supa = createServiceRoleSupabaseClient();
    const docIds = job.documentIds;
    if (docIds.length > 0) {
      await supa.from("document_pages").delete().in("document_id", docIds).eq("user_id", userId);
      await supa
        .from("documents")
        .update({ status: "processing", error_message: null })
        .in("id", docIds)
        .eq("user_id", userId);
    }
    await supa.from("question_bank").delete().eq("subject_id", subjectId).eq("user_id", userId);
    await supa.from("chapters").delete().eq("subject_id", subjectId).eq("user_id", userId);
    await supa.from("document_jobs").insert({
      id: job.id,
      user_id: job.userId,
      subject_id: job.subjectId,
      document_ids: job.documentIds,
      stage: job.stage,
      progress_pct: job.progressPct,
      message: job.message,
      started_at: job.startedAt,
    });
  },

  async getProgress(userId: string, subjectId?: string): Promise<TopicProgress[]> {
    const supa = createServiceRoleSupabaseClient();
    let q = supa.from("progress").select("*").eq("user_id", userId);
    if (subjectId) q = q.eq("subject_id", subjectId);
    const { data } = await q;
    return (data ?? []).map((p: Row) => ({
      id: p.id,
      userId: p.user_id,
      subjectId: p.subject_id,
      topicId: p.topic_id,
      completed: Boolean(p.completed),
      masteryScore: Number(p.mastery_score ?? 0),
      needsRevision: Boolean(p.needs_revision),
      weakConcepts: p.weak_concepts_json ?? [],
      lastStudiedAt: p.last_studied_at,
    }));
  },

  async upsertProgress(entry: TopicProgress): Promise<TopicProgress> {
    const supa = createServiceRoleSupabaseClient();
    await supa.from("progress").upsert(
      {
        id: entry.id,
        user_id: entry.userId,
        subject_id: entry.subjectId,
        topic_id: entry.topicId,
        completed: entry.completed,
        mastery_score: entry.masteryScore,
        needs_revision: entry.needsRevision,
        weak_concepts_json: entry.weakConcepts,
        last_studied_at: entry.lastStudiedAt,
      },
      { onConflict: "user_id,topic_id" }
    );
    await supa
      .from("topics")
      .update({ is_completed: entry.completed })
      .eq("id", entry.topicId)
      .eq("user_id", entry.userId);
    return entry;
  },

  async logUsage(entry: Omit<UsageLog, "id" | "createdAt">): Promise<void> {
    const supa = createServiceRoleSupabaseClient();
    await supa.from("usage_logs").insert({
      user_id: entry.userId,
      action: entry.action,
      model: entry.model,
      input_tokens: entry.inputTokens,
      output_tokens: entry.outputTokens,
      estimated_cost_inr: entry.estimatedCostInr,
    });
  },

  async getQuotaCounts(userId: string): Promise<{
    monthlyUploads: number;
    dailyAiCalls: number;
    monthlyExams: number;
  }> {
    const supa = createServiceRoleSupabaseClient();
    const monthStart = `${new Date().toISOString().slice(0, 7)}-01T00:00:00.000Z`;
    const todayStart = `${new Date().toISOString().slice(0, 10)}T00:00:00.000Z`;

    const [{ count: uploads }, { count: aiCalls }, { count: exams }] = await Promise.all([
      supa
        .from("documents")
        .select("id", { count: "exact", head: true })
        .eq("user_id", userId)
        .gte("created_at", monthStart),
      supa
        .from("usage_logs")
        .select("id", { count: "exact", head: true })
        .eq("user_id", userId)
        .gte("created_at", todayStart),
      supa
        .from("exams")
        .select("id", { count: "exact", head: true })
        .eq("user_id", userId)
        .gte("created_at", monthStart),
    ]);

    return {
      monthlyUploads: uploads ?? 0,
      dailyAiCalls: aiCalls ?? 0,
      monthlyExams: exams ?? 0,
    };
  },

  async getQuizAttempts(userId: string, subjectId?: string): Promise<QuizAttempt[]> {
    const supa = createServiceRoleSupabaseClient();
    let q = supa.from("quiz_attempts").select("*").eq("user_id", userId);
    if (subjectId) q = q.eq("subject_id", subjectId);
    const { data } = await q.order("created_at", { ascending: false });
    return (data ?? []).map((r: Row) => ({
      id: r.id,
      userId: r.user_id,
      topicId: r.topic_id ?? undefined,
      subjectId: r.subject_id,
      scope: r.scope,
      language: r.language,
      difficulty: r.difficulty,
      score: r.score,
      total: r.total,
      wrongQuestionIds: r.wrong_question_ids ?? [],
      createdAt: r.created_at,
    }));
  },

  async saveQuizAttempt(attempt: QuizAttempt): Promise<QuizAttempt> {
    const supa = createServiceRoleSupabaseClient();
    await supa.from("quiz_attempts").insert({
      id: attempt.id,
      user_id: attempt.userId,
      topic_id: attempt.topicId ?? null,
      subject_id: attempt.subjectId,
      scope: attempt.scope,
      language: attempt.language,
      difficulty: attempt.difficulty,
      score: attempt.score,
      total: attempt.total,
      wrong_question_ids: attempt.wrongQuestionIds,
      created_at: attempt.createdAt,
    });
    return attempt;
  },

  async getGameSessions(userId: string, topicId?: string): Promise<GameSession[]> {
    const supa = createServiceRoleSupabaseClient();
    let q = supa.from("game_sessions").select("*").eq("user_id", userId);
    if (topicId) q = q.eq("topic_id", topicId);
    const { data } = await q.order("created_at", { ascending: false });
    return (data ?? []).map((r: Row) => ({
      id: r.id,
      userId: r.user_id,
      topicId: r.topic_id,
      subjectId: r.subject_id,
      gameType: r.game_type,
      score: r.score,
      maxScore: r.max_score,
      stars: r.stars,
      weakTerms: r.weak_terms_json ?? [],
      createdAt: r.created_at,
    }));
  },

  async saveGameSession(session: GameSession): Promise<GameSession> {
    const supa = createServiceRoleSupabaseClient();
    await supa.from("game_sessions").insert({
      id: session.id,
      user_id: session.userId,
      topic_id: session.topicId,
      subject_id: session.subjectId,
      game_type: session.gameType,
      score: session.score,
      max_score: session.maxScore,
      stars: session.stars,
      weak_terms_json: session.weakTerms,
      created_at: session.createdAt,
    });
    return session;
  },

  async saveExamPaper(paper: ExamPaper): Promise<ExamPaper> {
    const supa = createServiceRoleSupabaseClient();
    await supa.from("exams").insert({
      id: paper.id,
      user_id: paper.userId,
      subject_id: paper.subjectId,
      topic_id: paper.topicId ?? null,
      chapter_ids_json: paper.chapterIds ?? [],
      exam_type: paper.examType,
      language: paper.language,
      duration_minutes: paper.durationMinutes,
      total_marks: paper.totalMarks,
      paper_json: paper,
      created_at: paper.createdAt,
    });
    return paper;
  },

  async getExamPaper(userId: string, examId: string): Promise<ExamPaper | null> {
    const supa = createServiceRoleSupabaseClient();
    const { data } = await supa
      .from("exams")
      .select("paper_json")
      .eq("id", examId)
      .eq("user_id", userId)
      .maybeSingle();
    return (data?.paper_json as ExamPaper | undefined) ?? null;
  },

  async saveExamAttempt(attempt: ExamAttempt): Promise<ExamAttempt> {
    const supa = createServiceRoleSupabaseClient();
    await supa.from("exam_attempts").upsert({
      id: attempt.id,
      exam_id: attempt.examId,
      user_id: attempt.userId,
      subject_id: attempt.subjectId,
      exam_type: attempt.examType,
      language: attempt.language,
      status: attempt.status,
      started_at: attempt.startedAt,
      submitted_at: attempt.submittedAt ?? new Date().toISOString(),
      time_taken_sec: attempt.timeTakenSec,
      total_score: attempt.totalScore,
      total_marks: attempt.totalMarks,
      section_scores_json: attempt.sectionScores,
      topic_breakdown_json: attempt.topicBreakdown,
      weak_topic_ids_json: attempt.weakTopicIds,
      answers_json: attempt.answers,
    });
    return attempt;
  },

  async getExamAttempts(userId: string, subjectId?: string): Promise<ExamAttempt[]> {
    const supa = createServiceRoleSupabaseClient();
    let q = supa.from("exam_attempts").select("*").eq("user_id", userId);
    if (subjectId) q = q.eq("subject_id", subjectId);
    const { data } = await q.order("submitted_at", { ascending: false });
    return (data ?? []).map((r: Row) => ({
      id: r.id,
      examId: r.exam_id,
      userId: r.user_id,
      subjectId: r.subject_id,
      examType: r.exam_type,
      language: r.language,
      status: r.status,
      startedAt: r.started_at,
      submittedAt: r.submitted_at ?? undefined,
      timeTakenSec: Number(r.time_taken_sec ?? 0),
      totalScore: Number(r.total_score ?? 0),
      totalMarks: Number(r.total_marks ?? 0),
      sectionScores: r.section_scores_json ?? [],
      topicBreakdown: r.topic_breakdown_json ?? [],
      weakTopicIds: r.weak_topic_ids_json ?? [],
      answers: r.answers_json ?? [],
    }));
  },

  async createReport(report: Omit<ContentReport, "id" | "status" | "createdAt">): Promise<ContentReport> {
    const supa = createServiceRoleSupabaseClient();
    const id = crypto.randomUUID();
    const createdAt = new Date().toISOString();
    await supa.from("content_reports").insert({
      id,
      user_id: report.userId,
      item_type: report.itemType,
      item_id: report.itemId,
      reason: report.reason,
      status: "open",
      created_at: createdAt,
    });
    return { ...report, id, status: "open", createdAt };
  },

  async createSubscription(sub: Omit<SubscriptionRecord, "id" | "createdAt">): Promise<SubscriptionRecord> {
    const supa = createServiceRoleSupabaseClient();
    const id = crypto.randomUUID();
    const createdAt = new Date().toISOString();
    await supa.from("subscriptions").insert({
      id,
      user_id: sub.userId,
      plan_slug: sub.planSlug,
      status: sub.status,
      razorpay_order_id: sub.razorpayOrderId ?? null,
      razorpay_payment_id: sub.razorpayPaymentId ?? null,
      amount_inr: sub.amountInr,
      current_period_start: sub.currentPeriodStart,
      current_period_end: sub.currentPeriodEnd,
      created_at: createdAt,
    });
    return { ...sub, id, createdAt };
  },

  async getGlobalLeaderboard(currentUserId: string, limit = 10) {
    const supa = createServiceRoleSupabaseClient();
    const { data } = await supa
      .from("profiles")
      .select("id, nickname, xp, level, streak_days")
      .eq("leaderboard_opt_in", true)
      .order("xp", { ascending: false })
      .limit(limit);
    return (data ?? []).map((p: Row, idx: number) => ({
      rank: idx + 1,
      nickname: p.nickname || "Learner",
      xp: p.xp ?? 0,
      level: p.level ?? 1,
      streakDays: p.streak_days ?? 1,
      isMe: p.id === currentUserId,
    }));
  },

  async createSharedChallenge(entry: SharedChallenge & { creatorUserId?: string }): Promise<SharedChallenge> {
    const supa = createServiceRoleSupabaseClient();
    await supa.from("shared_challenges").insert({
      id: entry.id,
      creator_user_id: entry.creatorUserId ?? null,
      creator_nickname: entry.creatorNickname,
      creator_score: entry.creatorScore,
      total_questions: entry.totalQuestions,
      topic_title: entry.topicTitle,
      language: entry.language,
      questions_json: entry.questions,
      created_at: entry.createdAt,
    });
    return entry;
  },

  async getSharedChallenge(id: string): Promise<SharedChallenge | null> {
    const supa = createServiceRoleSupabaseClient();
    const { data } = await supa.from("shared_challenges").select("*").eq("id", id).maybeSingle();
    if (!data) return null;
    return {
      id: data.id,
      creatorNickname: data.creator_nickname,
      creatorScore: data.creator_score,
      totalQuestions: data.total_questions,
      topicTitle: data.topic_title,
      language: data.language,
      questions: data.questions_json ?? [],
      createdAt: data.created_at,
    };
  },

  async getExamRoomByCode(code: string): Promise<ExamRoom | null> {
    const supa = createServiceRoleSupabaseClient();
    const { data } = await supa
      .from("exam_rooms")
      .select("*")
      .ilike("room_code", code.trim())
      .maybeSingle();
    return data ? mapExamRoom(data) : null;
  },

  async createExamRoom(room: ExamRoom): Promise<ExamRoom> {
    const supa = createServiceRoleSupabaseClient();
    await supa.from("exam_rooms").insert({
      id: room.id,
      room_code: room.roomCode,
      title: room.title,
      host_user_id: room.hostUserId,
      host_nickname: room.hostNickname,
      subject_title: room.subjectTitle,
      squad_id: room.squadId ?? null,
      paper_json: room.paper,
      entries_json: room.entries,
      created_at: room.createdAt,
    });
    return room;
  },

  async addExamRoomEntry(roomCode: string, entry: ExamRoomEntry): Promise<ExamRoom | null> {
    const room = await this.getExamRoomByCode(roomCode);
    if (!room) return null;
    if (!room.entries.some((e) => e.userId === entry.userId)) {
      room.entries.push(entry);
      room.entries.sort((a, b) => b.score - a.score || a.timeTakenSec - b.timeTakenSec);
      const supa = createServiceRoleSupabaseClient();
      await supa
        .from("exam_rooms")
        .update({ entries_json: room.entries })
        .eq("id", room.id);
    }
    return room;
  },

  async getFriendsHubData(user: UserProfile) {
    const supa = createServiceRoleSupabaseClient();
    const [{ data: frRows }, { data: profRows }, { data: sqRows }, { data: roomRows }, { data: examRows }] =
      await Promise.all([
        supa
          .from("friendships")
          .select("*")
          .eq("status", "accepted")
          .or(`user_id.eq.${user.id},friend_id.eq.${user.id}`),
        supa.from("profiles").select("id, nickname, class_level, xp, level, streak_days, badges, leaderboard_opt_in"),
        supa
          .from("study_squads")
          .select("*")
          .or(`creator_id.eq.${user.id},member_ids.cs.{${user.id}}`),
        supa.from("exam_rooms").select("*").order("created_at", { ascending: false }).limit(40),
        supa.from("exam_attempts").select("user_id, total_score, total_marks"),
      ]);

    const friendIdSet = new Set<string>();
    (frRows ?? []).forEach((f: Row) => {
      if (f.user_id === user.id) friendIdSet.add(f.friend_id);
      if (f.friend_id === user.id) friendIdSet.add(f.user_id);
    });

    const examStats = new Map<string, { sumPct: number; count: number }>();
    (examRows ?? []).forEach((a: Row) => {
      if (Number(a.total_marks) <= 0) return;
      const pct = (Number(a.total_score) / Number(a.total_marks)) * 100;
      const prev = examStats.get(a.user_id) ?? { sumPct: 0, count: 0 };
      examStats.set(a.user_id, { sumPct: prev.sumPct + pct, count: prev.count + 1 });
    });

    const toPeerCard = (p: Row) => {
      const stat = examStats.get(p.id);
      return {
        id: p.id,
        nickname: p.nickname || "Learner",
        classLevel: p.class_level || "class_10",
        xp: p.xp ?? 0,
        level: p.level ?? 1,
        streakDays: p.streak_days ?? 1,
        badges: Array.isArray(p.badges) ? p.badges : [],
        friendCode: getFriendCodeForUser(p.id),
        examAvgPct: stat ? Math.round(stat.sumPct / stat.count) : 0,
      };
    };

    const profileMap = new Map<string, Row>((profRows ?? []).map((p: Row) => [p.id, p]));
    const friends = (profRows ?? []).filter((p: Row) => friendIdSet.has(p.id)).map(toPeerCard);
    const discoverablePeers = (profRows ?? [])
      .filter((p: Row) => p.id !== user.id && !friendIdSet.has(p.id) && p.leaderboard_opt_in)
      .slice(0, 8)
      .map(toPeerCard);

    const selfCard = toPeerCard({
      id: user.id,
      nickname: user.nickname,
      class_level: user.classLevel,
      xp: user.xp,
      level: user.level,
      streak_days: user.streakDays,
      badges: user.badges,
    });

    const leaderboard = [selfCard, ...friends]
      .sort((a, b) => b.xp - a.xp || b.streakDays - a.streakDays)
      .map((p, idx) => ({ ...p, rank: idx + 1, isMe: p.id === user.id }));

    const squads = (sqRows ?? []).map((r: Row) => {
      const sq = mapStudySquad(r);
      return {
        ...sq,
        isMember: sq.memberIds.includes(user.id),
        members: sq.memberIds
          .map((id) => profileMap.get(id))
          .filter((p): p is Row => Boolean(p))
          .map(toPeerCard),
      };
    });

    const visibleHostIds = new Set([user.id, ...friendIdSet]);
    const examRooms = (roomRows ?? [])
      .map(mapExamRoom)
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
  },

  async addFriendByCode(userId: string, code: string) {
    const supa = createServiceRoleSupabaseClient();
    const normalized = code.toUpperCase().replace(/\s+/g, "");
    const { data: profiles } = await supa
      .from("profiles")
      .select("id, nickname, class_level, xp, level, streak_days, badges")
      .neq("id", userId);

    const target = (profiles ?? []).find(
      (p: Row) =>
        getFriendCodeForUser(p.id) === normalized ||
        (p.nickname && String(p.nickname).toUpperCase() === normalized)
    );
    if (!target) return null;

    await supa.from("friendships").upsert(
      { id: crypto.randomUUID(), user_id: userId, friend_id: target.id, status: "accepted" },
      { onConflict: "user_id,friend_id" }
    );

    return {
      id: target.id,
      nickname: target.nickname || "Learner",
      classLevel: target.class_level || "class_10",
      xp: target.xp ?? 0,
      level: target.level ?? 1,
      streakDays: target.streak_days ?? 1,
      badges: Array.isArray(target.badges) ? target.badges : [],
      friendCode: getFriendCodeForUser(target.id),
      examAvgPct: 0,
    };
  },

  async removeFriend(userId: string, friendId: string): Promise<void> {
    const supa = createServiceRoleSupabaseClient();
    await supa
      .from("friendships")
      .delete()
      .or(`and(user_id.eq.${userId},friend_id.eq.${friendId}),and(user_id.eq.${friendId},friend_id.eq.${userId})`);
  },

  async createStudySquad(user: UserProfile, name: string, goal: string, durationMinutes: number): Promise<StudySquad> {
    const supa = createServiceRoleSupabaseClient();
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
    await supa.from("study_squads").insert({
      id: squad.id,
      code: squad.code,
      name: squad.name,
      goal: squad.goal,
      creator_id: squad.creatorId,
      member_ids: squad.memberIds,
      focus_timer: squad.focusTimer,
      nudges: squad.nudges,
      created_at: squad.createdAt,
    });
    return squad;
  },

  async joinStudySquad(userId: string, code: string): Promise<StudySquad | null> {
    const supa = createServiceRoleSupabaseClient();
    const { data } = await supa.from("study_squads").select("*").ilike("code", code.trim()).maybeSingle();
    if (!data) return null;
    const sq = mapStudySquad(data);
    if (!sq.memberIds.includes(userId)) {
      sq.memberIds.push(userId);
      const { data: prof } = await supa.from("profiles").select("nickname").eq("id", userId).maybeSingle();
      sq.nudges.unshift({
        id: crypto.randomUUID(),
        fromUserId: userId,
        fromNickname: prof?.nickname || "Learner",
        message: "Joined the study squad!",
        createdAt: new Date().toISOString(),
      });
      sq.nudges = sq.nudges.slice(0, 20);
      await supa
        .from("study_squads")
        .update({ member_ids: sq.memberIds, nudges: sq.nudges })
        .eq("id", sq.id);
    }
    return sq;
  },

  async toggleSquadTimer(
    userId: string,
    squadId: string,
    running: boolean,
    activeTopicTitle?: string
  ): Promise<StudySquad | null> {
    const supa = createServiceRoleSupabaseClient();
    const { data } = await supa.from("study_squads").select("*").eq("id", squadId).maybeSingle();
    if (!data) return null;
    const sq = mapStudySquad(data);
    if (!sq.memberIds.includes(userId)) sq.memberIds.push(userId);
    sq.focusTimer = {
      ...sq.focusTimer,
      running,
      startedAt: running ? new Date().toISOString() : undefined,
      activeTopicTitle: activeTopicTitle ?? sq.focusTimer.activeTopicTitle,
    };
    await supa
      .from("study_squads")
      .update({ member_ids: sq.memberIds, focus_timer: sq.focusTimer })
      .eq("id", sq.id);
    return sq;
  },

  async sendSquadNudge(user: UserProfile, squadId: string, message: string): Promise<StudySquad | null> {
    const supa = createServiceRoleSupabaseClient();
    const { data } = await supa.from("study_squads").select("*").eq("id", squadId).maybeSingle();
    if (!data) return null;
    const sq = mapStudySquad(data);
    if (!sq.memberIds.includes(user.id)) sq.memberIds.push(user.id);
    sq.nudges.unshift({
      id: crypto.randomUUID(),
      fromUserId: user.id,
      fromNickname: user.nickname || user.fullName || "Friend",
      message,
      createdAt: new Date().toISOString(),
    });
    sq.nudges = sq.nudges.slice(0, 20);
    await supa
      .from("study_squads")
      .update({ member_ids: sq.memberIds, nudges: sq.nudges })
      .eq("id", sq.id);
    return sq;
  },

  async getAdminOverview() {
    const supa = createServiceRoleSupabaseClient();
    const [
      { data: profRows },
      plans,
      { data: repRows },
      { data: auditRows },
      { data: usageRows },
      { data: subRows },
      { data: subjRows },
      { count: examCount },
    ] = await Promise.all([
      supa.from("profiles").select("*").order("created_at", { ascending: false }),
      this.ensureDefaultPlans(),
      supa.from("content_reports").select("*").order("created_at", { ascending: false }).limit(50),
      supa.from("admin_audit").select("*").order("created_at", { ascending: false }).limit(20),
      supa.from("usage_logs").select("user_id, input_tokens, output_tokens, estimated_cost_inr"),
      supa.from("subscriptions").select("status, amount_inr"),
      supa.from("subjects").select("title"),
      supa.from("exam_attempts").select("id", { count: "exact", head: true }),
    ]);

    const usageByUser = new Map<string, { calls: number; tokens: number; costInr: number }>();
    let totalAiCostInr = 0;
    for (const log of usageRows ?? []) {
      const prev = usageByUser.get(log.user_id) ?? { calls: 0, tokens: 0, costInr: 0 };
      const cost = Number(log.estimated_cost_inr ?? 0);
      totalAiCostInr += cost;
      usageByUser.set(log.user_id, {
        calls: prev.calls + 1,
        tokens: prev.tokens + Number(log.input_tokens ?? 0) + Number(log.output_tokens ?? 0),
        costInr: Number((prev.costInr + cost).toFixed(4)),
      });
    }

    const profiles = (profRows ?? []).map(mapProfile);
    const users = profiles.map((p) => ({
      ...p,
      usage: usageByUser.get(p.id) ?? { calls: 0, tokens: 0, costInr: 0 },
    }));

    const totalRevenueInr = (subRows ?? [])
      .filter((s: Row) => s.status === "active")
      .reduce((sum: number, s: Row) => sum + Number(s.amount_inr ?? 0), 0);
    const proCount = profiles.filter((p) => p.planSlug !== "free").length;

    const subjectCounts = new Map<string, number>();
    (subjRows ?? []).forEach((s: Row) => {
      subjectCounts.set(s.title, (subjectCounts.get(s.title) ?? 0) + 1);
    });
    const popularSubjects = Array.from(subjectCounts.entries())
      .map(([title, count]) => ({ title, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);

    return {
      users,
      plans,
      reports: (repRows ?? []).map((r: Row): ContentReport => ({
        id: r.id,
        userId: r.user_id,
        itemType: r.item_type,
        itemId: r.item_id,
        reason: r.reason,
        status: r.status,
        createdAt: r.created_at,
      })),
      auditLogs: (auditRows ?? []).map((a: Row): AdminAuditLog => ({
        id: a.id,
        adminUserId: a.admin_user_id,
        action: a.action,
        targetType: a.target_type,
        targetId: a.target_id,
        details: a.details_json ?? {},
        createdAt: a.created_at,
      })),
      analytics: {
        totalUsers: profiles.length,
        proUsers: proCount,
        conversionRatePct: profiles.length > 0 ? Math.round((proCount / profiles.length) * 100) : 0,
        totalSubjects: (subjRows ?? []).length,
        totalExamsTaken: examCount ?? 0,
        totalRevenueInr,
        totalAiCalls: (usageRows ?? []).length,
        totalAiCostInr: Number(totalAiCostInr.toFixed(4)),
        popularSubjects,
      },
    };
  },

  async logAdminAudit(entry: Omit<AdminAuditLog, "id" | "createdAt">): Promise<void> {
    const supa = createServiceRoleSupabaseClient();
    await supa.from("admin_audit").insert({
      admin_user_id: entry.adminUserId,
      action: entry.action,
      target_type: entry.targetType,
      target_id: entry.targetId,
      details_json: entry.details,
    });
  },

  async resolveReport(reportId: string, status: "reviewed" | "resolved", adminUserId: string): Promise<void> {
    const supa = createServiceRoleSupabaseClient();
    await supa.from("content_reports").update({ status }).eq("id", reportId);
    await this.logAdminAudit({
      adminUserId,
      action: "resolve_report",
      targetType: "content_report",
      targetId: reportId,
      details: { status },
    });
  },

  async applySyllabusAction(
    userId: string,
    subjectId: string,
    payload:
      | { action: "rename_chapter"; chapterId: string; title: string }
      | { action: "rename_topic"; topicId: string; title: string }
      | { action: "reorder_topic"; topicId: string; direction: "up" | "down" }
      | { action: "merge_topics"; sourceTopicId: string; targetTopicId: string }
      | { action: "split_topic"; topicId: string; firstTitle: string; secondTitle: string }
      | { action: "delete_topic"; topicId: string }
      | { action: "delete_chapter"; chapterId: string }
      | { action: "add_topic"; chapterId: string; title: string }
      | { action: "delete_document"; documentId: string }
  ): Promise<{ chapters: Chapter[]; topics: Topic[] }> {
    const supa = createServiceRoleSupabaseClient();

    switch (payload.action) {
      case "rename_chapter": {
        await supa
          .from("chapters")
          .update({ title: payload.title.trim() })
          .eq("id", payload.chapterId)
          .eq("subject_id", subjectId)
          .eq("user_id", userId);
        break;
      }
      case "rename_topic": {
        await supa
          .from("topics")
          .update({ title: payload.title.trim() })
          .eq("id", payload.topicId)
          .eq("subject_id", subjectId)
          .eq("user_id", userId);
        break;
      }
      case "reorder_topic": {
        const target = await this.getTopic(userId, payload.topicId);
        if (!target || target.subjectId !== subjectId) break;
        const { data: siblings } = await supa
          .from("topics")
          .select("id, order_index")
          .eq("chapter_id", target.chapterId)
          .eq("user_id", userId)
          .order("order_index");
        const list = siblings ?? [];
        const pos = list.findIndex((t: Row) => t.id === target.id);
        const swapPos = payload.direction === "up" ? pos - 1 : pos + 1;
        if (pos >= 0 && swapPos >= 0 && swapPos < list.length) {
          await supa
            .from("topics")
            .update({ order_index: list[swapPos].order_index })
            .eq("id", list[pos].id)
            .eq("user_id", userId);
          await supa
            .from("topics")
            .update({ order_index: list[pos].order_index })
            .eq("id", list[swapPos].id)
            .eq("user_id", userId);
        }
        break;
      }
      case "merge_topics": {
        const [src, dst] = await Promise.all([
          this.getTopic(userId, payload.sourceTopicId),
          this.getTopic(userId, payload.targetTopicId),
        ]);
        if (src && dst && src.id !== dst.id && src.subjectId === subjectId && dst.subjectId === subjectId) {
          const mergedSubtopics = Array.from(new Set([...dst.subtopics, ...src.subtopics]));
          const mergedPages = Array.from(new Set([...dst.sourcePages, ...src.sourcePages])).sort((a, b) => a - b);
          await supa
            .from("topics")
            .update({
              title: `${dst.title} & ${src.title}`.slice(0, 160),
              subtopics_json: mergedSubtopics,
              source_pages_json: mergedPages,
              weightage: Math.min(10, Math.max(dst.weightage, src.weightage)),
            })
            .eq("id", dst.id)
            .eq("user_id", userId);
          await supa.from("topics").delete().eq("id", src.id).eq("user_id", userId);
        }
        break;
      }
      case "split_topic": {
        const orig = await this.getTopic(userId, payload.topicId);
        if (orig && orig.subjectId === subjectId) {
          const half = Math.ceil(orig.subtopics.length / 2);
          const secondSubtopics = orig.subtopics.slice(half);
          await supa
            .from("topics")
            .update({
              title: payload.firstTitle.trim(),
              subtopics_json: orig.subtopics.slice(0, half),
            })
            .eq("id", orig.id)
            .eq("user_id", userId);
          await supa.from("topics").insert({
            id: crypto.randomUUID(),
            chapter_id: orig.chapterId,
            subject_id: subjectId,
            user_id: userId,
            title: payload.secondTitle.trim(),
            subtopics_json: secondSubtopics.length > 0 ? secondSubtopics : ["Part 2 key concepts"],
            source_pages_json: [...orig.sourcePages],
            weightage: orig.weightage,
            order_index: orig.orderIndex + 1,
            is_completed: false,
          });
          await supa.from("topic_content").delete().eq("topic_id", orig.id).eq("user_id", userId);
        }
        break;
      }
      case "delete_topic": {
        await supa.from("topics").delete().eq("id", payload.topicId).eq("user_id", userId);
        break;
      }
      case "delete_chapter": {
        await supa.from("chapters").delete().eq("id", payload.chapterId).eq("user_id", userId);
        break;
      }
      case "add_topic": {
        const { count } = await supa
          .from("topics")
          .select("id", { count: "exact", head: true })
          .eq("chapter_id", payload.chapterId)
          .eq("user_id", userId);
        await supa.from("topics").insert({
          id: crypto.randomUUID(),
          chapter_id: payload.chapterId,
          subject_id: subjectId,
          user_id: userId,
          title: payload.title.trim(),
          subtopics_json: ["Core overview"],
          source_pages_json: [1],
          weightage: 5,
          order_index: count ?? 0,
          is_completed: false,
        });
        break;
      }
      case "delete_document": {
        const { data: doc } = await supa
          .from("documents")
          .select("id, storage_path")
          .eq("id", payload.documentId)
          .eq("user_id", userId)
          .maybeSingle();
        if (doc) {
          await supa.storage.from("study-materials").remove([doc.storage_path]);
          await supa.from("documents").delete().eq("id", doc.id).eq("user_id", userId);
        }
        break;
      }
    }

    return this.getSyllabus(userId, subjectId);
  },

  async deleteUserAllData(userId: string): Promise<void> {
    const supa = createServiceRoleSupabaseClient();
    const { data: docs } = await supa
      .from("documents")
      .select("storage_path")
      .eq("user_id", userId);
    if (docs && docs.length > 0) {
      await supa.storage
        .from("study-materials")
        .remove(docs.map((d: Row) => d.storage_path).filter(Boolean));
    }
    const { data: sheetFiles } = await supa.storage.from("answer-sheets").list(userId);
    if (sheetFiles && sheetFiles.length > 0) {
      await supa.storage
        .from("answer-sheets")
        .remove(sheetFiles.map((f) => `${userId}/${f.name}`));
    }
    await supa.from("profiles").delete().eq("id", userId);
    await supa.auth.admin.deleteUser(userId);
  },
};
