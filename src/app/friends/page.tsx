import React from "react";
import { requireSessionUser } from "@/lib/auth/session";
import { repo } from "@/lib/data/repository";
import { AppShell } from "@/components/layout/AppShell";
import { FriendsHubClient } from "@/components/friends/FriendsHubClient";

export const dynamic = "force-dynamic";

export default async function FriendsPage() {
  const user = await requireSessionUser();
  const subjects = await repo.getSubjects(user.id);

  return (
    <AppShell user={user} subjectTitle="Friends & Study Squads">
      <FriendsHubClient subjects={subjects} />
    </AppShell>
  );
}
