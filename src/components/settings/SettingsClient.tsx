"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Save, Trash2 } from "lucide-react";
import type { UserProfile } from "@/lib/types";
import { useApp } from "@/components/providers/AppProviders";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

export function SettingsClient({ user }: { user: UserProfile }) {
  const { language, setLanguage, toast } = useApp();
  const router = useRouter();

  const [fullName, setFullName] = useState(user.fullName);
  const [nickname, setNickname] = useState(user.nickname);
  const [examGoal, setExamGoal] = useState(user.examGoal);
  const [leaderboardOptIn, setLeaderboardOptIn] = useState(user.leaderboardOptIn);
  const [saving, setSaving] = useState(false);

  const [deleteConfirm, setDeleteConfirm] = useState("");
  const [deleting, setDeleting] = useState(false);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: fullName.trim(),
          nickname: nickname.trim(),
          examGoal: examGoal.trim(),
          leaderboardOptIn,
          preferredLanguage: language,
        }),
      });
      if (!res.ok) throw new Error("Could not save settings");
      toast("Profile settings saved!", "success");
      router.refresh();
    } catch {
      toast("Failed to update settings", "error");
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteAccount() {
    if (deleteConfirm !== "DELETE") return;
    setDeleting(true);
    try {
      const res = await fetch("/api/profile", { method: "DELETE" });
      if (res.ok) {
        toast("Your account and all study data have been deleted.", "info");
        router.push("/");
        router.refresh();
      }
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold">Account & Privacy Settings</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Manage your study language, nickname visibility, and private data controls.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Study Profile</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-bold">Full Name</label>
                <Input value={fullName} onChange={(e) => setFullName(e.target.value)} required />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold">Leaderboard Nickname</label>
                <Input value={nickname} onChange={(e) => setNickname(e.target.value)} required />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold">Exam Goal</label>
                <Input value={examGoal} onChange={(e) => setExamGoal(e.target.value)} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold">Preferred Language</label>
                <select
                  value={language}
                  onChange={(e) => setLanguage(e.target.value as "en" | "hi" | "hinglish")}
                  className="flex min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-950"
                >
                  <option value="en">English</option>
                  <option value="hi">हिंदी (Hindi)</option>
                  <option value="hinglish">Hinglish</option>
                </select>
              </div>
            </div>

            <label className="flex cursor-pointer items-center gap-2.5 text-sm font-medium">
              <input
                type="checkbox"
                checked={leaderboardOptIn}
                onChange={(e) => setLeaderboardOptIn(e.target.checked)}
              />
              <span>Show my nickname on the Challenges leaderboard (email is never shown)</span>
            </label>

            <Button type="submit" disabled={saving}>
              <Save className="h-4 w-4" />
              {saving ? "Saving..." : "Save Settings"}
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card className="border-rose-200 dark:border-rose-900">
        <CardHeader>
          <CardTitle className="text-base text-rose-700 dark:text-rose-400">
            Delete Account & All Uploaded Data
          </CardTitle>
          <CardDescription>
            Permanently deletes your uploaded PDFs, photos, subjects, progress, and profile. This cannot be undone.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <Input
            value={deleteConfirm}
            onChange={(e) => setDeleteConfirm(e.target.value)}
            placeholder='Type "DELETE" to confirm'
            className="sm:max-w-xs"
          />
          <Button
            variant="destructive"
            disabled={deleteConfirm !== "DELETE" || deleting}
            onClick={handleDeleteAccount}
          >
            <Trash2 className="h-4 w-4" />
            {deleting ? "Deleting..." : "Permanently Delete Account"}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
