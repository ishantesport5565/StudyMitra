"use client";

import React, { useState } from "react";
import { ArrowRight, CheckCircle2, Languages, Sparkles, UploadCloud, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const TOUR_STEPS = [
  {
    icon: Languages,
    title: "1. Study in Your Comfort Language",
    desc: "Switch anytime between English, हिंदी (Devanagari), and Hinglish using the top header toggle. Every explanation, quiz, game, and exam updates natively.",
  },
  {
    icon: UploadCloud,
    title: "2. Upload PDFs or Snap Handwritten Notes",
    desc: "Open 'My Subjects', add your subject, and upload textbook PDFs or notebook photos. Or click directly into the seeded Class 10 Science Demo subject!",
  },
  {
    icon: Sparkles,
    title: "3. Master Topics with 6 Tabs + 20/80-Mark Exams",
    desc: "Every topic includes Learn, 60-Sec Quick Summary, Adaptive Quiz, Challenges, 6 Touch Games, and Quick Exams with AI rubric grading.",
  },
];

export function FirstTimeTour({ initialCompleted }: { initialCompleted: boolean }) {
  const [visible, setVisible] = useState(!initialCompleted);
  const [step, setStep] = useState(0);

  if (!visible) return null;

  async function dismissTour() {
    setVisible(false);
    await fetch("/api/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tourCompleted: true }),
    }).catch(() => {});
  }

  const cur = TOUR_STEPS[step];
  const Icon = cur.icon;

  return (
    <Card
      data-testid="first-time-tour"
      className="border-indigo-300 bg-gradient-to-r from-indigo-50 via-white to-sky-50 shadow-md dark:border-indigo-800 dark:from-indigo-950/50 dark:via-slate-900 dark:to-sky-950/30"
    >
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
            <Icon className="h-4 w-4" />
            <span>Quick Guided Tour ({step + 1}/{TOUR_STEPS.length})</span>
          </div>
          <button
            type="button"
            onClick={dismissTour}
            aria-label="Dismiss tour"
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-200/60 hover:text-slate-700 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <CardTitle className="text-base">{cur.title}</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <p className="text-sm text-slate-600 dark:text-slate-300">{cur.desc}</p>
        <div className="flex shrink-0 gap-2">
          {step < TOUR_STEPS.length - 1 ? (
            <Button size="sm" onClick={() => setStep((s) => s + 1)}>
              Next Tip <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          ) : (
            <Button size="sm" variant="success" onClick={dismissTour} data-testid="finish-tour-btn">
              <CheckCircle2 className="h-3.5 w-3.5" /> Got it!
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
