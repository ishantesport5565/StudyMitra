import { NextResponse } from "next/server";
import { APP_CONFIG } from "../../../../config/app.config";
import { repo } from "@/lib/data/repository";

export async function GET() {
  return NextResponse.json({
    ok: true,
    appName: APP_CONFIG.appName,
    mode: repo.isLiveSupabase() ? "supabase" : "local_demo",
    aiConfigured: Boolean(process.env.GEMINI_API_KEY),
    model: APP_CONFIG.ai.defaultModel,
    timestamp: new Date().toISOString(),
  });
}
