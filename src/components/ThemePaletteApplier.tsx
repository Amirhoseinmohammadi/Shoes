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
  root.style.setProperty("--brand-accent", sanitized.light.button);
  root.style.setProperty("--brand-bg", sanitized.light.bg);
  root.style.setProperty("--brand-card", sanitized.light.card);
  root.style.setProperty("--brand-line", sanitized.light.border);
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
