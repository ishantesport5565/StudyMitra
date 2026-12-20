import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth/session";
import { repo } from "@/lib/data/repository";
import {
  isRazorpayConfigured,
  verifyRazorpayCheckoutSignature,
} from "@/lib/payments/razorpay";

const verifySchema = z.object({
  planSlug: z.enum(["exam_pass", "pro_monthly", "pro_yearly", "free"]),
  orderId: z.string().min(1),
  paymentId: z.string().min(1),
  signature: z.string().optional().default("test_sig"),
});

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const json = await req.json().catch(() => null);
  const parsed = verifySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid verification payload" }, { status: 400 });
  }

  const d = parsed.data;
  if (isRazorpayConfigured()) {
    const valid = verifyRazorpayCheckoutSignature(d.orderId, d.paymentId, d.signature);
    if (!valid) {
      return NextResponse.json({ error: "Payment signature verification failed" }, { status: 400 });
    }
  }

  const plans = await repo.getPlans();
  const plan = plans.find((p) => p.slug === d.planSlug);
  const days = d.planSlug === "pro_yearly" ? 365 : d.planSlug === "exam_pass" ? 7 : 30;
  const now = new Date();
  const end = new Date(now.getTime() + days * 86400_000);

  await repo.createSubscription({
    userId: user.id,
    planSlug: d.planSlug,
    status: "active",
    razorpayOrderId: d.orderId,
    razorpayPaymentId: d.paymentId,
    amountInr: plan?.priceInr ?? 0,
    currentPeriodStart: now.toISOString(),
    currentPeriodEnd: end.toISOString(),
  });

  const updated = await repo.updateProfile(user.id, { planSlug: d.planSlug });
  return NextResponse.json({ ok: true, profile: updated });
}
