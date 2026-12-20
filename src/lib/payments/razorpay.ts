import crypto from "node:crypto";
import Razorpay from "razorpay";
import type { PlanRecord } from "@/lib/types";

export function isRazorpayConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID &&
      process.env.RAZORPAY_KEY_SECRET &&
      process.env.NEXT_PUBLIC_DEMO_MODE !== "true"
  );
}

export async function createCheckoutOrder(plan: PlanRecord, userId: string) {
  const amountPaise = Math.max(100, plan.priceInr * 100);
  const receipt = `rcpt_${plan.slug}_${Date.now()}`.slice(0, 40);

  if (!isRazorpayConfigured()) {
    return {
      mode: "test_simulation" as const,
      orderId: `order_test_${Date.now()}`,
      amountPaise,
      currency: "INR",
      keyId: "rzp_test_sandbox_mode",
    };
  }

  const rzp = new Razorpay({
    key_id: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID!,
    key_secret: process.env.RAZORPAY_KEY_SECRET!,
  });

  const order = await rzp.orders.create({
    amount: amountPaise,
    currency: "INR",
    receipt,
    notes: { userId, planSlug: plan.slug },
  });

  return {
    mode: "razorpay_live" as const,
    orderId: order.id,
    amountPaise,
    currency: "INR",
    keyId: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID!,
  };
}

export function verifyRazorpayCheckoutSignature(
  orderId: string,
  paymentId: string,
  signature: string
): boolean {
  const secret = process.env.RAZORPAY_KEY_SECRET;
  if (!secret) return false;
  const expected = crypto
    .createHmac("sha256", secret)
    .update(`${orderId}|${paymentId}`)
    .digest("hex");
  return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
}

export function verifyRazorpayWebhookSignature(
  rawBody: string,
  signatureHeader: string | null
): boolean {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret || !signatureHeader) return false;
  const expected = crypto
    .createHmac("sha256", secret)
    .update(rawBody)
    .digest("hex");
  try {
    return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signatureHeader));
  } catch {
    return false;
  }
}
