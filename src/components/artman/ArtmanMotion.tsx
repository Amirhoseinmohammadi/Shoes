"use client";

import { useEffect, useRef } from "react";

/**
 * Zero-dependency, GPU-composited scroll progress bar (RTL right-to-left fill).
 * Uses native CSS Scroll-Driven Animations when supported and falls back to a
 * single passive requestAnimationFrame listener — zero GSAP/ScrollTrigger cost
 * in the global layout chunk and zero forced reflow.
 */
export function ArtmanScrollProgress() {
  const barRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = barRef.current;
    if (!el || typeof window === "undefined") return;

    const prefersReduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    if (prefersReduced) return;

    const supportsNative =
      typeof CSS !== "undefined" &&
      CSS.supports("(animation-timeline: scroll()) and (animation-range: entry)");

    if (supportsNative) return;

    let rafId = 0;
    const update = () => {
      rafId = 0;
      const doc = document.documentElement;
      const scrollable = Math.max(1, doc.scrollHeight - window.innerHeight);
      const progress = Math.min(1, Math.max(0, window.scrollY / scrollable));
      el.style.transform = `scaleX(${progress.toFixed(4)})`;
    };

    const onScroll = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(update);
      }
    };

    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  return (
    <div
      className="pointer-events-none absolute right-0 bottom-0 left-0 h-[2.5px] overflow-hidden bg-transparent"
      aria-hidden="true"
    >
      <div
        ref={barRef}
        className="artman-scroll-progress h-full w-full origin-right"
      />
    </div>
  );
}
