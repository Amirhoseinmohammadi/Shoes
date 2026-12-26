"use client";

import { Moon, Sun } from "lucide-react";
import { useArtmanTheme } from "@/contexts/ThemeContext";

export interface ThemeToggleButtonProps {
  variant?: "compact" | "admin";
  className?: string;
}

export function ThemeToggleButton({
  className = "",
}: ThemeToggleButtonProps) {
  const { resolvedTheme, mounted, toggleLightDark } = useArtmanTheme();

  const isDark = mounted && resolvedTheme === "dark";
  const label = mounted
    ? isDark
      ? "تغییر به حالت روشن"
      : "تغییر به حالت تاریک"
    : "تغییر تم روشن و تاریک";

  return (
    <button
      type="button"
      onClick={toggleLightDark}
      aria-label={label}
      title={label}
      className={`artman-theme-btn relative inline-flex h-[44px] w-[44px] shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-full border border-[var(--artman-border)] bg-[var(--artman-card)] transition-colors duration-200 hover:bg-[var(--artman-soft)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--artman-focus-ring)] motion-reduce:transition-none ${className}`}
    >
      {isDark ? (
        <Sun
          size={21}
          className="h-[21px] w-[21px] shrink-0 transition-transform duration-200 motion-reduce:transition-none"
          style={{ color: "var(--artman-btn-bg, #F5C518)" }}
          aria-hidden="true"
        />
      ) : (
        <Moon
          size={21}
          className="h-[21px] w-[21px] shrink-0 transition-transform duration-200 motion-reduce:transition-none"
          style={{
            color: "var(--artman-ink, #1E1C1F)",
            opacity: mounted ? 1 : 0,
          }}
          aria-hidden="true"
        />
      )}
    </button>
  );
}

export default ThemeToggleButton;
