import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth/session";
import { repo } from "@/lib/data/repository";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const hub = await repo.getFriendsHubData(user);
  return NextResponse.json(hub);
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

  const body = parsed.data;

  if (body.action === "add_by_code") {
    const friend = await repo.addFriendByCode(user.id, body.friendCode);
    if (!friend) {
      return NextResponse.json(
        { error: `No student found with friend code "${body.friendCode}".` },
        { status: 404 }
      );
    }
    return NextResponse.json({ ok: true, friend });
  }

  if (body.action === "remove_friend") {
    await repo.removeFriend(user.id, body.friendId);
    return NextResponse.json({ ok: true });
  }

  if (body.action === "create_squad") {
    const squad = await repo.createStudySquad(user, body.name, body.goal, body.durationMinutes);
    return NextResponse.json({ ok: true, squad });
  }

  if (body.action === "join_squad") {
    const squad = await repo.joinStudySquad(user.id, body.code);
    if (!squad) {
      return NextResponse.json({ error: `Squad code "${body.code}" not found.` }, { status: 404 });
    }
    return NextResponse.json({ ok: true, squad });
  }

  if (body.action === "toggle_timer") {
    const squad = await repo.toggleSquadTimer(user.id, body.squadId, body.running, body.activeTopicTitle);
    if (!squad) return NextResponse.json({ error: "Squad not found" }, { status: 404 });
    return NextResponse.json({ ok: true, squad });
  }

  if (body.action === "send_nudge") {
    const squad = await repo.sendSquadNudge(user, body.squadId, body.message);
    if (!squad) return NextResponse.json({ error: "Squad not found" }, { status: 404 });
    return NextResponse.json({ ok: true, squad });
  }

  return NextResponse.json({ error: "Unsupported action" }, { status: 400 });
}
