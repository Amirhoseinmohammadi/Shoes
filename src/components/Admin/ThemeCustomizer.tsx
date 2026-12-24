"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  DEFAULT_THEME_CONFIG,
  THEME_PRESETS,
  deriveCssVarsForPalette,
  evaluatePaletteContrast,
  normalizeHex,
  sanitizeThemeConfig,
  type ContrastLevel,
  type PaletteTokens,
  type ResolvedTheme,
  type ThemeConfig,
} from "@/lib/theme-system";
import { useArtmanTheme } from "@/contexts/ThemeContext";
import {
  ArtmanBadge,
  ArtmanButton,
  ArtmanCard,
  formatFaNumber,
  formatToman,
} from "@/components/artman/ui";
import {
  SwatchIcon,
  SunIcon,
  MoonIcon,
  EyeIcon,
  EyeSlashIcon,
  CheckCircleIcon,
  ExclamationTriangleIcon,
  ArrowUturnRightIcon,
  ArrowPathIcon,
  SparklesIcon,
  ShieldCheckIcon,
} from "@heroicons/react/24/outline";
import toast from "react-hot-toast";

const PALETTE_FIELDS: ReadonlyArray<{
  key: keyof PaletteTokens;
  label: string;
  hint: string;
}> = [
  { key: "primary", label: "رنگ اصلی", hint: "تیترهای کلیدی، آیکون‌ها و تاکید اصلی" },
  { key: "secondary", label: "رنگ مکمل", hint: "نوارها، نشان‌ها و جزئیات برند" },
  { key: "bg", label: "پس‌زمینه", hint: "سطح اصلی صفحات سایت" },
  { key: "text", label: "متن اصلی", hint: "رنگ متن‌های خوانا روی پس‌زمینه" },
  { key: "card", label: "پس‌زمینه کارت‌ها", hint: "کارت محصولات، فرم‌ها و پنل‌ها" },
  { key: "button", label: "پس‌زمینه دکمه‌ها", hint: "دکمهٔ اقدام اصلی در فروشگاه و مدیریت" },
  { key: "buttonText", label: "متن دکمه‌ها", hint: "رنگ نوشته داخل دکمهٔ اصلی" },
  { key: "border", label: "حاشیه و خطوط", hint: "خطوط جداکننده و کادر کارت‌ها" },
];

type RawPaletteInputs = Record<keyof PaletteTokens, string>;

function toRawPalette(tokens: PaletteTokens): RawPaletteInputs {
  return {
    primary: tokens.primary,
    secondary: tokens.secondary,
    bg: tokens.bg,
    text: tokens.text,
    card: tokens.card,
    button: tokens.button,
    buttonText: tokens.buttonText,
    border: tokens.border,
  };
}

function formatRatioFa(ratio: number): string {
  return `${ratio.toLocaleString("fa-IR", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 2,
  })}:۱`;
}

const CONTRAST_LEVEL_META: Record<
  ContrastLevel,
  { label: string; tone: "forest" | "gold" | "pending" | "danger"; bg: string; fg: string; border: string }
> = {
  AAA: {
    label: "AAA",
    tone: "forest",
    bg: "var(--artman-status-delivered-bg)",
    fg: "var(--artman-status-delivered-fg)",
    border: "var(--artman-status-delivered-border)",
  },
  AA: {
    label: "AA",
    tone: "forest",
    bg: "var(--artman-status-shipped-bg)",
    fg: "var(--artman-status-shipped-fg)",
    border: "var(--artman-status-shipped-border)",
  },
  AA_LARGE: {
    label: "AA درشت",
    tone: "pending",
    bg: "var(--artman-status-warning-bg)",
    fg: "var(--artman-status-warning-fg)",
    border: "var(--artman-status-warning-border)",
  },
  FAIL: {
    label: "کنتراست نامناسب",
    tone: "danger",
    bg: "var(--artman-status-danger-bg)",
    fg: "var(--artman-status-danger-fg)",
    border: "var(--artman-status-danger-border)",
  },
};

export interface ThemeCustomizerProps {
  initialThemeConfig?: ThemeConfig;
  initialHasPrevious?: boolean;
  onThemeUpdated?: (saved: ThemeConfig, hasPrevious: boolean) => void;
}

export default function ThemeCustomizer({
  initialThemeConfig,
  initialHasPrevious = false,
  onThemeUpdated,
}: ThemeCustomizerProps) {
  const { setThemeConfig, applyLivePreview, resolvedTheme } = useArtmanTheme();

  const [activeMode, setActiveMode] = useState<ResolvedTheme>("light");
  const [draft, setDraft] = useState<ThemeConfig>(
    initialThemeConfig ?? DEFAULT_THEME_CONFIG,
  );
  const [rawInputs, setRawInputs] = useState<Record<ResolvedTheme, RawPaletteInputs>>(
    () => ({
      light: toRawPalette((initialThemeConfig ?? DEFAULT_THEME_CONFIG).light),
      dark: toRawPalette((initialThemeConfig ?? DEFAULT_THEME_CONFIG).dark),
    }),
  );
  const [hasPrevious, setHasPrevious] = useState(initialHasPrevious);
  const [hasSavedPreview, setHasSavedPreview] = useState(false);
  const [livePreviewOn, setLivePreviewOn] = useState(false);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [loadedFromServer, setLoadedFromServer] = useState(
    Boolean(initialThemeConfig),
  );

  const tabRefs = useRef<Record<ResolvedTheme, HTMLButtonElement | null>>({
    light: null,
    dark: null,
  });
  const applyLivePreviewRef = useRef(applyLivePreview);
  useEffect(() => {
    applyLivePreviewRef.current = applyLivePreview;
  }, [applyLivePreview]);

  // Sync if parent finishes loading settings
  useEffect(() => {
    if (!initialThemeConfig) return;
    setDraft(initialThemeConfig);
    setRawInputs({
      light: toRawPalette(initialThemeConfig.light),
      dark: toRawPalette(initialThemeConfig.dark),
    });
    setLoadedFromServer(true);
  }, [initialThemeConfig]);

  useEffect(() => {
    setHasPrevious(initialHasPrevious);
  }, [initialHasPrevious]);

  // Standalone fallback load if parent didn't pass initialThemeConfig
  useEffect(() => {
    if (loadedFromServer) return;
    let cancelled = false;
    fetch("/api/admin/settings", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (cancelled) return;
        const s = data?.settings ?? data?.data?.settings;
        const serverConfig =
          sanitizeThemeConfig(s?.previewThemeConfig ?? s?.themeConfig ?? s?.publishedPalette) ??
          DEFAULT_THEME_CONFIG;
        setDraft(serverConfig);
        setRawInputs({
          light: toRawPalette(serverConfig.light),
          dark: toRawPalette(serverConfig.dark),
        });
        setHasPrevious(Boolean(s?.previousThemeConfig ?? s?.previousPalette));
        setHasSavedPreview(Boolean(s?.previewThemeConfig ?? s?.previewPalette));
        setLoadedFromServer(true);
      })
      .catch(() => {
        if (!cancelled) setLoadedFromServer(true);
      });
    return () => {
      cancelled = true;
    };
  }, [loadedFromServer]);

  // Clean up live preview on unmount so unsaved edits never leak across pages
  useEffect(() => {
    return () => {
      applyLivePreviewRef.current(null);
    };
  }, []);

  // Validate every raw HEX input for both light & dark modes
  const invalidFields = useMemo(() => {
    const errors: Record<ResolvedTheme, Partial<Record<keyof PaletteTokens, string>>> = {
      light: {},
      dark: {},
    };
    for (const mode of ["light", "dark"] as const) {
      for (const { key } of PALETTE_FIELDS) {
        const val = rawInputs[mode][key];
        if (!normalizeHex(val)) {
          errors[mode][key] = "کد رنگ معتبر نیست (مثال: #C9AF0F)";
        }
      }
    }
    return errors;
  }, [rawInputs]);

  const invalidCount = useMemo(
    () =>
      Object.keys(invalidFields.light).length +
      Object.keys(invalidFields.dark).length,
    [invalidFields],
  );
  const hasInvalidHex = invalidCount > 0;

  // Push draft updates to live site preview whenever enabled and valid
  useEffect(() => {
    if (livePreviewOn && !hasInvalidHex) {
      applyLivePreview(draft);
    }
  }, [livePreviewOn, draft, hasInvalidHex, applyLivePreview]);

  const activeTokens = draft[activeMode];

  const contrastItems = useMemo(
    () => evaluatePaletteContrast(activeTokens),
    [activeTokens],
  );
  const contrastFailures = useMemo(
    () => contrastItems.filter((item) => !item.ok),
    [contrastItems],
  );

  const previewVars = useMemo(
    () => deriveCssVarsForPalette(activeTokens, activeMode),
    [activeTokens, activeMode],
  );

  const handleApplyPreset = useCallback(
    (presetId: (typeof THEME_PRESETS)[number]["id"]) => {
      const preset = THEME_PRESETS.find((p) => p.id === presetId);
      if (!preset) return;
      const next: ThemeConfig = {
        version: 2,
        presetId: preset.id,
        light: { ...preset.light },
        dark: { ...preset.dark },
      };
      setDraft(next);
      setRawInputs({
        light: toRawPalette(next.light),
        dark: toRawPalette(next.dark),
      });
      toast.success(`پالت «${preset.nameFa}» روی پیش‌نویس اعمال شد`);
    },
    [],
  );

  const handleColorInput = useCallback(
    (mode: ResolvedTheme, key: keyof PaletteTokens, value: string) => {
      const cleaned = value.trimStart();
      setRawInputs((prev) => ({
        ...prev,
        [mode]: { ...prev[mode], [key]: cleaned },
      }));
      const normalized = normalizeHex(cleaned);
      if (normalized) {
        setDraft((prev) => ({
          ...prev,
          presetId: "custom",
          [mode]: {
            ...prev[mode],
            [key]: normalized,
          },
        }));
      }
    },
    [],
  );

  const handlePickerChange = useCallback(
    (mode: ResolvedTheme, key: keyof PaletteTokens, value: string) => {
      const normalized = normalizeHex(value);
      if (!normalized) return;
      setRawInputs((prev) => ({
        ...prev,
        [mode]: { ...prev[mode], [key]: normalized },
      }));
      setDraft((prev) => ({
        ...prev,
        presetId: "custom",
        [mode]: {
          ...prev[mode],
          [key]: normalized,
        },
      }));
    },
    [],
  );

  const handleToggleLivePreview = useCallback(() => {
    if (livePreviewOn) {
      setLivePreviewOn(false);
      applyLivePreview(null);
      toast("پیش‌نمایش زنده لغو شد");
      return;
    }
    if (hasInvalidHex) {
      toast.error("ابتدا کدهای رنگ نامعتبر را اصلاح کنید.");
      return;
    }
    setLivePreviewOn(true);
    applyLivePreview(draft);
    toast.success("پیش‌نمایش زنده روی کل سایت فعال شد (بدون ذخیره در پایگاه داده)");
  }, [livePreviewOn, hasInvalidHex, applyLivePreview, draft]);

  const handleCancelLivePreview = useCallback(() => {
    setLivePreviewOn(false);
    applyLivePreview(null);
    toast("پیش‌نمایش زنده لغو شد");
  }, [applyLivePreview]);

  const handleTabKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (
      e.key === "ArrowLeft" ||
      e.key === "ArrowRight" ||
      e.key === "Home" ||
      e.key === "End"
    ) {
      e.preventDefault();
      let next: ResolvedTheme = activeMode;
      if (e.key === "Home") next = "light";
      else if (e.key === "End") next = "dark";
      else next = activeMode === "light" ? "dark" : "light";
      setActiveMode(next);
      tabRefs.current[next]?.focus();
    }
  };

  const runPaletteAction = async (
    action:
      | "PUBLISH_PALETTE"
      | "PREVIEW_PALETTE"
      | "ROLLBACK_PALETTE"
      | "RESET_PALETTE",
  ) => {
    if (
      (action === "PUBLISH_PALETTE" || action === "PREVIEW_PALETTE") &&
      hasInvalidHex
    ) {
      toast.error("لطفاً پیش از ذخیره، کدهای رنگ HEX نامعتبر را اصلاح کنید.");
      return;
    }

    try {
      setBusyAction(action);
      const payload =
        action === "PUBLISH_PALETTE" || action === "PREVIEW_PALETTE"
          ? { action, themeConfig: draft }
          : { action };

      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => null);
      const s = data?.settings ?? data?.data?.settings;
      if (!res.ok || !data?.success || !s) {
        toast.error(data?.error || "خطا در اجرای عملیات پالت رنگ");
        return;
      }

      const savedConfig =
        sanitizeThemeConfig(s.themeConfig ?? s.publishedPalette) ??
        DEFAULT_THEME_CONFIG;
      const nextHasPrevious = Boolean(
        s.previousThemeConfig ?? s.previousPalette,
      );
      setHasPrevious(nextHasPrevious);
      setHasSavedPreview(Boolean(s.previewThemeConfig ?? s.previewPalette));

      if (action === "PREVIEW_PALETTE") {
        toast.success("پیش‌نمایش پالت ذخیره شد (فروشگاه عمومی تغییر نکرد)");
      } else {
        setDraft(savedConfig);
        setRawInputs({
          light: toRawPalette(savedConfig.light),
          dark: toRawPalette(savedConfig.dark),
        });
        setLivePreviewOn(false);
        setThemeConfig(savedConfig);
        onThemeUpdated?.(savedConfig, nextHasPrevious);
        toast.success(
          action === "PUBLISH_PALETTE"
            ? "تنظیمات ظاهری ذخیره و به‌صورت سراسری اعمال شد"
            : action === "ROLLBACK_PALETTE"
              ? "پالت قبلی با موفقیت بازگردانی شد"
              : "پالت پیش‌فرض آرتمن شوز بازگردانی شد",
        );
      }
    } catch {
      toast.error("خطای ارتباط با سرور هنگام ذخیره پالت");
    } finally {
      setBusyAction(null);
    }
  };

  const activePresetLabel = useMemo(() => {
    if (draft.presetId === "custom") return "سفارشی";
    return (
      THEME_PRESETS.find((p) => p.id === draft.presetId)?.nameFa ??
      "اصالت آرتمن شوز"
    );
  }, [draft.presetId]);

  const busy = busyAction !== null;

  return (
    <ArtmanCard
      tone="ivory"
      className="space-y-6 border-[var(--artman-border)] bg-[var(--artman-card)] text-[var(--artman-ink)]"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--artman-border)] pb-4">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <SwatchIcon
              className="h-5 w-5 shrink-0 text-[var(--artman-gold-ink)]"
              aria-hidden="true"
            />
            <h2 className="text-base font-bold text-[var(--artman-ink)] sm:text-lg">
              تنظیمات ظاهری و رنگ‌بندی سراسری
            </h2>
            <ArtmanBadge tone="forest" label={`پالت: ${activePresetLabel}`} />
          </div>
          <p className="text-xs leading-6 text-[var(--artman-ink-muted)]">
            ویرایش مستقل پالت روشن و تاریک برای فروشگاه و پنل مدیریت آرتمن شوز؛
            تغییرات بلافاصله پس از ذخیره روی کل سایت اعمال می‌شوند.
          </p>
        </div>

        <button
          type="button"
          onClick={handleToggleLivePreview}
          disabled={!livePreviewOn && hasInvalidHex}
          className={`inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-[14px] border px-4 py-2 text-xs font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto ${
            livePreviewOn
              ? "border-[var(--artman-status-warning-border)] bg-[var(--artman-status-warning-bg)] text-[var(--artman-status-warning-fg)]"
              : "border-[var(--artman-gold-border)] bg-[var(--artman-gold-soft)] text-[var(--artman-gold-ink)] hover:border-[var(--artman-gold)]"
          }`}
        >
          {livePreviewOn ? (
            <>
              <EyeSlashIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>توقف پیش‌نمایش زنده</span>
            </>
          ) : (
            <>
              <EyeIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>پیش‌نمایش زنده روی کل سایت</span>
            </>
          )}
        </button>
      </div>

      {/* Active Live Preview Banner */}
      {livePreviewOn && (
        <div
          role="status"
          aria-live="polite"
          className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-[var(--artman-status-warning-border)] bg-[var(--artman-status-warning-bg)] px-4 py-3 text-xs text-[var(--artman-status-warning-fg)]"
        >
          <div className="flex min-w-0 items-center gap-2">
            <SparklesIcon className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span className="font-semibold leading-5">
              پیش‌نمایش زنده فعال است؛ این تغییرات هنوز در پایگاه داده ذخیره
              نشده‌اند و در صورت خروج از این صفحه لغو می‌شوند.
              {` (حالت فعلی مرورگر: ${resolvedTheme === "dark" ? "تاریک" : "روشن"})`}
            </span>
          </div>
          <ArtmanButton
            variant="outline"
            onClick={handleCancelLivePreview}
            className="min-h-[38px] shrink-0 px-3 py-1.5 text-xs font-bold"
          >
            لغو پیش‌نمایش
          </ArtmanButton>
        </div>
      )}

      {/* Saved DB Preview Notice */}
      {hasSavedPreview && !livePreviewOn && (
        <div className="flex items-start gap-2 rounded-[14px] border border-[var(--artman-gold-border)] bg-[var(--artman-gold-soft)] px-4 py-3 text-xs leading-5 text-[var(--artman-ink)]">
          <SparklesIcon
            className="mt-0.5 h-4 w-4 shrink-0 text-[var(--artman-gold-ink)]"
            aria-hidden="true"
          />
          <span>
            یک نسخهٔ پیش‌نمایش ذخیره‌شده روی سرور موجود است؛ برای انتشار سراسری
            روی «ذخیره و اعمال سراسری» بزنید.
          </span>
        </div>
      )}

      {/* Invalid HEX Banner */}
      {hasInvalidHex && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-[14px] border border-[var(--artman-status-danger-border)] bg-[var(--artman-status-danger-bg)] px-4 py-3 text-xs font-semibold leading-5 text-[var(--artman-status-danger-fg)]"
        >
          <ExclamationTriangleIcon
            className="mt-0.5 h-5 w-5 shrink-0"
            aria-hidden="true"
          />
          <span>
            {formatFaNumber(invalidCount)} کد رنگ نامعتبر وجود دارد. برای فعال
            شدن ذخیره و پیش‌نمایش زنده، تمام کدها را با فرمت{" "}
            <span dir="ltr" className="artman-ltr font-mono">
              #RRGGBB
            </span>{" "}
            وارد کنید.
          </span>
        </div>
      )}

      {/* 5 Preset Palette Cards */}
      <section aria-labelledby="theme-presets-heading" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3
            id="theme-presets-heading"
            className="text-sm font-bold text-[var(--artman-ink)]"
          >
            پالت‌های آمادهٔ برند
          </h3>
          <span className="text-[11px] text-[var(--artman-ink-muted)]">
            با یک کلیک روی پیش‌نویس روشن و تاریک اعمال می‌شود
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-5">
          {THEME_PRESETS.map((preset) => {
            const isSelected = draft.presetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                aria-pressed={isSelected}
                onClick={() => handleApplyPreset(preset.id)}
                className={`group flex min-h-[112px] w-full min-w-0 cursor-pointer flex-col justify-between rounded-[16px] border p-3 text-right transition-all ${
                  isSelected
                    ? "border-[var(--artman-gold)] bg-[var(--artman-gold-soft)] shadow-[var(--artman-shadow-soft)] ring-2 ring-[var(--artman-gold)]/50"
                    : "border-[var(--artman-border)] bg-[var(--artman-soft)] hover:border-[var(--artman-gold-border)] hover:bg-[var(--artman-card)]"
                }`}
              >
                <div className="flex w-full items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="truncate text-xs font-bold text-[var(--artman-ink)]">
                      {preset.nameFa}
                    </div>
                    <div
                      dir="ltr"
                      className="artman-ltr truncate text-[10px] font-medium text-[var(--artman-ink-muted)]"
                    >
                      {preset.nameEn}
                    </div>
                  </div>
                  {isSelected && (
                    <CheckCircleIcon
                      className="h-4 w-4 shrink-0 text-[var(--artman-gold-ink)]"
                      aria-hidden="true"
                    />
                  )}
                </div>

                {/* Dual Light + Dark swatch chips */}
                <div className="mt-3 w-full space-y-1.5">
                  <div className="flex w-full items-center gap-1.5" aria-label="رنگ‌های حالت روشن">
                    <span className="w-9 shrink-0 text-[10px] font-medium text-[var(--artman-ink-muted)]">
                      روشن
                    </span>
                    <div className="flex min-w-0 flex-1 items-center gap-1">
                      {[
                        preset.light.bg,
                        preset.light.card,
                        preset.light.primary,
                        preset.light.button,
                        preset.light.secondary,
                      ].map((hex, i) => (
                        <span
                          key={`${preset.id}-l-${i}`}
                          className="h-4 min-w-0 flex-1 rounded-[5px] border border-black/15"
                          style={{ backgroundColor: hex }}
                          title={hex}
                        />
                      ))}
                    </div>
                  </div>
                  <div className="flex w-full items-center gap-1.5" aria-label="رنگ‌های حالت تاریک">
                    <span className="w-9 shrink-0 text-[10px] font-medium text-[var(--artman-ink-muted)]">
                      تاریک
                    </span>
                    <div className="flex min-w-0 flex-1 items-center gap-1">
                      {[
                        preset.dark.bg,
                        preset.dark.card,
                        preset.dark.primary,
                        preset.dark.button,
                        preset.dark.secondary,
                      ].map((hex, i) => (
                        <span
                          key={`${preset.id}-d-${i}`}
                          className="h-4 min-w-0 flex-1 rounded-[5px] border border-white/20"
                          style={{ backgroundColor: hex }}
                          title={hex}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Independent Mode Tabs */}
      <div className="space-y-4">
        <div
          role="tablist"
          aria-label="انتخاب حالت پالت رنگ برای ویرایش"
          className="inline-flex w-full rounded-[14px] border border-[var(--artman-border)] bg-[var(--artman-soft)] p-1 sm:w-auto"
        >
          {(
            [
              { id: "light", label: "پالت روشن", Icon: SunIcon },
              { id: "dark", label: "پالت تاریک", Icon: MoonIcon },
            ] as const
          ).map(({ id, label, Icon }) => {
            const selected = activeMode === id;
            const modeHasError = Object.keys(invalidFields[id]).length > 0;
            return (
              <button
                key={id}
                ref={(el) => {
                  tabRefs.current[id] = el;
                }}
                id={`theme-tab-${id}`}
                type="button"
                role="tab"
                aria-selected={selected}
                aria-controls={`theme-panel-${id}`}
                tabIndex={selected ? 0 : -1}
                onClick={() => setActiveMode(id)}
                onKeyDown={handleTabKeyDown}
                className={`inline-flex min-h-[44px] flex-1 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-[11px] px-4 py-2 text-xs font-bold transition-colors sm:flex-none sm:text-sm ${
                  selected
                    ? "bg-[var(--artman-card)] text-[var(--artman-ink)] shadow-[var(--artman-shadow-soft)]"
                    : "text-[var(--artman-ink-muted)] hover:text-[var(--artman-ink)]"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{label}</span>
                {modeHasError && (
                  <span
                    className="h-2 w-2 rounded-full bg-[var(--artman-status-danger-fg)]"
                    aria-label="دارای خطای کد رنگ"
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* Active Mode Tab Panel */}
        <div
          id={`theme-panel-${activeMode}`}
          role="tabpanel"
          aria-labelledby={`theme-tab-${activeMode}`}
          className="grid grid-cols-1 gap-6 xl:grid-cols-12"
        >
          {/* 8 Color Pickers + HEX Inputs */}
          <div className="min-w-0 space-y-4 xl:col-span-7">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {PALETTE_FIELDS.map((field) => {
                const rawVal = rawInputs[activeMode][field.key];
                const errorText = invalidFields[activeMode][field.key];
                const pickerVal =
                  normalizeHex(rawVal) ?? activeTokens[field.key];
                const hexInputId = `hex-${activeMode}-${field.key}`;
                const colorInputId = `color-${activeMode}-${field.key}`;

                return (
                  <div
                    key={`${activeMode}-${field.key}`}
                    className={`min-w-0 rounded-[14px] border p-3 transition-colors ${
                      errorText
                        ? "border-[var(--artman-status-danger-fg)] bg-[var(--artman-status-danger-bg)]/40"
                        : "border-[var(--artman-border)] bg-[var(--artman-soft)]"
                    }`}
                  >
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <label
                        htmlFor={hexInputId}
                        className="text-xs font-bold text-[var(--artman-ink)]"
                      >
                        {field.label}
                      </label>
                      <span
                        className="h-3.5 w-3.5 shrink-0 rounded-full border border-[var(--artman-border)]"
                        style={{ backgroundColor: pickerVal }}
                        aria-hidden="true"
                      />
                    </div>

                    <div className="flex min-w-0 items-center gap-2">
                      <label
                        htmlFor={colorInputId}
                        className="sr-only"
                      >
                        انتخاب‌گر رنگ {field.label}
                      </label>
                      <input
                        id={colorInputId}
                        type="color"
                        value={pickerVal}
                        onChange={(e) =>
                          handlePickerChange(activeMode, field.key, e.target.value)
                        }
                        className="h-11 w-12 shrink-0 cursor-pointer rounded-[10px] border border-[var(--artman-border)] bg-transparent p-0.5"
                      />
                      <input
                        id={hexInputId}
                        type="text"
                        dir="ltr"
                        spellCheck={false}
                        autoComplete="off"
                        maxLength={7}
                        placeholder="#RRGGBB"
                        value={rawVal}
                        aria-invalid={Boolean(errorText)}
                        aria-describedby={errorText ? `${hexInputId}-err` : undefined}
                        onChange={(e) =>
                          handleColorInput(activeMode, field.key, e.target.value)
                        }
                        className={`artman-ltr min-h-[44px] w-full min-w-0 rounded-[10px] border bg-[var(--artman-card)] px-3 py-2 font-mono text-xs font-semibold text-[var(--artman-ink)] uppercase ${
                          errorText
                            ? "border-[var(--artman-status-danger-fg)]"
                            : "border-[var(--artman-sand-strong)]"
                        }`}
                      />
                    </div>

                    {errorText ? (
                      <p
                        id={`${hexInputId}-err`}
                        role="alert"
                        className="mt-1.5 text-[11px] font-medium text-[var(--artman-status-danger-fg)]"
                      >
                        {errorText}
                      </p>
                    ) : (
                      <p className="mt-1.5 truncate text-[10px] text-[var(--artman-ink-muted)]">
                        {field.hint}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>

            {/* WCAG AA Contrast Warning Panel */}
            <section
              aria-label="بررسی خوانایی و کنتراست WCAG AA"
              className="space-y-3 rounded-[16px] border border-[var(--artman-border)] bg-[var(--artman-soft)] p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ShieldCheckIcon
                    className={`h-5 w-5 shrink-0 ${
                      contrastFailures.length > 0
                        ? "text-[var(--artman-status-danger-fg)]"
                        : "text-[var(--artman-status-delivered-fg)]"
                    }`}
                    aria-hidden="true"
                  />
                  <h3 className="text-xs font-bold text-[var(--artman-ink)] sm:text-sm">
                    بررسی کنتراست و خوانایی (WCAG AA)
                  </h3>
                </div>
                <span
                  className="inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold"
                  style={
                    contrastFailures.length > 0
                      ? {
                          backgroundColor: "var(--artman-status-danger-bg)",
                          color: "var(--artman-status-danger-fg)",
                          borderColor: "var(--artman-status-danger-border)",
                        }
                      : {
                          backgroundColor: "var(--artman-status-delivered-bg)",
                          color: "var(--artman-status-delivered-fg)",
                          borderColor: "var(--artman-status-delivered-border)",
                        }
                  }
                >
                  {contrastFailures.length > 0
                    ? `${formatFaNumber(contrastFailures.length)} هشدار خوانایی`
                    : "خوانایی مطلوب"}
                </span>
              </div>

              {contrastFailures.length > 0 && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-[12px] border border-[var(--artman-status-warning-border)] bg-[var(--artman-status-warning-bg)] px-3 py-2.5 text-xs leading-5 text-[var(--artman-status-warning-fg)]"
                >
                  <ExclamationTriangleIcon
                    className="mt-0.5 h-4 w-4 shrink-0"
                    aria-hidden="true"
                  />
                  <span>
                    یکی یا چند ترکیب رنگ این حالت از حداقل استاندارد خوانایی
                    WCAG AA پایین‌تر هستند. پیش از انتشار سراسری، تیرگی/روشنی
                    رنگ متن یا پس‌زمینه را تنظیم کنید.
                  </span>
                </div>
              )}

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {contrastItems.map((item) => {
                  const meta = CONTRAST_LEVEL_META[item.level];
                  return (
                    <div
                      key={item.id}
                      className="flex min-w-0 items-center justify-between gap-2 rounded-[12px] border border-[var(--artman-border)] bg-[var(--artman-card)] px-3 py-2"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <span
                          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[8px] border border-black/10 text-[11px] font-bold"
                          style={{
                            backgroundColor: item.bg,
                            color: item.fg,
                          }}
                          aria-hidden="true"
                        >
                          آ
                        </span>
                        <div className="min-w-0">
                          <div className="truncate text-[11px] font-semibold text-[var(--artman-ink)]">
                            {item.labelFa}
                          </div>
                          <div className="artman-tabular text-[11px] font-bold text-[var(--artman-ink-muted)]">
                            نسبت {formatRatioFa(item.ratio)}
                          </div>
                        </div>
                      </div>
                      <span
                        className="shrink-0 whitespace-nowrap rounded-full border px-2 py-0.5 text-[10px] font-bold"
                        style={{
                          backgroundColor: meta.bg,
                          color: meta.fg,
                          borderColor: meta.border,
                        }}
                      >
                        {meta.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>

          {/* Embedded Live Preview Card in Selected Mode Draft Colors */}
          <div className="min-w-0 xl:col-span-5">
            <div className="sticky top-20 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[var(--artman-ink)]">
                  پیش‌نمایش زندهٔ {activeMode === "light" ? "پالت روشن" : "پالت تاریک"}
                </span>
                <span className="text-[11px] text-[var(--artman-ink-muted)]">
                  رنگ‌های وضعیت همیشه متمایز می‌مانند
                </span>
              </div>

              <div
                aria-label={`نمونه زنده رابط کاربری در ${activeMode === "light" ? "پالت روشن" : "پالت تاریک"}`}
                className="overflow-hidden rounded-[20px] border shadow-[var(--artman-shadow-card)]"
                style={{
                  backgroundColor: activeTokens.bg,
                  color: activeTokens.text,
                  borderColor: activeTokens.border,
                }}
              >
                {/* Sample Header Bar */}
                <div
                  className="flex items-center justify-between gap-2 border-b px-4 py-3"
                  style={{
                    backgroundColor: activeTokens.card,
                    borderColor: activeTokens.border,
                  }}
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[8px] text-xs font-extrabold"
                      style={{
                        backgroundColor: activeTokens.primary,
                        color: previewVars["--artman-primary-ink"],
                      }}
                      aria-hidden="true"
                    >
                      A
                    </span>
                    <span
                      className="truncate text-sm font-extrabold"
                      style={{ color: activeTokens.text }}
                    >
                      آرتمن شوز
                    </span>
                  </div>
                  <span
                    className="shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-bold"
                    style={{
                      backgroundColor: previewVars["--artman-gold-soft"],
                      color: previewVars["--artman-gold-ink"],
                      border: `1px solid ${previewVars["--artman-gold-border"]}`,
                    }}
                  >
                    فروش عمده
                  </span>
                </div>

                {/* Secondary Accent Strip */}
                <div
                  className="h-1 w-full"
                  style={{ backgroundColor: activeTokens.secondary }}
                  aria-hidden="true"
                />

                {/* Sample Product Card Body */}
                <div className="space-y-4 p-4">
                  <div
                    className="space-y-3 rounded-[16px] border p-4"
                    style={{
                      backgroundColor: activeTokens.card,
                      borderColor: activeTokens.border,
                    }}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 space-y-1">
                        <div
                          className="truncate text-sm font-bold"
                          style={{ color: activeTokens.text }}
                        >
                          کتانی ورزشی عمده نمونه
                        </div>
                        <div
                          className="text-[11px]"
                          style={{ color: previewVars["--artman-ink-muted"] }}
                        >
                          هر کارتن یک رنگ، با سایزبندی متنوع (۱۲ جفت)
                        </div>
                      </div>
                      <span
                        className="h-4 w-4 shrink-0 rounded-full border"
                        style={{
                          backgroundColor: activeTokens.secondary,
                          borderColor: activeTokens.border,
                        }}
                        aria-hidden="true"
                      />
                    </div>

                    <div
                      className="artman-tabular flex items-baseline justify-between gap-2 border-t pt-3"
                      style={{ borderColor: activeTokens.border }}
                    >
                      <span
                        className="text-base font-extrabold"
                        style={{ color: activeTokens.primary }}
                      >
                        {formatToman(10_200_000)}
                      </span>
                      <span
                        className="text-[11px]"
                        style={{ color: previewVars["--artman-ink-muted"] }}
                      >
                        هر کارتن
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-2 pt-1">
                      <span
                        className="inline-flex min-h-[40px] flex-1 items-center justify-center rounded-[12px] px-4 py-2 text-xs font-bold"
                        style={{
                          backgroundColor: activeTokens.button,
                          color: activeTokens.buttonText,
                        }}
                      >
                        افزودن کارتن
                      </span>
                      <span
                        className="inline-flex min-h-[40px] flex-1 items-center justify-center rounded-[12px] border px-4 py-2 text-xs font-bold"
                        style={{
                          backgroundColor: "transparent",
                          color: activeTokens.text,
                          borderColor: activeTokens.border,
                        }}
                      >
                        مشاهده جزئیات
                      </span>
                    </div>
                  </div>

                  {/* Distinct Semantic Status Badges */}
                  <div className="space-y-2">
                    <div
                      className="text-[10px] font-semibold"
                      style={{ color: previewVars["--artman-ink-muted"] }}
                    >
                      نشانگرهای معنایی (مستقل از رنگ برند):
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <span
                        className="rounded-full border px-2.5 py-1 text-[11px] font-bold"
                        style={{
                          backgroundColor: previewVars["--artman-status-delivered-bg"],
                          color: previewVars["--artman-status-delivered-fg"],
                          borderColor: previewVars["--artman-status-delivered-border"],
                        }}
                      >
                        موفق / تحویل‌شده
                      </span>
                      <span
                        className="rounded-full border px-2.5 py-1 text-[11px] font-bold"
                        style={{
                          backgroundColor: previewVars["--artman-status-warning-bg"],
                          color: previewVars["--artman-status-warning-fg"],
                          borderColor: previewVars["--artman-status-warning-border"],
                        }}
                      >
                        هشدار / در انتظار
                      </span>
                      <span
                        className="rounded-full border px-2.5 py-1 text-[11px] font-bold"
                        style={{
                          backgroundColor: previewVars["--artman-status-danger-bg"],
                          color: previewVars["--artman-status-danger-fg"],
                          borderColor: previewVars["--artman-status-danger-border"],
                        }}
                      >
                        خطا / لغوشده
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Action Buttons Footer */}
      <div className="flex flex-col gap-2.5 border-t border-[var(--artman-border)] pt-5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-2.5">
          <ArtmanButton
            variant="primary"
            disabled={busy || hasInvalidHex}
            onClick={() => runPaletteAction("PUBLISH_PALETTE")}
            className="w-full font-bold sm:w-auto"
          >
            <CheckCircleIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              {busyAction === "PUBLISH_PALETTE"
                ? "در حال ذخیره و اعمال..."
                : "ذخیره و اعمال سراسری"}
            </span>
          </ArtmanButton>

          <ArtmanButton
            variant="outline"
            disabled={busy || hasInvalidHex}
            onClick={() => runPaletteAction("PREVIEW_PALETTE")}
            className="w-full sm:w-auto"
          >
            <EyeIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              {busyAction === "PREVIEW_PALETTE"
                ? "در حال ذخیره..."
                : "ذخیره پیش‌نمایش"}
            </span>
          </ArtmanButton>
        </div>

        <div className="flex flex-wrap gap-2.5">
          {hasPrevious && (
            <ArtmanButton
              variant="secondary"
              disabled={busy}
              onClick={() => runPaletteAction("ROLLBACK_PALETTE")}
              className="w-full sm:w-auto"
            >
              <ArrowUturnRightIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {busyAction === "ROLLBACK_PALETTE"
                  ? "در حال بازگردانی..."
                  : "بازگردانی پالت قبلی"}
              </span>
            </ArtmanButton>
          )}

          <ArtmanButton
            variant="ghost"
            disabled={busy}
            onClick={() => runPaletteAction("RESET_PALETTE")}
            className="w-full sm:w-auto"
          >
            <ArrowPathIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              {busyAction === "RESET_PALETTE"
                ? "در حال بازگردانی..."
                : "بازگردانی پیش‌فرض"}
            </span>
          </ArtmanButton>
        </div>
      </div>
    </ArtmanCard>
  );
}
