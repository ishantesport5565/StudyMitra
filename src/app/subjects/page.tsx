import { requireSessionUser } from "@/lib/auth/session";
import { repo } from "@/lib/data/repository";
import { checkSubjectQuota } from "@/lib/security/quotas";
import { AppShell } from "@/components/layout/AppShell";
import { SubjectsManager } from "@/components/subjects/SubjectsManager";

export const dynamic = "force-dynamic";

export default async function SubjectsPage() {
  const user = await requireSessionUser();
  const [subjects, quota] = await Promise.all([
    repo.getSubjects(user.id),
    checkSubjectQuota(user),
  ]);
  const ephemeralVercelDemo = Boolean(process.env.VERCEL) && !repo.isLiveSupabase();

  return (
    <AppShell user={user}>
      <SubjectsManager
        initialSubjects={subjects}
        quota={quota}
        ephemeralVercelDemo={ephemeralVercelDemo}
      />
    </AppShell>
  );
}
