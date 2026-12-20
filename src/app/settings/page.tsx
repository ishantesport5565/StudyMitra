import { requireSessionUser } from "@/lib/auth/session";
import { AppShell } from "@/components/layout/AppShell";
import { SettingsClient } from "@/components/settings/SettingsClient";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const user = await requireSessionUser();
  return (
    <AppShell user={user}>
      <SettingsClient user={user} />
    </AppShell>
  );
}
