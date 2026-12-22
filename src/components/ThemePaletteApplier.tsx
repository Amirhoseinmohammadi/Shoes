"use client";

import { useEffect } from "react";
import { DEFAULT_PALETTE, sanitizePalette } from "@/lib/pricing";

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
    applyPaletteToRoot(DEFAULT_PALETTE);
    let cancelled = false;
    fetch("/api/settings")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (cancelled || !data) return;
        const p = sanitizePalette(
          data.settings?.publishedPalette ?? data.data?.settings?.publishedPalette,
        );
        if (p) applyPaletteToRoot(p);
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, []);

  return null;
}
