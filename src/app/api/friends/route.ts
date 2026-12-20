import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth/session";
import { getFriendCodeForUser, localRepo } from "@/lib/data/local-repo";
import type { StudySquad } from "@/lib/types";

function computeUserExamAvg(userId: string): number {
  const db = localRepo.readDb();
  const attempts = db.examAttempts.filter((a) => a.userId === userId && a.totalMarks > 0);
  if (attempts.length === 0) return 0;
  const sum = attempts.reduce((acc, a) => acc + (a.totalScore / a.totalMarks) * 100, 0);
  return Math.round(sum / attempts.length);
}

function toPeerCard(profile: ReturnType<typeof localRepo.readDb>["profiles"][number]) {
  return {
    id: profile.id,
    nickname: profile.nickname || profile.fullName || "Learner",
    classLevel: profile.classLevel,
    xp: profile.xp,
    level: profile.level,
    streakDays: profile.streakDays,
    badges: profile.badges,
    friendCode: getFriendCodeForUser(profile.id),
    examAvgPct: computeUserExamAvg(profile.id),
  };
}

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const db = localRepo.readDb();
  const friendships = db.friendships ?? [];
  const friendIdSet = new Set<string>();

  friendships.forEach((f) => {
    if (f.status !== "accepted") return;
    if (f.userId === user.id) friendIdSet.add(f.friendId);
    if (f.friendId === user.id) friendIdSet.add(f.userId);
  });

  const friends = db.profiles
    .filter((p) => friendIdSet.has(p.id))
    .map(toPeerCard);

  const discoverablePeers = db.profiles
    .filter((p) => p.id !== user.id && !friendIdSet.has(p.id))
    .slice(0, 8)
    .map(toPeerCard);

  const leaderboard = [toPeerCard(user), ...friends]
    .sort((a, b) => b.xp - a.xp || b.streakDays - a.streakDays)
    .map((p, idx) => ({
      ...p,
      rank: idx + 1,
      isMe: p.id === user.id,
    }));

  const profileMap = new Map(db.profiles.map((p) => [p.id, p]));
  const squads = (db.studySquads ?? [])
    .filter((s) => s.memberIds.includes(user.id) || s.creatorId === user.id || s.id === "sq_demo_boards")
    .map((s) => ({
      ...s,
      isMember: s.memberIds.includes(user.id),
      members: s.memberIds
        .map((id) => profileMap.get(id))
        .filter((p): p is NonNullable<typeof p> => Boolean(p))
        .map(toPeerCard),
    }));

  const visibleHostIds = new Set([user.id, ...friendIdSet]);
  const examRooms = (db.examRooms ?? [])
    .filter(
      (r) =>
        visibleHostIds.has(r.hostUserId) ||
        r.entries.some((e) => e.userId === user.id)
    )
    .slice(0, 20);

  return NextResponse.json({
    myFriendCode: getFriendCodeForUser(user.id),
    friends,
    discoverablePeers,
    leaderboard,
    squads,
    examRooms,
  });
}

const friendsActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("add_by_code"),
    friendCode: z.string().trim().min(3).max(24),
  }),
  z.object({
    action: z.literal("remove_friend"),
    friendId: z.string().min(1),
  }),
  z.object({
    action: z.literal("create_squad"),
    name: z.string().trim().min(2).max(60),
    goal: z.string().trim().max(160).default("Daily topic revision & 20-mark mock sprint"),
    durationMinutes: z.number().int().min(5).max(90).default(25),
  }),
  z.object({
    action: z.literal("join_squad"),
    code: z.string().trim().min(3).max(20),
  }),
  z.object({
    action: z.literal("toggle_timer"),
    squadId: z.string().min(1),
    running: z.boolean(),
    activeTopicTitle: z.string().trim().max(80).optional(),
  }),
  z.object({
    action: z.literal("send_nudge"),
    squadId: z.string().min(1),
    message: z.string().trim().min(2).max(160),
  }),
]);

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const parsed = friendsActionSchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request data" }, { status: 400 });
  }

  const db = localRepo.readDb();
  const body = parsed.data;

  if (body.action === "add_by_code") {
    const normalized = body.friendCode.toUpperCase().replace(/\s+/g, "");
    const target = db.profiles.find(
      (p) =>
        p.id !== user.id &&
        (getFriendCodeForUser(p.id) === normalized ||
          (p.nickname && p.nickname.toUpperCase() === normalized))
    );
    if (!target) {
      return NextResponse.json(
        { error: `No student found with friend code "${body.friendCode}". Try SM-0003 for Rohan!` },
        { status: 404 }
      );
    }

    const list = db.friendships ?? [];
    const exists = list.some(
      (f) =>
        (f.userId === user.id && f.friendId === target.id) ||
        (f.userId === target.id && f.friendId === user.id)
    );
    if (!exists) {
      list.unshift({
        id: `fr_${Date.now()}`,
        userId: user.id,
        friendId: target.id,
        status: "accepted",
        createdAt: new Date().toISOString(),
      });
      db.friendships = list;
      localRepo.writeDb(db);
    }

    return NextResponse.json({ ok: true, friend: toPeerCard(target) });
  }

  if (body.action === "remove_friend") {
    db.friendships = (db.friendships ?? []).filter(
      (f) =>
        !(
          (f.userId === user.id && f.friendId === body.friendId) ||
          (f.userId === body.friendId && f.friendId === user.id)
        )
    );
    localRepo.writeDb(db);
    return NextResponse.json({ ok: true });
  }

  if (body.action === "create_squad") {
    const squad: StudySquad = {
      id: `sq_${Date.now()}`,
      code: `SQ-${crypto.randomBytes(2).toString("hex").toUpperCase()}`,
      name: body.name,
      goal: body.goal,
      creatorId: user.id,
      memberIds: [user.id],
      focusTimer: {
        running: false,
        durationMinutes: body.durationMinutes,
      },
      nudges: [
        {
          id: `nd_${Date.now()}`,
          fromUserId: user.id,
          fromNickname: user.nickname || user.fullName || "Host",
          message: `Created squad "${body.name}" — share code to study together!`,
          createdAt: new Date().toISOString(),
        },
      ],
      createdAt: new Date().toISOString(),
    };
    const squads = db.studySquads ?? [];
    squads.unshift(squad);
    db.studySquads = squads;
    localRepo.writeDb(db);
    return NextResponse.json({ ok: true, squad });
  }

  if (body.action === "join_squad") {
    const normalized = body.code.toUpperCase().replace(/\s+/g, "");
    const squad = (db.studySquads ?? []).find((s) => s.code.toUpperCase() === normalized);
    if (!squad) {
      return NextResponse.json({ error: `Squad code "${body.code}" not found.` }, { status: 404 });
    }
    if (!squad.memberIds.includes(user.id)) {
      squad.memberIds.push(user.id);
      squad.nudges.unshift({
        id: `nd_${Date.now()}`,
        fromUserId: user.id,
        fromNickname: user.nickname || user.fullName || "Learner",
        message: "Joined the study squad!",
        createdAt: new Date().toISOString(),
      });
      squad.nudges = squad.nudges.slice(0, 20);
      localRepo.writeDb(db);
    }
    return NextResponse.json({ ok: true, squad });
  }

  if (body.action === "toggle_timer") {
    const squad = (db.studySquads ?? []).find((s) => s.id === body.squadId);
    if (!squad) return NextResponse.json({ error: "Squad not found" }, { status: 404 });
    if (!squad.memberIds.includes(user.id)) squad.memberIds.push(user.id);
    squad.focusTimer = {
      ...squad.focusTimer,
      running: body.running,
      startedAt: body.running ? new Date().toISOString() : undefined,
      activeTopicTitle: body.activeTopicTitle ?? squad.focusTimer.activeTopicTitle,
    };
    localRepo.writeDb(db);
    return NextResponse.json({ ok: true, squad });
  }

  if (body.action === "send_nudge") {
    const squad = (db.studySquads ?? []).find((s) => s.id === body.squadId);
    if (!squad) return NextResponse.json({ error: "Squad not found" }, { status: 404 });
    if (!squad.memberIds.includes(user.id)) squad.memberIds.push(user.id);
    squad.nudges.unshift({
      id: `nd_${Date.now()}`,
      fromUserId: user.id,
      fromNickname: user.nickname || user.fullName || "Friend",
      message: body.message,
      createdAt: new Date().toISOString(),
    });
    squad.nudges = squad.nudges.slice(0, 20);
    localRepo.writeDb(db);
    return NextResponse.json({ ok: true, squad });
  }

  return NextResponse.json({ error: "Unsupported action" }, { status: 400 });
}
