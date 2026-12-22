"use client";

import React, { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, BookOpen, Crown, FileText, Plus, Sparkles, Trash2, UploadCloud } from "lucide-react";
import type { Subject } from "@/lib/types";
import { formatBytes } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useApp } from "@/components/providers/AppProviders";

interface SubjectsManagerProps {
  initialSubjects: Subject[];
  quota: { used: number; limit: number; allowed: boolean };
  ephemeralVercelDemo?: boolean;
}

export function SubjectsManager({
  initialSubjects,
  quota,
  ephemeralVercelDemo = false,
}: SubjectsManagerProps) {
  const router = useRouter();
  const { toast } = useApp();
  const fileRef = useRef<HTMLInputElement>(null);

  const [subjects, setSubjects] = useState(initialSubjects);
  const [showCreate, setShowCreate] = useState(initialSubjects.length === 0);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [examGoal, setExamGoal] = useState("");
  const [attachedFiles, setAttachedFiles] = useState<File[]>([]);
  const [creating, setCreating] = useState(false);
  const [loadingDemo, setLoadingDemo] = useState(false);
  const [upgradePrompt, setUpgradePrompt] = useState<string | null>(null);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    setCreating(true);
    setUpgradePrompt(null);
    try {
      const res = await fetch("/api/subjects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim(),
          examGoal: examGoal.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.upgradeRequired) {
          setUpgradePrompt(data.error);
        }
        toast(data.error || "Could not create subject", "error");
        return;
      }

      const newSubject: Subject = data.subject;

      // If files were attached right inside the Create Subject form, upload & start analysis immediately!
      if (attachedFiles.length > 0) {
        const fd = new FormData();
        attachedFiles.forEach((f) => fd.append("files", f));
        const upRes = await fetch(`/api/subjects/${newSubject.id}/upload`, {
          method: "POST",
          body: fd,
        });
        if (!upRes.ok) {
          const upErr = await upRes.json().catch(() => ({}));
          const msg =
            upRes.status === 413
              ? "Subject created, but PDF exceeded Vercel's 4.5 MB limit. Try a PDF under 4 MB."
              : upRes.status === 404
                ? "Subject created on another instance (404). Configure Supabase env vars in Vercel so data persists."
                : upErr.error || "Subject created, but file upload failed.";
          toast(msg, "error");
        } else {
          toast("Subject created & PDF analysis started!", "success");
        }
      } else {
        toast("Subject created! Now upload your PDFs or note photos.", "success");
      }

      setSubjects((prev) => [newSubject, ...prev]);
      setTitle("");
      setDescription("");
      setExamGoal("");
      setAttachedFiles([]);
      setShowCreate(false);
      router.push(`/subjects/${newSubject.id}`);
      router.refresh();
    } finally {
      setCreating(false);
    }
  }

  async function handleLoadDemo() {
    setLoadingDemo(true);
    try {
      const res = await fetch("/api/subjects/demo", { method: "POST" });
      const data = await res.json();
      if (res.ok && data.subject) {
        toast("Sample Demo Subject loaded!", "success");
        router.push(`/subjects/${data.subject.id}`);
        router.refresh();
      }
    } finally {
      setLoadingDemo(false);
    }
  }

  async function handleDelete(subjectId: string) {
    const res = await fetch(`/api/subjects/${subjectId}`, { method: "DELETE" });
    if (res.ok) {
      setSubjects((prev) => prev.filter((s) => s.id !== subjectId));
      toast("Subject deleted.", "info");
      router.refresh();
    }
  }

  const customUsed = subjects.filter((s) => !s.isDemo).length;
  const hasDemo = subjects.some((s) => s.isDemo);

  return (
    <div className="space-y-6">
      {ephemeralVercelDemo && (
        <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs font-medium text-amber-950 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
          <strong>Setup Required on Vercel:</strong> Your Vercel deployment is missing Supabase Environment Variables (currently running in temporary <code>/tmp</code> Demo mode). Add <code>NEXT_PUBLIC_DEMO_MODE=false</code>, <code>NEXT_PUBLIC_SUPABASE_URL</code>, <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code>, and <code>SUPABASE_SERVICE_ROLE_KEY</code> in Vercel → Settings → Environment Variables and redeploy so new subjects and PDFs save permanently.
        </div>
      )}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-extrabold">My Subjects</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Custom subjects used: <strong>{customUsed} / {quota.limit}</strong>
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {!hasDemo && (
            <Button
              variant="outline"
              size="sm"
              onClick={handleLoadDemo}
              disabled={loadingDemo}
              data-testid="load-demo-subject-btn"
            >
              <Sparkles className="h-4 w-4 text-indigo-600" />
              {loadingDemo ? "Loading..." : "Load Sample Demo"}
            </Button>
          )}
          <Button
            onClick={() => setShowCreate((v) => !v)}
            data-testid="toggle-create-subject"
          >
            <Plus className="h-4 w-4" />
            New Subject
          </Button>
        </div>
      </div>

      {upgradePrompt && (
        <Card className="border-amber-300 bg-amber-50/80 p-4 dark:border-amber-800 dark:bg-amber-950/30">
          <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
            <div className="text-sm font-medium text-amber-950 dark:text-amber-200">{upgradePrompt}</div>
            <Link href="/pricing">
              <Button size="sm">
                <Crown className="h-4 w-4" /> Upgrade to Pro
              </Button>
            </Link>
          </div>
        </Card>
      )}

      {showCreate && (
        <Card className="border-indigo-200 dark:border-indigo-900">
          <CardHeader>
            <CardTitle>Create Subject & Upload PDFs / Notes</CardTitle>
            <CardDescription>
              Name your subject and optionally attach your textbook PDF or note photos right here to generate chapters & topics automatically.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreate} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold">Subject Name *</label>
                  <Input
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Class 12 Physics, DBMS Sem 4, Polity"
                    data-testid="new-subject-title"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold">Exam Goal (Optional)</label>
                  <Input
                    value={examGoal}
                    onChange={(e) => setExamGoal(e.target.value)}
                    placeholder="e.g. Board Exam, University Finals"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold">Short Description (Optional)</label>
                <Input
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Chapters or syllabus scope"
                />
              </div>

              <div className="rounded-xl border border-dashed border-sky-300 bg-sky-50/50 p-4 dark:border-sky-500/30 dark:bg-slate-950/40">
                <input
                  ref={fileRef}
                  type="file"
                  multiple
                  accept="application/pdf,image/jpeg,image/png,image/webp,.txt,.md"
                  className="hidden"
                  onChange={(e) => {
                    if (e.target.files) {
                      setAttachedFiles((prev) => [...prev, ...Array.from(e.target.files!)]);
                    }
                  }}
                />
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="text-xs text-slate-600 dark:text-slate-300">
                    <span className="font-bold">Attach PDF / Note Photos (Optional):</span>{" "}
                    We&apos;ll extract pages and structure chapters immediately.
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => fileRef.current?.click()}
                  >
                    <UploadCloud className="h-4 w-4" /> Attach Files
                  </Button>
                </div>
                {attachedFiles.length > 0 && (
                  <div className="mt-3 space-y-1">
                    {attachedFiles.map((f, i) => (
                      <div key={i} className="flex items-center justify-between text-xs">
                        <span className="flex items-center gap-1.5 font-medium">
                          <FileText className="h-3.5 w-3.5 text-indigo-600" />
                          {f.name} ({formatBytes(f.size)})
                        </span>
                        <button
                          type="button"
                          onClick={() => setAttachedFiles((prev) => prev.filter((_, idx) => idx !== i))}
                          className="text-rose-600 hover:underline cursor-pointer"
                        >
                          Remove
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex gap-2">
                <Button type="submit" disabled={creating} data-testid="submit-create-subject">
                  {creating
                    ? "Creating & Analyzing..."
                    : attachedFiles.length > 0
                      ? "Create Subject & Analyze PDF"
                      : "Create Subject"}
                </Button>
                {subjects.length > 0 && (
                  <Button type="button" variant="ghost" onClick={() => setShowCreate(false)}>
                    Cancel
                  </Button>
                )}
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {subjects.length === 0 && !showCreate ? (
        <Card className="p-8 text-center space-y-3">
          <p className="text-sm text-slate-600 dark:text-slate-400">
            No subjects yet. Create your first subject and upload your PDFs or handwritten notes to get started.
          </p>
          <div className="flex justify-center gap-2">
            <Button onClick={() => setShowCreate(true)}>
              <Plus className="h-4 w-4" /> Create My First Subject
            </Button>
          </div>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {subjects.map((sub) => (
            <Card key={sub.id} className="flex flex-col justify-between transition-transform duration-200 hover:-translate-y-0.5">
              <CardHeader>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 via-sky-500 to-emerald-400 text-white shadow-[0_6px_14px_-4px_rgba(14,165,233,0.5)]"
                      style={sub.accentColor ? { background: `linear-gradient(135deg, ${sub.accentColor}, #0ea5e9)` } : undefined}
                    >
                      <BookOpen className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <CardTitle className="truncate">{sub.title}</CardTitle>
                      {sub.examGoal && (
                        <div className="text-xs font-medium text-slate-500">{sub.examGoal}</div>
                      )}
                    </div>
                  </div>
                  {sub.isDemo && <Badge variant="success">Demo</Badge>}
                </div>
                {sub.description && <CardDescription className="pt-2">{sub.description}</CardDescription>}
              </CardHeader>
              <CardContent className="flex items-center gap-2">
                <Link href={`/subjects/${sub.id}`} className="flex-1">
                  <Button variant="outline" className="w-full">
                    Open Syllabus <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => handleDelete(sub.id)}
                  aria-label={`Delete ${sub.title}`}
                  className="text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
