"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Clock,
  Flag,
  RefreshCw,
  Send,
  Sparkles,
  Swords,
} from "lucide-react";
import type { ExamAttempt, ExamPaper, QuestionItem } from "@/lib/types";
import { useApp } from "@/components/providers/AppProviders";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { MathText } from "@/components/common/MathText";
import { ExamHistoryChart } from "./ExamHistoryChart";

interface ExamRunnerProps {
  paper: ExamPaper;
  subjectTitle: string;
  pastAttempts: ExamAttempt[];
  initialAttempt?: ExamAttempt | null;
  submitEndpoint?: string;
  hideFreshPaperButton?: boolean;
  onSubmitted?: (attempt: ExamAttempt) => void;
}

interface DraftAnswer {
  text: string;
  imageBase64?: string;
  imageMimeType?: string;
  fileName?: string;
}

export function ExamRunner({
  paper,
  subjectTitle,
  pastAttempts,
  initialAttempt = null,
  submitEndpoint,
  hideFreshPaperButton = false,
  onSubmitted,
}: ExamRunnerProps) {
  const { toast } = useApp();
  const router = useRouter();

  const flatQuestions = useMemo(() => {
    return paper.sections.flatMap((sec) =>
      sec.questions.map((q) => ({ sectionCode: sec.code, sectionTitle: sec.title, q }))
    );
  }, [paper]);

  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, DraftAnswer>>({});
  const [markedForReview, setMarkedForReview] = useState<Record<string, boolean>>({});
  const [secondsLeft, setSecondsLeft] = useState(paper.durationMinutes * 60);
  const [submitting, setSubmitting] = useState(false);
  const [resultAttempt, setResultAttempt] = useState<ExamAttempt | null>(initialAttempt);
  const submittedRef = useRef(false);

  const totalDurationSec = paper.durationMinutes * 60;

  const handleSubmitExam = useCallback(
    async (isAuto = false) => {
      if (submittedRef.current || resultAttempt) return;
      submittedRef.current = true;
      setSubmitting(true);

      try {
        const timeTakenSec = Math.max(1, totalDurationSec - secondsLeft);
        const endpoint = submitEndpoint || `/api/exams/${paper.id}/submit`;
        const res = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            timeTakenSec,
            answers: Object.fromEntries(
              Object.entries(answers).map(([qid, val]) => [
                qid,
                {
                  text: val.text || "",
                  imageBase64: val.imageBase64,
                  imageMimeType: val.imageMimeType,
                },
              ])
            ),
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Grading failed");
        setResultAttempt(data.attempt);
        onSubmitted?.(data.attempt);
        toast(
          isAuto ? "Time up! Exam auto-submitted and graded." : "Exam submitted & graded!",
          "success"
        );
        router.refresh();
      } catch (err) {
        submittedRef.current = false;
        toast(err instanceof Error ? err.message : "Submit error", "error");
      } finally {
        setSubmitting(false);
      }
    },
    [answers, onSubmitted, paper.id, resultAttempt, router, secondsLeft, submitEndpoint, toast, totalDurationSec]
  );

  // Live Countdown Timer with Auto-Submit
  useEffect(() => {
    if (resultAttempt) return;
    if (secondsLeft <= 0) {
      handleSubmitExam(true);
      return;
    }
    const timer = setTimeout(() => setSecondsLeft((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [secondsLeft, resultAttempt, handleSubmitExam]);

  async function handleGenerateFreshPaper() {
    const res = await fetch("/api/exams", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        subjectId: paper.subjectId,
        topicId: paper.topicId,
        chapterIds: paper.chapterIds,
        examType: paper.examType,
        language: paper.language,
        durationMinutes: paper.durationMinutes,
        fresh: true,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast(data.error || "Could not create fresh paper", "error");
      return;
    }
    router.push(`/exams/${data.exam.id}`);
  }

  function handlePhotoUpload(qId: string, file: File | null) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === "string" ? reader.result : "";
      setAnswers((prev) => ({
        ...prev,
        [qId]: {
          text: prev[qId]?.text ?? "",
          imageBase64: dataUrl,
          imageMimeType: file.type || "image/jpeg",
          fileName: file.name,
        },
      }));
    };
    reader.readAsDataURL(file);
  }

  const formatTimer = (sec: number) => {
    const hrs = Math.floor(sec / 3600);
    const mins = Math.floor((sec % 3600) / 60);
    const rem = sec % 60;
    if (hrs > 0) {
      return `${hrs}:${String(mins).padStart(2, "0")}:${String(rem).padStart(2, "0")}`;
    }
    return `${String(mins).padStart(2, "0")}:${String(rem).padStart(2, "0")}`;
  };

  // ================= RESULT SCREEN =================
  if (resultAttempt) {
    const pct =
      resultAttempt.totalMarks > 0
        ? Math.round((resultAttempt.totalScore / resultAttempt.totalMarks) * 100)
        : 0;
    const weakTopics = resultAttempt.topicBreakdown.filter((tb) =>
      resultAttempt.weakTopicIds.includes(tb.topicId)
    );
    const qLookup = new Map<string, QuestionItem>(flatQuestions.map((x) => [x.q.id, x.q]));

    return (
      <div className="space-y-6" data-testid="exam-result-screen">
        <Card className="border-0 bg-gradient-to-r from-indigo-700 to-sky-600 p-6 text-white shadow-lg">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="space-y-1">
              <Badge className="bg-white/20 text-white">Exam Result & AI Rubric Report</Badge>
              <h1 className="text-3xl font-black">
                {resultAttempt.totalScore} / {resultAttempt.totalMarks} ({pct}%)
              </h1>
              <p className="text-sm text-indigo-100">
                {subjectTitle} • Time taken: {Math.floor(resultAttempt.timeTakenSec / 60)}m{" "}
                {resultAttempt.timeTakenSec % 60}s
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {!hideFreshPaperButton && (
                <>
                  <Button
                    className="bg-emerald-400 text-slate-950 hover:bg-emerald-300"
                    onClick={async () => {
                      const res = await fetch("/api/friends/exam-rooms", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ examId: paper.id }),
                      });
                      const j = await res.json();
                      if (res.ok && j.sharePath) {
                        toast(`Exam Room ${j.room.roomCode} created!`, "success");
                        router.push(j.sharePath);
                      } else {
                        toast(j.error || "Could not create friend room", "error");
                      }
                    }}
                    data-testid="challenge-friends-exam-btn"
                  >
                    <Swords className="h-4 w-4" /> Compete with Friends
                  </Button>
                  <Button
                    className="bg-white text-indigo-700 hover:bg-indigo-50"
                    onClick={handleGenerateFreshPaper}
                    data-testid="fresh-paper-btn"
                  >
                    <RefreshCw className="h-4 w-4" /> Generate Fresh Paper
                  </Button>
                </>
              )}
              <Link href={hideFreshPaperButton ? "/friends" : `/subjects/${paper.subjectId}`}>
                <Button variant="outline" className="border-white/40 bg-white/10 text-white hover:bg-white/20">
                  {hideFreshPaperButton ? "Back to Friends Hub" : "Back to Subject"}
                </Button>
              </Link>
            </div>
          </div>
        </Card>

        {/* Section-wise Breakdown */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Section-wise Score Breakdown</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {resultAttempt.sectionScores.map((sec) => (
              <div
                key={sec.code}
                className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-950/60"
              >
                <div className="text-xs font-bold text-indigo-600 dark:text-indigo-400">
                  Section {sec.code}: {sec.title}
                </div>
                <div className="mt-1 text-2xl font-black">
                  {sec.scored} / {sec.max}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        {/* Weak Topics -> Revise These Topics */}
        <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Topic Strengths & Weaknesses</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {resultAttempt.topicBreakdown.map((tb) => {
                const tPct = tb.max > 0 ? Math.round((tb.scored / tb.max) * 100) : 0;
                return (
                  <div
                    key={tb.topicId}
                    className="flex items-center justify-between rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-800"
                  >
                    <span className="font-semibold">{tb.topicTitle}</span>
                    <Badge variant={tPct >= 60 ? "success" : "warning"}>
                      {tb.scored}/{tb.max} ({tPct}%)
                    </Badge>
                  </div>
                );
              })}
            </CardContent>
          </Card>

          <Card className="border-amber-200 dark:border-amber-900">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <AlertTriangle className="h-4 w-4 text-amber-500" />
                Revise These Topics
              </CardTitle>
              <CardDescription>
                Topics scoring below 60% — jump directly back to Learn & Quick Summary.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {weakTopics.length === 0 ? (
                <div className="flex items-center gap-2 text-sm font-medium text-emerald-700 dark:text-emerald-300">
                  <CheckCircle2 className="h-4 w-4" /> Great balance across all tested topics!
                </div>
              ) : (
                weakTopics.map((wt) => (
                  <Link
                    key={wt.topicId}
                    href={`/subjects/${paper.subjectId}/topics/${wt.topicId}`}
                    className="flex items-center justify-between rounded-xl bg-amber-50 px-3.5 py-2.5 text-xs font-bold text-amber-900 hover:bg-amber-100 dark:bg-amber-950/30 dark:text-amber-200"
                  >
                    <span>{wt.topicTitle}</span>
                    <span>Revise →</span>
                  </Link>
                ))
              )}
            </CardContent>
          </Card>
        </div>

        {/* Score Trend Chart */}
        <ExamHistoryChart attempts={[resultAttempt, ...pastAttempts]} />

        {/* Question-by-Question AI Rubric Feedback */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Detailed Answer Review & Model Answers</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {resultAttempt.answers.map((ans, idx) => {
              const q = qLookup.get(ans.questionId);
              return (
                <div
                  key={ans.questionId}
                  className="space-y-2 rounded-xl border border-slate-200 p-4 text-sm dark:border-slate-800"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Badge variant="outline">
                      Q{idx + 1} (Sec {ans.sectionCode})
                    </Badge>
                    <Badge variant={ans.marksAwarded >= ans.maxMarks * 0.6 ? "success" : "warning"}>
                      {ans.marksAwarded} / {ans.maxMarks} marks
                    </Badge>
                  </div>
                  {q && (
                    <div className="font-bold">
                      <MathText text={q.prompt} />
                    </div>
                  )}
                  <div className="text-xs text-slate-600 dark:text-slate-300">
                    <strong>Your answer:</strong> {ans.studentAnswerText || "(Unanswered)"}
                  </div>
                  <div className="grid gap-2 rounded-xl bg-slate-50 p-3 text-xs sm:grid-cols-2 dark:bg-slate-950">
                    <div>
                      <span className="font-bold text-emerald-700 dark:text-emerald-400">What was good:</span>{" "}
                      {ans.whatWasGood}
                    </div>
                    <div>
                      <span className="font-bold text-amber-700 dark:text-amber-400">What was missing:</span>{" "}
                      {ans.whatWasMissing || "Nothing major missing."}
                    </div>
                  </div>
                  <div className="rounded-xl bg-indigo-50/70 p-3 text-xs dark:bg-indigo-950/30">
                    <strong>Model Answer:</strong> <MathText text={ans.modelAnswer} />
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      </div>
    );
  }

  // ================= LIVE EXAM RUNNER =================
  const currentEntry = flatQuestions[currentIdx];
  const curQ = currentEntry.q;
  const curDraft = answers[curQ.id] ?? { text: "" };
  const answeredCount = flatQuestions.filter(
    (x) => Boolean(answers[x.q.id]?.text?.trim() || answers[x.q.id]?.imageBase64)
  ).length;

  return (
    <div className="space-y-4" data-testid="live-exam-runner">
      {/* Top Exam Bar */}
      <div className="sticky top-14 z-20 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white/95 p-3.5 shadow-sm backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/95">
        <div>
          <div className="text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
            {paper.examType === "full_80" ? "Full Syllabus Exam (80 Marks)" : "Quick Exam (20 Marks)"}
          </div>
          <div className="text-sm font-extrabold">
            {subjectTitle} • {answeredCount}/{flatQuestions.length} Answered
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Badge
            variant={secondsLeft < 120 ? "destructive" : "default"}
            className="px-3 py-1.5 text-sm font-mono"
            data-testid="exam-timer"
          >
            <Clock className="mr-1 h-4 w-4" />
            {formatTimer(secondsLeft)}
          </Badge>
          <Button
            variant="success"
            size="sm"
            disabled={submitting}
            onClick={() => handleSubmitExam(false)}
            data-testid="submit-exam-btn"
          >
            <Send className="h-4 w-4" />
            {submitting ? "AI Grading..." : "Submit Exam"}
          </Button>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        {/* Main Question Area */}
        <div className="space-y-4 lg:col-span-8">
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Badge>Section {currentEntry.sectionCode}</Badge>
                  <Badge variant="outline">
                    Q{currentIdx + 1} of {flatQuestions.length}
                  </Badge>
                  <Badge variant="secondary">{curQ.marks} Mark{curQ.marks > 1 ? "s" : ""}</Badge>
                </div>

                <Button
                  type="button"
                  size="sm"
                  variant={markedForReview[curQ.id] ? "default" : "outline"}
                  onClick={() =>
                    setMarkedForReview((prev) => ({ ...prev, [curQ.id]: !prev[curQ.id] }))
                  }
                  data-testid="mark-review-btn"
                >
                  <Flag className="h-3.5 w-3.5" />
                  {markedForReview[curQ.id] ? "Marked for Review" : "Mark for Review"}
                </Button>
              </div>
              <CardTitle className="pt-3 text-base leading-relaxed sm:text-lg">
                <MathText text={curQ.prompt} />
              </CardTitle>
            </CardHeader>

            <CardContent className="space-y-4">
              {curQ.qType === "mcq" ? (
                <div className="grid gap-2.5">
                  {(curQ.options ?? []).map((opt) => {
                    const selected = curDraft.text === opt;
                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() =>
                          setAnswers((prev) => ({
                            ...prev,
                            [curQ.id]: { ...prev[curQ.id], text: opt },
                          }))
                        }
                        className={`min-h-[46px] rounded-xl border px-4 py-2.5 text-left text-sm font-medium transition-all cursor-pointer ${
                          selected
                            ? "border-indigo-600 bg-indigo-50 ring-2 ring-indigo-500/20 dark:border-indigo-400 dark:bg-indigo-950/40"
                            : "border-slate-200 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/40"
                        }`}
                      >
                        <MathText text={opt} />
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="space-y-3">
                  <textarea
                    rows={curQ.marks >= 4 ? 7 : 4}
                    value={curDraft.text}
                    onChange={(e) =>
                      setAnswers((prev) => ({
                        ...prev,
                        [curQ.id]: { ...prev[curQ.id], text: e.target.value },
                      }))
                    }
                    data-testid="exam-written-textarea"
                    placeholder={`Write your ${curQ.marks}-mark answer here (or upload a photo of your handwritten sheet below)...`}
                    className="w-full rounded-xl border border-slate-200 bg-white p-3.5 text-sm focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950"
                  />

                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-3 text-xs dark:border-slate-700 dark:bg-slate-950/40">
                    <span className="font-medium text-slate-600 dark:text-slate-300">
                      {curDraft.fileName
                        ? `Attached handwritten sheet: ${curDraft.fileName}`
                        : "Prefer writing on paper? Snap or upload a photo of your answer:"}
                    </span>
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 font-bold text-indigo-700 shadow-2xs border border-slate-200 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-indigo-300">
                      <Camera className="h-3.5 w-3.5" />
                      <span>Upload Handwritten Photo</span>
                      <input
                        type="file"
                        accept="image/*"
                        capture="environment"
                        className="hidden"
                        onChange={(e) => handlePhotoUpload(curQ.id, e.target.files?.[0] ?? null)}
                      />
                    </label>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between pt-2">
                <Button
                  variant="outline"
                  disabled={currentIdx === 0}
                  onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
                >
                  Previous Question
                </Button>
                <Button
                  disabled={currentIdx === flatQuestions.length - 1}
                  onClick={() => setCurrentIdx((i) => Math.min(flatQuestions.length - 1, i + 1))}
                >
                  Save & Next
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Question Palette Sidebar */}
        <Card className="h-fit lg:col-span-4">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm">Question Palette ({paper.totalMarks} Marks)</CardTitle>
            <div className="flex flex-wrap gap-2 text-[11px] text-slate-500">
              <span className="flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> Answered
              </span>
              <span className="flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-full bg-amber-400" /> Review
              </span>
              <span className="flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-full bg-slate-300" /> Pending
              </span>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {paper.sections.map((sec) => {
              return (
                <div key={sec.code} className="space-y-1.5">
                  <div className="text-xs font-bold text-slate-600 dark:text-slate-400">
                    Sec {sec.code}: {sec.title} ({sec.questions.length}×{sec.marksPerQuestion}m)
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {sec.questions.map((q) => {
                      const qGlobalIdx = flatQuestions.findIndex((x) => x.q.id === q.id);
                      const isCurrent = qGlobalIdx === currentIdx;
                      const isAnswered = Boolean(answers[q.id]?.text?.trim() || answers[q.id]?.imageBase64);
                      const isMarked = Boolean(markedForReview[q.id]);

                      return (
                        <button
                          key={q.id}
                          type="button"
                          onClick={() => setCurrentIdx(qGlobalIdx)}
                          className={`h-9 w-9 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                            isCurrent ? "ring-2 ring-indigo-600 ring-offset-1" : ""
                          } ${
                            isMarked
                              ? "bg-amber-400 text-amber-950"
                              : isAnswered
                                ? "bg-emerald-500 text-white"
                                : "bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                          }`}
                        >
                          {qGlobalIdx + 1}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}

            <div className="rounded-xl bg-indigo-50/70 p-3 text-xs text-slate-600 dark:bg-indigo-950/30 dark:text-slate-300">
              <Sparkles className="mb-1 h-4 w-4 text-indigo-600" />
              MCQs auto-grade instantly; written & photo answers are AI-graded against textbook rubrics.
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
