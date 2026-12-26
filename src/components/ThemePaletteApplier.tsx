"use client";

import { useEffect } from "react";
import {
  DEFAULT_THEME_CONFIG,
  sanitizeThemeConfig,
  type ThemeConfig,
} from "@/lib/theme-system";
import { useArtmanTheme } from "@/contexts/ThemeContext";

export function applyPaletteToRoot(
  palette:
    | ThemeConfig
    | {
        accent: string;
        bg: string;
        card: string;
        line: string;
      },
) {
  if (typeof document === "undefined") return;
  const sanitized = sanitizeThemeConfig(palette) ?? DEFAULT_THEME_CONFIG;
  const root = document.documentElement;
  const active =
    root.getAttribute("data-theme") === "dark" ? sanitized.dark : sanitized.light;
  root.style.setProperty("--brand-accent", active.button);
  root.style.setProperty("--brand-bg", active.bg);
  root.style.setProperty("--brand-card", active.card);
  root.style.setProperty("--brand-line", active.border);
}

export default function ThemePaletteApplier() {
  const { setThemeConfig, livePreviewActive } = useArtmanTheme();

  useEffect(() => {
    if (livePreviewActive) return;
    let cancelled = false;
    fetch("/api/settings", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (cancelled || !data) return;
        const raw =
          data.settings?.themeConfig ??
          data.data?.settings?.themeConfig ??
          data.settings?.publishedPalette ??
          data.data?.settings?.publishedPalette;
        const config = sanitizeThemeConfig(raw);
        if (config) {
          setThemeConfig(config);
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [setThemeConfig, livePreviewActive]);

  return null;
}
