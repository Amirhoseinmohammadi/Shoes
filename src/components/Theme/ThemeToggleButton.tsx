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

  const label = mounted
    ? resolvedTheme === "dark"
      ? "تغییر به حالت روشن"
      : "تغییر به حالت تاریک"
    : "تغییر تم روشن و تاریک";

  return (
    <button
      type="button"
      onClick={toggleLightDark}
      aria-label={label}
      title={label}
      className={`relative inline-flex h-[44px] w-[44px] shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-full border border-[var(--artman-border)] bg-[var(--artman-card)] transition-colors duration-200 hover:bg-[var(--artman-soft)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--artman-focus-ring)] motion-reduce:transition-none ${className}`}
    >
      <Moon
        className="h-[21px] w-[21px] shrink-0 scale-100 rotate-0 text-[var(--artman-ink)] opacity-100 transition-[opacity,transform] duration-200 motion-reduce:transform-none motion-reduce:transition-none dark:scale-75 dark:rotate-90 dark:opacity-0"
        aria-hidden="true"
      />
      <Sun
        className="absolute h-[21px] w-[21px] shrink-0 scale-75 -rotate-90 text-[var(--artman-gold)] opacity-0 transition-[opacity,transform] duration-200 motion-reduce:transform-none motion-reduce:transition-none dark:scale-100 dark:rotate-0 dark:opacity-100"
        aria-hidden="true"
      />
    </button>
  );
}

export default ThemeToggleButton;
