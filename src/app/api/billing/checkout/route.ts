import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth/session";
import { repo } from "@/lib/data/repository";
import { createCheckoutOrder } from "@/lib/payments/razorpay";

const checkoutSchema = z.object({
  planSlug: z.enum(["exam_pass", "pro_monthly", "pro_yearly"]),
});

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const json = await req.json().catch(() => null);
  const parsed = checkoutSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "Select a valid Pro plan." }, { status: 400 });
  }

  const plans = await repo.getPlans();
  const plan = plans.find((p) => p.slug === parsed.data.planSlug && p.isActive);
  if (!plan) return NextResponse.json({ error: "Plan unavailable" }, { status: 404 });

  const order = await createCheckoutOrder(plan, user.id);
  return NextResponse.json({ ok: true, plan, order });
}
