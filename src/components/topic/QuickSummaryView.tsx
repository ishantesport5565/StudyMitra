"use client";

import React from "react";
import Link from "next/link";
import { Crown, Download, FileDown, Lightbulb, Sparkles, Timer } from "lucide-react";
import type { QuickSummaryData } from "@/lib/types";
import { useApp } from "@/components/providers/AppProviders";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { MathText } from "@/components/common/MathText";
import { ListenAudioButton } from "./ListenAudioButton";

interface QuickSummaryViewProps {
  topicTitle: string;
  summary: QuickSummaryData;
  pdfExportAllowed: boolean;
}

export function QuickSummaryView({
  topicTitle,
  summary,
  pdfExportAllowed,
}: QuickSummaryViewProps) {
  const { t, toast } = useApp();

  function handleExportPdf() {
    if (!pdfExportAllowed) {
      toast("PDF Export is a Pro feature. Upgrade to download print-ready PDFs!", "info");
      return;
    }
    window.print();
  }

  function handleDownloadCardImage() {
    try {
      const width = 1200;
      const height = 760;
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const wrapText = (raw: string, maxWidth: number): string[] => {
        const clean = raw
          .replace(/\$\$/g, "")
          .replace(/\$/g, "")
          .replace(/\\frac\{([^}]+)\}\{([^}]+)\}/g, "$1/$2")
          .replace(/\\times/g, "×")
          .replace(/\s+/g, " ")
          .trim();
        const words = clean.split(" ");
        const lines: string[] = [];
        let line = "";
        for (const w of words) {
          const test = line ? `${line} ${w}` : w;
          if (ctx.measureText(test).width > maxWidth && line) {
            lines.push(line);
            line = w;
          } else {
            line = test;
          }
        }
        if (line) lines.push(line);
        return lines;
      };

      const grad = ctx.createLinearGradient(0, 0, width, height);
      grad.addColorStop(0, "#1e1b4b");
      grad.addColorStop(0.55, "#312e81");
      grad.addColorStop(1, "#0284c7");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);

      // Glassmorphic inner card
      ctx.fillStyle = "rgba(255,255,255,0.11)";
      ctx.strokeStyle = "rgba(255,255,255,0.22)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(40, 40, width - 80, height - 80, 28);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#fde68a";
      ctx.font = "bold 20px sans-serif";
      ctx.fillText("STUDYMITRA AI  •  60-SECOND EXAM REVISION CARD", 76, 98);

      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 34px sans-serif";
      const headlineLines = wrapText(summary.sixtySecondCard.headline, width - 160).slice(0, 2);
      let y = 148;
      for (const hl of headlineLines) {
        ctx.fillText(hl, 76, y);
        y += 42;
      }

      y += 14;
      ctx.font = "22px sans-serif";
      ctx.fillStyle = "#e0f2fe";
      summary.sixtySecondCard.bullets.slice(0, 5).forEach((b, idx) => {
        const lines = wrapText(`${idx + 1}. ${b}`, width - 170).slice(0, 2);
        lines.forEach((ln) => {
          if (y < 590) {
            ctx.fillText(ln, 76, y);
            y += 32;
          }
        });
        y += 12;
      });

      // Mnemonic footer pill
      ctx.fillStyle = "rgba(16, 185, 129, 0.2)";
      ctx.beginPath();
      ctx.roundRect(72, 610, width - 144, 62, 14);
      ctx.fill();
      ctx.fillStyle = "#a7f3d0";
      ctx.font = "bold 20px sans-serif";
      const trickLine = wrapText(`Memory Trick: ${summary.mnemonic}`, width - 180)[0] ?? "";
      ctx.fillText(trickLine, 92, 648);

      ctx.fillStyle = "rgba(255,255,255,0.65)";
      ctx.font = "16px sans-serif";
      ctx.fillText("Made with StudyMitra AI — Upload Notes, Master Any Subject in Hindi, English & Hinglish", 76, 702);

      const url = canvas.toDataURL("image/png");
      const a = document.createElement("a");
      a.href = url;
      a.download = `${topicTitle.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-revision-card.png`;
      a.click();
      toast("HD Revision Card saved as PNG image!", "success");
    } catch {
      toast("Could not render image on this device.", "error");
    }
  }

  return (
    <div className="space-y-5 devanagari-safe" data-testid="quick-summary-section">
      {/* Export Action Bar */}
      <div className="no-print flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
        <div className="text-sm font-bold">{t.topicTabs.summary} — {topicTitle}</div>
        <div className="flex flex-wrap items-center gap-2">
          <ListenAudioButton
            text={[
              summary.sixtySecondCard.headline,
              ...summary.sixtySecondCard.bullets,
              `Memory trick: ${summary.mnemonic}`,
            ].join(". ")}
          />
          <Button
            variant="outline"
            size="sm"
            onClick={handleDownloadCardImage}
            data-testid="export-card-image-btn"
          >
            <Download className="h-4 w-4" />
            {t.topicNav.exportImage}
          </Button>
          {pdfExportAllowed ? (
            <Button size="sm" onClick={handleExportPdf} data-testid="export-pdf-btn">
              <FileDown className="h-4 w-4" />
              {t.topicNav.exportPdf}
            </Button>
          ) : (
            <Link href="/pricing">
              <Button size="sm" variant="secondary" data-testid="export-pdf-locked">
                <Crown className="h-4 w-4 text-amber-500" />
                {t.topicNav.exportPdf} ({t.common.proRequired})
              </Button>
            </Link>
          )}
        </div>
      </div>

      {/* 60-Second Revision Card */}
      <Card className="border-0 bg-gradient-to-br from-indigo-700 via-indigo-600 to-sky-600 text-white shadow-lg">
        <CardHeader>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-200">
            <Timer className="h-4 w-4" />
            <span>{t.topicNav.sixtySecCard}</span>
          </div>
          <CardTitle className="text-xl text-white">
            <MathText text={summary.sixtySecondCard.headline} />
          </CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="space-y-2 text-sm text-indigo-50">
            {summary.sixtySecondCard.bullets.map((b, i) => (
              <li key={i} className="flex items-start gap-2">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-white/20 text-xs font-bold">
                  {i + 1}
                </span>
                <span>
                  <MathText text={b} />
                </span>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      {/* 5 to 8 Must-Know Points */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t.topicNav.keyPoints}</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="space-y-2.5 text-sm leading-relaxed text-slate-700 dark:text-slate-200">
            {summary.keyPoints.map((pt, i) => (
              <li key={i} className="flex items-start gap-2.5">
                <Badge variant="default" className="mt-0.5 shrink-0">
                  {i + 1}
                </Badge>
                <span>
                  <MathText text={pt} />
                </span>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      {/* Definitions & Formulas */}
      {summary.definitionsAndFormulas.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{t.topicNav.definitionsFormulas}</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-2">
            {summary.definitionsAndFormulas.map((df, i) => (
              <div
                key={i}
                className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-950/60"
              >
                <div className="text-xs font-extrabold text-indigo-700 dark:text-indigo-400">
                  {df.label}
                </div>
                <div className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                  <MathText text={df.detail} />
                </div>
                {df.formulaLatex && (
                  <div className="mt-2 rounded-lg bg-white px-3 py-2 text-center text-sm shadow-2xs dark:bg-slate-900">
                    <MathText text={`$$${df.formulaLatex}$$`} />
                  </div>
                )}
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Mnemonic */}
      <Card className="border-emerald-200 bg-emerald-50/70 dark:border-emerald-900/60 dark:bg-emerald-950/25">
        <CardContent className="flex items-start gap-3 p-4">
          <Lightbulb className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
          <div>
            <div className="text-xs font-extrabold uppercase tracking-wider text-emerald-800 dark:text-emerald-300">
              {t.topicNav.mnemonic}
            </div>
            <p className="mt-1 text-sm font-medium text-emerald-950 dark:text-emerald-100">
              <MathText text={summary.mnemonic} />
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Most Likely Exam Questions */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Sparkles className="h-4 w-4 text-amber-500" />
            {t.topicNav.likelyQuestions}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <ol className="space-y-2.5 text-sm text-slate-700 dark:text-slate-200">
            {summary.likelyExamQuestions.map((q, i) => (
              <li
                key={i}
                className="rounded-xl border border-slate-200/80 bg-slate-50/60 px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-950/50"
              >
                <span className="mr-2 font-bold text-indigo-600 dark:text-indigo-400">Q{i + 1}.</span>
                <MathText text={q} />
              </li>
            ))}
          </ol>
        </CardContent>
      </Card>
    </div>
  );
}
