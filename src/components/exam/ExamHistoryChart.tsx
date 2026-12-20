"use client";

import React from "react";
import type { ExamAttempt } from "@/lib/types";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { TrendingUp } from "lucide-react";

export function ExamHistoryChart({ attempts }: { attempts: ExamAttempt[] }) {
  if (attempts.length === 0) return null;

  const chronological = [...attempts].reverse().slice(-8);
  const w = 520;
  const h = 150;
  const padX = 28;
  const padY = 20;

  const points = chronological.map((att, idx) => {
    const pct = att.totalMarks > 0 ? Math.round((att.totalScore / att.totalMarks) * 100) : 0;
    const x =
      chronological.length === 1
        ? w / 2
        : padX + (idx / (chronological.length - 1)) * (w - padX * 2);
    const y = h - padY - (pct / 100) * (h - padY * 2);
    return { x, y, pct, label: `${att.totalScore}/${att.totalMarks}` };
  });

  const pathD = points
    .map((pt, i) => `${i === 0 ? "M" : "L"} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
    .join(" ");

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-base">
          <TrendingUp className="h-4 w-4 text-indigo-600" />
          Exam Score Trend (%)
        </CardTitle>
      </CardHeader>
      <CardContent>
        <svg viewBox={`0 0 ${w} ${h}`} className="w-full overflow-visible" role="img" aria-label="Exam score trend chart">
          {[0, 50, 100].map((tick) => {
            const ty = h - padY - (tick / 100) * (h - padY * 2);
            return (
              <g key={tick}>
                <line x1={padX} y1={ty} x2={w - padX} y2={ty} stroke="currentColor" strokeOpacity="0.1" />
                <text x={4} y={ty + 4} fontSize="10" fill="currentColor" opacity="0.55">
                  {tick}%
                </text>
              </g>
            );
          })}
          {points.length > 1 && (
            <path d={pathD} fill="none" stroke="#4f46e5" strokeWidth="3" strokeLinecap="round" />
          )}
          {points.map((pt, i) => (
            <g key={i}>
              <circle cx={pt.x} cy={pt.y} r="5" fill="#4f46e5" stroke="#ffffff" strokeWidth="2" />
              <text x={pt.x} y={pt.y - 10} fontSize="10" textAnchor="middle" fill="currentColor" fontWeight="700">
                {pt.pct}%
              </text>
            </g>
          ))}
        </svg>
      </CardContent>
    </Card>
  );
}
