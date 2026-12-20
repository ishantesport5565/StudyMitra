import { redirect } from "next/navigation";
import { requireSessionUser } from "@/lib/auth/session";
import { AppShell } from "@/components/layout/AppShell";
import { AdminClient } from "@/components/admin/AdminClient";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const user = await requireSessionUser();
  const allowed =
    user.role === "admin" ||
    (process.env.ADMIN_EMAILS ?? "")
      .split(",")
      .map((e) => e.trim().toLowerCase())
      .includes(user.email.toLowerCase());

  if (!allowed) redirect("/dashboard");

  return (
    <AppShell user={user}>
      <AdminClient />
    </AppShell>
  );
}
