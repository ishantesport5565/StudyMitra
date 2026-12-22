"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, CreditCard, Crown, ShieldCheck, Smartphone, X } from "lucide-react";
import type { PlanRecord, UserProfile } from "@/lib/types";
import { useApp } from "@/components/providers/AppProviders";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { PlanSlug } from "../../../config/plans.config";

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
  }
}

interface PricingClientProps {
  user: UserProfile;
  plans: PlanRecord[];
  quotas: {
    subjectsUsed: number;
    subjectsLimit: number;
    uploadsUsed: number;
    uploadsLimit: number;
    aiUsed: number;
    aiLimit: number;
    examsUsed: number;
    examsLimit: number;
  };
}

export function PricingClient({ user, plans, quotas }: PricingClientProps) {
  const { toast } = useApp();
  const router = useRouter();
  const [loadingSlug, setLoadingSlug] = useState<string | null>(null);
  const [testModal, setTestModal] = useState<{
    plan: PlanRecord;
    orderId: string;
    amountPaise: number;
  } | null>(null);

  async function startCheckout(planSlug: PlanSlug) {
    if (planSlug === "free") return;
    setLoadingSlug(planSlug);
    try {
      const res = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planSlug }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Checkout failed");

      if (data.order.mode === "test_simulation" || !window.Razorpay) {
        setTestModal({
          plan: data.plan,
          orderId: data.order.orderId,
          amountPaise: data.order.amountPaise,
        });
        return;
      }

      const rzp = new window.Razorpay({
        key: data.order.keyId,
        amount: data.order.amountPaise,
        currency: data.order.currency,
        name: "StudyMitra AI",
        description: `${data.plan.name} Subscription`,
        order_id: data.order.orderId,
        prefill: { name: user.fullName, email: user.email },
        handler: async (response: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          await completeVerification(
            planSlug,
            response.razorpay_order_id,
            response.razorpay_payment_id,
            response.razorpay_signature
          );
        },
      });
      rzp.open();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Could not start payment", "error");
    } finally {
      setLoadingSlug(null);
    }
  }

  async function completeVerification(
    planSlug: PlanSlug,
    orderId: string,
    paymentId: string,
    signature = "test_sig"
  ) {
    const res = await fetch("/api/billing/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ planSlug, orderId, paymentId, signature }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast(data.error || "Payment verification failed", "error");
      return;
    }
    setTestModal(null);
    toast(`Upgraded to ${planSlug.replace("_", " ")}!`, "success");
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold">Plans & Pro Upgrade</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Active Plan: <Badge className="ml-1">{user.planSlug.replace("_", " ").toUpperCase()}</Badge>
        </p>
      </div>

      {/* Live Quota Usage Strip */}
      <Card className="p-4">
        <div className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">
          Your Current Usage
        </div>
        <div className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
          <div className="rounded-xl border border-sky-200/70 bg-sky-50/70 p-3 dark:border-sky-500/20 dark:bg-slate-950/70">
            <div className="text-slate-500">Custom Subjects</div>
            <div className="mt-1 text-base font-extrabold">
              {quotas.subjectsUsed} / {quotas.subjectsLimit}
            </div>
          </div>
          <div className="rounded-xl border border-sky-200/70 bg-sky-50/70 p-3 dark:border-sky-500/20 dark:bg-slate-950/70">
            <div className="text-slate-500">Monthly Uploads</div>
            <div className="mt-1 text-base font-extrabold">
              {quotas.uploadsUsed} / {quotas.uploadsLimit}
            </div>
          </div>
          <div className="rounded-xl border border-sky-200/70 bg-sky-50/70 p-3 dark:border-sky-500/20 dark:bg-slate-950/70">
            <div className="text-slate-500">Daily AI Calls</div>
            <div className="mt-1 text-base font-extrabold">
              {quotas.aiUsed} / {quotas.aiLimit}
            </div>
          </div>
          <div className="rounded-xl border border-sky-200/70 bg-sky-50/70 p-3 dark:border-sky-500/20 dark:bg-slate-950/70">
            <div className="text-slate-500">Monthly Exams</div>
            <div className="mt-1 text-base font-extrabold">
              {quotas.examsUsed} / {quotas.examsLimit}
            </div>
          </div>
        </div>
      </Card>

      {/* Plans Grid */}
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {plans.map((plan) => {
          const isCurrent = user.planSlug === plan.slug;
          return (
            <Card
              key={plan.slug}
              className={`flex flex-col justify-between p-6 ${
                plan.slug === "pro_monthly"
                  ? "border-2 border-indigo-600 shadow-lg dark:border-indigo-400"
                  : ""
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-lg font-extrabold">{plan.name}</h2>
                  {isCurrent && <Badge variant="success">Current</Badge>}
                </div>
                <p className="mt-1 text-xs text-slate-500">{plan.tagline}</p>
                <div className="mt-4 flex items-baseline gap-1">
                  <span className="text-3xl font-black">
                    {plan.priceInr === 0 ? "Free" : `₹${plan.priceInr}`}
                  </span>
                  {plan.priceInr > 0 && (
                    <span className="text-xs text-slate-500">
                      /{plan.billingCycle === "weekly" ? "7 days" : plan.billingCycle === "monthly" ? "month" : "year"}
                    </span>
                  )}
                </div>

                <ul className="mt-5 space-y-2 text-xs text-slate-700 dark:text-slate-300">
                  <li className="flex items-center gap-2">
                    <Check className="h-4 w-4 text-emerald-500" />
                    <span>Up to {plan.limits.maxSubjects} custom subjects</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="h-4 w-4 text-emerald-500" />
                    <span>{plan.limits.monthlyUploads} uploads / month</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="h-4 w-4 text-emerald-500" />
                    <span>{plan.limits.dailyAiCalls} AI generations / day</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="h-4 w-4 text-emerald-500" />
                    <span>{plan.limits.monthlyExams >= 900 ? "Unlimited" : plan.limits.monthlyExams} Quick Exams / month</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="h-4 w-4 text-emerald-500" />
                    <span>PDF Summary Export: {plan.limits.pdfExport ? "Included" : "Locked"}</span>
                  </li>
                </ul>
              </div>

              <div className="mt-6">
                {isCurrent ? (
                  <Button variant="outline" className="w-full" disabled>
                    Active Plan
                  </Button>
                ) : plan.slug === "free" ? (
                  <Button variant="ghost" className="w-full" disabled>
                    Base Starter Plan
                  </Button>
                ) : (
                  <Button
                    className="w-full"
                    disabled={loadingSlug === plan.slug}
                    onClick={() => startCheckout(plan.slug)}
                    data-testid={`upgrade-${plan.slug}-btn`}
                  >
                    <Crown className="h-4 w-4" />
                    {loadingSlug === plan.slug ? "Preparing..." : `Upgrade to ${plan.name}`}
                  </Button>
                )}
              </div>
            </Card>
          );
        })}
      </div>

      {/* Razorpay Test-Mode Checkout Modal */}
      {testModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <Card className="w-full max-w-md shadow-2xl" data-testid="razorpay-test-modal">
            <CardHeader className="border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="h-5 w-5 text-indigo-600" />
                  <CardTitle className="text-base">Razorpay Test Checkout</CardTitle>
                </div>
                <button
                  type="button"
                  onClick={() => setTestModal(null)}
                  className="rounded p-1 text-slate-400 hover:text-slate-700"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <CardDescription>
                Order {testModal.orderId} • Payable: <strong>₹{testModal.plan.priceInr}</strong>
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 pt-4">
              <div className="rounded-xl bg-slate-50 p-3 text-xs text-slate-600 dark:bg-slate-950 dark:text-slate-300">
                Test Mode Simulation — select a payment method to simulate Razorpay UPI / Card capture & webhook confirmation.
              </div>
              <div className="grid gap-2.5">
                <Button
                  onClick={() =>
                    completeVerification(
                      testModal.plan.slug,
                      testModal.orderId,
                      `pay_upi_test_${Date.now()}`
                    )
                  }
                  data-testid="razorpay-test-pay-upi"
                >
                  <Smartphone className="h-4 w-4" /> Pay ₹{testModal.plan.priceInr} via UPI (Test Success)
                </Button>
                <Button
                  variant="outline"
                  onClick={() =>
                    completeVerification(
                      testModal.plan.slug,
                      testModal.orderId,
                      `pay_card_test_${Date.now()}`
                    )
                  }
                >
                  <CreditCard className="h-4 w-4" /> Pay via Test Card (Success)
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
