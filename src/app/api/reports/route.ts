import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth/session";
import { repo } from "@/lib/data/repository";

const reportSchema = z.object({
  itemType: z.enum(["topic_content", "question", "exam_grade", "summary"]),
  itemId: z.string().min(1),
  reason: z.string().trim().min(3).max(500),
});

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const json = await req.json().catch(() => null);
  const parsed = reportSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "Please briefly describe the issue." }, { status: 400 });
  }

  const report = await repo.createReport({
    userId: user.id,
    itemType: parsed.data.itemType,
    itemId: parsed.data.itemId,
    reason: parsed.data.reason,
  });

  return NextResponse.json({ ok: true, report }, { status: 201 });
}
