import { NextResponse, after } from "next/server";
import { getSessionUser } from "@/lib/auth/session";
import { localRepo } from "@/lib/data/local-repo";
import { processDocumentJob } from "@/lib/pipeline/ingest";

export async function GET(
  _req: Request,
  context: { params: Promise<{ jobId: string }> }
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { jobId } = await context.params;
  const db = localRepo.readDb();
  const job = db.documentJobs.find((j) => j.id === jobId && j.userId === user.id);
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
  const db = localRepo.readDb();
  const idx = db.documentJobs.findIndex((j) => j.id === jobId && j.userId === user.id);
  if (idx < 0) return NextResponse.json({ error: "Job not found" }, { status: 404 });

  db.documentJobs[idx] = {
    ...db.documentJobs[idx],
    stage: "queued",
    progressPct: 10,
    errorMessage: undefined,
    message: "Retrying document analysis...",
  };
  localRepo.writeDb(db);

  after(async () => {
    await processDocumentJob(jobId);
  });

  return NextResponse.json({ ok: true, job: db.documentJobs[idx] });
}
