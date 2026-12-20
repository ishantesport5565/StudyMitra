import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth/session";
import { localRepo } from "@/lib/data/local-repo";
import { repo } from "@/lib/data/repository";

function isAdminUser(user: { role: string; email: string }): boolean {
  if (user.role === "admin") return true;
  const allowed = (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return allowed.includes(user.email.toLowerCase());
}

export async function GET() {
  const user = await getSessionUser();
  if (!user || !isAdminUser(user)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const db = localRepo.readDb();
  const plans = await repo.getPlans();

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
  db.subjects.forEach((s) => {
    subjectCounts.set(s.title, (subjectCounts.get(s.title) ?? 0) + 1);
  });

  const popularSubjects = Array.from(subjectCounts.entries())
    .map(([title, count]) => ({ title, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);

  return NextResponse.json({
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
  });
}

const adminActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("set_user_plan"),
    targetUserId: z.string(),
    planSlug: z.enum(["free", "exam_pass", "pro_monthly", "pro_yearly"]),
  }),
  z.object({
    action: z.literal("update_plan"),
    slug: z.enum(["free", "exam_pass", "pro_monthly", "pro_yearly"]),
    name: z.string().min(2),
    priceInr: z.number().int().min(0),
    maxSubjects: z.number().int().min(1),
    monthlyUploads: z.number().int().min(1),
    dailyAiCalls: z.number().int().min(1),
    monthlyExams: z.number().int().min(1),
    pdfExport: z.boolean(),
  }),
  z.object({
    action: z.literal("resolve_report"),
    reportId: z.string(),
    status: z.enum(["reviewed", "resolved"]),
  }),
]);

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user || !isAdminUser(user)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const json = await req.json().catch(() => null);
  const parsed = adminActionSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid admin action payload" }, { status: 400 });
  }

  const d = parsed.data;
  if (d.action === "set_user_plan") {
    await repo.updateProfile(d.targetUserId, { planSlug: d.planSlug });
    const db = localRepo.readDb();
    db.adminAudit.unshift({
      id: `audit_${Date.now()}`,
      adminUserId: user.id,
      action: "set_user_plan",
      targetType: "user",
      targetId: d.targetUserId,
      details: { planSlug: d.planSlug },
      createdAt: new Date().toISOString(),
    });
    localRepo.writeDb(db);
    return NextResponse.json({ ok: true });
  }

  if (d.action === "update_plan") {
    const existing = localRepo.getPlans().find((p) => p.slug === d.slug);
    if (!existing) return NextResponse.json({ error: "Plan not found" }, { status: 404 });
    const updated = localRepo.updatePlan(
      d.slug,
      {
        name: d.name,
        priceInr: d.priceInr,
        limits: {
          ...existing.limits,
          maxSubjects: d.maxSubjects,
          monthlyUploads: d.monthlyUploads,
          dailyAiCalls: d.dailyAiCalls,
          monthlyExams: d.monthlyExams,
          pdfExport: d.pdfExport,
          examAnalytics: d.slug !== "free",
        },
      },
      user.id
    );
    return NextResponse.json({ ok: true, plan: updated });
  }

  if (d.action === "resolve_report") {
    const db = localRepo.readDb();
    const rep = db.contentReports.find((r) => r.id === d.reportId);
    if (rep) rep.status = d.status;
    db.adminAudit.unshift({
      id: `audit_${Date.now()}`,
      adminUserId: user.id,
      action: "resolve_report",
      targetType: "content_report",
      targetId: d.reportId,
      details: { status: d.status },
      createdAt: new Date().toISOString(),
    });
    localRepo.writeDb(db);
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ ok: true });
}
