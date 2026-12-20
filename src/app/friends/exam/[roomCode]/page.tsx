import React from "react";
import Link from "next/link";
import { requireSessionUser } from "@/lib/auth/session";
import { localRepo } from "@/lib/data/local-repo";
import { AppShell } from "@/components/layout/AppShell";
import { ExamRoomClient } from "@/components/friends/ExamRoomClient";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default async function ExamRoomPage(context: {
  params: Promise<{ roomCode: string }>;
}) {
  const { roomCode } = await context.params;
  const user = await requireSessionUser(`/friends/exam/${encodeURIComponent(roomCode)}`);
  const db = localRepo.readDb();
  const room = (db.examRooms ?? []).find(
    (r) => r.roomCode.toUpperCase() === roomCode.toUpperCase()
  );

  if (!room) {
    return (
      <AppShell user={user} subjectTitle="Exam Room Not Found">
        <div className="mx-auto max-w-md py-16 text-center">
          <h1 className="text-xl font-extrabold">Exam Room Not Found</h1>
          <p className="mt-2 text-sm text-slate-500">
            Room code &ldquo;{roomCode}&rdquo; does not exist or has expired.
          </p>
          <Link href="/friends" className="mt-4 inline-block">
            <Button>Back to Friends Hub</Button>
          </Link>
        </div>
      </AppShell>
    );
  }

  const userAttempt =
    db.examAttempts.find((a) => a.examId === room.paper.id && a.userId === user.id) ?? null;

  return (
    <AppShell user={user} subjectTitle={room.title}>
      <ExamRoomClient
        initialRoom={room}
        currentUserId={user.id}
        initialAttempt={userAttempt}
      />
    </AppShell>
  );
}
