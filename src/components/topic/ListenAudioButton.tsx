"use client";

import React, { useEffect, useState } from "react";
import { Volume2, Square } from "lucide-react";
import { useApp } from "@/components/providers/AppProviders";

interface ListenAudioButtonProps {
  text: string;
  label?: string;
}

function cleanTextForSpeech(raw: string): string {
  return raw
    .replace(/\$\$([\s\S]*?)\$\$/g, " $1 ")
    .replace(/\$([^$]+)\$/g, " $1 ")
    .replace(/\\frac\{([^}]+)\}\{([^}]+)\}/g, "$1 divided by $2")
    .replace(/\\times/g, " times ")
    .replace(/\\rightarrow|\\to/g, " gives ")
    .replace(/\\[a-zA-Z]+/g, " ")
    .replace(/[#*_`~]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function ListenAudioButton({ text, label }: ListenAudioButtonProps) {
  const { language, toast } = useApp();
  const [speaking, setSpeaking] = useState(false);
  const [rate, setRate] = useState<number>(1);

  useEffect(() => {
    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  function stopSpeaking() {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setSpeaking(false);
  }

  function handleToggle() {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      toast("Audio reading is not supported in this browser.", "error");
      return;
    }

    if (speaking) {
      stopSpeaking();
      return;
    }

    const cleaned = cleanTextForSpeech(text);
    if (!cleaned) return;

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(cleaned);
    utterance.rate = rate;

    const targetPrefix = language === "hi" || language === "hinglish" ? "hi" : "en";
    utterance.lang = targetPrefix === "hi" ? "hi-IN" : "en-IN";

    const voices = window.speechSynthesis.getVoices();
    const preferred =
      voices.find((v) => v.lang.toLowerCase().startsWith(`${targetPrefix}-in`)) ||
      voices.find((v) => v.lang.toLowerCase().startsWith(targetPrefix));
    if (preferred) utterance.voice = preferred;

    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);

    setSpeaking(true);
    window.speechSynthesis.speak(utterance);
  }

  function cycleSpeed() {
    const next = rate === 1 ? 1.25 : rate === 1.25 ? 0.9 : 1;
    setRate(next);
    if (speaking) {
      stopSpeaking();
    }
  }

  const buttonLabel =
    label ||
    (speaking
      ? language === "hi"
        ? "रोकें"
        : language === "hinglish"
          ? "Stop Karein"
          : "Stop Audio"
      : language === "hi"
        ? "सुनें (Audio)"
        : language === "hinglish"
          ? "Suno (Audio)"
          : "Listen");

  return (
    <div className="inline-flex items-center gap-1">
      <button
        type="button"
        data-testid="listen-audio-btn"
        onClick={handleToggle}
        className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
          speaking
            ? "border-emerald-500 bg-emerald-50 text-emerald-700 dark:border-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300"
            : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
        }`}
      >
        {speaking ? <Square className="h-3.5 w-3.5 fill-current" /> : <Volume2 className="h-3.5 w-3.5 text-indigo-500" />}
        <span>{buttonLabel}</span>
      </button>
      <button
        type="button"
        onClick={cycleSpeed}
        title="Playback speed"
        className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-[11px] font-bold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
      >
        {rate}x
      </button>
    </div>
  );
}
