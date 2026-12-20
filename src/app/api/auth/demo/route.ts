import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { DEMO_SESSION_COOKIE, LANGUAGE_COOKIE } from "@/lib/auth/session";
import { localRepo } from "@/lib/data/local-repo";
import { createDemoProfile, DEMO_USER_ID } from "@/lib/data/seed-data";

export async function POST(req: Request) {
  let body: {
    email?: string;
    phone?: string;
    fullName?: string;
    onboardingCompleted?: boolean;
  } = {};
  try {
    body = await req.json();
  } catch {
    body = {};
  }

  const normalizedEmail = body.email?.trim().toLowerCase();
  const normalizedPhone = body.phone?.trim().replace(/\s+/g, "");
  const identityKey = normalizedPhone ? `phone:${normalizedPhone}` : normalizedEmail;

  const userId =
    identityKey && normalizedEmail !== "aarav.sharma@studymitra.example"
      ? `user_${crypto.createHash("sha256").update(identityKey).digest("hex").slice(0, 20)}`
      : DEMO_USER_ID;

  let profile = localRepo.getProfile(userId);
  if (!profile) {
    const defaultNick = body.fullName?.trim()
      ? body.fullName.trim().replace(/\s+/g, "_").slice(0, 18)
      : normalizedPhone
        ? `Learner_${normalizedPhone.slice(-4)}`
        : normalizedEmail
          ? normalizedEmail.split("@")[0].replace(/[^a-zA-Z0-9_]/g, "_").slice(0, 18)
          : "Student";

    profile = localRepo.upsertProfile({
      ...createDemoProfile(
        userId,
        normalizedEmail || (normalizedPhone ? "" : "student@studymitra.example")
      ),
      fullName: body.fullName?.trim() || "Student",
      nickname: defaultNick || "Learner",
      role: userId === DEMO_USER_ID ? "admin" : "student",
      xp: 0,
      level: 1,
      streakDays: 1,
      badges: [],
      onboardingCompleted: body.onboardingCompleted ?? false,
    });
  }

  const response = NextResponse.json({ ok: true, profile });
  response.cookies.set(DEMO_SESSION_COOKIE, profile.id, {
    path: "/",
    httpOnly: true,
    sameSite: "lax",
    maxAge: 60 * 60 * 24 * 30,
  });
  response.cookies.set(LANGUAGE_COOKIE, profile.preferredLanguage, {
    path: "/",
    sameSite: "lax",
    maxAge: 60 * 60 * 24 * 365,
  });
  return response;
}
