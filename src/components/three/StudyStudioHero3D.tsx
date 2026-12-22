"use client";

import React, { Component, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { Rotate3D, Pause, Play, Sparkles, BookOpen, Trophy, Cpu } from "lucide-react";
import { useApp } from "@/components/providers/AppProviders";

const DynamicScene3D = dynamic(() => import("./StudyStudioScene3D"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center">
      <div className="h-24 w-24 animate-pulse rounded-full bg-gradient-to-tr from-sky-400/30 to-emerald-400/30 blur-md" />
    </div>
  ),
});

class WebGLErrorBoundary extends Component<
  { fallback: React.ReactNode; children: React.ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    return this.state.hasError ? this.props.fallback : this.props.children;
  }
}

function canUseWebGL(): boolean {
  if (typeof window === "undefined") return false;
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return false;
  try {
    const canvas = document.createElement("canvas");
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext("webgl2") || canvas.getContext("webgl"))
    );
  } catch {
    return false;
  }
}

function Fallback3DVisual() {
  return (
    <div className="relative flex h-full w-full items-center justify-center overflow-hidden p-6">
      <div className="animate-float-slow relative flex flex-col items-center">
        <div className="flex h-24 w-24 rotate-12 items-center justify-center rounded-3xl border border-sky-300/60 bg-gradient-to-br from-sky-400/40 via-cyan-300/30 to-emerald-400/40 shadow-[0_18px_40px_-10px_rgba(14,165,233,0.5)] backdrop-blur-md">
          <Sparkles className="h-10 w-10 text-sky-600 dark:text-sky-300" />
        </div>
        <div className="-mt-3 flex h-16 w-48 items-center justify-between rounded-2xl border border-sky-200/80 bg-white/85 px-4 shadow-xl backdrop-blur-md dark:border-sky-500/30 dark:bg-slate-900/85">
          <BookOpen className="h-6 w-6 text-blue-600 dark:text-sky-400" />
          <div className="h-2 w-20 rounded-full bg-gradient-to-r from-blue-600 via-sky-400 to-emerald-400" />
          <Trophy className="h-5 w-5 text-amber-500" />
        </div>
      </div>
    </div>
  );
}

export function StudyStudioHero3D() {
  const { theme } = useApp();
  const [webglSupported, setWebglSupported] = useState(false);
  const [autoRotate, setAutoRotate] = useState(true);

  useEffect(() => {
    if (!canUseWebGL()) return;
    // Defer heavy Three.js WebGL initialization until browser is idle after first paint
    const w = window as unknown as {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (typeof w.requestIdleCallback === "function") {
      const id = w.requestIdleCallback(() => setWebglSupported(true), { timeout: 600 });
      return () => w.cancelIdleCallback?.(id);
    }
    const timer = window.setTimeout(() => setWebglSupported(true), 250);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <div className="relative overflow-hidden rounded-3xl border border-sky-200/80 bg-gradient-to-br from-white/85 via-sky-50/75 to-emerald-50/60 shadow-[0_20px_50px_-20px_rgba(14,165,233,0.28)] backdrop-blur-xl dark:border-sky-500/25 dark:from-slate-900/80 dark:via-slate-900/70 dark:to-sky-950/50 dark:shadow-[0_20px_60px_-20px_rgba(56,189,248,0.28)]">
      {/* Subtle 3D Studio Radial Halo */}
      <div
        aria-hidden
        className="pointer-events-none absolute -top-24 left-1/2 h-64 w-64 -translate-x-1/2 rounded-full bg-sky-400/25 blur-3xl dark:bg-sky-500/20"
      />

      <div className="relative h-[250px] w-full sm:h-[290px]">
        {webglSupported ? (
          <WebGLErrorBoundary fallback={<Fallback3DVisual />}>
            <DynamicScene3D isDark={theme === "dark"} autoRotate={autoRotate} />
          </WebGLErrorBoundary>
        ) : (
          <Fallback3DVisual />
        )}

        {/* Top-left floating studio pill */}
        <div className="pointer-events-none absolute top-3 left-3 flex items-center gap-1.5 rounded-full border border-sky-200/80 bg-white/80 px-2.5 py-1 text-[11px] font-bold text-sky-700 backdrop-blur-md dark:border-sky-400/25 dark:bg-slate-950/70 dark:text-sky-300">
          <Cpu className="h-3.5 w-3.5" />
          <span>Interactive 3D Studio</span>
        </div>
      </div>

      {/* Bottom Interactive Controls Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-sky-200/60 bg-white/70 px-4 py-2.5 text-xs backdrop-blur-md dark:border-sky-500/20 dark:bg-slate-950/65">
        <span className="flex items-center gap-1.5 font-semibold text-slate-600 dark:text-slate-300">
          <Rotate3D className="h-4 w-4 text-sky-600 dark:text-sky-400" />
          Drag to spin 3D notes & prism
        </span>
        <button
          type="button"
          onClick={() => setAutoRotate((r) => !r)}
          className="inline-flex items-center gap-1.5 rounded-full border border-sky-200 bg-white px-3 py-1 text-[11px] font-bold text-sky-700 shadow-xs transition hover:bg-sky-50 dark:border-sky-500/30 dark:bg-slate-900 dark:text-sky-300 dark:hover:bg-slate-800 cursor-pointer"
        >
          {autoRotate ? (
            <>
              <Pause className="h-3 w-3" /> Pause 360°
            </>
          ) : (
            <>
              <Play className="h-3 w-3" /> Rotate 360°
            </>
          )}
        </button>
      </div>
    </div>
  );
}
