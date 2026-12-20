import Link from "next/link";
import { APP_CONFIG } from "../../../../config/app.config";

export default function RefundPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-12 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
      <Link href="/" className="text-xs font-bold text-indigo-600 hover:underline">
        ← Back to {APP_CONFIG.appName}
      </Link>
      <h1 className="text-3xl font-extrabold text-slate-900 dark:text-white">Refund & Cancellation Policy</h1>
      <p>
        <strong>{APP_CONFIG.appName}</strong> offers a free tier so students can evaluate all core features before upgrading to Pro.
      </p>
      <section className="space-y-2">
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">1. Cancellations</h2>
        <p>You can cancel your Pro Monthly or Pro Yearly plan at any time. Your Pro access continues until the end of your current billing period.</p>
      </section>
      <section className="space-y-2">
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">2. 7-Day Refund Window</h2>
        <p>If you experience technical issues or accidentally purchased a duplicate plan, email {APP_CONFIG.supportEmail} within 7 days of your Razorpay payment ID for a full refund.</p>
      </section>
    </div>
  );
}
