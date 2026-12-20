"use client";

import React, { useState } from "react";
import { AlertCircle, Flag, RefreshCw, Sparkles, WifiOff } from "lucide-react";
import type { TopicContent } from "@/lib/types";
import { useApp } from "@/components/providers/AppProviders";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MathText } from "@/components/common/MathText";
import { MermaidDiagram } from "@/components/common/MermaidDiagram";
import { ListenAudioButton } from "./ListenAudioButton";
import { KeyTermStrip } from "./KeyTermHighlight";
import { QuickSummaryView } from "./QuickSummaryView";

interface LearnViewProps {
  topicTitle: string;
  content: TopicContent;
  pdfExportAllowed: boolean;
  regenerating: boolean;
  offlineMode?: boolean;
  onRegenerate: () => void;
}

export function LearnView({
  topicTitle,
  content,
  pdfExportAllowed,
  regenerating,
  offlineMode = false,
  onRegenerate,
}: LearnViewProps) {
  const { t, toast } = useApp();
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState("");
  const [submittingReport, setSubmittingReport] = useState(false);

  async function handleSubmitReport(e: React.FormEvent) {
    e.preventDefault();
    if (!reportReason.trim()) return;
    setSubmittingReport(true);
    try {
      const res = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          itemType: "topic_content",
          itemId: content.id,
          reason: reportReason.trim(),
        }),
      });
      if (res.ok) {
        toast("Thank you! Your feedback has been sent for review.", "success");
        setReportReason("");
        setReportOpen(false);
      }
    } finally {
      setSubmittingReport(false);
    }
  }

  return (
    <div className="space-y-6 devanagari-safe" data-testid="topic-learn-view">
      {/* Top Toolbar */}
      <div className="no-print flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="outline">v{content.version}</Badge>
          {offlineMode ? (
            <Badge variant="warning">
              <WifiOff className="h-3 w-3" /> Offline Cache
            </Badge>
          ) : (
            <Badge variant="success">{t.common.offlineReady}</Badge>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <ListenAudioButton
            text={[
              topicTitle,
              content.whyItMatters,
              ...content.sections.map((s) => `${s.heading}. ${s.explanation}`),
            ].join(". ")}
          />
          <Button
            variant="outline"
            size="sm"
            onClick={() => setReportOpen((v) => !v)}
          >
            <Flag className="h-3.5 w-3.5" />
            {t.topicNav.reportIssue}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={onRegenerate}
            disabled={regenerating}
            data-testid="regenerate-topic-btn"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${regenerating ? "animate-spin" : ""}`} />
            {regenerating ? t.topicNav.regenerating : t.topicNav.regenerate}
          </Button>
        </div>
      </div>

      {reportOpen && (
        <Card className="border-amber-200 bg-amber-50/50 p-4 dark:border-amber-900 dark:bg-amber-950/20">
          <form onSubmit={handleSubmitReport} className="flex flex-col gap-2 sm:flex-row">
            <Input
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              placeholder="Tell us what looks wrong or unclear..."
              required
            />
            <Button type="submit" size="sm" disabled={submittingReport}>
              {t.common.submit}
            </Button>
          </form>
        </Card>
      )}

      {content.groundingNotice && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-amber-300 bg-amber-50/80 p-3.5 text-xs font-medium text-amber-900 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-200">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{content.groundingNotice}</span>
        </div>
      )}

      {/* Why does this matter? */}
      <Card className="border-indigo-200/80 bg-gradient-to-br from-indigo-50/70 to-sky-50/50 dark:border-indigo-900/60 dark:from-indigo-950/40 dark:to-slate-900">
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-base text-indigo-800 dark:text-indigo-300">
            <Sparkles className="h-4 w-4" />
            {t.topicNav.whyItMatters}
          </CardTitle>
        </CardHeader>
        <CardContent className="text-sm leading-relaxed text-slate-700 dark:text-slate-200">
          <MathText text={content.whyItMatters} />
        </CardContent>
      </Card>

      {/* Interactive Key Terms Strip (Tap to Define) */}
      <KeyTermStrip terms={content.keyTerms} hintLabel={t.topicNav.keyTermsHint} />

      {/* Structured Concept Sections */}
      <div className="space-y-4">
        {content.sections.map((sec, idx) => (
          <Card key={idx}>
            <CardHeader className="pb-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle className="text-lg">{sec.heading}</CardTitle>
                <div className="flex flex-wrap items-center gap-1.5">
                  {sec.isExtraHelp && (
                    <Badge variant="warning">{t.topicNav.extraHelp}</Badge>
                  )}
                  {sec.sourcePages.length > 0 && (
                    <Badge variant="secondary">
                      {t.topicNav.fromPage} {sec.sourcePages.join(", ")}
                    </Badge>
                  )}
                </div>
              </div>
            </CardHeader>

            <CardContent className="space-y-4 text-sm leading-relaxed text-slate-700 dark:text-slate-200">
              <p>
                <MathText text={sec.explanation} />
              </p>

              {sec.analogy && (
                <div className="rounded-xl border border-amber-200/80 bg-amber-50/60 p-3.5 dark:border-amber-900/50 dark:bg-amber-950/25">
                  <div className="mb-1 text-xs font-extrabold uppercase tracking-wide text-amber-700 dark:text-amber-300">
                    {t.topicNav.analogy}
                  </div>
                  <p className="text-slate-800 dark:text-slate-200">
                    <MathText text={sec.analogy} />
                  </p>
                </div>
              )}

              {sec.formulaLatex && (
                <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-center text-base dark:border-slate-800 dark:bg-slate-950">
                  <MathText text={`$$${sec.formulaLatex}$$`} />
                </div>
              )}

              {sec.steps && sec.steps.length > 0 && (
                <div className="space-y-2">
                  <div className="text-xs font-extrabold uppercase tracking-wide text-slate-500">
                    {t.topicNav.stepByStep}
                  </div>
                  <ol className="space-y-1.5">
                    {sec.steps.map((st, sIdx) => (
                      <li key={sIdx} className="flex items-start gap-2.5">
                        <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-xs font-bold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                          {sIdx + 1}
                        </span>
                        <span>
                          <MathText text={st} />
                        </span>
                      </li>
                    ))}
                  </ol>
                </div>
              )}

              {sec.table && sec.table.headers.length > 0 && (
                <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
                  <table className="w-full text-left text-xs sm:text-sm">
                    <thead className="bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-100">
                      <tr>
                        {sec.table.headers.map((h, hi) => (
                          <th key={hi} className="px-3.5 py-2.5 font-bold">
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                      {sec.table.rows.map((row, ri) => (
                        <tr key={ri}>
                          {row.map((cell, ci) => (
                            <td key={ci} className="px-3.5 py-2.5">
                              <MathText text={cell} />
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Visual Diagrams (Mermaid vector flowcharts + step cards) */}
      {content.diagrams.length > 0 && (
        <div className="space-y-4">
          {content.diagrams.map((diag, dIdx) => (
            <MermaidDiagram
              key={dIdx}
              title={diag.title}
              caption={diag.caption}
              mermaidCode={diag.mermaidCode}
              svgSteps={diag.svgSteps}
            />
          ))}
        </div>
      )}

      {/* Quick Summary automatically appears at the end of Learn */}
      <div className="border-t-2 border-dashed border-slate-200 pt-6 dark:border-slate-800">
        <QuickSummaryView
          topicTitle={topicTitle}
          summary={content.summary}
          pdfExportAllowed={pdfExportAllowed}
        />
      </div>
    </div>
  );
}
