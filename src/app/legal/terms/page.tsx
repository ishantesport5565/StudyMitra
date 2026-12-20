import Link from "next/link";
import { APP_CONFIG } from "../../../../config/app.config";

export default function TermsPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-12 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
      <Link href="/" className="text-xs font-bold text-indigo-600 hover:underline">
        ← Back to {APP_CONFIG.appName}
      </Link>
      <h1 className="text-3xl font-extrabold text-slate-900 dark:text-white">Terms of Service</h1>
      <p>
        Welcome to <strong>{APP_CONFIG.appName}</strong> ({APP_CONFIG.legalEntityName}). By creating an account or uploading study documents, you agree to these terms.
      </p>
      <section className="space-y-2">
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">1. User Content & Copyright</h2>
        <p>{APP_CONFIG.notices.uploadRights} You retain full ownership of your uploaded PDFs and note photos. We process them solely to generate private study material for your account.</p>
      </section>
      <section className="space-y-2">
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">2. AI Educational Disclaimer</h2>
        <p>{APP_CONFIG.notices.aiDisclaimer} Study explanations, summaries, and practice exam scores are study aids and do not replace official board or university evaluation.</p>
      </section>
      <section className="space-y-2">
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">3. Subscriptions & Fair Use</h2>
        <p>Free and Pro plans include configurable usage quotas. Automated scraping, credential sharing, or prompt-injection attacks against the platform are prohibited.</p>
      </section>
      <p className="text-xs text-slate-500">Contact: {APP_CONFIG.supportEmail}</p>
    </div>
  );
}
