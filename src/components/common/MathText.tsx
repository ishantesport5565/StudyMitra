"use client";

import React, { useMemo } from "react";
import katex from "katex";

/**
 * Safely renders text containing $...$ (inline LaTeX) or $$...$$ (display LaTeX)
 * without using raw HTML injection for non-math text.
 */
export function MathText({ text, className }: { text: string; className?: string }) {
  const segments = useMemo(() => {
    const tokens: Array<{ type: "text" | "inline" | "display"; content: string }> = [];
    const regex = /\$\$([\s\S]+?)\$\$|\$([^$\n]+?)\$/g;
    let lastIndex = 0;
    let match: RegExpExecArray | null;

    while ((match = regex.exec(text)) !== null) {
      if (match.index > lastIndex) {
        tokens.push({ type: "text", content: text.slice(lastIndex, match.index) });
      }
      if (match[1] !== undefined) {
        tokens.push({ type: "display", content: match[1] });
      } else if (match[2] !== undefined) {
        tokens.push({ type: "inline", content: match[2] });
      }
      lastIndex = regex.lastIndex;
    }

    if (lastIndex < text.length) {
      tokens.push({ type: "text", content: text.slice(lastIndex) });
    }
    return tokens;
  }, [text]);

  return (
    <span className={className}>
      {segments.map((seg, i) => {
        if (seg.type === "text") {
          return <React.Fragment key={i}>{seg.content}</React.Fragment>;
        }
        try {
          const html = katex.renderToString(seg.content.trim(), {
            displayMode: seg.type === "display",
            throwOnError: false,
            strict: false,
            output: "htmlAndMathml",
          });
          return (
            <span
              key={i}
              className={seg.type === "display" ? "my-2 block overflow-x-auto py-1" : "inline-block align-middle"}
              dangerouslySetInnerHTML={{ __html: html }}
            />
          );
        } catch {
          return <code key={i}>{seg.content}</code>;
        }
      })}
    </span>
  );
}
