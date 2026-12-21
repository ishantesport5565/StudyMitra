import crypto from "node:crypto";
import { NextResponse, after } from "next/server";
import { APP_CONFIG } from "../../../../../../config/app.config";
import { getSessionUser } from "@/lib/auth/session";
import { repo } from "@/lib/data/repository";
import { processDocumentJob } from "@/lib/pipeline/ingest";
import { checkDailyAiQuota, checkMonthlyUploadQuota } from "@/lib/security/quotas";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { validateUploadedFile } from "@/lib/security/upload-validator";
import type { DocumentJob, StudyDocument } from "@/lib/types";

export const maxDuration = 60;

export async function POST(
  req: Request,
  context: { params: Promise<{ subjectId: string }> }
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const rl = checkRateLimit(`upload:${user.id}`, 10, 60_000);
  if (!rl.ok) {
    return NextResponse.json(
      { error: `Too many uploads. Please retry in ${rl.retryAfterSec}s.` },
      { status: 429 }
    );
  }

  const { subjectId } = await context.params;
  const subject = await repo.getSubjectById(user.id, subjectId);
  if (!subject) return NextResponse.json({ error: "Subject not found" }, { status: 404 });

  const formData = await req.formData().catch(() => null);
  if (!formData) {
    return NextResponse.json({ error: "Invalid multipart form upload." }, { status: 400 });
  }

  const rawFiles = formData.getAll("files").filter((f): f is File => f instanceof File);
  if (rawFiles.length === 0) {
    return NextResponse.json({ error: "Please attach at least one PDF or image file." }, { status: 400 });
  }
  if (rawFiles.length > APP_CONFIG.upload.maxFilesPerUpload) {
    return NextResponse.json(
      { error: `Upload up to ${APP_CONFIG.upload.maxFilesPerUpload} files at once.` },
      { status: 400 }
    );
  }

  const uploadQuota = await checkMonthlyUploadQuota(user, rawFiles.length);
  if (!uploadQuota.allowed) {
    return NextResponse.json({ error: uploadQuota.reason, upgradeRequired: true }, { status: 403 });
  }

  const aiQuota = await checkDailyAiQuota(user);
  if (!aiQuota.allowed) {
    return NextResponse.json({ error: aiQuota.reason, upgradeRequired: true }, { status: 403 });
  }

  const savedDocs: StudyDocument[] = [];
  for (const file of rawFiles) {
    const arrayBuf = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuf);
    const validation = validateUploadedFile(file.name, file.type, buffer, {
      maxPdfMb: uploadQuota.limits.maxPdfMb,
      maxImageMb: uploadQuota.limits.maxImageMb,
    });
    if (!validation.ok) {
      return NextResponse.json({ error: validation.error }, { status: 400 });
    }

    const docId = crypto.randomUUID();
    const storagePath = `${user.id}/${subjectId}/${docId}_${validation.sanitizedName}`;
    await repo.uploadPrivateFile(
      "study-materials",
      storagePath,
      buffer,
      file.type || "application/octet-stream"
    );

    savedDocs.push({
      id: docId,
      userId: user.id,
      subjectId,
      fileName: file.name,
      fileType: validation.fileType ?? "pdf",
      mimeType: file.type || "application/octet-stream",
      fileSizeBytes: buffer.length,
      storagePath,
      status: "processing",
      pageCount: 0,
      createdAt: new Date().toISOString(),
    });
  }

  const job: DocumentJob = {
    id: crypto.randomUUID(),
    userId: user.id,
    subjectId,
    documentIds: savedDocs.map((d) => d.id),
    stage: "queued",
    progressPct: 10,
    message: "Queued for reading & syllabus structuring...",
    startedAt: new Date().toISOString(),
  };

  await repo.createDocumentsAndJob(savedDocs, job);

  after(async () => {
    await processDocumentJob(job.id);
  });

  return NextResponse.json({ ok: true, job, documents: savedDocs }, { status: 202 });
}
