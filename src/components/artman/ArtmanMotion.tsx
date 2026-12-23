"use client";

import React, { useCallback, useEffect, useRef } from "react";
import {
  AnimatePresence,
  motion,
  useReducedMotion,
  type Transition,
} from "framer-motion";

/**
 * Shared studio motion tokens tuned for ARTMan Shoes (150–450ms GPU-composited).
 */
export const ARTMAN_EASE = [0.22, 1, 0.36, 1] as const;

export const ARTMAN_SPRING: Transition = {
  type: "spring",
  stiffness: 380,
  damping: 32,
  mass: 0.85,
};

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

/* =====================================================================
 * ShoeStageReveal — studio sneaker entrance, breathing shadow & tint
 * ===================================================================== */

export interface ShoeStageRevealProps {
  children: React.ReactNode;
  transitionKey?: string | number;
  accentColor?: string;
  className?: string;
  showShadow?: boolean;
  tiltDeg?: number;
}

export function ShoeStageReveal({
  children,
  transitionKey = "default",
  accentColor = "#C9AF0F",
  className = "",
  showShadow = true,
  tiltDeg = -2.2,
}: ShoeStageRevealProps) {
  const prefersReduced = useReducedMotion();

  return (
    <div className={`relative overflow-hidden ${className}`}>
      {/* Subtle ambient background tint transition keyed by transitionKey */}
      <AnimatePresence mode="sync" initial={false}>
        <motion.div
          key={`tint-${transitionKey}`}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background: `radial-gradient(68% 62% at 50% 48%, ${accentColor}22 0%, ${accentColor}0A 48%, transparent 78%)`,
          }}
          initial={prefersReduced ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={prefersReduced ? undefined : { opacity: 0 }}
          transition={
            prefersReduced
              ? { duration: 0 }
              : { duration: 0.36, ease: ARTMAN_EASE }
          }
        />
      </AnimatePresence>

      {/* Elevated sneaker stage */}
      <div className="relative z-[1] flex flex-col items-center justify-center">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={`shoe-${transitionKey}`}
            className="w-full"
            initial={
              prefersReduced
                ? false
                : { opacity: 0, y: 14, rotate: tiltDeg, scale: 0.965 }
            }
            animate={
              prefersReduced
                ? { opacity: 1, y: 0, rotate: 0, scale: 1 }
                : { opacity: 1, y: 0, rotate: 0, scale: 1 }
            }
            exit={
              prefersReduced
                ? undefined
                : { opacity: 0, y: -8, rotate: tiltDeg * -0.5, scale: 0.975 }
            }
            transition={
              prefersReduced
                ? { duration: 0 }
                : { duration: 0.38, ease: ARTMAN_EASE }
            }
          >
            {children}
          </motion.div>
        </AnimatePresence>

        {/* Breathing contact shadow beneath sneaker */}
        {showShadow && (
          <motion.div
            aria-hidden="true"
            className="pointer-events-none -mt-3 h-4 w-[62%] max-w-[280px] rounded-[999px] bg-[radial-gradient(ellipse_at_center,rgba(17,15,19,0.22)_0%,rgba(17,15,19,0.08)_46%,transparent_76%)]"
            animate={
              prefersReduced
                ? { scaleX: 1, opacity: 0.45 }
                : {
                    scaleX: [1, 0.88, 1],
                    opacity: [0.46, 0.28, 0.46],
                  }
            }
            transition={
              prefersReduced
                ? { duration: 0 }
                : {
                    duration: 4.8,
                    repeat: Infinity,
                    ease: "easeInOut",
                  }
            }
          />
        )}
      </div>
    </div>
  );
}

/* =====================================================================
 * ColorCrossfade — smooth 220–300ms color variant swap
 * ===================================================================== */

export interface ColorCrossfadeProps {
  colorKey: string | number;
  children: React.ReactNode;
  className?: string;
  duration?: number;
}

export function ColorCrossfade({
  colorKey,
  children,
  className = "",
  duration = 0.25,
}: ColorCrossfadeProps) {
  const prefersReduced = useReducedMotion();
  const safeDuration = Math.min(0.3, Math.max(0.22, duration));

  return (
    <div className={`relative w-full ${className}`}>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={colorKey}
          initial={prefersReduced ? false : { opacity: 0, scale: 0.985 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={prefersReduced ? undefined : { opacity: 0, scale: 1.01 }}
          transition={
            prefersReduced
              ? { duration: 0 }
              : { duration: safeDuration, ease: ARTMAN_EASE }
          }
          className="w-full"
        >
          {children}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

/* =====================================================================
 * StaggerReveal & StaggerItem — progressive viewport entry for cards
 * ===================================================================== */

export interface StaggerRevealProps {
  children: React.ReactNode;
  className?: string;
  staggerDelay?: number;
  delayChildren?: number;
}

export function StaggerReveal({
  children,
  className = "",
  staggerDelay = 0.055,
  delayChildren = 0.03,
}: StaggerRevealProps) {
  const prefersReduced = useReducedMotion();

  if (prefersReduced) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      className={className}
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, amount: 0.15 }}
      variants={{
        hidden: {},
        visible: {
          transition: {
            staggerChildren: staggerDelay,
            delayChildren,
          },
        },
      }}
    >
      {children}
    </motion.div>
  );
}

export interface StaggerItemProps {
  children: React.ReactNode;
  className?: string;
  yOffset?: number;
}

export function StaggerItem({
  children,
  className = "",
  yOffset = 16,
}: StaggerItemProps) {
  const prefersReduced = useReducedMotion();

  if (prefersReduced) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      className={className}
      variants={{
        hidden: { opacity: 0, y: yOffset, scale: 0.985 },
        visible: {
          opacity: 1,
          y: 0,
          scale: 1,
          transition: { duration: 0.36, ease: ARTMAN_EASE },
        },
      }}
    >
      {children}
    </motion.div>
  );
}

/* =====================================================================
 * TactileButtonWrap — subtle tap feedback without hijacking semantics
 * ===================================================================== */

export interface TactileButtonWrapProps {
  children: React.ReactNode;
  className?: string;
  disabled?: boolean;
  tapScale?: number;
}

export function TactileButtonWrap({
  children,
  className = "",
  disabled = false,
  tapScale = 0.96,
}: TactileButtonWrapProps) {
  const prefersReduced = useReducedMotion();

  return (
    <motion.div
      className={`inline-flex ${className}`}
      whileTap={disabled || prefersReduced ? undefined : { scale: tapScale }}
      transition={prefersReduced ? { duration: 0 } : { duration: 0.15, ease: ARTMAN_EASE }}
    >
      {children}
    </motion.div>
  );
}

/* =====================================================================
 * SlideSheetMotion — bottom-sheet / side-drawer enter & exit
 * ===================================================================== */

export interface SlideSheetMotionProps {
  open: boolean;
  onClose: () => void;
  children: React.ReactNode;
  side?: "bottom" | "right" | "left";
  ariaLabel?: string;
  className?: string;
  backdropClassName?: string;
  panelClassName?: string;
}

export function SlideSheetMotion({
  open,
  onClose,
  children,
  side = "bottom",
  ariaLabel,
  className = "",
  backdropClassName = "",
  panelClassName = "",
}: SlideSheetMotionProps) {
  const prefersReduced = useReducedMotion();

  useEffect(() => {
    if (!open || typeof window === "undefined") return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, onClose]);

  const panelPositionClass =
    side === "bottom"
      ? "inset-x-0 bottom-0 max-h-[90dvh] w-full rounded-t-[20px]"
      : side === "right"
        ? "inset-y-0 right-0 h-full w-full max-w-[min(92vw,420px)] rounded-l-[20px]"
        : "inset-y-0 left-0 h-full w-full max-w-[min(92vw,420px)] rounded-r-[20px]";

  const hiddenTransform =
    side === "bottom"
      ? { y: "100%", x: 0 }
      : side === "right"
        ? { x: "100%", y: 0 }
        : { x: "-100%", y: 0 };

  return (
    <AnimatePresence>
      {open && (
        <div
          className={`fixed inset-0 z-50 overflow-hidden ${className}`}
          role="dialog"
          aria-modal="true"
          aria-label={ariaLabel}
        >
          <motion.div
            aria-hidden="true"
            onClick={onClose}
            className={`absolute inset-0 bg-[#110F13]/50 backdrop-blur-[2px] ${backdropClassName}`}
            initial={prefersReduced ? { opacity: 1 } : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={prefersReduced ? { opacity: 0 } : { opacity: 0 }}
            transition={
              prefersReduced
                ? { duration: 0 }
                : { duration: 0.22, ease: "easeOut" }
            }
          />

          <motion.div
            className={`absolute flex flex-col overflow-y-auto border border-[var(--artman-border,#E4E3DE)] bg-[var(--artman-white,#FFFFFF)] shadow-[0_18px_48px_rgba(17,15,19,0.2)] ${panelPositionClass} ${panelClassName}`}
            initial={prefersReduced ? { opacity: 1 } : hiddenTransform}
            animate={prefersReduced ? { opacity: 1 } : { x: 0, y: 0 }}
            exit={prefersReduced ? { opacity: 0 } : hiddenTransform}
            transition={
              prefersReduced
                ? { duration: 0 }
                : { duration: 0.3, ease: ARTMAN_EASE }
            }
          >
            {side === "bottom" && (
              <div
                aria-hidden="true"
                className="mx-auto mt-2.5 mb-1 h-1 w-10 shrink-0 rounded-full bg-[var(--artman-sand-strong,#D0CFC8)]"
              />
            )}
            {children}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

/* =====================================================================
 * useSharedProductTransition — View Transitions API safe helper
 * ===================================================================== */

type DocumentWithViewTransition = Document & {
  startViewTransition?: (callback: () => void | Promise<void>) => {
    finished: Promise<void>;
  };
};

export interface SharedProductTransitionResult {
  viewTransitionName: string;
  style: React.CSSProperties;
  startTransition: (navigate: () => void) => void;
}

export function useSharedProductTransition(
  productId: string | number,
): SharedProductTransitionResult {
  const safeId = String(productId)
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, "-");
  const viewTransitionName = `artman-product-${safeId || "item"}`;

  const startTransition = useCallback((navigate: () => void) => {
    if (typeof window === "undefined" || typeof document === "undefined") {
      navigate();
      return;
    }

    const prefersReduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const doc = document as DocumentWithViewTransition;

    if (prefersReduced || typeof doc.startViewTransition !== "function") {
      navigate();
      return;
    }

    try {
      doc.startViewTransition(() => {
        navigate();
      });
    } catch {
      navigate();
    }
  }, []);

  return {
    viewTransitionName,
    style: { viewTransitionName },
    startTransition,
  };
}
