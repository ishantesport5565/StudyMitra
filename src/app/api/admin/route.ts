import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth/session";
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

  const overview = await repo.getAdminOverview();
  return NextResponse.json(overview);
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
    await repo.logAdminAudit({
      adminUserId: user.id,
      action: "set_user_plan",
      targetType: "user",
      targetId: d.targetUserId,
      details: { planSlug: d.planSlug },
    });
    return NextResponse.json({ ok: true });
  }

  if (d.action === "update_plan") {
    const plans = await repo.getPlans();
    const existing = plans.find((p) => p.slug === d.slug);
    if (!existing) return NextResponse.json({ error: "Plan not found" }, { status: 404 });
    const updated = await repo.updatePlan(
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
    await repo.resolveReportByAdmin(d.reportId, d.status, user.id);
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ ok: true });
}
