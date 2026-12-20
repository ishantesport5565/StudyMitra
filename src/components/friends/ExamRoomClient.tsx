"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Copy, Swords, Trophy } from "lucide-react";
import { useApp } from "@/components/providers/AppProviders";
import { ExamRunner } from "@/components/exam/ExamRunner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { ExamAttempt, ExamRoom } from "@/lib/types";

export function ExamRoomClient({
  initialRoom,
  currentUserId,
  initialAttempt = null,
}: {
  initialRoom: ExamRoom;
  currentUserId: string;
  initialAttempt?: ExamAttempt | null;
}) {
  const { toast } = useApp();
  const [room, setRoom] = useState<ExamRoom>(initialRoom);

  function copyInviteLink() {
    const url = `${window.location.origin}/friends/exam/${room.roomCode}`;
    navigator.clipboard?.writeText(url).catch(() => {});
    toast(`Room invite link copied (${room.roomCode})!`, "success");
  }

  async function refreshRoom() {
    const res = await fetch(`/api/friends/exam-rooms/${room.roomCode}/submit`);
    if (res.ok) {
      const json = await res.json();
      if (json.room) setRoom(json.room);
    }
  }

  return (
    <div className="space-y-6" data-testid="exam-room-page">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <Link
            href="/friends"
            className="inline-flex items-center gap-1 text-xs font-bold text-indigo-600 hover:underline dark:text-indigo-400"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Friends Hub
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-extrabold">{room.title}</h1>
            <Badge className="font-mono">{room.roomCode}</Badge>
          </div>
          <p className="text-xs text-slate-500">
            Hosted by <strong>{room.hostNickname}</strong> • {room.subjectTitle} •{" "}
            {room.paper.totalMarks} Marks ({room.paper.durationMinutes} min)
          </p>
        </div>

        <Button variant="outline" size="sm" onClick={copyInviteLink} data-testid="copy-room-link-btn">
          <Copy className="h-4 w-4" />
          Share Room ({room.roomCode})
        </Button>
      </div>

      {/* Live Room Competition Standings */}
      <Card data-testid="exam-room-standings">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Trophy className="h-4 w-4 text-amber-500" />
            Live Exam Room Leaderboard ({room.entries.length} Finished)
          </CardTitle>
        </CardHeader>
        <CardContent>
          {room.entries.length === 0 ? (
            <div className="flex items-center gap-2 rounded-xl bg-slate-50 p-3 text-xs text-slate-600 dark:bg-slate-950 dark:text-slate-400">
              <Swords className="h-4 w-4 text-indigo-500" />
              <span>No submissions yet — complete the paper below to set Rank #1!</span>
            </div>
          ) : (
            <div className="space-y-2">
              {room.entries.map((entry, idx) => (
                <div
                  key={entry.userId}
                  className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-sm ${
                    entry.userId === currentUserId
                      ? "border-indigo-300 bg-indigo-50/70 dark:border-indigo-800 dark:bg-indigo-950/30"
                      : "border-slate-200 dark:border-slate-800"
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <span className="font-black text-indigo-600 dark:text-indigo-400">
                      #{idx + 1}
                    </span>
                    <span className="font-bold">{entry.nickname}</span>
                    {entry.userId === currentUserId && <Badge variant="success">YOU</Badge>}
                  </div>
                  <div className="flex items-center gap-4 text-xs font-bold">
                    <span>
                      {entry.score} / {entry.totalMarks} ({entry.accuracyPct}%)
                    </span>
                    <span className="text-slate-500">
                      {Math.floor(entry.timeTakenSec / 60)}m {entry.timeTakenSec % 60}s
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Shared Exam Paper Runner */}
      <ExamRunner
        paper={room.paper}
        subjectTitle={room.subjectTitle}
        pastAttempts={[]}
        initialAttempt={initialAttempt}
        submitEndpoint={`/api/friends/exam-rooms/${room.roomCode}/submit`}
        hideFreshPaperButton
        onSubmitted={() => {
          void refreshRoom();
        }}
      />
    </div>
  );
}
