"use client";

import React, { useEffect, useId, useMemo, useState } from "react";
import { GitBranch } from "lucide-react";
import { useApp } from "@/components/providers/AppProviders";
import { MathText } from "@/components/common/MathText";

export interface DiagramStepItem {
  label: string;
  detail: string;
}

interface MermaidDiagramProps {
  title: string;
  caption?: string;
  mermaidCode?: string;
  svgSteps?: DiagramStepItem[];
}

function sanitizeLabel(raw: string): string {
  return raw
    .replace(/["`<>[\]{}]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 48);
}

function buildFallbackMermaidFromSteps(steps: DiagramStepItem[]): string {
  const safe = steps
    .map((s) => sanitizeLabel(s.label))
    .filter(Boolean)
    .slice(0, 6);
  if (safe.length === 0) return "";
  const lines = ["flowchart LR"];
  safe.forEach((step, idx) => {
    const id = `S${idx}`;
    lines.push(`  ${id}["${step}"]`);
    if (idx > 0) {
      lines.push(`  S${idx - 1} --> ${id}`);
    }
  });
  return lines.join("\n");
}

export function MermaidDiagram({ title, caption, mermaidCode, svgSteps = [] }: MermaidDiagramProps) {
  const { theme } = useApp();
  const rawId = useId();
  const renderId = useMemo(() => `mmd_${rawId.replace(/[^a-zA-Z0-9_]/g, "")}`, [rawId]);
  const [svgMarkup, setSvgMarkup] = useState<string>("");
  const [failed, setFailed] = useState(false);

  const effectiveCode = useMemo(() => {
    const trimmed = (mermaidCode || "").trim();
    if (trimmed.length >= 12) return trimmed;
    return buildFallbackMermaidFromSteps(svgSteps);
  }, [mermaidCode, svgSteps]);

  useEffect(() => {
    let cancelled = false;
    if (!effectiveCode) {
      setFailed(true);
      return;
    }

    async function renderDiagram() {
      try {
        setFailed(false);
        const mermaid = (await import("mermaid")).default;
        mermaid.initialize({
          startOnLoad: false,
          securityLevel: "strict",
          theme: theme === "dark" ? "dark" : "default",
          flowchart: { curve: "basis" },
        });
        const uniqueId = `${renderId}_${Date.now()}`;
        const { svg } = await mermaid.render(uniqueId, effectiveCode);
        if (!cancelled) {
          setSvgMarkup(svg);
        }
      } catch {
        // Retry with safe synthesized flowchart from svgSteps if raw AI mermaid syntax had a typo
        const backup = buildFallbackMermaidFromSteps(svgSteps);
        if (backup && backup !== effectiveCode) {
          try {
            const mermaid = (await import("mermaid")).default;
            const { svg } = await mermaid.render(`${renderId}_fb_${Date.now()}`, backup);
            if (!cancelled) {
              setSvgMarkup(svg);
              setFailed(false);
              return;
            }
          } catch {
            // Fall back to step cards below
          }
        }
        if (!cancelled) {
          setFailed(true);
          setSvgMarkup("");
        }
      }
    }

    void renderDiagram();
    return () => {
      cancelled = true;
    };
  }, [effectiveCode, renderId, svgSteps, theme]);

  return (
    <div
      data-testid="mermaid-diagram-card"
      className="rounded-xl border border-sky-200/80 bg-slate-50/70 p-4 dark:border-sky-900/60 dark:bg-slate-950/60"
    >
      <div className="mb-1 flex items-center gap-2 text-sm font-bold text-slate-800 dark:text-slate-100">
        <GitBranch className="h-4 w-4 text-indigo-500" />
        <span>{title}</span>
      </div>
      {caption && (
        <p className="mb-3 text-xs text-slate-500 dark:text-slate-400">{caption}</p>
      )}

      {svgMarkup && !failed && (
        <div
          data-testid="mermaid-rendered-svg"
          className="mb-3 flex justify-center overflow-x-auto rounded-xl border border-slate-200 bg-white p-3 shadow-xs dark:border-slate-800 dark:bg-slate-900 [&_svg]:max-h-72 [&_svg]:w-auto"
          dangerouslySetInnerHTML={{ __html: svgMarkup }}
        />
      )}

      {svgSteps.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-3">
          {svgSteps.map((step, sIdx) => (
            <div
              key={sIdx}
              className="rounded-xl border border-sky-200 bg-sky-50/60 p-3 dark:border-sky-900 dark:bg-sky-950/30"
            >
              <div className="text-xs font-extrabold text-sky-800 dark:text-sky-300">
                {step.label}
              </div>
              <div className="mt-1 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                <MathText text={step.detail} />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
