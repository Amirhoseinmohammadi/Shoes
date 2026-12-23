"use client";

import { useEffect } from "react";
import { sanitizePalette } from "@/lib/pricing";

const ARTMAN_FALLBACK_PALETTE = {
  accent: "#C9AF0F",
  bg: "#FFFFFF",
  card: "#F6F6F5",
  line: "#E4E3DE",
};

export function applyPaletteToRoot(palette: {
  accent: string;
  bg: string;
  card: string;
  line: string;
}) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.style.setProperty("--brand-accent", palette.accent);
  root.style.setProperty("--brand-bg", palette.bg);
  root.style.setProperty("--brand-card", palette.card);
  root.style.setProperty("--brand-line", palette.line);
}

export default function ThemePaletteApplier() {
  useEffect(() => {
    applyPaletteToRoot(ARTMAN_FALLBACK_PALETTE);
    let cancelled = false;
    fetch("/api/settings")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (cancelled || !data) return;
        const p = sanitizePalette(
          data.settings?.publishedPalette ?? data.data?.settings?.publishedPalette,
        );
        applyPaletteToRoot(p ?? ARTMAN_FALLBACK_PALETTE);
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, []);

  return null;
}
