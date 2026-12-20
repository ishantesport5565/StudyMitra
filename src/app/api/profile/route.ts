import { NextResponse } from "next/server";
import { z } from "zod";
import { DEMO_SESSION_COOKIE, getSessionUser, LANGUAGE_COOKIE } from "@/lib/auth/session";
import { repo } from "@/lib/data/repository";
import { localRepo } from "@/lib/data/local-repo";
import { createServiceRoleSupabaseClient } from "@/lib/supabase/server";

const updateProfileSchema = z.object({
  fullName: z.string().min(1).max(80).optional(),
  nickname: z.string().min(2).max(32).optional(),
  classLevel: z
    .enum([
      "class_6",
      "class_7",
      "class_8",
      "class_9",
      "class_10",
      "class_11",
      "class_12",
      "graduation",
      "competitive",
    ])
    .optional(),
  preferredLanguage: z.enum(["en", "hi", "hinglish"]).optional(),
  examGoal: z.string().max(100).optional(),
  leaderboardOptIn: z.boolean().optional(),
  onboardingCompleted: z.boolean().optional(),
  tourCompleted: z.boolean().optional(),
});

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return NextResponse.json({ profile: user });
}

export async function PATCH(req: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const json = await req.json().catch(() => null);
  const parsed = updateProfileSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid profile payload" }, { status: 400 });
  }

  const updated = await repo.updateProfile(user.id, parsed.data);
  const response = NextResponse.json({ profile: updated });
  if (parsed.data.preferredLanguage) {
    response.cookies.set(LANGUAGE_COOKIE, parsed.data.preferredLanguage, {
      path: "/",
      sameSite: "lax",
      maxAge: 60 * 60 * 24 * 365,
    });
  }
  return response;
}

export async function DELETE() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!repo.isLiveSupabase()) {
    localRepo.deleteUserAllData(user.id);
  } else {
    const supa = createServiceRoleSupabaseClient();
    await supa.from("profiles").delete().eq("id", user.id);
    await supa.auth.admin.deleteUser(user.id);
  }
  const response = NextResponse.json({ ok: true, deleted: true });
  response.cookies.delete(DEMO_SESSION_COOKIE);
  return response;
}
