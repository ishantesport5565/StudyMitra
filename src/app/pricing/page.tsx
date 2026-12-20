import { requireSessionUser } from "@/lib/auth/session";
import { repo } from "@/lib/data/repository";
import {
  checkDailyAiQuota,
  checkMonthlyExamQuota,
  checkMonthlyUploadQuota,
  checkSubjectQuota,
} from "@/lib/security/quotas";
import { AppShell } from "@/components/layout/AppShell";
import { PricingClient } from "@/components/pricing/PricingClient";

export const dynamic = "force-dynamic";

export default async function PricingPage() {
  const user = await requireSessionUser();
  const [plans, subQ, upQ, aiQ, exQ] = await Promise.all([
    repo.getPlans(),
    checkSubjectQuota(user),
    checkMonthlyUploadQuota(user, 0),
    checkDailyAiQuota(user),
    checkMonthlyExamQuota(user),
  ]);

  return (
    <AppShell user={user}>
      <PricingClient
        user={user}
        plans={plans}
        quotas={{
          subjectsUsed: subQ.used,
          subjectsLimit: subQ.limit,
          uploadsUsed: upQ.used,
          uploadsLimit: upQ.limit,
          aiUsed: aiQ.used,
          aiLimit: aiQ.limit,
          examsUsed: exQ.used,
          examsLimit: exQ.limit,
        }}
      />
    </AppShell>
  );
}
