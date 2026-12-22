"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Camera,
  CheckCircle2,
  Edit3,
  FileText,
  GitMerge,
  Loader2,
  Plus,
  RefreshCw,
  Scissors,
  Sparkles,
  Trash2,
  UploadCloud,
  AlertCircle,
} from "lucide-react";
import { APP_CONFIG } from "../../../config/app.config";
import type { Chapter, DocumentJob, DocumentPage, StudyDocument, Subject, Topic } from "@/lib/types";
import { formatBytes } from "@/lib/utils";
import { useApp } from "@/components/providers/AppProviders";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";

interface SubjectWorkspaceProps {
  subject: Subject;
  initialChapters: Chapter[];
  initialTopics: Topic[];
  initialDocuments: StudyDocument[];
  initialPages: DocumentPage[];
  initialJobs: DocumentJob[];
}

const PIPELINE_STEPS: Array<{ key: DocumentJob["stage"]; label: string }> = [
  { key: "reading", label: "Reading" },
  { key: "understanding", label: "Understanding" },
  { key: "structuring", label: "Finding chapters & topics" },
  { key: "preparing", label: "Preparing study material" },
];

export function SubjectWorkspace({
  subject,
  initialChapters,
  initialTopics,
  initialDocuments,
  initialPages,
  initialJobs,
}: SubjectWorkspaceProps) {
  const router = useRouter();
  const { toast } = useApp();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  const [chapters, setChapters] = useState(initialChapters);
  const [topics, setTopics] = useState(initialTopics);
  const [documents, setDocuments] = useState(initialDocuments);
  const [pages, setPages] = useState(initialPages);
  const [showExtractedText, setShowExtractedText] = useState(false);
  const [activeJob, setActiveJob] = useState<DocumentJob | null>(
    initialJobs.find((j) => j.stage !== "completed") ?? initialJobs[0] ?? null
  );

  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [uploading, setUploading] = useState(false);
  const [dragOver, setDragOver] = useState(false);

  const [editMode, setEditMode] = useState(false);
  const [renamingTopicId, setRenamingTopicId] = useState<string | null>(null);
  const [renameText, setRenameText] = useState("");
  const [addingChapterId, setAddingChapterId] = useState<string | null>(null);
  const [newTopicTitle, setNewTopicTitle] = useState("");

  // Poll active job status until completed or failed
  useEffect(() => {
    if (!activeJob) return;
    if (activeJob.stage === "completed" || activeJob.stage === "failed") return;

    const timer = setInterval(async () => {
      try {
        const res = await fetch(`/api/jobs/${activeJob.id}`);
        if (!res.ok) return;
        const { job } = (await res.json()) as { job: DocumentJob };

        if (job.stage === "completed" || job.stage === "failed") {
          const subRes = await fetch(`/api/subjects/${subject.id}`);
          if (subRes.ok) {
            const subData = await subRes.json();
            setChapters(subData.chapters);
            setTopics(subData.topics);
            setDocuments(subData.documents);
            setPages(subData.pages ?? []);
          }
          setActiveJob(job);
          if (job.stage === "completed") {
            toast("Syllabus structured! Tap any topic to start learning.", "success");
          }
        } else {
          setActiveJob(job);
        }
      } catch {
        // Ignore transient network poll hiccups
      }
    }, 800);

    return () => clearInterval(timer);
  }, [activeJob, subject.id, router, toast]);

  function handleFilesChosen(list: FileList | null) {
    if (!list) return;
    const incoming = Array.from(list);
    setSelectedFiles((prev) => [...prev, ...incoming].slice(0, APP_CONFIG.upload.maxFilesPerUpload));
  }

  async function handleUploadSubmit() {
    if (selectedFiles.length === 0) return;
    setUploading(true);
    try {
      const fd = new FormData();
      selectedFiles.forEach((f) => fd.append("files", f));
      const res = await fetch(`/api/subjects/${subject.id}/upload`, {
        method: "POST",
        body: fd,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const msg =
          res.status === 413
            ? "File is over Vercel's 4.5 MB upload limit. Please upload a PDF under 4 MB or split pages."
            : res.status === 404
              ? data.error || "Subject not found (404). Ensure Supabase env vars are configured on Vercel."
              : data.error || `Upload failed (${res.status})`;
        toast(msg, "error");
        return;
      }
      setActiveJob(data.job);
      setDocuments((prev) => [...data.documents, ...prev]);
      setSelectedFiles([]);
      toast("Uploaded! AI is analyzing your notes...", "info");
    } finally {
      setUploading(false);
    }
  }

  async function handleRetryJob(jobId: string) {
    const res = await fetch(`/api/jobs/${jobId}`, { method: "POST" });
    if (res.ok) {
      const data = await res.json();
      setActiveJob(data.job);
    }
  }

  async function handleReanalyzeAll() {
    setUploading(true);
    try {
      const res = await fetch(`/api/subjects/${subject.id}/reanalyze`, { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(data.error || "Could not re-analyze files.", "error");
        return;
      }
      setActiveJob(data.job);
      setChapters([]);
      setTopics([]);
      setPages([]);
      toast("Re-analyzing your uploaded PDFs with Gemini AI...", "info");
    } finally {
      setUploading(false);
    }
  }

  async function runSyllabusAction(payload: Record<string, unknown>, successMsg?: string) {
    const res = await fetch(`/api/subjects/${subject.id}/syllabus`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      toast(data.error || "Update failed", "error");
      return;
    }
    setChapters(data.chapters);
    setTopics(data.topics);
    if (successMsg) toast(successMsg, "success");
    router.refresh();
  }

  const completedCount = topics.filter((t) => t.isCompleted).length;
  const pctDone = topics.length > 0 ? Math.round((completedCount / topics.length) * 100) : 0;

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-sky-200/75 bg-white/80 p-5 shadow-[0_10px_30px_-14px_rgba(14,165,233,0.22)] backdrop-blur-xl sm:flex-row sm:items-center dark:border-sky-500/20 dark:bg-slate-900/75">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-extrabold">{subject.title}</h1>
            {subject.isDemo && <Badge variant="success">Demo Subject</Badge>}
          </div>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            {subject.description || "Upload PDFs or note photos to build chapters, summaries, quizzes & exams."}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href={`/subjects/${subject.id}/quiz`}>
            <Button variant="outline" size="sm">
              Subject Quiz
            </Button>
          </Link>
          <Link href={`/exams/new?subjectId=${subject.id}&type=full_80`}>
            <Button size="sm">
              <Sparkles className="h-4 w-4" /> Full Exam (80 Marks)
            </Button>
          </Link>
        </div>
      </div>

      {/* Upload PDFs / Camera Photos */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <UploadCloud className="h-5 w-5 text-indigo-600" />
            Upload PDFs or Photos of Notes
          </CardTitle>
          <CardDescription>
            PDF up to {APP_CONFIG.upload.maxPdfSizeMb} MB, images up to {APP_CONFIG.upload.maxImageSizeMb} MB each.{" "}
            <span className="font-semibold text-slate-700 dark:text-slate-300">
              {APP_CONFIG.notices.uploadRights}
            </span>
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-4">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(false);
              handleFilesChosen(e.dataTransfer.files);
            }}
            className={`flex flex-col items-center justify-center rounded-2xl border-2 border-dashed p-6 text-center transition-colors ${
              dragOver
                ? "border-sky-500 bg-sky-50/75 dark:bg-sky-950/35"
                : "border-sky-300/80 bg-sky-50/40 dark:border-sky-500/25 dark:bg-slate-950/40"
            }`}
          >
            <UploadCloud className="mb-2 h-8 w-8 text-sky-500 dark:text-sky-400" />
            <p className="text-sm font-semibold">Drag & drop PDFs or textbook photos here</p>
            <p className="mt-1 text-xs text-slate-500">
              Supports printed PDFs, handwritten Hindi/English notes, tables & formulas
            </p>

            <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept="application/pdf,image/jpeg,image/png,image/webp,.txt,.md"
                className="hidden"
                data-testid="subject-file-input"
                onChange={(e) => handleFilesChosen(e.target.files)}
              />
              <input
                ref={cameraInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={(e) => handleFilesChosen(e.target.files)}
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => fileInputRef.current?.click()}
              >
                <FileText className="h-4 w-4" /> Choose PDF / Photos
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => cameraInputRef.current?.click()}
              >
                <Camera className="h-4 w-4" /> Take Photo (Camera)
              </Button>
            </div>
          </div>

          {selectedFiles.length > 0 && (
            <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-950">
              <div className="text-xs font-bold text-slate-500">
                Ready to analyze ({selectedFiles.length} file{selectedFiles.length > 1 ? "s" : ""})
              </div>
              {selectedFiles.map((f, idx) => (
                <div key={`${f.name}-${idx}`} className="flex items-center justify-between text-xs">
                  <span className="truncate font-medium">
                    {f.name} ({formatBytes(f.size)})
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedFiles((prev) => prev.filter((_, i) => i !== idx))}
                    className="text-rose-600 hover:underline cursor-pointer"
                  >
                    Remove
                  </button>
                </div>
              ))}
              <Button
                onClick={handleUploadSubmit}
                disabled={uploading}
                className="mt-2 w-full"
                data-testid="start-upload-btn"
              >
                {uploading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" /> Uploading...
                  </>
                ) : (
                  "Analyze & Generate Syllabus"
                )}
              </Button>
            </div>
          )}

          {/* Live Processing Progress Screen */}
          {activeJob && (
            <div
              data-testid="job-progress-card"
              className="space-y-3 rounded-2xl border border-indigo-200 bg-indigo-50/50 p-4 dark:border-indigo-900 dark:bg-indigo-950/30"
            >
              <div className="flex items-center justify-between text-xs font-bold">
                <span className="flex items-center gap-2 text-indigo-700 dark:text-indigo-300">
                  {activeJob.stage === "completed" ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  ) : activeJob.stage === "failed" ? (
                    <AlertCircle className="h-4 w-4 text-rose-600" />
                  ) : (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  )}
                  {activeJob.message}
                </span>
                <span>{activeJob.progressPct}%</span>
              </div>

              <Progress value={activeJob.progressPct} />

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {PIPELINE_STEPS.map((st, idx) => {
                  const stageOrder = ["queued", "reading", "understanding", "structuring", "preparing", "completed"];
                  const curIdx = stageOrder.indexOf(activeJob.stage);
                  const stepIdx = stageOrder.indexOf(st.key);
                  const done = activeJob.stage === "completed" || curIdx > stepIdx;
                  const active = curIdx === stepIdx;
                  return (
                    <div
                      key={st.key}
                      className={`rounded-lg px-2.5 py-1.5 text-[11px] font-semibold ${
                        done
                          ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                          : active
                            ? "bg-indigo-600 text-white"
                            : "bg-white/70 text-slate-500 dark:bg-slate-900 dark:text-slate-400"
                      }`}
                    >
                      {idx + 1}. {st.label}
                    </div>
                  );
                })}
              </div>

              {activeJob.stage === "failed" && (
                <Button size="sm" variant="destructive" onClick={() => handleRetryJob(activeJob.id)}>
                  <RefreshCw className="h-3.5 w-3.5" /> Retry Processing
                </Button>
              )}
            </div>
          )}

          {/* Uploaded Documents List */}
          {documents.length > 0 && (
            <div className="space-y-2 pt-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Uploaded Materials ({documents.length}) • {pages.length} Page(s) Extracted
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={uploading}
                    onClick={handleReanalyzeAll}
                    data-testid="reanalyze-pdfs-btn"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${uploading ? "animate-spin" : ""}`} />
                    Re-analyze PDFs
                  </Button>
                  {pages.length > 0 && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setShowExtractedText((v) => !v)}
                    >
                      {showExtractedText ? "Hide Extracted PDF Text" : "View Extracted PDF Text"}
                    </Button>
                  )}
                </div>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                {documents.map((doc) => (
                  <div
                    key={doc.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-800"
                  >
                    <div className="min-w-0">
                      <div className="truncate font-semibold">{doc.fileName}</div>
                      <div className="text-slate-500">
                        {formatBytes(doc.fileSizeBytes)} • {doc.pageCount || 1} page(s)
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Badge variant={doc.status === "ready" ? "success" : doc.status === "failed" ? "destructive" : "secondary"}>
                        {doc.status}
                      </Badge>
                      <button
                        type="button"
                        onClick={() => runSyllabusAction({ action: "delete_document", documentId: doc.id }, "Document deleted.")}
                        className="rounded p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                        aria-label={`Delete ${doc.fileName}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              {showExtractedText && pages.length > 0 && (
                <div className="max-h-60 space-y-2 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs dark:border-slate-800 dark:bg-slate-950">
                  {pages.map((pg) => (
                    <div key={pg.id} className="border-b border-slate-200 pb-2 last:border-0 dark:border-slate-800">
                      <div className="font-bold text-indigo-600 dark:text-indigo-400">Page {pg.pageNumber}</div>
                      <p className="mt-0.5 whitespace-pre-wrap text-slate-700 dark:text-slate-300">
                        {pg.extractedText.slice(0, 600)}
                        {pg.extractedText.length > 600 ? "..." : ""}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Syllabus Tree */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-extrabold">Syllabus: Chapters & Topics</h2>
            <p className="text-xs text-slate-500">
              {completedCount} of {topics.length} topics completed ({pctDone}%)
            </p>
          </div>
          <Button
            variant={editMode ? "default" : "outline"}
            size="sm"
            onClick={() => setEditMode((v) => !v)}
            data-testid="toggle-edit-syllabus"
          >
            <Edit3 className="h-4 w-4" />
            {editMode ? "Done Editing" : "Edit Syllabus (Rename / Merge / Split)"}
          </Button>
        </div>

        {chapters.length === 0 ? (
          <Card className="p-8 text-center">
            <p className="text-sm font-medium text-slate-600 dark:text-slate-400">
              No chapters yet. Upload a PDF or photo of your notes above to automatically generate chapters and topics!
            </p>
          </Card>
        ) : (
          <div className="space-y-4">
            {chapters.map((ch) => {
              const chTopics = topics
                .filter((t) => t.chapterId === ch.id)
                .sort((a, b) => a.orderIndex - b.orderIndex);

              return (
                <Card key={ch.id} className="overflow-hidden">
                  <CardHeader className="border-b border-slate-100 bg-slate-50/70 py-4 dark:border-slate-800 dark:bg-slate-900/60">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <CardTitle className="text-base">{ch.title}</CardTitle>
                        {ch.summary && <CardDescription className="text-xs">{ch.summary}</CardDescription>}
                      </div>
                      <div className="flex items-center gap-2">
                        <Link href={`/exams/new?subjectId=${subject.id}&chapterId=${ch.id}&type=chapter_20`}>
                          <Button variant="outline" size="sm">
                            Chapter Exam (20m)
                          </Button>
                        </Link>
                        {editMode && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setAddingChapterId(ch.id)}
                          >
                            <Plus className="h-3.5 w-3.5" /> Topic
                          </Button>
                        )}
                      </div>
                    </div>
                  </CardHeader>

                  <CardContent className="divide-y divide-slate-100 p-0 dark:divide-slate-800">
                    {addingChapterId === ch.id && (
                      <div className="flex items-center gap-2 p-3 bg-indigo-50/50 dark:bg-indigo-950/20">
                        <Input
                          value={newTopicTitle}
                          onChange={(e) => setNewTopicTitle(e.target.value)}
                          placeholder="New topic title..."
                          className="h-9 min-h-[36px]"
                        />
                        <Button
                          size="sm"
                          onClick={async () => {
                            if (!newTopicTitle.trim()) return;
                            await runSyllabusAction({ action: "add_topic", chapterId: ch.id, title: newTopicTitle.trim() }, "Topic added");
                            setNewTopicTitle("");
                            setAddingChapterId(null);
                          }}
                        >
                          Add
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => setAddingChapterId(null)}>
                          Cancel
                        </Button>
                      </div>
                    )}

                    {chTopics.map((tp, idx) => {
                      const nextTopic = chTopics[idx + 1];
                      const isRenaming = renamingTopicId === tp.id;

                      return (
                        <div
                          key={tp.id}
                          className="flex flex-col justify-between gap-3 p-4 transition-colors hover:bg-slate-50/80 sm:flex-row sm:items-center dark:hover:bg-slate-800/40"
                        >
                          <div className="flex-1 min-w-0">
                            {isRenaming ? (
                              <div className="flex items-center gap-2">
                                <Input
                                  value={renameText}
                                  onChange={(e) => setRenameText(e.target.value)}
                                  className="h-9 min-h-[36px]"
                                  data-testid="rename-topic-input"
                                />
                                <Button
                                  size="sm"
                                  onClick={async () => {
                                    await runSyllabusAction({ action: "rename_topic", topicId: tp.id, title: renameText }, "Topic renamed");
                                    setRenamingTopicId(null);
                                  }}
                                >
                                  Save
                                </Button>
                              </div>
                            ) : (
                              <Link
                                href={`/subjects/${subject.id}/topics/${tp.id}`}
                                className="group flex items-start gap-3"
                              >
                                <CheckCircle2
                                  className={`mt-0.5 h-5 w-5 shrink-0 ${
                                    tp.isCompleted
                                      ? "text-emerald-500"
                                      : "text-slate-300 group-hover:text-indigo-400 dark:text-slate-600"
                                  }`}
                                />
                                <div>
                                  <div className="text-sm font-bold text-slate-900 group-hover:text-indigo-600 dark:text-slate-100 dark:group-hover:text-indigo-400">
                                    {tp.title}
                                  </div>
                                  <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
                                    {tp.sourcePages.length > 0 && (
                                      <Badge variant="outline">
                                        Pages {tp.sourcePages.join(", ")}
                                      </Badge>
                                    )}
                                    <span>Weightage: {tp.weightage}/10</span>
                                  </div>
                                </div>
                              </Link>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5">
                            {editMode ? (
                              <>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => {
                                    setRenamingTopicId(tp.id);
                                    setRenameText(tp.title);
                                  }}
                                >
                                  Rename
                                </Button>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  disabled={idx === 0}
                                  onClick={() => runSyllabusAction({ action: "reorder_topic", topicId: tp.id, direction: "up" })}
                                  aria-label="Move topic up"
                                >
                                  <ArrowUp className="h-3.5 w-3.5" />
                                </Button>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  disabled={idx === chTopics.length - 1}
                                  onClick={() => runSyllabusAction({ action: "reorder_topic", topicId: tp.id, direction: "down" })}
                                  aria-label="Move topic down"
                                >
                                  <ArrowDown className="h-3.5 w-3.5" />
                                </Button>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() =>
                                    runSyllabusAction(
                                      {
                                        action: "split_topic",
                                        topicId: tp.id,
                                        firstTitle: `${tp.title} (Part 1)`,
                                        secondTitle: `${tp.title} (Part 2)`,
                                      },
                                      "Topic split into 2"
                                    )
                                  }
                                  title="Split into 2 topics"
                                >
                                  <Scissors className="h-3.5 w-3.5" /> Split
                                </Button>
                                {nextTopic && (
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() =>
                                      runSyllabusAction(
                                        {
                                          action: "merge_topics",
                                          sourceTopicId: nextTopic.id,
                                          targetTopicId: tp.id,
                                        },
                                        "Topics merged"
                                      )
                                    }
                                    title="Merge with next topic"
                                  >
                                    <GitMerge className="h-3.5 w-3.5" /> Merge
                                  </Button>
                                )}
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  className="text-rose-600"
                                  onClick={() => runSyllabusAction({ action: "delete_topic", topicId: tp.id }, "Topic deleted")}
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                              </>
                            ) : (
                              <Button
                                size="sm"
                                variant="secondary"
                                onClick={() => router.push(`/subjects/${subject.id}/topics/${tp.id}`)}
                              >
                                Study <ArrowRight className="h-3.5 w-3.5" />
                              </Button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
