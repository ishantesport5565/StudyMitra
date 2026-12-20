import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser, LANGUAGE_COOKIE } from "@/lib/auth/session";
import { repo } from "@/lib/data/repository";

const bodySchema = z.object({
  preferredLanguage: z.enum(["en", "hi", "hinglish"]),
});

export async function POST(req: Request) {
  const json = await req.json().catch(() => null);
  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid language" }, { status: 400 });
  }

  const user = await getSessionUser();
  if (user) {
    await repo.updateProfile(user.id, { preferredLanguage: parsed.data.preferredLanguage });
  }

  const res = NextResponse.json({ ok: true, language: parsed.data.preferredLanguage });
  res.cookies.set(LANGUAGE_COOKIE, parsed.data.preferredLanguage, {
    path: "/",
    sameSite: "lax",
    maxAge: 60 * 60 * 24 * 365,
  });
  return res;
}
