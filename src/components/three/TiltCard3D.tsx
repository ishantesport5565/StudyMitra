"use client";

import React, { useRef, useState } from "react";
import { cn } from "@/lib/utils";

interface TiltCard3DProps {
  children: React.ReactNode;
  className?: string;
  intensity?: number;
}

/**
 * Lightweight CSS perspective 3D hover tilt card with a soft gradient sheen.
 * Falls back to zero transform on touch / reduced-motion devices for smooth scrolling.
 */
export function TiltCard3D({ children, className, intensity = 7 }: TiltCard3DProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, glowX: 50, glowY: 50, active: false });

  function handleMove(e: React.PointerEvent<HTMLDivElement>) {
    if (e.pointerType !== "mouse" || !ref.current) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const rect = ref.current.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    setTilt({
      rx: (0.5 - py) * intensity,
      ry: (px - 0.5) * intensity,
      glowX: Math.round(px * 100),
      glowY: Math.round(py * 100),
      active: true,
    });
  }

  function handleLeave() {
    setTilt({ rx: 0, ry: 0, glowX: 50, glowY: 50, active: false });
  }

  return (
    <div style={{ perspective: "1000px" }} className="min-w-0">
      <div
        ref={ref}
        onPointerMove={handleMove}
        onPointerLeave={handleLeave}
        style={{
          transform: `rotateX(${tilt.rx.toFixed(2)}deg) rotateY(${tilt.ry.toFixed(2)}deg)`,
          transformStyle: "preserve-3d",
        }}
        className={cn(
          "relative transition-transform duration-200 ease-out will-change-transform",
          className
        )}
      >
        {tilt.active && (
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 z-10 rounded-2xl opacity-60 transition-opacity"
            style={{
              background: `radial-gradient(240px circle at ${tilt.glowX}% ${tilt.glowY}%, rgba(56,189,248,0.16), transparent 70%)`,
            }}
          />
        )}
        {children}
      </div>
    </div>
  );
}
