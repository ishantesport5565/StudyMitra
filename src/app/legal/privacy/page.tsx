import Link from "next/link";
import { APP_CONFIG } from "../../../../config/app.config";

export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-12 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
      <Link href="/" className="text-xs font-bold text-indigo-600 hover:underline">
        ← Back to {APP_CONFIG.appName}
      </Link>
      <h1 className="text-3xl font-extrabold text-slate-900 dark:text-white">Privacy Policy</h1>
      <p>
        Your notes and exam answers belong to you. <strong>{APP_CONFIG.appName}</strong> stores every uploaded file and study record under strict per-user Row Level Security.
      </p>
      <section className="space-y-2">
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">1. Data We Collect</h2>
        <p>Account details (email/phone, class level, language preference), uploaded study documents, quiz/exam attempts, and token usage metrics for plan enforcement.</p>
      </section>
      <section className="space-y-2">
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">2. Private Uploads & Deletion Rights</h2>
        <p>Your documents are never shared publicly or with other students. You may delete any document or permanently delete your entire account and all associated data from Settings at any time.</p>
      </section>
      <p className="text-xs text-slate-500">Privacy requests: {APP_CONFIG.supportEmail}</p>
    </div>
  );
}
