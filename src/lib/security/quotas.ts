import { DEFAULT_PLANS, type PlanLimits } from "../../../config/plans.config";
import { repo } from "../data/repository";
import type { UserProfile } from "../types";

export interface QuotaCheckResult {
  allowed: boolean;
  reason?: string;
  used: number;
  limit: number;
  limits: PlanLimits;
}

export async function getUserPlanLimits(user: UserProfile): Promise<PlanLimits> {
  const plans = await repo.getPlans();
  const match = plans.find((p) => p.slug === user.planSlug);
  return match?.limits ?? DEFAULT_PLANS[user.planSlug].limits;
}

export async function checkSubjectQuota(user: UserProfile): Promise<QuotaCheckResult> {
  const limits = await getUserPlanLimits(user);
  const subjects = await repo.getSubjects(user.id);
  const customSubjectsCount = subjects.filter((s) => !s.isDemo).length;

  if (customSubjectsCount >= limits.maxSubjects) {
    return {
      allowed: false,
      reason: `Your ${user.planSlug === "free" ? "Free Starter" : "current"} plan allows up to ${limits.maxSubjects} custom subject(s). Upgrade to Pro for up to ${DEFAULT_PLANS.pro_monthly.limits.maxSubjects} subjects.`,
      used: customSubjectsCount,
      limit: limits.maxSubjects,
      limits,
    };
  }
  return { allowed: true, used: customSubjectsCount, limit: limits.maxSubjects, limits };
}

export async function checkMonthlyUploadQuota(user: UserProfile, incomingFilesCount = 1): Promise<QuotaCheckResult> {
  const [limits, counts] = await Promise.all([
    getUserPlanLimits(user),
    repo.getQuotaCounts(user.id),
  ]);
  const used = counts.monthlyUploads;

  if (used + incomingFilesCount > limits.monthlyUploads) {
    return {
      allowed: false,
      reason: `Monthly upload limit reached (${used}/${limits.monthlyUploads} files this month). Upgrade to Pro for 100+ monthly uploads.`,
      used,
      limit: limits.monthlyUploads,
      limits,
    };
  }
  return { allowed: true, used, limit: limits.monthlyUploads, limits };
}

export async function checkDailyAiQuota(user: UserProfile): Promise<QuotaCheckResult> {
  const [limits, counts] = await Promise.all([
    getUserPlanLimits(user),
    repo.getQuotaCounts(user.id),
  ]);
  const used = counts.dailyAiCalls;

  if (used >= limits.dailyAiCalls) {
    return {
      allowed: false,
      reason: `Daily AI generation cap reached (${used}/${limits.dailyAiCalls} today). Upgrade to Pro or come back tomorrow.`,
      used,
      limit: limits.dailyAiCalls,
      limits,
    };
  }
  return { allowed: true, used, limit: limits.dailyAiCalls, limits };
}

export async function checkMonthlyExamQuota(user: UserProfile): Promise<QuotaCheckResult> {
  const [limits, counts] = await Promise.all([
    getUserPlanLimits(user),
    repo.getQuotaCounts(user.id),
  ]);
  const used = counts.monthlyExams;

  if (used >= limits.monthlyExams) {
    return {
      allowed: false,
      reason: `Monthly Quick Exam limit reached (${used}/${limits.monthlyExams}). Upgrade to Pro for unlimited 20 & 80-mark exams.`,
      used,
      limit: limits.monthlyExams,
      limits,
    };
  }
  return { allowed: true, used, limit: limits.monthlyExams, limits };
}
