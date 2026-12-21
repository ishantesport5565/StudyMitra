import crypto from "node:crypto";
import { NextResponse, after } from "next/server";
import { getSessionUser } from "@/lib/auth/session";
import { repo } from "@/lib/data/repository";
import { processDocumentJob } from "@/lib/pipeline/ingest";
import { checkDailyAiQuota } from "@/lib/security/quotas";
import { checkRateLimit } from "@/lib/security/rate-limit";
import type { DocumentJob } from "@/lib/types";

export const maxDuration = 60;

export async function POST(
  _req: Request,
  context: { params: Promise<{ subjectId: string }> }
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const rl = checkRateLimit(`reanalyze:${user.id}`, 6, 60_000);
  if (!rl.ok) {
    return NextResponse.json(
      { error: `Please wait ${rl.retryAfterSec}s before re-analyzing again.` },
      { status: 429 }
    );
  }

  const { subjectId } = await context.params;
  const subject = await repo.getSubjectById(user.id, subjectId);
  if (!subject) return NextResponse.json({ error: "Subject not found" }, { status: 404 });

  const docs = await repo.getDocuments(user.id, subjectId);
  if (docs.length === 0) {
    return NextResponse.json({ error: "No uploaded files found to analyze." }, { status: 400 });
  }

  const aiQuota = await checkDailyAiQuota(user);
  if (!aiQuota.allowed) {
    return NextResponse.json({ error: aiQuota.reason, upgradeRequired: true }, { status: 403 });
  }

  const job: DocumentJob = {
    id: crypto.randomUUID(),
    userId: user.id,
    subjectId,
    documentIds: docs.map((d) => d.id),
    stage: "queued",
    progressPct: 10,
    message: "Re-analyzing uploaded files with Gemini AI...",
    startedAt: new Date().toISOString(),
  };

  await repo.resetForReanalysis(user.id, subjectId, job);

  after(async () => {
    await processDocumentJob(job.id);
  });

  return NextResponse.json({ ok: true, job }, { status: 202 });
}
