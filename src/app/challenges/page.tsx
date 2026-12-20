import { requireSessionUser } from "@/lib/auth/session";
import { AppShell } from "@/components/layout/AppShell";
import { ChallengeHub } from "@/components/challenge/ChallengeHub";

export const dynamic = "force-dynamic";

export default async function ChallengesPage() {
  const user = await requireSessionUser();
  return (
    <AppShell user={user}>
      <div className="space-y-4">
        <div>
          <h1 className="text-2xl font-extrabold">Daily Challenges & Leaderboard</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Earn XP, climb levels, and sharpen your recall with timed blitzes & Explain-It-Back!
          </p>
        </div>
        <ChallengeHub />
      </div>
    </AppShell>
  );
}
