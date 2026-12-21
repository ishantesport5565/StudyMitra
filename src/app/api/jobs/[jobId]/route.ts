import { NextResponse, after } from "next/server";
import { getSessionUser } from "@/lib/auth/session";
import { repo } from "@/lib/data/repository";
import { processDocumentJob } from "@/lib/pipeline/ingest";

export const maxDuration = 60;

export async function GET(
  _req: Request,
  context: { params: Promise<{ jobId: string }> }
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { jobId } = await context.params;
  const job = await repo.getJob(user.id, jobId);
  if (!job) return NextResponse.json({ error: "Job not found" }, { status: 404 });

  return NextResponse.json({ job });
}

export async function POST(
  _req: Request,
  context: { params: Promise<{ jobId: string }> }
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { jobId } = await context.params;
  const job = await repo.getJob(user.id, jobId);
  if (!job) return NextResponse.json({ error: "Job not found" }, { status: 404 });

  const patch = {
    stage: "queued" as const,
    progressPct: 10,
    errorMessage: undefined,
    message: "Retrying document analysis...",
  };
  await repo.updateJob(jobId, patch);

  after(async () => {
    await processDocumentJob(jobId);
  });

  return NextResponse.json({ ok: true, job: { ...job, ...patch } });
}
