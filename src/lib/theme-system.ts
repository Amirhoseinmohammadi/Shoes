/**
 * Artman Shoes — Central Theme System, Presets, Contrast & Validation
 * Single source of truth shared between SSR layout, client context,
 * Admin Theme Customizer, and Settings API routes.
 */

export type ThemeMode = "light" | "dark" | "system";
export type ResolvedTheme = "light" | "dark";

export type ThemePresetId =
  | "artman-original"
  | "midnight-gold"
  | "emerald"
  | "ocean"
  | "minimal"
  | "custom";

export interface PaletteTokens {
  primary: string;
  secondary: string;
  bg: string;
  text: string;
  card: string;
  button: string;
  buttonText: string;
  border: string;
}

export interface ThemeConfig {
  version: 2;
  presetId: ThemePresetId;
  light: PaletteTokens;
  dark: PaletteTokens;
}

/** Legacy v1 shape stored in StoreSetting.publishedPalette */
export interface SitePalette {
  accent: string;
  bg: string;
  card: string;
  line: string;
}

export interface StoredThemePayload extends ThemeConfig, SitePalette {}

export interface ThemePresetDefinition {
  id: Exclude<ThemePresetId, "custom">;
  nameEn: string;
  nameFa: string;
  descriptionFa: string;
  light: PaletteTokens;
  dark: PaletteTokens;
}

export const THEME_STORAGE_KEY = "artman-theme-mode";
export const ADMIN_LEGACY_THEME_STORAGE_KEY = "artman-admin-theme";

export const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

export function normalizeHex(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!HEX_COLOR_RE.test(trimmed)) return null;
  return trimmed.toUpperCase();
}

export const THEME_PRESETS: readonly ThemePresetDefinition[] = [
  {
    id: "artman-original",
    nameEn: "Artman Original",
    nameFa: "اصالت آرتمن شوز",
    descriptionFa: "سفید، مشکی و طلایی کارت ویزیت (پیش‌فرض)",
    light: {
      primary: "#1E1C1F",
      secondary: "#F5C518",
      bg: "#F7F6F2",
      text: "#1E1C1F",
      card: "#FFFFFF",
      button: "#F5C518",
      buttonText: "#1E1C1F",
      border: "#E4E2DC",
    },
    dark: {
      primary: "#F7F6F2",
      secondary: "#F5C518",
      bg: "#121114",
      text: "#F7F6F2",
      card: "#1E1C21",
      button: "#F5C518",
      buttonText: "#1E1C1F",
      border: "#39363F",
    },
  },
  {
    id: "midnight-gold",
    nameEn: "Midnight Gold",
    nameFa: "طلایی شب",
    descriptionFa: "مشکی عمیق و طلایی درخشان",
    light: {
      primary: "#141210",
      secondary: "#B8931E",
      bg: "#F8F6F1",
      text: "#141210",
      card: "#FFFFFF",
      button: "#141210",
      buttonText: "#F2D46B",
      border: "#E2DAC6",
    },
    dark: {
      primary: "#F0CF5C",
      secondary: "#C9A227",
      bg: "#0B0B0E",
      text: "#F7F3E8",
      card: "#15141A",
      button: "#E0BC43",
      buttonText: "#0E0E12",
      border: "#342E20",
    },
  },
  {
    id: "emerald",
    nameEn: "Emerald",
    nameFa: "سبز زمردی",
    descriptionFa: "سبز زمردی اصیل و متوازن",
    light: {
      primary: "#0D5C46",
      secondary: "#127A5D",
      bg: "#F6FAF8",
      text: "#10231C",
      card: "#FFFFFF",
      button: "#0D5C46",
      buttonText: "#FFFFFF",
      border: "#CEE0D8",
    },
    dark: {
      primary: "#34D399",
      secondary: "#10B981",
      bg: "#0A1411",
      text: "#ECFDF5",
      card: "#12211C",
      button: "#34D399",
      buttonText: "#062118",
      border: "#223D34",
    },
  },
  {
    id: "ocean",
    nameEn: "Ocean",
    nameFa: "آبی اقیانوسی",
    descriptionFa: "آبی مدرن و حرفه‌ای",
    light: {
      primary: "#0F4C81",
      secondary: "#1D70B8",
      bg: "#F5F9FC",
      text: "#0E1E2E",
      card: "#FFFFFF",
      button: "#0F4C81",
      buttonText: "#FFFFFF",
      border: "#CCDBE9",
    },
    dark: {
      primary: "#60A5FA",
      secondary: "#3B82F6",
      bg: "#0B1320",
      text: "#EFF6FF",
      card: "#131F31",
      button: "#60A5FA",
      buttonText: "#08182C",
      border: "#243652",
    },
  },
  {
    id: "minimal",
    nameEn: "Minimal",
    nameFa: "سفید و خاکستری",
    descriptionFa: "مینیمال، ساده و مدرن",
    light: {
      primary: "#18181B",
      secondary: "#52525B",
      bg: "#FFFFFF",
      text: "#18181B",
      card: "#F4F4F5",
      button: "#18181B",
      buttonText: "#FFFFFF",
      border: "#E0E0E5",
    },
    dark: {
      primary: "#F4F4F5",
      secondary: "#A1A1AA",
      bg: "#09090B",
      text: "#FAFAFA",
      card: "#18181B",
      button: "#F4F4F5",
      buttonText: "#09090B",
      border: "#2B2B30",
    },
  },
] as const;

export const DEFAULT_THEME_PRESET = THEME_PRESETS[0];

export const DEFAULT_THEME_CONFIG: ThemeConfig = {
  version: 2,
  presetId: "artman-original",
  light: { ...DEFAULT_THEME_PRESET.light },
  dark: { ...DEFAULT_THEME_PRESET.dark },
};

export const DEFAULT_LEGACY_PALETTE: SitePalette = {
  accent: DEFAULT_THEME_CONFIG.light.button,
  bg: DEFAULT_THEME_CONFIG.light.bg,
  card: DEFAULT_THEME_CONFIG.light.card,
  line: DEFAULT_THEME_CONFIG.light.border,
};

export function getPresetById(id: string | null | undefined): ThemePresetDefinition | undefined {
  return THEME_PRESETS.find((preset) => preset.id === id);
}

export function sanitizePaletteTokens(
  input: unknown,
  fallbackBorder?: string,
): PaletteTokens | null {
  if (!input || typeof input !== "object") return null;
  const obj = input as Record<string, unknown>;

  const primary = normalizeHex(obj.primary);
  const secondary = normalizeHex(obj.secondary);
  const bg = normalizeHex(obj.bg);
  const text = normalizeHex(obj.text);
  const card = normalizeHex(obj.card);
  const button = normalizeHex(obj.button);
  const buttonText = normalizeHex(obj.buttonText);
  const rawBorder = obj.border ?? fallbackBorder;
  const border = normalizeHex(rawBorder);

  if (
    !primary ||
    !secondary ||
    !bg ||
    !text ||
    !card ||
    !button ||
    !buttonText ||
    !border
  ) {
    return null;
  }

  return { primary, secondary, bg, text, card, button, buttonText, border };
}

function isValidPresetId(value: unknown): value is ThemePresetId {
  return (
    value === "artman-original" ||
    value === "midnight-gold" ||
    value === "emerald" ||
    value === "ocean" ||
    value === "minimal" ||
    value === "custom"
  );
}

/**
 * Validates either a v2 ThemeConfig object or a legacy v1 SitePalette object.
 * Returns null if any provided HEX color is invalid.
 */
export function sanitizeThemeConfig(input: unknown): ThemeConfig | null {
  if (!input || typeof input !== "object") return null;
  const obj = input as Record<string, unknown>;

  if (obj.light && obj.dark) {
    const light = sanitizePaletteTokens(obj.light, DEFAULT_THEME_CONFIG.light.border);
    const dark = sanitizePaletteTokens(obj.dark, DEFAULT_THEME_CONFIG.dark.border);
    if (!light || !dark) return null;

    const presetId: ThemePresetId = isValidPresetId(obj.presetId)
      ? obj.presetId
      : "custom";

    return {
      version: 2,
      presetId,
      light,
      dark,
    };
  }

  // Backward compatibility for legacy v1 `{ accent, bg, card, line }`
  if (
    typeof obj.accent === "string" &&
    typeof obj.bg === "string" &&
    typeof obj.card === "string" &&
    typeof obj.line === "string"
  ) {
    const accent = normalizeHex(obj.accent);
    const bg = normalizeHex(obj.bg);
    const card = normalizeHex(obj.card);
    const line = normalizeHex(obj.line);
    if (!accent || !bg || !card || !line) return null;

    return {
      version: 2,
      presetId: "custom",
      light: {
        ...DEFAULT_THEME_CONFIG.light,
        secondary: accent,
        button: accent,
        buttonText: pickReadableText(accent),
        bg,
        card,
        border: line,
      },
      dark: { ...DEFAULT_THEME_CONFIG.dark },
    };
  }

  return null;
}

export function themeConfigToStoredPalette(config: ThemeConfig): StoredThemePayload {
  return {
    version: 2,
    presetId: config.presetId,
    light: { ...config.light },
    dark: { ...config.dark },
    // Legacy v1 compatibility keys
    accent: config.light.button,
    bg: config.light.bg,
    card: config.light.card,
    line: config.light.border,
  };
}

export function themeConfigToLegacyPalette(config: ThemeConfig): SitePalette {
  return {
    accent: config.light.button,
    bg: config.light.bg,
    card: config.light.card,
    line: config.light.border,
  };
}

/* =====================================================================
 * Color Math & WCAG 2.1 Contrast Utilities
 * ===================================================================== */

export interface RgbColor {
  r: number;
  g: number;
  b: number;
}

export function hexToRgb(hex: string): RgbColor {
  const clean = hex.replace("#", "");
  const intVal = Number.parseInt(clean, 16);
  return {
    r: (intVal >> 16) & 255,
    g: (intVal >> 8) & 255,
    b: intVal & 255,
  };
}

function rgbToHex({ r, g, b }: RgbColor): string {
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return (
    "#" +
    [clamp(r), clamp(g), clamp(b)]
      .map((n) => n.toString(16).padStart(2, "0"))
      .join("")
      .toUpperCase()
  );
}

export function mixHex(hexA: string, hexB: string, weightB: number): string {
  const a = hexToRgb(hexA);
  const b = hexToRgb(hexB);
  const w = Math.max(0, Math.min(1, weightB));
  return rgbToHex({
    r: a.r * (1 - w) + b.r * w,
    g: a.g * (1 - w) + b.g * w,
    b: a.b * (1 - w) + b.b * w,
  });
}

export function hexToRgba(hex: string, alpha: number): string {
  const { r, g, b } = hexToRgb(hex);
  const a = Math.max(0, Math.min(1, alpha));
  return `rgba(${r}, ${g}, ${b}, ${a})`;
}

export function relativeLuminance(hex: string): number {
  const { r, g, b } = hexToRgb(hex);
  const channel = (v: number) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

export function getContrastRatio(hexA: string, hexB: string): number {
  const lumA = relativeLuminance(hexA);
  const lumB = relativeLuminance(hexB);
  const lighter = Math.max(lumA, lumB);
  const darker = Math.min(lumA, lumB);
  return Number(((lighter + 0.05) / (darker + 0.05)).toFixed(2));
}

export function pickReadableText(bgHex: string): string {
  const darkRatio = getContrastRatio("#1E1C1F", bgHex);
  const lightRatio = getContrastRatio("#FFFFFF", bgHex);
  return darkRatio >= lightRatio ? "#1E1C1F" : "#FFFFFF";
}

function ensureMinimumContrast(
  candidate: string,
  background: string,
  minRatio: number,
  targetHex: string,
): string {
  if (getContrastRatio(candidate, background) >= minRatio) {
    return candidate;
  }
  for (let step = 1; step <= 10; step++) {
    const mixed = mixHex(candidate, targetHex, step * 0.1);
    if (getContrastRatio(mixed, background) >= minRatio) {
      return mixed;
    }
  }
  return targetHex;
}

export type ContrastLevel = "AAA" | "AA" | "AA_LARGE" | "FAIL";

export interface ContrastCheckItem {
  id: string;
  labelFa: string;
  fg: string;
  bg: string;
  ratio: number;
  level: ContrastLevel;
  ok: boolean;
}

export function classifyContrast(ratio: number): ContrastLevel {
  if (ratio >= 7) return "AAA";
  if (ratio >= 4.5) return "AA";
  if (ratio >= 3) return "AA_LARGE";
  return "FAIL";
}

export function evaluatePaletteContrast(tokens: PaletteTokens): ContrastCheckItem[] {
  const pairs = [
    { id: "text-bg", labelFa: "متن روی پس‌زمینه", fg: tokens.text, bg: tokens.bg, min: 4.5 },
    { id: "text-card", labelFa: "متن روی کارت‌ها", fg: tokens.text, bg: tokens.card, min: 4.5 },
    {
      id: "btn-text",
      labelFa: "متن دکمه روی دکمه",
      fg: tokens.buttonText,
      bg: tokens.button,
      min: 4.5,
    },
    {
      id: "primary-bg",
      labelFa: "رنگ اصلی روی پس‌زمینه",
      fg: tokens.primary,
      bg: tokens.bg,
      min: 3.0,
    },
  ];

  return pairs.map(({ id, labelFa, fg, bg, min }) => {
    const ratio = getContrastRatio(fg, bg);
    const level = classifyContrast(ratio);
    return {
      id,
      labelFa,
      fg,
      bg,
      ratio,
      level,
      ok: ratio >= min,
    };
  });
}

/* =====================================================================
 * CSS Custom Properties Generator (Light & Dark)
 * ===================================================================== */

export function deriveCssVarsForPalette(
  tokens: PaletteTokens,
  mode: ResolvedTheme,
): Record<string, string> {
  const isDark = mode === "dark";
  const isDefaultLight =
    !isDark &&
    tokens.bg.toUpperCase() === "#F7F6F2" &&
    tokens.card.toUpperCase() === "#FFFFFF" &&
    tokens.text.toUpperCase() === "#1E1C1F";
  const isDefaultDark =
    isDark &&
    tokens.bg.toUpperCase() === "#121114" &&
    tokens.card.toUpperCase() === "#1E1C21" &&
    tokens.text.toUpperCase() === "#F7F6F2";

  const softBg = isDefaultDark
    ? "#242228"
    : isDefaultLight
      ? "#F0EEE8"
      : isDark
        ? mixHex(tokens.bg, tokens.text, 0.08)
        : mixHex(tokens.bg, tokens.text, 0.035);
  const sandBg = isDark
    ? mixHex(tokens.bg, tokens.text, 0.09)
    : mixHex(tokens.bg, tokens.text, 0.075);
  const sandStrong = isDark
    ? mixHex(tokens.border, tokens.text, 0.14)
    : mixHex(tokens.border, tokens.text, 0.14);
  const elevatedBg = isDefaultDark
    ? "#28262C"
    : isDark
      ? mixHex(tokens.card, tokens.text, 0.045)
      : tokens.card;

  const mutedCandidate = isDefaultDark
    ? "#B9B7C1"
    : isDefaultLight
      ? "#4F5868"
      : mixHex(tokens.text, tokens.bg, isDark ? 0.28 : 0.34);
  const inkMutedTarget = isDark ? "#E6E4DF" : "#2E2B33";
  const inkMutedOnCard = ensureMinimumContrast(
    mutedCandidate,
    tokens.card,
    4.5,
    inkMutedTarget,
  );
  const inkMuted = ensureMinimumContrast(
    inkMutedOnCard,
    tokens.bg,
    4.5,
    inkMutedTarget,
  );

  const primaryInkCandidate = pickReadableText(tokens.primary);
  const primaryInk = ensureMinimumContrast(
    primaryInkCandidate,
    tokens.primary,
    4.5,
    primaryInkCandidate === "#1E1C1F" ? "#000000" : "#FFFFFF",
  );
  const primaryHover = isDark
    ? mixHex(tokens.primary, "#FFFFFF", 0.14)
    : mixHex(tokens.primary, "#FFFFFF", 0.12);
  const buttonHover =
    tokens.button.toUpperCase() === "#F5C518"
      ? isDark
        ? "#FFD43B"
        : "#E4B60F"
      : isDark
        ? mixHex(tokens.button, "#FFFFFF", 0.12)
        : mixHex(tokens.button, "#000000", 0.13);
  const readableButtonText = pickReadableText(tokens.button);
  const buttonFg =
    getContrastRatio(tokens.buttonText, tokens.button) >= 4.5
      ? tokens.buttonText
      : ensureMinimumContrast(
          readableButtonText,
          tokens.button,
          4.5,
          readableButtonText === "#1E1C1F" ? "#000000" : "#FFFFFF",
        );
  const secondarySoft = isDark
    ? hexToRgba(tokens.secondary, 0.16)
    : mixHex(tokens.secondary, "#FFFFFF", 0.87);
  const secondaryBorder = isDark
    ? hexToRgba(tokens.secondary, 0.42)
    : mixHex(tokens.secondary, "#FFFFFF", 0.48);
  const secondaryInk = ensureMinimumContrast(
    isDark
      ? mixHex(tokens.secondary, "#FFFFFF", 0.25)
      : mixHex(tokens.secondary, "#000000", 0.42),
    tokens.bg,
    4.5,
    isDark ? "#F7F3D0" : "#1E1C1F",
  );

  // Dark contrast surface (e.g. membership card / hero accent) stays high contrast
  const inverseSurface = isDefaultDark
    ? "#1E1C21"
    : isDefaultLight
      ? "#1E1C1F"
      : isDark
        ? tokens.card
        : tokens.primary;
  const inverseInk = isDefaultDark
    ? "#F7F6F2"
    : isDefaultLight
      ? "#FFFFFF"
      : pickReadableText(inverseSurface);

  // Decorative pastel category tokens (harmonious muted hues in dark mode)
  const pastelVars: Record<string, string> = isDark
    ? {
        "--artman-pastel-peach": "#3B2D2A",
        "--artman-pastel-lavender": "#322B3B",
        "--artman-pastel-blue": "#26313E",
        "--artman-pastel-sage": "#29342B",
        "--artman-pastel-gray": "#2D2B31",
        "--artman-pastel-cream": "#373028",
      }
    : {
        "--artman-pastel-peach": "#F3DDD5",
        "--artman-pastel-lavender": "#E8E2EC",
        "--artman-pastel-blue": "#DCE5EF",
        "--artman-pastel-sage": "#DDE6DA",
        "--artman-pastel-gray": "#E4E3E0",
        "--artman-pastel-cream": "#EFE4D6",
      };

  // Preserve semantic status colors tuned for mode readability (never overridden by customizer)
  const statusVars: Record<string, string> = isDark
    ? {
        "--artman-status-pending-bg": "rgba(245, 197, 24, 0.18)",
        "--artman-status-pending-fg": "#FFD859",
        "--artman-status-pending-border": "rgba(245, 197, 24, 0.42)",
        "--artman-status-confirmed-bg": "rgba(59, 130, 246, 0.18)",
        "--artman-status-confirmed-fg": "#93C5FD",
        "--artman-status-confirmed-border": "rgba(59, 130, 246, 0.36)",
        "--artman-status-processing-bg": "rgba(255, 255, 255, 0.09)",
        "--artman-status-processing-fg": "#E6E4DF",
        "--artman-status-processing-border": "rgba(255, 255, 255, 0.2)",
        "--artman-status-shipped-bg": "rgba(16, 185, 129, 0.18)",
        "--artman-status-shipped-fg": "#6EE7B7",
        "--artman-status-shipped-border": "rgba(16, 185, 129, 0.36)",
        "--artman-status-delivered-bg": "rgba(34, 197, 94, 0.18)",
        "--artman-status-delivered-fg": "#86EFAC",
        "--artman-status-delivered-border": "rgba(34, 197, 94, 0.36)",
        "--artman-status-success-bg": "rgba(34, 197, 94, 0.18)",
        "--artman-status-success-fg": "#86EFAC",
        "--artman-status-success-border": "rgba(34, 197, 94, 0.36)",
        "--artman-status-danger-bg": "rgba(239, 68, 68, 0.18)",
        "--artman-status-danger-fg": "#FCA5A5",
        "--artman-status-danger-border": "rgba(239, 68, 68, 0.38)",
        "--artman-status-error-bg": "rgba(239, 68, 68, 0.18)",
        "--artman-status-error-fg": "#FCA5A5",
        "--artman-status-error-border": "rgba(239, 68, 68, 0.38)",
        "--artman-status-warning-bg": "rgba(245, 158, 11, 0.18)",
        "--artman-status-warning-fg": "#FCD34D",
        "--artman-status-warning-border": "rgba(245, 158, 11, 0.38)",
      }
    : {
        "--artman-status-pending-bg": "#FEF7D6",
        "--artman-status-pending-fg": "#6E5700",
        "--artman-status-pending-border": "#E8D270",
        "--artman-status-confirmed-bg": "#EDF2F7",
        "--artman-status-confirmed-fg": "#1E3A5F",
        "--artman-status-confirmed-border": "#CBD5E1",
        "--artman-status-processing-bg": "#F0EEE8",
        "--artman-status-processing-fg": "#2B282E",
        "--artman-status-processing-border": "#D5D2CA",
        "--artman-status-shipped-bg": "#E6F2EC",
        "--artman-status-shipped-fg": "#184735",
        "--artman-status-shipped-border": "#B7D4C6",
        "--artman-status-delivered-bg": "#E7F3E8",
        "--artman-status-delivered-fg": "#1D4B23",
        "--artman-status-delivered-border": "#B7D4BA",
        "--artman-status-success-bg": "#E7F3E8",
        "--artman-status-success-fg": "#1D4B23",
        "--artman-status-success-border": "#B7D4BA",
        "--artman-status-danger-bg": "#FBE9E7",
        "--artman-status-danger-fg": "#8B1E16",
        "--artman-status-danger-border": "#E6B8B3",
        "--artman-status-error-bg": "#FBE9E7",
        "--artman-status-error-fg": "#8B1E16",
        "--artman-status-error-border": "#E6B8B3",
        "--artman-status-warning-bg": "#FEF3C7",
        "--artman-status-warning-fg": "#78350F",
        "--artman-status-warning-border": "#F5D08A",
      };

  return {
    "color-scheme": mode,
    "--brand-primary": tokens.primary,
    "--brand-secondary": tokens.secondary,
    "--brand-bg": tokens.bg,
    "--brand-text": tokens.text,
    "--brand-card": tokens.card,
    "--brand-button": tokens.button,
    "--brand-button-text": tokens.buttonText,
    "--brand-border": tokens.border,
    "--brand-accent": tokens.secondary,
    "--brand-line": tokens.border,

    "--artman-bg": tokens.bg,
    "--artman-surface": tokens.bg,
    "--artman-card": tokens.card,
    "--artman-white": tokens.card,
    "--artman-soft": softBg,
    "--artman-border": tokens.border,
    "--artman-ivory": tokens.bg,
    "--artman-ivory-elevated": elevatedBg,
    "--artman-sand": sandBg,
    "--artman-sand-soft": softBg,
    "--artman-sand-strong": sandStrong,
    "--artman-ink": tokens.text,
    "--artman-ink-muted": inkMuted,
    "--artman-charcoal": tokens.primary,
    "--artman-charcoal-soft": primaryHover,
    "--artman-primary-ink": primaryInk,
    "--artman-gold": tokens.secondary,
    "--artman-gold-median": tokens.secondary,
    "--artman-gold-hover": buttonHover,
    "--artman-gold-soft": secondarySoft,
    "--artman-gold-border": secondaryBorder,
    "--artman-gold-ink": secondaryInk,
    "--artman-btn-bg": tokens.button,
    "--artman-btn-fg": buttonFg,
    "--artman-btn-hover": buttonHover,
    "--artman-action-bg": tokens.primary,
    "--artman-action-fg": primaryInk,
    "--artman-action-hover": primaryHover,
    "--artman-focus-ring": isDark ? tokens.button : tokens.primary,
    "--artman-disabled-bg": isDark ? "#2D2B31" : "#E4E2DC",
    "--artman-disabled-fg": isDark ? "#878491" : "#6F6C74",
    "--artman-selected-bg": secondarySoft,
    "--artman-selected-fg": tokens.text,
    "--artman-selected-border": tokens.secondary,
    "--artman-forest": tokens.primary,
    "--artman-forest-hover": primaryHover,
    "--artman-forest-soft": secondarySoft,
    "--artman-forest-border": secondaryBorder,
    "--artman-inverse-bg": inverseSurface,
    "--artman-inverse-fg": inverseInk,
    "--artman-header-bg": hexToRgba(tokens.bg, 0.94),
    "--artman-bottom-nav-bg": hexToRgba(tokens.bg, 0.95),
    /* Soft neutral studio frame for opaque near-white product WebPs (no invert/blinding white) */
    "--artman-media-bg": isDark ? "#E2DFD8" : "#F4F2EC",
    "--artman-hero-frame-bg": isDark ? elevatedBg : tokens.primary,
    "--artman-hero-stage-bg": isDark ? "#E2DFD8" : "#FFFFFF",
    "--artman-shadow-soft": isDark
      ? "0 2px 14px rgba(0, 0, 0, 0.34)"
      : "0 2px 12px rgba(30, 28, 31, 0.045)",
    "--artman-shadow-card": isDark
      ? "0 12px 32px rgba(0, 0, 0, 0.46)"
      : "0 12px 30px rgba(30, 28, 31, 0.075)",
    "--artman-shadow-elevated": isDark
      ? "0 18px 44px rgba(0, 0, 0, 0.58)"
      : "0 18px 44px rgba(30, 28, 31, 0.12)",
    ...pastelVars,
    ...statusVars,
  };
}

function serializeVars(vars: Record<string, string>): string {
  return Object.entries(vars)
    .map(([k, v]) => `  ${k}: ${v};`)
    .join("\n");
}

/**
 * Generates an inline CSS stylesheet overriding both light & dark custom properties.
 * Safe for SSR `<style id="artman-theme-vars">` injection and zero-flash reloads.
 */
export function buildThemeCssString(config: ThemeConfig): string {
  const lightVars = deriveCssVarsForPalette(config.light, "light");
  const darkVars = deriveCssVarsForPalette(config.dark, "dark");

  return [
    `:root,\n[data-theme="light"],\n.artman-surface[data-admin-theme="light"] {\n${serializeVars(lightVars)}\n}`,
    `html.dark,\n[data-theme="dark"],\n[data-admin-theme="dark"],\n.artman-surface[data-admin-theme="dark"] {\n${serializeVars(darkVars)}\n}`,
    `@media (prefers-color-scheme: dark) {\n  html:not([data-theme="light"]) {\n${serializeVars(darkVars)}\n  }\n}`,
  ].join("\n");
}

/**
 * Tiny synchronous FOUC-prevention script injected in `<head>`.
 * Resolves `light` / `dark` / `system` BEFORE first paint with zero dependencies.
 */
export const THEME_INIT_SCRIPT = `(function(){try{var k="${THEME_STORAGE_KEY}";var m=localStorage.getItem(k);if(m!=="light"&&m!=="dark"&&m!=="system"){m="system";}var r=m==="system"?(window.matchMedia&&window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"):m;var d=document.documentElement;d.setAttribute("data-theme",r);d.setAttribute("data-theme-mode",m);d.classList.toggle("dark",r==="dark");d.style.colorScheme=r;var meta=document.querySelector('meta[name="color-scheme"]');if(meta){meta.setAttribute("content",m==="system"?"light dark":r);}if(m!=="system"){var c=r==="dark"?"${DEFAULT_THEME_CONFIG.dark.bg}":"${DEFAULT_THEME_CONFIG.light.bg}";var tms=document.querySelectorAll('meta[name="theme-color"]:not([data-dynamic="true"])');for(var i=0;i<tms.length;i++){var t=tms[i];if(!t.hasAttribute("data-orig-media")&&t.hasAttribute("media")){t.setAttribute("data-orig-media",t.getAttribute("media"));}t.removeAttribute("media");t.setAttribute("content",c);}}}catch(e){}})();`;
