import { NextResponse } from "next/server";
import { createServerSupabaseClient, isSupabaseServerConfigured } from "@/lib/supabase/server";
import { repo } from "@/lib/data/repository";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const rawNext = searchParams.get("next");
  const safeNext =
    rawNext && rawNext.startsWith("/") && !rawNext.startsWith("//") ? rawNext : null;

  if (code && isSupabaseServerConfigured()) {
    try {
      const supa = await createServerSupabaseClient();
      const { data, error } = await supa.auth.exchangeCodeForSession(code);
      if (!error && data.user) {
        const profile = await repo.ensureProfileRow({
          id: data.user.id,
          email: data.user.email,
          fullName: (data.user.user_metadata?.full_name as string | undefined) || "Student",
        });

        if (profile && !profile.onboardingCompleted) {
          const onboardingUrl = safeNext
            ? `${origin}/onboarding?next=${encodeURIComponent(safeNext)}`
            : `${origin}/onboarding`;
          return NextResponse.redirect(onboardingUrl);
        }

        return NextResponse.redirect(`${origin}${safeNext || "/dashboard"}`);
      }
    } catch {
      // Fall through to login error redirect
    }
  }

  return NextResponse.redirect(`${origin}/login?error=auth_callback_failed`);
}
