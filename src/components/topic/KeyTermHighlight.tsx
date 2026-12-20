"use client";

import React, { useState } from "react";
import type { KeyTerm } from "@/lib/types";
import { MathText } from "@/components/common/MathText";
import { BookMarked, X } from "lucide-react";

export function KeyTermStrip({
  terms,
  hintLabel,
}: {
  terms: KeyTerm[];
  hintLabel: string;
}) {
  const [selected, setSelected] = useState<KeyTerm | null>(null);

  if (terms.length === 0) return null;

  return (
    <div className="space-y-2 rounded-2xl border border-indigo-200/80 bg-indigo-50/50 p-4 dark:border-indigo-900/60 dark:bg-indigo-950/25">
      <div className="flex items-center gap-2 text-xs font-bold text-indigo-800 dark:text-indigo-300">
        <BookMarked className="h-4 w-4" />
        <span>{hintLabel}</span>
      </div>

      <div className="flex flex-wrap gap-2">
        {terms.map((kt) => {
          const isOpen = selected?.term === kt.term;
          return (
            <button
              key={kt.term}
              type="button"
              onClick={() => setSelected(isOpen ? null : kt)}
              className={`min-h-[36px] rounded-xl border px-3 py-1.5 text-xs font-bold transition-all cursor-pointer ${
                isOpen
                  ? "border-indigo-600 bg-indigo-600 text-white shadow-xs"
                  : "border-indigo-200 bg-white text-indigo-700 hover:bg-indigo-100 dark:border-indigo-800 dark:bg-slate-900 dark:text-indigo-300 dark:hover:bg-indigo-950"
              }`}
            >
              {kt.term}
            </button>
          );
        })}
      </div>

      {selected && (
        <div
          role="region"
          aria-label={`Definition of ${selected.term}`}
          className="mt-2 flex items-start justify-between gap-3 rounded-xl border border-indigo-300 bg-white p-3 text-sm shadow-xs dark:border-indigo-800 dark:bg-slate-900"
        >
          <div>
            <div className="text-xs font-extrabold text-indigo-600 dark:text-indigo-400">
              {selected.term}
            </div>
            <div className="mt-1 text-slate-700 dark:text-slate-200">
              <MathText text={selected.definition} />
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSelected(null)}
            aria-label="Close term definition"
            className="rounded p-1 text-slate-400 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
}
