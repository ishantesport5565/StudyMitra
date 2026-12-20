import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/session";
import { repo } from "@/lib/data/repository";

export async function POST() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const subject = await repo.loadDemoSubjectForUser(user.id);
  return NextResponse.json({ ok: true, subject }, { status: 201 });
}
