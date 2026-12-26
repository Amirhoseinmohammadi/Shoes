"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import { Check, Monitor, Moon, Sun } from "lucide-react";
import { useArtmanTheme } from "@/contexts/ThemeContext";
import type { ThemeMode } from "@/lib/theme-system";

export interface ThemeToggleButtonProps {
  variant?: "compact" | "admin";
  className?: string;
}

interface ThemeOption {
  value: ThemeMode;
  label: string;
  Icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
}

const THEME_OPTIONS: readonly ThemeOption[] = [
  { value: "light", label: "روشن", Icon: Sun },
  { value: "dark", label: "تاریک", Icon: Moon },
  { value: "system", label: "هماهنگ با سیستم", Icon: Monitor },
];

export function ThemeToggleButton({
  variant = "compact",
  className = "",
}: ThemeToggleButtonProps) {
  const { mode, mounted, setMode } = useArtmanTheme();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: MouseEvent | TouchEvent) => {
      const target = event.target as Node | null;
      if (containerRef.current && target && !containerRef.current.contains(target)) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setOpen(false);
        buttonRef.current?.focus();
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("touchstart", handlePointerDown, { passive: true });
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("touchstart", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const handleSelect = (nextMode: ThemeMode) => {
    setMode(nextMode);
    setOpen(false);
    buttonRef.current?.focus();
  };

  const isAdmin = variant === "admin";
  const currentAdminLabel =
    mounted && mode === "system"
      ? "سیستم"
      : mounted && mode === "dark"
        ? "تاریک"
        : mounted && mode === "light"
          ? "روشن"
          : "پوسته";

  return (
    <div ref={containerRef} className={`relative inline-flex shrink-0 ${className}`}>
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        aria-label="تغییر پوسته نمایش (روشن، تاریک یا سیستم)"
        title="تغییر پوسته نمایش"
        className={
          isAdmin
            ? "inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-full border border-[var(--artman-border)] bg-[var(--artman-soft)] px-3 text-xs font-semibold text-[var(--artman-ink)] transition-colors hover:border-[var(--artman-gold-border)] hover:bg-[var(--artman-gold-soft)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--artman-focus-ring)] sm:px-3.5"
            : "inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-full border border-[var(--artman-border)] bg-[var(--artman-card)] text-[var(--artman-ink)] transition-colors hover:border-[var(--artman-gold-border)] hover:bg-[var(--artman-gold-soft)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--artman-focus-ring)]"
        }
      >
        <Sun
          className="h-[18px] w-[18px] shrink-0 text-[var(--artman-ink)] dark:hidden"
          aria-hidden={true}
        />
        <Moon
          className="hidden h-[18px] w-[18px] shrink-0 text-[var(--artman-gold)] dark:block"
          aria-hidden={true}
        />
        {isAdmin && (
          <span className="hidden whitespace-nowrap sm:inline">
            {currentAdminLabel}
          </span>
        )}
      </button>

      {open && (
        <div
          id={menuId}
          role="menu"
          aria-label="انتخاب پوسته نمایش"
          dir="rtl"
          className="absolute top-[calc(100%+8px)] end-0 z-50 min-w-[188px] overflow-hidden rounded-[18px] border border-[var(--artman-border)] bg-[var(--artman-card)] p-1.5 shadow-[var(--artman-shadow-card)]"
        >
          {THEME_OPTIONS.map(({ value, label, Icon }) => {
            const active = mounted ? mode === value : value === "system";
            return (
              <button
                key={value}
                type="button"
                role="menuitemradio"
                aria-checked={active}
                onClick={() => handleSelect(value)}
                className={`flex min-h-[44px] w-full cursor-pointer items-center justify-between gap-3 rounded-full px-3.5 py-2 text-right text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--artman-focus-ring)] ${
                  active
                    ? "bg-[var(--artman-selected-bg)] font-bold text-[var(--artman-selected-fg)] ring-1 ring-inset ring-[var(--artman-selected-border)]"
                    : "font-medium text-[var(--artman-ink)] hover:bg-[var(--artman-soft)]"
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      active
                        ? "text-[var(--artman-gold-ink)]"
                        : "text-[var(--artman-ink-muted)]"
                    }`}
                    aria-hidden={true}
                  />
                  <span className="whitespace-nowrap">{label}</span>
                </span>
                {active && (
                  <Check
                    className="h-4 w-4 shrink-0 text-[var(--artman-gold-ink)]"
                    aria-hidden={true}
                  />
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default ThemeToggleButton;
