"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  AnimatePresence,
  animate,
  motion,
  useReducedMotion,
} from "framer-motion";
import { ARTMAN_EASE, ARTMAN_SPRING } from "./ArtmanMotion";

function defaultFaFormat(value: number, decimals = 0): string {
  const factor = Math.pow(10, decimals);
  const rounded = decimals === 0 ? Math.round(value) : Math.round(value * factor) / factor;
  return rounded.toLocaleString("fa-IR", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

/* =====================================================================
 * AnimatedNumber — smooth Persian-digit counter (GPU/DOM-direct, 0 reflow)
 * ===================================================================== */

export interface AnimatedNumberProps {
  value: number;
  formatter?: (value: number) => string;
  prefix?: string;
  suffix?: string;
  className?: string;
  duration?: number;
  decimals?: number;
}

export function AnimatedNumber({
  value,
  formatter,
  prefix = "",
  suffix = "",
  className = "",
  duration = 0.38,
  decimals = 0,
}: AnimatedNumberProps) {
  const prefersReduced = useReducedMotion();
  const spanRef = useRef<HTMLSpanElement>(null);
  const prevValueRef = useRef<number>(value);

  const format = (n: number) =>
    `${prefix}${formatter ? formatter(n) : defaultFaFormat(n, decimals)}${suffix}`;

  const formatRef = useRef(format);
  formatRef.current = format;

  useEffect(() => {
    const el = spanRef.current;
    if (!el) return;

    const from = prevValueRef.current;
    const to = Number.isFinite(value) ? value : 0;
    prevValueRef.current = to;

    if (prefersReduced || from === to || !Number.isFinite(from)) {
      el.textContent = formatRef.current(to);
      return;
    }

    const clampedDuration = Math.min(0.45, Math.max(0.18, duration));
    const controls = animate(from, to, {
      duration: clampedDuration,
      ease: ARTMAN_EASE,
      onUpdate: (latest) => {
        if (spanRef.current) {
          spanRef.current.textContent = formatRef.current(latest);
        }
      },
      onComplete: () => {
        if (spanRef.current) {
          spanRef.current.textContent = formatRef.current(to);
        }
      },
    });

    return () => controls.stop();
  }, [value, duration, prefersReduced]);

  return (
    <span ref={spanRef} className={`artman-tabular inline-block ${className}`}>
      {format(Number.isFinite(value) ? value : 0)}
    </span>
  );
}

/* =====================================================================
 * CartPulseBeacon — ring burst + optional floating "+۱ کارتن" indicator
 * ===================================================================== */

export interface CartPulseBeaconProps {
  triggerKey: number | string;
  children?: React.ReactNode;
  label?: string;
  showLabel?: boolean;
  className?: string;
  ringColor?: string;
}

export function CartPulseBeacon({
  triggerKey,
  children,
  label = "+۱ کارتن",
  showLabel = true,
  className = "",
  ringColor = "var(--artman-gold, #C9AF0F)",
}: CartPulseBeaconProps) {
  const prefersReduced = useReducedMotion();
  const isInitialRef = useRef(true);
  const [pulseId, setPulseId] = useState<number>(0);

  useEffect(() => {
    if (isInitialRef.current) {
      isInitialRef.current = false;
      return;
    }
    if (triggerKey === 0 || triggerKey === "" || triggerKey === "0") {
      return;
    }
    setPulseId((id) => id + 1);
  }, [triggerKey]);

  return (
    <span className={`relative inline-flex items-center justify-center ${className}`}>
      {children}

      <AnimatePresence>
        {pulseId > 0 && !prefersReduced && (
          <motion.span
            key={`ring-${pulseId}`}
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-full border-2"
            style={{ borderColor: ringColor }}
            initial={{ opacity: 0.9, scale: 0.85 }}
            animate={{ opacity: 0, scale: 1.95 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.44, ease: ARTMAN_EASE }}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {pulseId > 0 && !prefersReduced && (
          <motion.span
            key={`dot-${pulseId}`}
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-full"
            style={{ backgroundColor: ringColor }}
            initial={{ opacity: 0.35, scale: 0.7 }}
            animate={{ opacity: 0, scale: 1.5 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.36, ease: "easeOut" }}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showLabel && pulseId > 0 && (
          <motion.span
            key={`lbl-${pulseId}`}
            role="status"
            aria-live="polite"
            className="pointer-events-none absolute -top-7 left-1/2 z-20 whitespace-nowrap rounded-full border border-[var(--artman-gold-border,#E3D47E)] bg-[var(--artman-inverse-bg,#110F13)] px-2 py-0.5 text-[11px] font-bold text-[var(--artman-inverse-fg,#FFFFFF)] shadow-[var(--artman-shadow-card)]"
            initial={
              prefersReduced
                ? { opacity: 1, x: "-50%", y: 0 }
                : { opacity: 0, x: "-50%", y: 6, scale: 0.86 }
            }
            animate={
              prefersReduced
                ? { opacity: 1, x: "-50%", y: 0 }
                : { opacity: [0, 1, 1, 0], x: "-50%", y: -14, scale: [0.86, 1, 1, 0.96] }
            }
            exit={{ opacity: 0 }}
            transition={
              prefersReduced
                ? { duration: 0.15 }
                : { duration: 0.82, times: [0, 0.22, 0.72, 1], ease: ARTMAN_EASE }
            }
          >
            {label}
          </motion.span>
        )}
      </AnimatePresence>
    </span>
  );
}

/* =====================================================================
 * CartonClosingSuccess — signature wholesale order confirmation animation
 * Open shoe carton flaps fold shut, golden #C9AF0F tape seals, checkmark pops (~900ms)
 * ===================================================================== */

export interface CartonClosingSuccessProps {
  size?: number;
  className?: string;
  ariaLabel?: string;
  replayKey?: string | number;
  showLabel?: boolean;
}

export function CartonClosingSuccess({
  size = 128,
  className = "",
  ariaLabel = "سفارش با موفقیت بسته‌بندی و ثبت شد",
  replayKey = "default",
  showLabel = false,
}: CartonClosingSuccessProps) {
  const prefersReduced = useReducedMotion();
  const isStatic = Boolean(prefersReduced);

  return (
    <div
      key={replayKey}
      className={`inline-flex flex-col items-center gap-2 ${className}`}
      role="img"
      aria-label={ariaLabel}
    >
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 140 120"
        width={size}
        height={Math.round((size * 120) / 140)}
        fill="none"
        aria-hidden="true"
        className="overflow-visible"
      >
        {/* Subtle ground contact shadow */}
        <motion.ellipse
          cx="70"
          cy="104"
          rx="44"
          ry="6"
          fill="#110F13"
          initial={isStatic ? false : { opacity: 0.08, scaleX: 0.75 }}
          animate={{ opacity: 0.14, scaleX: 1 }}
          transition={isStatic ? { duration: 0 } : { duration: 0.35, ease: ARTMAN_EASE }}
          style={{ transformBox: "view-box", transformOrigin: "70px 104px" }}
        />

        {/* Whole carton group subtle settle */}
        <motion.g
          initial={isStatic ? false : { opacity: 0, y: 10, scale: 0.94 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={isStatic ? { duration: 0 } : { duration: 0.24, ease: ARTMAN_EASE }}
          style={{ transformBox: "view-box", transformOrigin: "70px 72px" }}
        >
          {/* Back interior recess visible before flaps fold shut */}
          <rect
            x="30"
            y="40"
            width="80"
            height="14"
            rx="2"
            fill="#E4E3DE"
            stroke="#110F13"
            strokeWidth="2"
          />

          {/* Left flap: hinges downward cleanly over the seam */}
          <motion.g
            style={{ transformBox: "view-box", transformOrigin: "30px 44px" }}
            initial={isStatic ? false : { rotate: -58, opacity: 1 }}
            animate={{ rotate: 0, opacity: 1 }}
            transition={
              isStatic
                ? { duration: 0 }
                : { duration: 0.32, delay: 0.16, ease: ARTMAN_EASE }
            }
          >
            <path
              d="M30 44 L70 44 L69 32 L34 32 Z"
              fill="#F6F6F5"
              stroke="#110F13"
              strokeWidth="2"
              strokeLinejoin="round"
            />
          </motion.g>

          {/* Right flap: hinges downward cleanly over the seam */}
          <motion.g
            style={{ transformBox: "view-box", transformOrigin: "110px 44px" }}
            initial={isStatic ? false : { rotate: 58, opacity: 1 }}
            animate={{ rotate: 0, opacity: 1 }}
            transition={
              isStatic
                ? { duration: 0 }
                : { duration: 0.32, delay: 0.18, ease: ARTMAN_EASE }
            }
          >
            <path
              d="M110 44 L70 44 L71 32 L106 32 Z"
              fill="#FFFFFF"
              stroke="#110F13"
              strokeWidth="2"
              strokeLinejoin="round"
            />
          </motion.g>

          {/* Main carton front body */}
          <rect
            x="28"
            y="44"
            width="84"
            height="56"
            rx="6"
            fill="#FFFFFF"
            stroke="#110F13"
            strokeWidth="2.4"
          />

          {/* Restrained Artman Shoes diagonal corner band */}
          <path
            d="M28 84 L58 100 H34 C30.686 100 28 97.314 28 94 V84 Z"
            fill="#FBF7DF"
          />
          <path
            d="M28 88 L49 100 H39 L28 93.8 Z"
            fill="#C9AF0F"
            opacity="0.85"
          />

          {/* Minimalist wholesale handling ticks */}
          <path
            d="M90 88 H101 M95 82 V88"
            stroke="#4B494E"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          <path
            d="M36 56 H54"
            stroke="#E4E3DE"
            strokeWidth="2.4"
            strokeLinecap="round"
          />

          {/* Golden #C9AF0F top tape sealing the seam (RTL wipe) */}
          <motion.rect
            x="28"
            y="41.5"
            width="84"
            height="7"
            rx="1.5"
            fill="#C9AF0F"
            stroke="#110F13"
            strokeWidth="1.6"
            style={{ transformBox: "view-box", transformOrigin: "112px 45px" }}
            initial={isStatic ? false : { scaleX: 0, opacity: 0.9 }}
            animate={{ scaleX: 1, opacity: 1 }}
            transition={
              isStatic
                ? { duration: 0 }
                : { duration: 0.24, delay: 0.44, ease: ARTMAN_EASE }
            }
          />

          {/* Golden tape vertical fold lip over front center */}
          <motion.rect
            x="64"
            y="44"
            width="12"
            height="14"
            rx="1"
            fill="#C9AF0F"
            stroke="#110F13"
            strokeWidth="1.6"
            style={{ transformBox: "view-box", transformOrigin: "70px 44px" }}
            initial={isStatic ? false : { scaleY: 0 }}
            animate={{ scaleY: 1 }}
            transition={
              isStatic
                ? { duration: 0 }
                : { duration: 0.2, delay: 0.56, ease: ARTMAN_EASE }
            }
          />
        </motion.g>

        {/* Crisp charcoal-and-gold checkmark badge */}
        <motion.g
          style={{ transformBox: "view-box", transformOrigin: "106px 86px" }}
          initial={isStatic ? false : { scale: 0, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={
            isStatic
              ? { duration: 0 }
              : { ...ARTMAN_SPRING, delay: 0.62 }
          }
        >
          <circle
            cx="106"
            cy="86"
            r="16"
            fill="#110F13"
            stroke="#C9AF0F"
            strokeWidth="2.5"
          />
          <motion.path
            d="M99 86.2 L103.8 91 L113.5 81"
            stroke="#FFFFFF"
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            initial={isStatic ? false : { pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={
              isStatic
                ? { duration: 0 }
                : { duration: 0.24, delay: 0.68, ease: ARTMAN_EASE }
            }
          />
        </motion.g>
      </svg>

      {showLabel && (
        <span className="text-sm font-bold text-[var(--artman-ink,#110F13)]">
          {ariaLabel}
        </span>
      )}
    </div>
  );
}

/* =====================================================================
 * RewardUnboxCard — black-and-gold loyalty gift lid lifts to reveal reward
 * ===================================================================== */

export interface RewardUnboxCardProps {
  children: React.ReactNode;
  title?: string;
  subtitle?: string;
  badgeText?: string;
  isOpen?: boolean;
  defaultOpen?: boolean;
  autoOpenOnMount?: boolean;
  onOpenChange?: (open: boolean) => void;
  className?: string;
  disabled?: boolean;
}

export function RewardUnboxCard({
  children,
  title = "پاداش وفاداری آرتمن شوز",
  subtitle = "برای باز کردن هدیه ضربه بزنید",
  badgeText = "پاداش آماده",
  isOpen,
  defaultOpen = false,
  autoOpenOnMount = false,
  onOpenChange,
  className = "",
  disabled = false,
}: RewardUnboxCardProps) {
  const prefersReduced = useReducedMotion();
  const [internalOpen, setInternalOpen] = useState(defaultOpen);
  const controlled = typeof isOpen === "boolean";
  const opened = controlled ? isOpen : internalOpen;

  useEffect(() => {
    if (!autoOpenOnMount || controlled || opened || disabled) return;
    if (prefersReduced) {
      setInternalOpen(true);
      onOpenChange?.(true);
      return;
    }
    const timer = window.setTimeout(() => {
      setInternalOpen(true);
      onOpenChange?.(true);
    }, 220);
    return () => window.clearTimeout(timer);
  }, [autoOpenOnMount, controlled, opened, disabled, prefersReduced, onOpenChange]);

  const toggleOpen = () => {
    if (disabled) return;
    const next = !opened;
    if (!controlled) {
      setInternalOpen(next);
    }
    onOpenChange?.(next);
  };

  return (
    <div
      className={`relative w-full overflow-hidden rounded-[20px] border border-[var(--artman-gold-border,#E3D47E)] bg-[var(--artman-card,#FFFFFF)] shadow-[var(--artman-shadow-card)] ${className}`}
    >
      {/* Revealed reward body */}
      <motion.div
        className="relative z-[1] p-5"
        initial={false}
        animate={
          prefersReduced
            ? { opacity: opened ? 1 : 0 }
            : {
                opacity: opened ? 1 : 0,
                y: opened ? 0 : 12,
                scale: opened ? 1 : 0.97,
              }
        }
        transition={
          prefersReduced
            ? { duration: 0 }
            : { duration: 0.34, delay: opened ? 0.1 : 0, ease: ARTMAN_EASE }
        }
        aria-hidden={!opened}
        inert={!opened}
      >
        {/* Subtle gold glint burst behind reward content */}
        <AnimatePresence>
          {opened && !prefersReduced && (
            <motion.div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_55%_at_50%_15%,rgba(201,175,15,0.22)_0%,transparent_72%)]"
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: [0, 1, 0.45], scale: [0.8, 1.08, 1] }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.45, ease: ARTMAN_EASE }}
            />
          )}
        </AnimatePresence>

        <div
          className={`relative z-[1] ${opened ? "" : "pointer-events-none select-none"}`}
        >
          {children}
        </div>
      </motion.div>

      {/* Black-and-gold gift lid overlay (lifts open on click/mount) */}
      <AnimatePresence initial={false}>
        {!opened && (
          <motion.button
            key="reward-lid"
            type="button"
            disabled={disabled}
            onClick={toggleOpen}
            aria-expanded={opened}
            aria-label={`${title} — ${subtitle}`}
            className="absolute inset-0 z-10 flex min-h-[44px] w-full cursor-pointer flex-col items-center justify-center gap-2 overflow-hidden bg-[var(--artman-inverse-bg,#110F13)] px-5 py-6 text-center text-[var(--artman-inverse-fg,#FFFFFF)] transition-opacity hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-[-4px] focus-visible:outline-[var(--artman-gold,#C9AF0F)] disabled:cursor-not-allowed disabled:opacity-70"
            initial={prefersReduced ? { opacity: 1 } : { y: 0, rotate: 0, opacity: 1 }}
            exit={
              prefersReduced
                ? { opacity: 0 }
                : { y: "-78%", rotate: -3.5, opacity: 0 }
            }
            whileHover={
              disabled || prefersReduced ? undefined : { y: -3 }
            }
            whileTap={
              disabled || prefersReduced ? undefined : { scale: 0.985 }
            }
            transition={
              prefersReduced
                ? { duration: 0 }
                : { duration: 0.38, ease: ARTMAN_EASE }
            }
          >
            {/* Diagonal golden ribbon accent matching business card identity */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 left-1/2 w-10 -translate-x-1/2 bg-[var(--artman-gold,#C9AF0F)]/90"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-1/2 h-2 -translate-y-1/2 bg-[var(--artman-gold,#C9AF0F)]/35"
            />

            {/* Top edge diagonal band */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-1.5"
              style={{
                backgroundImage:
                  "linear-gradient(115deg, var(--artman-gold) 0%, var(--artman-gold) 38%, var(--artman-inverse-bg) 38%, var(--artman-inverse-bg) 100%)",
              }}
            />

            {/* High-contrast charcoal label seal over ribbon */}
            <span className="relative z-[1] flex flex-col items-center gap-1.5 rounded-[16px] border border-[var(--artman-gold-border,#E3D47E)]/60 bg-[var(--artman-inverse-bg,#110F13)] px-5 py-3 shadow-[var(--artman-shadow-elevated)]">
              <span className="inline-flex items-center rounded-full border border-[var(--artman-gold-border,#E3D47E)]/60 bg-[var(--artman-btn-bg,#C9AF0F)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--artman-btn-fg,#110F13)]">
                {badgeText}
              </span>
              <span className="text-base font-extrabold tracking-tight text-[var(--artman-inverse-fg,#FFFFFF)]">
                {title}
              </span>
              <span className="text-xs text-[var(--artman-inverse-fg,#E4E3DE)]/80">{subtitle}</span>
            </span>
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
}
