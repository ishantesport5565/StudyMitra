import React, { useId } from "react";

export function ProgressRing({
  percentage,
  size = 64,
  stroke = 6,
  color,
}: {
  percentage: number;
  size?: number;
  stroke?: number;
  color?: string;
}) {
  const gradId = useId();
  const safe = Math.max(0, Math.min(100, percentage));
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (safe / 100) * circumference;

  return (
    <div
      className="relative inline-flex items-center justify-center drop-shadow-[0_0_10px_rgba(56,189,248,0.28)]"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90" role="img" aria-label={`${safe}% progress`}>
        <defs>
          <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={color || "#2563eb"} />
            <stop offset="55%" stopColor="#0ea5e9" />
            <stop offset="100%" stopColor="#34d399" />
          </linearGradient>
        </defs>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={stroke}
          className="text-sky-100 dark:text-slate-800"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={`url(#${gradId})`}
          strokeWidth={stroke}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          className="transition-all duration-500"
        />
      </svg>
      <span className="absolute text-xs font-extrabold text-slate-900 dark:text-white">{safe}%</span>
    </div>
  );
}
