"use client";

import React, { useEffect, useRef } from "react";

const PERSIAN_DIGITS = "۰۱۲۳۴۵۶۷۸۹";
const ARABIC_DIGITS = "٠١٢٣٤٥٦٧٨٩";

export function normalizeOtpDigits(value: string): string {
  return value
    .replace(/[۰-۹٠-٩]/g, (digit) => {
      const pIdx = PERSIAN_DIGITS.indexOf(digit);
      if (pIdx >= 0) return String(pIdx);
      const aIdx = ARABIC_DIGITS.indexOf(digit);
      return aIdx >= 0 ? String(aIdx) : digit;
    })
    .replace(/\D/g, "");
}

interface OtpSixDigitInputProps {
  value: string;
  onChange: (next: string) => void;
  disabled?: boolean;
  hasError?: boolean;
  autoFocus?: boolean;
  idPrefix?: string;
  ariaDescribedBy?: string;
}

export default function OtpSixDigitInput({
  value,
  onChange,
  disabled = false,
  hasError = false,
  autoFocus = true,
  idPrefix = "otp-digit",
  ariaDescribedBy,
}: OtpSixDigitInputProps) {
  const refs = useRef<Array<HTMLInputElement | null>>([]);
  const clean = normalizeOtpDigits(value).slice(0, 6);
  const digits = Array.from({ length: 6 }, (_, i) => clean[i] ?? "");

  useEffect(() => {
    if (!autoFocus || disabled) return;
    const id = window.setTimeout(() => {
      refs.current[0]?.focus();
    }, 20);
    return () => window.clearTimeout(id);
  }, [autoFocus, disabled]);

  const focusBox = (index: number) => {
    const clamped = Math.max(0, Math.min(5, index));
    refs.current[clamped]?.focus();
    refs.current[clamped]?.select();
  };

  const handleChange = (index: number, raw: string) => {
    const incoming = normalizeOtpDigits(raw);
    if (!incoming) {
      const next = [...digits];
      next[index] = "";
      onChange(next.join(""));
      return;
    }

    // Handle SMS autofill / multi-character input into any box
    if (incoming.length > 1) {
      const sliced = incoming.slice(0, 6);
      const merged = [...digits];
      for (let i = 0; i < sliced.length && index + i < 6; i++) {
        merged[index + i] = sliced[i];
      }
      const result =
        incoming.length >= 6 ? incoming.slice(0, 6) : merged.join("");
      onChange(result);
      focusBox(Math.min(5, index + sliced.length));
      return;
    }

    const next = [...digits];
    next[index] = incoming;
    onChange(next.join(""));
    if (index < 5) {
      focusBox(index + 1);
    }
  };

  const handleKeyDown = (
    index: number,
    e: React.KeyboardEvent<HTMLInputElement>,
  ) => {
    if (e.key === "Backspace") {
      if (digits[index]) {
        const next = [...digits];
        next[index] = "";
        onChange(next.join(""));
        e.preventDefault();
      } else if (index > 0) {
        const next = [...digits];
        next[index - 1] = "";
        onChange(next.join(""));
        focusBox(index - 1);
        e.preventDefault();
      }
    } else if (e.key === "ArrowLeft" && index > 0) {
      e.preventDefault();
      focusBox(index - 1);
    } else if (e.key === "ArrowRight" && index < 5) {
      e.preventDefault();
      focusBox(index + 1);
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const pasted = normalizeOtpDigits(e.clipboardData.getData("text")).slice(
      0,
      6,
    );
    if (!pasted) return;
    e.preventDefault();
    onChange(pasted);
    focusBox(Math.min(5, pasted.length));
  };

  return (
    <div
      dir="ltr"
      role="group"
      aria-label="کد تأیید ۶ رقمی"
      aria-describedby={ariaDescribedBy}
      className="grid grid-cols-6 gap-1.5 sm:gap-2"
    >
      {digits.map((digit, index) => (
        <input
          key={index}
          ref={(el) => {
            refs.current[index] = el;
          }}
          id={`${idPrefix}-${index}`}
          data-otp-index={index}
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          autoComplete={index === 0 ? "one-time-code" : "off"}
          aria-label={`رقم ${index + 1} از ۶`}
          maxLength={6}
          value={digit}
          disabled={disabled}
          onChange={(e) => handleChange(index, e.target.value)}
          onKeyDown={(e) => handleKeyDown(index, e)}
          onPaste={handlePaste}
          onFocus={(e) => e.currentTarget.select()}
          className={`artman-tabular box-border flex h-12 w-full min-w-0 items-center justify-center rounded-[14px] border bg-[var(--artman-card)] text-center font-mono text-lg font-bold text-[var(--artman-ink)] transition-colors outline-none disabled:cursor-not-allowed disabled:opacity-50 sm:h-13 sm:text-xl ${
            hasError
              ? "border-[var(--artman-status-danger-border)] bg-[var(--artman-status-danger-bg)]/30 focus:border-[var(--artman-status-danger-fg)]"
              : digit
                ? "border-[var(--artman-gold)] ring-1 ring-[var(--artman-gold)]/30"
                : "border-[var(--artman-sand-strong)] hover:border-[var(--artman-ink-muted)] focus:border-[var(--artman-charcoal)] focus:ring-2 focus:ring-[var(--artman-gold)]/35"
          }`}
        />
      ))}
    </div>
  );
}
