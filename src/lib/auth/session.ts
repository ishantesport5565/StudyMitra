import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createServerSupabaseClient, isSupabaseServerConfigured } from "../supabase/server";
import { localRepo } from "../data/local-repo";
import { createDemoProfile, DEMO_USER_ID } from "../data/seed-data";
import { repo } from "../data/repository";
import type { Language, UserProfile } from "../types";

export const DEMO_SESSION_COOKIE = "sm_demo_session";
export const LANGUAGE_COOKIE = "sm_lang";

export const getSessionUser = cache(async (): Promise<UserProfile | null> => {
  const cookieStore = await cookies();

  if (isSupabaseServerConfigured()) {
    const hasAuthCookie = cookieStore
      .getAll()
      .some((c) => c.name.startsWith("sb-") && c.name.includes("-auth-token"));
    if (!hasAuthCookie) return null;

    try {
      const supa = await createServerSupabaseClient();
      const {
        data: { user },
      } = await supa.auth.getUser();
      if (!user) return null;
      let profile = await repo.getProfile(user.id);
      if (!profile) {
        profile = await repo.ensureProfileRow({
          id: user.id,
          email: user.email,
          fullName: (user.user_metadata?.full_name as string | undefined) || "Student",
        });
      }
      return profile;
    } catch {
      return null;
    }
  }

  // Local / Demo mode session resolution
  const sessionUserId = cookieStore.get(DEMO_SESSION_COOKIE)?.value;
  if (!sessionUserId) return null;

  let profile = localRepo.getProfile(sessionUserId);
  if (!profile && sessionUserId === DEMO_USER_ID) {
    profile = localRepo.upsertProfile(createDemoProfile(DEMO_USER_ID));
  }
  return profile;
});

export async function requireSessionUser(nextPath?: string): Promise<UserProfile> {
  const user = await getSessionUser();
  if (!user) {
    const safeNext =
      nextPath && nextPath.startsWith("/") && !nextPath.startsWith("//")
        ? `?next=${encodeURIComponent(nextPath)}`
        : "";
    redirect(`/login${safeNext}`);
  }
  return user;
}

export async function getPreferredLanguage(): Promise<Language> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(LANGUAGE_COOKIE)?.value;
  if (raw === "hi" || raw === "hinglish" || raw === "en") {
    return raw;
  }
  const user = await getSessionUser();
  return user?.preferredLanguage ?? "en";
}
