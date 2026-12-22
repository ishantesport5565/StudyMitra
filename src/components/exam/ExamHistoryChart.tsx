"use client";

import React, { useId } from "react";
import type { ExamAttempt } from "@/lib/types";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { TrendingUp } from "lucide-react";

export function ExamHistoryChart({ attempts }: { attempts: ExamAttempt[] }) {
  const gradStrokeId = useId();
  const gradFillId = useId();

  if (attempts.length === 0) return null;

  const chronological = [...attempts].reverse().slice(-8);
  const w = 520;
  const h = 155;
  const padX = 30;
  const padY = 22;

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

  const areaD =
    points.length > 1
      ? `${pathD} L ${points[points.length - 1].x.toFixed(1)} ${(h - padY).toFixed(1)} L ${points[0].x.toFixed(1)} ${(h - padY).toFixed(1)} Z`
      : "";

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-base">
          <TrendingUp className="h-4 w-4 text-sky-600 dark:text-sky-400" />
          Exam Score Trend (%)
        </CardTitle>
      </CardHeader>
      <CardContent>
        <svg viewBox={`0 0 ${w} ${h}`} className="w-full overflow-visible" role="img" aria-label="Exam score trend chart">
          <defs>
            <linearGradient id={gradStrokeId} x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#2563eb" />
              <stop offset="50%" stopColor="#38bdf8" />
              <stop offset="100%" stopColor="#34d399" />
            </linearGradient>
            <linearGradient id={gradFillId} x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.32" />
              <stop offset="100%" stopColor="#34d399" stopOpacity="0.02" />
            </linearGradient>
          </defs>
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
          {areaD && <path d={areaD} fill={`url(#${gradFillId})`} />}
          {points.length > 1 && (
            <path d={pathD} fill="none" stroke={`url(#${gradStrokeId})`} strokeWidth="3.5" strokeLinecap="round" />
          )}
          {points.map((pt, i) => (
            <g key={i}>
              <circle cx={pt.x} cy={pt.y} r="5.5" fill="#0ea5e9" stroke="#ffffff" strokeWidth="2" />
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
