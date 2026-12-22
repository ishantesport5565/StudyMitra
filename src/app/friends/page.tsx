import React from "react";
import { requireSessionUser } from "@/lib/auth/session";
import { repo } from "@/lib/data/repository";
import { AppShell } from "@/components/layout/AppShell";
import { FriendsHubClient } from "@/components/friends/FriendsHubClient";

export const dynamic = "force-dynamic";

export default async function FriendsPage(context: {
  searchParams: Promise<{ invite?: string; squad?: string }>;
}) {
  const sp = await context.searchParams;
  const qs = new URLSearchParams();
  if (sp.invite) qs.set("invite", sp.invite);
  if (sp.squad) qs.set("squad", sp.squad);
  const nextUrl = qs.toString() ? `/friends?${qs.toString()}` : "/friends";

  const user = await requireSessionUser(nextUrl);
  const subjects = await repo.getSubjects(user.id);

  return (
    <AppShell user={user} subjectTitle="Friends & Study Squads">
      <FriendsHubClient
        subjects={subjects}
        currentUser={{ id: user.id, nickname: user.nickname }}
      />
    </AppShell>
  );
}
