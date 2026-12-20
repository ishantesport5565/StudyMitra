import { NextResponse } from "next/server";
import { verifyRazorpayWebhookSignature } from "@/lib/payments/razorpay";
import { repo } from "@/lib/data/repository";
import type { PlanSlug } from "../../../../../config/plans.config";

export async function POST(req: Request) {
  const rawBody = await req.text();
  const signature = req.headers.get("x-razorpay-signature");

  if (process.env.RAZORPAY_WEBHOOK_SECRET) {
    const valid = verifyRazorpayWebhookSignature(rawBody, signature);
    if (!valid) {
      return NextResponse.json({ error: "Invalid webhook signature" }, { status: 401 });
    }
  }

  let event: {
    event?: string;
    payload?: {
      payment?: {
        entity?: {
          id?: string;
          order_id?: string;
          amount?: number;
          notes?: { userId?: string; planSlug?: PlanSlug };
        };
      };
    };
  };

  try {
    event = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Malformed JSON" }, { status: 400 });
  }

  const payment = event.payload?.payment?.entity;
  const userId = payment?.notes?.userId;
  const planSlug = payment?.notes?.planSlug;

  if (event.event === "payment.captured" && userId && planSlug) {
    const now = new Date();
    const days = planSlug === "pro_yearly" ? 365 : planSlug === "exam_pass" ? 7 : 30;
    await repo.createSubscription({
      userId,
      planSlug,
      status: "active",
      razorpayOrderId: payment?.order_id,
      razorpayPaymentId: payment?.id,
      amountInr: Math.round((payment?.amount ?? 0) / 100),
      currentPeriodStart: now.toISOString(),
      currentPeriodEnd: new Date(now.getTime() + days * 86400_000).toISOString(),
    });
    await repo.updateProfile(userId, { planSlug });
  }

  return NextResponse.json({ received: true });
}
