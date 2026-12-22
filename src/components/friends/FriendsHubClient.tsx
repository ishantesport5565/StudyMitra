"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Award,
  Copy,
  Flame,
  Loader2,
  Pause,
  Play,
  Plus,
  Send,
  Swords,
  Timer,
  Trophy,
  UserPlus,
  Users,
} from "lucide-react";
import { useApp } from "@/components/providers/AppProviders";
import { useSquadVoiceRoom } from "@/hooks/useSquadVoiceRoom";
import { SquadVoiceRoom } from "@/components/friends/SquadVoiceRoom";
import { connectSquadSync, type SquadSyncController } from "@/lib/voice/squad-sync";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type { ExamRoom, StudySquad, Subject } from "@/lib/types";

interface PeerCard {
  id: string;
  nickname: string;
  classLevel: string;
  xp: number;
  level: number;
  streakDays: number;
  badges: string[];
  friendCode: string;
  examAvgPct: number;
  rank?: number;
  isMe?: boolean;
}

interface SquadWithMembers extends StudySquad {
  isMember: boolean;
  members: PeerCard[];
}

interface FriendsData {
  myFriendCode: string;
  friends: PeerCard[];
  discoverablePeers: PeerCard[];
  leaderboard: PeerCard[];
  squads: SquadWithMembers[];
  examRooms: ExamRoom[];
}

export function FriendsHubClient({
  subjects,
  currentUser,
}: {
  subjects: Subject[];
  currentUser: { id: string; nickname: string };
}) {
  const { language, toast } = useApp();
  const router = useRouter();
  const voice = useSquadVoiceRoom(currentUser);
  const [data, setData] = useState<FriendsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"leaderboard" | "squads" | "exams">("leaderboard");
  const [sortBy, setSortBy] = useState<"xp" | "examAvgPct" | "streakDays">("xp");

  const [friendCodeInput, setFriendCodeInput] = useState("");
  const [busyAction, setBusyAction] = useState(false);

  const [squadName, setSquadName] = useState("");
  const [squadGoal, setSquadGoal] = useState("25m Pomodoro + 20-mark mock test");
  const [joinSquadCode, setJoinSquadCode] = useState("");
  const [nudgeInputs, setNudgeInputs] = useState<Record<string, string>>({});
  const [tickNow, setTickNow] = useState(() => Date.now());

  const [selectedSubjectId, setSelectedSubjectId] = useState(subjects[0]?.id ?? "");
  const [selectedExamType, setSelectedExamType] = useState<"topic_20" | "full_80">("topic_20");
  const [roomTitle, setRoomTitle] = useState("");
  const [joinRoomCode, setJoinRoomCode] = useState("");
  const handledInviteRef = useRef(false);
  const squadSyncRef = useRef<SquadSyncController | null>(null);

  const loadFriends = useCallback(async () => {
    try {
      const res = await fetch("/api/friends");
      if (res.ok) {
        const json = (await res.json()) as FriendsData;
        setData(json);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadFriends();
  }, [loadFriends]);

  // Auto-accept ?invite=SM-XXXX or ?squad=SQ-XXXX invite links
  useEffect(() => {
    if (handledInviteRef.current || typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const inviteCode = params.get("invite")?.trim();
    const squadCode = params.get("squad")?.trim();
    if (!inviteCode && !squadCode) return;

    handledInviteRef.current = true;
    (async () => {
      if (inviteCode) {
        const res = await fetch("/api/friends", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "add_by_code", friendCode: inviteCode }),
        });
        const json = await res.json();
        if (res.ok) {
          toast(`Connected with friend ${json.friend?.nickname ?? inviteCode}!`, "success");
        } else {
          toast(json.error || "Could not accept friend invite link.", "error");
        }
      }
      if (squadCode) {
        const res = await fetch("/api/friends", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "join_squad", code: squadCode }),
        });
        const json = await res.json();
        if (res.ok) {
          setActiveTab("squads");
          toast(`Joined study squad "${json.squad?.name ?? squadCode}"!`, "success");
        } else {
          toast(json.error || "Could not join study squad link.", "error");
        }
      }
      await loadFriends();
      router.replace("/friends");
    })();
  }, [loadFriends, router, toast]);

  useEffect(() => {
    const id = setInterval(() => setTickNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const squadIdsKey = useMemo(
    () => (data?.squads ?? []).map((s) => s.id).sort().join(","),
    [data?.squads]
  );

  // Real-time Squad Chat + Pomodoro Timer sync across friends via Supabase Realtime
  useEffect(() => {
    const ids = squadIdsKey ? squadIdsKey.split(",") : [];
    const sync = connectSquadSync(ids, () => {
      void loadFriends();
    });
    squadSyncRef.current = sync;
    return () => {
      sync.disconnect();
      if (squadSyncRef.current === sync) {
        squadSyncRef.current = null;
      }
    };
  }, [squadIdsKey, loadFriends]);

  // Lightweight fallback sync when viewing Squads tab in case mobile WebSocket slept
  useEffect(() => {
    if (activeTab !== "squads") return;
    const id = setInterval(() => {
      if (document.visibilityState === "visible") {
        void loadFriends();
      }
    }, 8000);
    return () => clearInterval(id);
  }, [activeTab, loadFriends]);

  const sortedLeaderboard = useMemo(() => {
    if (!data) return [];
    return [...data.leaderboard]
      .sort((a, b) => b[sortBy] - a[sortBy] || b.xp - a.xp)
      .map((item, idx) => ({ ...item, rank: idx + 1 }));
  }, [data, sortBy]);

  async function handleAddFriend(codeToAdd: string) {
    const clean = codeToAdd.trim();
    if (!clean || busyAction) return;
    setBusyAction(true);
    try {
      const res = await fetch("/api/friends", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "add_by_code", friendCode: clean }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast(json.error || "Could not add friend", "error");
        return;
      }
      toast(`Added ${json.friend.nickname} to your study circle!`, "success");
      setFriendCodeInput("");
      await loadFriends();
    } finally {
      setBusyAction(false);
    }
  }

  async function handleCreateSquad(e: React.FormEvent) {
    e.preventDefault();
    if (!squadName.trim() || busyAction) return;
    setBusyAction(true);
    try {
      const res = await fetch("/api/friends", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create_squad",
          name: squadName.trim(),
          goal: squadGoal.trim() || "Daily revision sprint",
          durationMinutes: 25,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast(json.error || "Could not create squad", "error");
        return;
      }
      toast(`Squad created! Share code ${json.squad.code}`, "success");
      setSquadName("");
      await loadFriends();
    } finally {
      setBusyAction(false);
    }
  }

  async function handleJoinSquad(e: React.FormEvent) {
    e.preventDefault();
    if (!joinSquadCode.trim() || busyAction) return;
    setBusyAction(true);
    try {
      const res = await fetch("/api/friends", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "join_squad", code: joinSquadCode.trim() }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast(json.error || "Squad not found", "error");
        return;
      }
      toast(`Joined "${json.squad.name}"!`, "success");
      setJoinSquadCode("");
      await loadFriends();
    } finally {
      setBusyAction(false);
    }
  }

  async function handleToggleSquadTimer(squad: SquadWithMembers) {
    const res = await fetch("/api/friends", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "toggle_timer",
        squadId: squad.id,
        running: !squad.focusTimer.running,
      }),
    });
    if (res.ok) {
      await loadFriends();
      squadSyncRef.current?.broadcastUpdate(squad.id);
      toast(
        !squad.focusTimer.running ? "25-min Focus Sprint started for squad!" : "Focus timer paused.",
        "info"
      );
    }
  }

  async function handleSendNudge(squadId: string, text: string) {
    if (!text.trim()) return;
    const res = await fetch("/api/friends", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "send_nudge", squadId, message: text.trim() }),
    });
    if (res.ok) {
      setNudgeInputs((prev) => ({ ...prev, [squadId]: "" }));
      await loadFriends();
      squadSyncRef.current?.broadcastUpdate(squadId);
    }
  }

  async function handleCreateExamRoom(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedSubjectId || busyAction) return;
    setBusyAction(true);
    try {
      const res = await fetch("/api/friends/exam-rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subjectId: selectedSubjectId,
          examType: selectedExamType,
          title: roomTitle.trim() || undefined,
          language,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast(json.error || "Could not create Exam Room", "error");
        return;
      }
      toast(`Exam Room ${json.room.roomCode} ready!`, "success");
      router.push(json.sharePath);
    } finally {
      setBusyAction(false);
    }
  }

  async function handleJoinExamRoom(e: React.FormEvent) {
    e.preventDefault();
    const code = joinRoomCode.trim().toUpperCase();
    if (!code) return;
    const res = await fetch(`/api/friends/exam-rooms?code=${encodeURIComponent(code)}`);
    if (!res.ok) {
      toast(`No Exam Room found for "${code}".`, "error");
      return;
    }
    router.push(`/friends/exam/${code}`);
  }

  function copyFriendCode() {
    if (!data) return;
    navigator.clipboard?.writeText(data.myFriendCode).catch(() => {});
    toast(`Copied your Friend Code: ${data.myFriendCode}`, "success");
  }

  function copyFriendInviteLink() {
    if (!data) return;
    const url = `${window.location.origin}/friends?invite=${encodeURIComponent(data.myFriendCode)}`;
    navigator.clipboard?.writeText(url).catch(() => {});
    toast("Friend invite link copied! Share it on WhatsApp.", "success");
  }

  function copySquadInviteLink(squadCode: string) {
    const url = `${window.location.origin}/friends?squad=${encodeURIComponent(squadCode)}`;
    navigator.clipboard?.writeText(url).catch(() => {});
    toast(`Squad invite link copied (${squadCode})!`, "success");
  }

  function formatRemainingTimer(squad: SquadWithMembers): string {
    const totalSec = squad.focusTimer.durationMinutes * 60;
    if (!squad.focusTimer.running || !squad.focusTimer.startedAt) {
      return `${squad.focusTimer.durationMinutes}:00`;
    }
    const elapsed = Math.floor((tickNow - new Date(squad.focusTimer.startedAt).getTime()) / 1000);
    const rem = Math.max(0, totalSec - elapsed);
    const mins = Math.floor(rem / 60);
    const secs = rem % 60;
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }

  if (loading || !data) {
    return <div className="py-12 text-center text-sm text-slate-500">Loading Study Circle...</div>;
  }

  return (
    <div className="space-y-6" data-testid="friends-hub">
      {/* Top Hero + Add Friend Bar */}
      <Card className="border-indigo-200 bg-gradient-to-br from-indigo-50/80 via-white to-sky-50/60 dark:border-indigo-900 dark:from-indigo-950/40 dark:via-slate-900 dark:to-slate-900">
        <CardContent className="grid gap-5 p-5 lg:grid-cols-12 lg:items-center">
          <div className="space-y-2 lg:col-span-6">
            <Badge>Study Together • Friends Competition</Badge>
            <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
              Friends, Study Squads & Live Exam Battles
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Add classmates, run 25-minute focus sprints together, and challenge friends to solve the exact same 20-mark or 80-mark exam paper.
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="text-xs font-semibold text-slate-500">Your Friend Code:</span>
              <button
                type="button"
                onClick={copyFriendCode}
                data-testid="my-friend-code"
                className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-white px-3 py-1 font-mono text-xs font-extrabold text-indigo-700 hover:bg-indigo-50 dark:border-indigo-800 dark:bg-slate-950 dark:text-indigo-300"
              >
                {data.myFriendCode}
                <Copy className="h-3 w-3" />
              </button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={copyFriendInviteLink}
                data-testid="copy-friend-invite-link-btn"
              >
                <Copy className="h-3.5 w-3.5" />
                Copy Invite Link
              </Button>
            </div>
          </div>

          <div className="space-y-3 lg:col-span-6">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleAddFriend(friendCodeInput);
              }}
              className="flex gap-2"
            >
              <Input
                data-testid="friend-code-input"
                value={friendCodeInput}
                onChange={(e) => setFriendCodeInput(e.target.value)}
                placeholder="Enter friend code (e.g. SM-0003)..."
              />
              <Button type="submit" disabled={busyAction} data-testid="add-friend-btn">
                <UserPlus className="h-4 w-4" />
                Add
              </Button>
            </form>

            {data.discoverablePeers.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="font-semibold text-slate-500">Quick-add classmates:</span>
                {data.discoverablePeers.slice(0, 3).map((peer) => (
                  <button
                    key={peer.id}
                    type="button"
                    disabled={busyAction}
                    data-testid={`quick-add-${peer.friendCode}`}
                    onClick={() => void handleAddFriend(peer.friendCode)}
                    className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-1 font-semibold text-slate-700 hover:border-indigo-400 hover:text-indigo-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                  >
                    <Plus className="h-3 w-3" />
                    {peer.nickname} ({peer.friendCode})
                  </button>
                ))}
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Section Switcher Tabs */}
      <div className="flex flex-wrap gap-2">
        <Button
          variant={activeTab === "leaderboard" ? "default" : "outline"}
          size="sm"
          onClick={() => setActiveTab("leaderboard")}
          data-testid="friends-tab-leaderboard"
        >
          <Trophy className="h-4 w-4" />
          Friends Leaderboard ({sortedLeaderboard.length})
        </Button>
        <Button
          variant={activeTab === "squads" ? "default" : "outline"}
          size="sm"
          onClick={() => setActiveTab("squads")}
          data-testid="friends-tab-squads"
        >
          <Users className="h-4 w-4" />
          Study Together Squads ({data.squads.length})
        </Button>
        <Button
          variant={activeTab === "exams" ? "default" : "outline"}
          size="sm"
          onClick={() => setActiveTab("exams")}
          data-testid="friends-tab-exams"
        >
          <Swords className="h-4 w-4" />
          Same-Paper Exam Rooms ({data.examRooms.length})
        </Button>
      </div>

      {/* TAB 1: FRIENDS LEADERBOARD */}
      {activeTab === "leaderboard" && (
        <Card data-testid="friends-leaderboard-card">
          <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <CardTitle className="flex items-center gap-2 text-lg">
              <Award className="h-5 w-5 text-amber-500" />
              Study Circle Rankings
            </CardTitle>
            <div className="flex gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1 text-xs dark:border-slate-800 dark:bg-slate-950">
              {(
                [
                  { id: "xp", label: "XP Points" },
                  { id: "examAvgPct", label: "Exam Avg %" },
                  { id: "streakDays", label: "Streak" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setSortBy(opt.id)}
                  className={`rounded-lg px-2.5 py-1 font-bold transition ${
                    sortBy === opt.id
                      ? "bg-indigo-600 text-white"
                      : "text-slate-600 hover:bg-white dark:text-slate-300"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {sortedLeaderboard.map((member) => (
              <div
                key={member.id}
                data-testid={`leaderboard-row-${member.friendCode}`}
                className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3.5 ${
                  member.isMe
                    ? "border-indigo-300 bg-indigo-50/70 dark:border-indigo-800 dark:bg-indigo-950/30"
                    : "border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950"
                }`}
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-sm font-black text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                    #{member.rank}
                  </div>
                  <div>
                    <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-white">
                      <span>{member.nickname}</span>
                      {member.isMe && <Badge variant="success">YOU</Badge>}
                      <span className="font-mono text-[11px] font-normal text-slate-400">
                        {member.friendCode}
                      </span>
                    </div>
                    <div className="text-xs text-slate-500">
                      {member.classLevel} • Level {member.level}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-4 text-xs font-bold">
                  <span className="flex items-center gap-1 text-amber-600 dark:text-amber-400">
                    <Flame className="h-3.5 w-3.5" />
                    {member.streakDays}d
                  </span>
                  <span className="text-sky-600 dark:text-sky-400">
                    Exam Avg: {member.examAvgPct}%
                  </span>
                  <span className="rounded-lg bg-indigo-100 px-2.5 py-1 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200">
                    {member.xp} XP
                  </span>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* TAB 2: STUDY TOGETHER SQUADS */}
      {activeTab === "squads" && (
        <div className="space-y-5" data-testid="study-squads-panel">
          <div className="grid gap-4 md:grid-cols-2">
            <Card className="p-4">
              <h3 className="text-sm font-extrabold">Create a New Study Squad</h3>
              <form onSubmit={handleCreateSquad} className="mt-3 space-y-2.5">
                <Input
                  data-testid="new-squad-name"
                  value={squadName}
                  onChange={(e) => setSquadName(e.target.value)}
                  placeholder="Squad name (e.g. NEET Bio Night Owls)"
                  required
                />
                <Input
                  value={squadGoal}
                  onChange={(e) => setSquadGoal(e.target.value)}
                  placeholder="Daily target..."
                />
                <Button type="submit" size="sm" disabled={busyAction} data-testid="create-squad-btn">
                  <Plus className="h-4 w-4" /> Create Study Squad
                </Button>
              </form>
            </Card>

            <Card className="p-4">
              <h3 className="text-sm font-extrabold">Join Friend&apos;s Squad by Code</h3>
              <form onSubmit={handleJoinSquad} className="mt-3 flex gap-2">
                <Input
                  value={joinSquadCode}
                  onChange={(e) => setJoinSquadCode(e.target.value)}
                  placeholder="Enter Squad Code (e.g. SQ-10AB)..."
                />
                <Button type="submit" size="sm" disabled={busyAction}>
                  Join
                </Button>
              </form>
              <p className="mt-2 text-xs text-slate-500">
                Squads share a synchronized Pomodoro sprint timer and quick study nudges without noisy chat distractions.
              </p>
            </Card>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            {data.squads.map((squad) => (
              <Card key={squad.id} data-testid={`squad-card-${squad.code}`} className="p-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-extrabold">{squad.name}</h3>
                      <Badge variant="outline">{squad.code}</Badge>
                      <button
                        type="button"
                        onClick={() => copySquadInviteLink(squad.code)}
                        data-testid={`copy-squad-link-${squad.code}`}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-0.5 text-[11px] font-semibold text-indigo-600 hover:bg-indigo-50 dark:border-slate-700 dark:text-indigo-400"
                      >
                        <Copy className="h-3 w-3" /> Invite Link
                      </button>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500">{squad.goal}</p>
                  </div>
                  <div className="text-right">
                    <div className="font-mono text-xl font-black text-indigo-600 dark:text-indigo-400">
                      <Timer className="mr-1 inline h-4 w-4" />
                      {formatRemainingTimer(squad)}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 p-3 dark:bg-slate-950">
                  <div className="flex flex-wrap gap-1.5">
                    {squad.members.map((m) => (
                      <Badge key={m.id} variant="outline">
                        {m.nickname} ({m.streakDays}d)
                      </Badge>
                    ))}
                  </div>
                  <Button
                    size="sm"
                    variant={squad.focusTimer.running ? "outline" : "default"}
                    onClick={() => void handleToggleSquadTimer(squad)}
                    data-testid={`squad-timer-btn-${squad.code}`}
                  >
                    {squad.focusTimer.running ? (
                      <>
                        <Pause className="h-3.5 w-3.5" /> Pause Sprint
                      </>
                    ) : (
                      <>
                        <Play className="h-3.5 w-3.5" /> Start Focus Sprint
                      </>
                    )}
                  </Button>
                </div>

                {/* Free WebRTC Squad Voice Room */}
                <SquadVoiceRoom
                  squadId={squad.id}
                  squadCode={squad.code}
                  currentUserId={currentUser.id}
                  voice={voice}
                />

                {/* Real-Time Squad Chat & Quick Study Nudges */}
                <div className="space-y-2" data-testid={`squad-chat-${squad.code}`}>
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-[11px] font-bold text-slate-600 dark:text-slate-300">
                      <span className="inline-flex h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" />
                      Live Squad Chat
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {["Join my 25m sprint!", "Let's do a 20-mark test!"].map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => void handleSendNudge(squad.id, preset)}
                          className="rounded-full border border-indigo-200 bg-indigo-50/70 px-2.5 py-0.5 text-[10px] font-semibold text-indigo-700 hover:bg-indigo-100 dark:border-indigo-900 dark:bg-indigo-950/40 dark:text-indigo-300"
                        >
                          {preset}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="max-h-40 space-y-1.5 overflow-y-auto rounded-xl border border-slate-100 bg-slate-50/60 p-2 dark:border-slate-800 dark:bg-slate-950/60">
                    {squad.nudges.length === 0 ? (
                      <p className="py-2 text-center text-[11px] text-slate-400">
                        No messages yet — say hi or start a sprint!
                      </p>
                    ) : (
                      squad.nudges.slice(0, 12).map((n) => (
                        <div key={n.id} className="rounded-lg bg-white px-2.5 py-1.5 text-xs shadow-2xs dark:bg-slate-900">
                          <strong className="text-indigo-600 dark:text-indigo-400">
                            {n.fromNickname}:{" "}
                          </strong>
                          <span className="text-slate-700 dark:text-slate-200">{n.message}</span>
                        </div>
                      ))
                    )}
                  </div>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void handleSendNudge(squad.id, nudgeInputs[squad.id] ?? "");
                    }}
                    className="flex gap-2"
                  >
                    <Input
                      data-testid={`squad-chat-input-${squad.code}`}
                      value={nudgeInputs[squad.id] ?? ""}
                      onChange={(e) =>
                        setNudgeInputs((prev) => ({ ...prev, [squad.id]: e.target.value }))
                      }
                      placeholder="Message your study squad in real time..."
                    />
                    <Button
                      type="submit"
                      size="sm"
                      variant="outline"
                      data-testid={`squad-chat-send-${squad.code}`}
                    >
                      <Send className="h-3.5 w-3.5" />
                    </Button>
                  </form>
                </div>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: SAME-PAPER EXAM COMPETITION ROOMS */}
      {activeTab === "exams" && (
        <div className="space-y-5" data-testid="exam-rooms-panel">
          <div className="grid gap-4 md:grid-cols-2">
            <Card className="p-5">
              <h3 className="text-sm font-extrabold">Launch a Same-Paper Friend Exam</h3>
              {subjects.length === 0 ? (
                <div className="mt-3 space-y-2 text-xs text-slate-600 dark:text-slate-400">
                  <p>Upload a subject PDF/notes first (or try the demo syllabus) to generate a shared 20-mark or 80-mark competition exam.</p>
                  <Link href="/subjects">
                    <Button size="sm" className="mt-1">Go to Subjects</Button>
                  </Link>
                </div>
              ) : (
                <form onSubmit={handleCreateExamRoom} className="mt-3 space-y-3">
                  <select
                    value={selectedSubjectId}
                    onChange={(e) => setSelectedSubjectId(e.target.value)}
                    data-testid="exam-room-subject-select"
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                  >
                    {subjects.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.title}
                      </option>
                    ))}
                  </select>
                  <div className="flex gap-2">
                    {(["topic_20", "full_80"] as const).map((et) => (
                      <button
                        key={et}
                        type="button"
                        onClick={() => setSelectedExamType(et)}
                        className={`flex-1 rounded-xl border py-2 text-xs font-bold ${
                          selectedExamType === et
                            ? "border-indigo-600 bg-indigo-50 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-200"
                            : "border-slate-200 dark:border-slate-700"
                        }`}
                      >
                        {et === "topic_20" ? "20 Marks (30m)" : "80 Marks (2h)"}
                      </button>
                    ))}
                  </div>
                  <Input
                    value={roomTitle}
                    onChange={(e) => setRoomTitle(e.target.value)}
                    placeholder="Room title (optional)..."
                  />
                  <Button
                    type="submit"
                    disabled={busyAction}
                    className="w-full"
                    data-testid="create-exam-room-btn"
                  >
                    {busyAction ? <Loader2 className="h-4 w-4 animate-spin" /> : <Swords className="h-4 w-4" />}
                    Create & Open Exam Room
                  </Button>
                </form>
              )}
            </Card>

            <Card className="p-5">
              <h3 className="text-sm font-extrabold">Join Friend&apos;s Exam Room by Code</h3>
              <form onSubmit={handleJoinExamRoom} className="mt-3 flex gap-2">
                <Input
                  data-testid="join-exam-room-input"
                  value={joinRoomCode}
                  onChange={(e) => setJoinRoomCode(e.target.value)}
                  placeholder="Enter Room Code (e.g. EX-7A2F)..."
                />
                <Button type="submit">Join Room</Button>
              </form>
              <p className="mt-2 text-xs text-slate-500">
                Everyone in the room gets the exact same paper and timer, then sees a live score & speed ranking.
              </p>
            </Card>
          </div>

          {data.examRooms.length > 0 && (
            <div className="grid gap-4 md:grid-cols-2">
              {data.examRooms.map((room) => (
                <Card key={room.id} className="p-5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <Badge variant="outline" className="mb-1">
                        {room.roomCode} • {room.paper.totalMarks} Marks
                      </Badge>
                      <h4 className="text-base font-extrabold">{room.title}</h4>
                      <p className="text-xs text-slate-500">
                        Host: {room.hostNickname} • {room.entries.length} submitted
                      </p>
                    </div>
                    <Link href={`/friends/exam/${room.roomCode}`}>
                      <Button size="sm">Enter Room</Button>
                    </Link>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
