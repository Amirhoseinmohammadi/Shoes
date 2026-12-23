"use client";

import { useCallback, useEffect, useRef } from "react";
import {
  canHoverFine,
  loadGsapCore,
  prefersReducedMotion,
} from "@/lib/gsap-motion";

interface ArtmanMagneticProps {
  children: React.ReactNode;
  className?: string;
  strength?: number;
}

/**
 * Lightweight magnetic wrapper powered by lazy-loaded GSAP `quickTo()`.
 * Zero initial bundle impact, touch-safe, and respects `prefers-reduced-motion`.
 */
export default function ArtmanMagnetic({
  children,
  className = "",
  strength = 0.22,
}: ArtmanMagneticProps) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const quickRef = useRef<{
    x: (v: number) => void;
    y: (v: number) => void;
  } | null>(null);
  const loadingRef = useRef(false);

  const ensureQuickTo = useCallback(async () => {
    const el = wrapRef.current;
    if (!el || quickRef.current || loadingRef.current) return;
    if (prefersReducedMotion() || !canHoverFine()) return;

    loadingRef.current = true;
    try {
      const gsap = await loadGsapCore();
      if (!wrapRef.current) return;
      quickRef.current = {
        x: gsap.quickTo(wrapRef.current, "x", {
          duration: 0.45,
          ease: "power3.out",
        }),
        y: gsap.quickTo(wrapRef.current, "y", {
          duration: 0.45,
          ease: "power3.out",
        }),
      };
    } finally {
      loadingRef.current = false;
    }
  }, []);

  const handlePointerEnter = useCallback(() => {
    void ensureQuickTo();
  }, [ensureQuickTo]);

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (e.pointerType !== "mouse" || !quickRef.current || !wrapRef.current) {
        return;
      }
      const rect = wrapRef.current.getBoundingClientRect();
      const dx = e.clientX - (rect.left + rect.width / 2);
      const dy = e.clientY - (rect.top + rect.height / 2);
      quickRef.current.x(dx * strength);
      quickRef.current.y(dy * strength);
    },
    [strength],
  );

  const handlePointerLeave = useCallback(() => {
    if (!quickRef.current) return;
    quickRef.current.x(0);
    quickRef.current.y(0);
  }, []);

  useEffect(() => {
    return () => {
      quickRef.current = null;
    };
  }, []);

  return (
    <div
      ref={wrapRef}
      onPointerEnter={handlePointerEnter}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className={`inline-flex ${className}`}
    >
      {children}
    </div>
  );
}
