"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  Gamepad2,
  HelpCircle,
  Trophy,
} from "lucide-react";
import type { Language, QuestionItem, Topic, TopicContent } from "@/lib/types";
import { useApp } from "@/components/providers/AppProviders";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { LearnView } from "./LearnView";
import { QuickSummaryView } from "./QuickSummaryView";
import { DoubtSolver } from "./DoubtSolver";
import { QuizRunner } from "@/components/quiz/QuizRunner";
import { ChallengeHub } from "@/components/challenge/ChallengeHub";
import { GamesArcade } from "@/components/games/GamesArcade";
import { cn } from "@/lib/utils";

type TopicTab = "learn" | "summary" | "quiz" | "challenge" | "game" | "exam";

interface TopicWorkspaceProps {
  subjectId: string;
  topic: Topic;
  prevTopic: Topic | null;
  nextTopic: Topic | null;
  initialContent: TopicContent | null;
  initialContentLang: Language;
  initialPdfExportAllowed: boolean;
  initialQuestions: QuestionItem[];
}

export function TopicWorkspace({
  subjectId,
  topic,
  prevTopic,
  nextTopic,
  initialContent,
  initialContentLang,
  initialPdfExportAllowed,
  initialQuestions,
}: TopicWorkspaceProps) {
  const { language, t, toast } = useApp();
  const router = useRouter();

  const [activeTab, setActiveTab] = useState<TopicTab>("learn");
  const [content, setContent] = useState<TopicContent | null>(
    initialContentLang === language ? initialContent : null
  );
  const [loading, setLoading] = useState(initialContentLang !== language || !initialContent);
  const [regenerating, setRegenerating] = useState(false);
  const [offlineMode, setOfflineMode] = useState(false);
  const [pdfExportAllowed, setPdfExportAllowed] = useState(initialPdfExportAllowed);
  const [isCompleted, setIsCompleted] = useState(topic.isCompleted);
  const [togglingDone, setTogglingDone] = useState(false);
  const [topicQuestions, setTopicQuestions] = useState<QuestionItem[]>(initialQuestions);
  const [questionsLoading, setQuestionsLoading] = useState(false);
  const loadedKeyRef = useRef<string>(
    initialContent && initialContentLang === language ? `${topic.id}:${language}` : ""
  );

  const loadContent = useCallback(
    async (targetLang: Language, regenerate = false) => {
      if (regenerate) setRegenerating(true);
      else setLoading(true);
      setOfflineMode(false);

      const offlineKey = `sm_offline_topic_${topic.id}_${targetLang}`;
      try {
        const res = await fetch(
          `/api/topics/${topic.id}/content?lang=${targetLang}&regenerate=${regenerate}`
        );
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          throw new Error(err.error || "Could not load topic content");
        }
        const data = await res.json();
        setContent(data.content);
        setPdfExportAllowed(Boolean(data.pdfExportAllowed));
        loadedKeyRef.current = `${topic.id}:${targetLang}`;
        try {
          window.localStorage.setItem(offlineKey, JSON.stringify(data.content));
        } catch {
          // Ignore storage quota errors
        }
        if (regenerate) {
          toast("Regenerated topic material!", "success");
        }
        // Refresh topic question bank in background for Games (Boss Battle / T/F Blitz)
        setQuestionsLoading(true);
        fetch(`/api/quiz?subjectId=${subjectId}&topicId=${topic.id}&lang=${targetLang}`)
          .then((qRes) => (qRes.ok ? qRes.json() : null))
          .then((qData) => {
            if (qData && Array.isArray(qData.questions) && qData.questions.length > 0) {
              setTopicQuestions(qData.questions);
            }
          })
          .catch(() => {})
          .finally(() => setQuestionsLoading(false));
      } catch (err) {
        // Fallback to offline local cache if available
        try {
          const cachedRaw = window.localStorage.getItem(offlineKey);
          if (cachedRaw) {
            setContent(JSON.parse(cachedRaw) as TopicContent);
            setOfflineMode(true);
            return;
          }
        } catch {
          // Ignore cache parse issues
        }
        toast(err instanceof Error ? err.message : "Failed to load topic", "error");
      } finally {
        setLoading(false);
        setRegenerating(false);
      }
    },
    [topic.id, toast]
  );

  // Persist currently displayed topic content to offline localStorage cache (even on initial SSR render)
  useEffect(() => {
    if (!content) return;
    try {
      window.localStorage.setItem(
        `sm_offline_topic_${topic.id}_${content.language}`,
        JSON.stringify(content)
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [content, topic.id]);

  // Switch content & questions cleanly whenever global language changes mid-topic
  useEffect(() => {
    const key = `${topic.id}:${language}`;
    if (loadedKeyRef.current === key) {
      return;
    }
    loadContent(language, false);
  }, [language, topic.id, loadContent]);

  async function handleToggleComplete() {
    setTogglingDone(true);
    try {
      const nextState = !isCompleted;
      const res = await fetch(`/api/topics/${topic.id}/complete`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ completed: nextState }),
      });
      if (res.ok) {
        setIsCompleted(nextState);
        toast(
          nextState ? "Topic completed! +30 XP earned" : "Topic marked incomplete",
          nextState ? "success" : "info"
        );
        router.refresh();
      }
    } finally {
      setTogglingDone(false);
    }
  }

  const tabs: Array<{ id: TopicTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: "learn", label: t.topicTabs.learn, icon: BookOpen },
    { id: "summary", label: t.topicTabs.summary, icon: FileText },
    { id: "quiz", label: t.topicTabs.quiz, icon: HelpCircle },
    { id: "challenge", label: t.topicTabs.challenge, icon: Trophy },
    { id: "game", label: t.topicTabs.game, icon: Gamepad2 },
    { id: "exam", label: t.topicTabs.exam, icon: ClipboardCheck },
  ];

  return (
    <div className="space-y-5 pb-36 sm:pb-24">
      {/* Topic Header */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
          <Link href={`/subjects/${subjectId}`} className="font-semibold text-sky-600 hover:underline dark:text-sky-400">
            ← Syllabus
          </Link>
          {topic.sourcePages.length > 0 && (
            <Badge variant="outline">
              {t.topicNav.fromPage} {topic.sourcePages.join(", ")}
            </Badge>
          )}
          {isCompleted && <Badge variant="success">{t.topicNav.completed}</Badge>}
        </div>
        <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">{topic.title}</h1>
      </div>

      {/* 6 Ordered Tabs */}
      <div
        role="tablist"
        aria-label="Topic sections"
        className="flex gap-1.5 overflow-x-auto rounded-2xl border border-sky-200/80 bg-white/80 p-1.5 shadow-xs backdrop-blur-xl dark:border-sky-500/20 dark:bg-slate-900/75"
      >
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              role="tab"
              aria-selected={active}
              data-testid={`topic-tab-${tab.id}`}
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                "flex min-h-[42px] shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition-all sm:text-sm cursor-pointer",
                active
                  ? "bg-gradient-to-r from-blue-600 via-sky-500 to-cyan-500 text-white shadow-[0_6px_16px_-4px_rgba(14,165,233,0.5)] dark:from-sky-400 dark:to-emerald-400 dark:text-slate-950"
                  : "text-slate-600 hover:bg-sky-50/80 dark:text-slate-300 dark:hover:bg-slate-800/70"
              )}
            >
              <Icon className="h-4 w-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab Body */}
      {loading || !content ? (
        <div className="space-y-4">
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-56 w-full" />
          <Skeleton className="h-40 w-full" />
        </div>
      ) : (
        <>
          {activeTab === "learn" && (
            <LearnView
              topicTitle={topic.title}
              content={content}
              pdfExportAllowed={pdfExportAllowed}
              regenerating={regenerating}
              offlineMode={offlineMode}
              onRegenerate={() => loadContent(language, true)}
            />
          )}

          {activeTab === "summary" && (
            <QuickSummaryView
              topicTitle={topic.title}
              summary={content.summary}
              pdfExportAllowed={pdfExportAllowed}
            />
          )}

          {activeTab === "quiz" && (
            <QuizRunner
              subjectId={subjectId}
              topicId={topic.id}
              scope="topic"
              title={`${t.topicTabs.quiz}: ${topic.title}`}
            />
          )}

          {activeTab === "challenge" && (
            <ChallengeHub
              topicId={topic.id}
              topicTitle={topic.title}
              referenceSummary={content.summary.keyPoints.join(" ")}
            />
          )}

          {activeTab === "game" && (
            <GamesArcade
              subjectId={subjectId}
              topicId={topic.id}
              topicTitle={topic.title}
              content={content}
              questions={topicQuestions}
              questionsLoading={questionsLoading}
            />
          )}

          {activeTab === "exam" && (
            <Card className="p-2">
              <CardHeader>
                <CardTitle>{t.topicTabs.exam}: {topic.title} (20 Marks)</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4 text-sm text-slate-600 dark:text-slate-300">
                <div className="grid gap-2 sm:grid-cols-3">
                  <div className="rounded-xl bg-slate-50 p-3 text-xs dark:bg-slate-950">
                    <strong>Section A:</strong> 6 MCQs × 1m = <strong>6 marks</strong>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-3 text-xs dark:bg-slate-950">
                    <strong>Section B:</strong> 3 Short × 2m = <strong>6 marks</strong>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-3 text-xs dark:bg-slate-950">
                    <strong>Section C:</strong> 2 Long × 4m = <strong>8 marks</strong>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Link href={`/exams/new?subjectId=${subjectId}&topicId=${topic.id}&type=topic_20`}>
                    <Button data-testid="launch-topic-20-exam">
                      <ClipboardCheck className="h-4 w-4" /> Start 20-Mark Topic Exam
                    </Button>
                  </Link>
                  <Link href={`/exams/new?subjectId=${subjectId}&type=full_80`}>
                    <Button variant="outline">
                      Try 80-Mark Full Syllabus Exam
                    </Button>
                  </Link>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Inline AI Doubt Tutor available across all tabs */}
          <DoubtSolver topicId={topic.id} topicTitle={topic.title} />
        </>
      )}

      {/* Sticky Bottom Topic Navigation Bar */}
      <div className="no-print fixed right-0 bottom-14 left-0 z-20 border-t border-sky-200/70 bg-white/85 px-3 py-2.5 backdrop-blur-xl lg:bottom-0 lg:left-72 dark:border-sky-500/20 dark:bg-slate-950/85">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-2">
          {prevTopic ? (
            <Link href={`/subjects/${subjectId}/topics/${prevTopic.id}`}>
              <Button variant="outline" size="sm">
                <ArrowLeft className="h-4 w-4" />
                <span className="hidden sm:inline">{t.topicNav.prevTopic}</span>
              </Button>
            </Link>
          ) : (
            <div />
          )}

          <Button
            variant={isCompleted ? "success" : "default"}
            size="sm"
            onClick={handleToggleComplete}
            disabled={togglingDone}
            data-testid="mark-topic-done-btn"
          >
            <CheckCircle2 className="h-4 w-4" />
            {isCompleted ? t.topicNav.completed : t.topicNav.markDone}
          </Button>

          {nextTopic ? (
            <Link href={`/subjects/${subjectId}/topics/${nextTopic.id}`}>
              <Button variant="outline" size="sm">
                <span className="hidden sm:inline">{t.topicNav.nextTopic}</span>
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          ) : (
            <div />
          )}
        </div>
      </div>
    </div>
  );
}
