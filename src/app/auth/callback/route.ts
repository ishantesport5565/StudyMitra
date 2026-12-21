import { NextResponse } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createServerSupabaseClient, isSupabaseServerConfigured } from "@/lib/supabase/server";
import { repo } from "@/lib/data/repository";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = (searchParams.get("type") as EmailOtpType | null) ?? "email";
  const rawNext = searchParams.get("next");
  const safeNext =
    rawNext && rawNext.startsWith("/") && !rawNext.startsWith("//") ? rawNext : null;

  if (isSupabaseServerConfigured()) {
    try {
      const supa = await createServerSupabaseClient();
      let user = null;

      if (code) {
        const { data, error } = await supa.auth.exchangeCodeForSession(code);
        if (!error && data.user) user = data.user;
      } else if (tokenHash) {
        const { data, error } = await supa.auth.verifyOtp({
          token_hash: tokenHash,
          type,
        });
        if (!error && data.user) user = data.user;
      }

      if (user) {
        const profile = await repo.ensureProfileRow({
          id: user.id,
          email: user.email,
          fullName: (user.user_metadata?.full_name as string | undefined) || "Student",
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
