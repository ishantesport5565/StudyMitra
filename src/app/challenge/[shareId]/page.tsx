import React from "react";
import Link from "next/link";
import { BookOpenCheck } from "lucide-react";
import { localRepo } from "@/lib/data/local-repo";
import { SharedChallengeClient } from "@/components/challenge/SharedChallengeClient";
import { APP_CONFIG } from "../../../../config/app.config";

export default async function PublicChallengePage(context: {
  params: Promise<{ shareId: string }>;
}) {
  const { shareId } = await context.params;
  const db = localRepo.readDb();
  const challenge = (db.sharedChallenges ?? []).find((c) => c.id === shareId);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950">
      <header className="border-b border-slate-200 bg-white/90 px-4 py-3 backdrop-blur dark:border-slate-800 dark:bg-slate-950/90">
        <div className="mx-auto flex max-w-4xl items-center justify-between">
          <Link href="/" className="flex items-center gap-2 font-extrabold text-slate-900 dark:text-white">
            <BookOpenCheck className="h-5 w-5 text-indigo-600" />
            <span>{APP_CONFIG.appName}</span>
          </Link>
          <Link
            href="/signup"
            className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-indigo-700"
          >
            Try Free
          </Link>
        </div>
      </header>

      {challenge ? (
        <SharedChallengeClient challenge={challenge} />
      ) : (
        <div className="mx-auto max-w-md px-4 py-16 text-center">
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">
            Challenge Not Found
          </h1>
          <p className="mt-2 text-sm text-slate-500">
            This friend challenge link may have expired or does not exist.
          </p>
          <Link
            href="/"
            className="mt-5 inline-block rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-bold text-white"
          >
            Go to {APP_CONFIG.appName}
          </Link>
        </div>
      )}
    </div>
  );
}
