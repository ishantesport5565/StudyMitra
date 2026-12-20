import { NextResponse } from "next/server";
import { DEMO_SESSION_COOKIE } from "@/lib/auth/session";
import { createServerSupabaseClient, isSupabaseServerConfigured } from "@/lib/supabase/server";

export async function POST() {
  if (isSupabaseServerConfigured()) {
    try {
      const supa = await createServerSupabaseClient();
      await supa.auth.signOut();
    } catch {
      // Ignore if already signed out
    }
  }
  const response = NextResponse.json({ ok: true });
  response.cookies.delete(DEMO_SESSION_COOKIE);
  return response;
}
