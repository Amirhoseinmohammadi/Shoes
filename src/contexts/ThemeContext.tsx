"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  DEFAULT_THEME_CONFIG,
  THEME_STORAGE_KEY,
  buildThemeCssString,
  type ResolvedTheme,
  type ThemeConfig,
  type ThemeMode,
} from "@/lib/theme-system";

export interface ThemeContextValue {
  mode: ThemeMode;
  resolvedTheme: ResolvedTheme;
  mounted: boolean;
  setMode: (mode: ThemeMode) => void;
  toggleLightDark: () => void;
  themeConfig: ThemeConfig;
  setThemeConfig: (config: ThemeConfig) => void;
  livePreviewActive: boolean;
  applyLivePreview: (config: ThemeConfig | null) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

function getSystemTheme(): ResolvedTheme {
  if (typeof window === "undefined" || !window.matchMedia) return "light";
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

function resolveMode(mode: ThemeMode): ResolvedTheme {
  return mode === "system" ? getSystemTheme() : mode;
}

function applyThemeAttributes(
  mode: ThemeMode,
  resolved: ResolvedTheme,
  animate: boolean,
) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;

  if (animate) {
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (!prefersReduced) {
      root.classList.add("artman-theme-transitioning");
      window.setTimeout(() => {
        root.classList.remove("artman-theme-transitioning");
      }, 280);
    }
  }

  root.setAttribute("data-theme", resolved);
  root.setAttribute("data-theme-mode", mode);
  root.classList.toggle("dark", resolved === "dark");
  root.style.colorScheme = resolved;

  const metaScheme = document.querySelector('meta[name="color-scheme"]');
  if (metaScheme) {
    metaScheme.setAttribute("content", mode === "system" ? "light dark" : resolved);
  }
}

function syncThemeColorMeta(
  config: ThemeConfig,
  mode: ThemeMode,
  resolved: ResolvedTheme,
) {
  if (typeof document === "undefined") return;
  const activeBg = resolved === "dark" ? config.dark.bg : config.light.bg;

  // Update static viewport theme-color metas so browser chrome honors explicit user overrides
  const staticMetas = document.querySelectorAll(
    'meta[name="theme-color"]:not([data-dynamic="true"])',
  );
  staticMetas.forEach((meta) => {
    if (!meta.hasAttribute("data-orig-media") && meta.hasAttribute("media")) {
      meta.setAttribute("data-orig-media", meta.getAttribute("media") || "");
    }
    const origMedia = meta.getAttribute("data-orig-media") || "";

    if (mode === "system") {
      if (origMedia) {
        meta.setAttribute("media", origMedia);
      }
      if (origMedia.includes("dark")) {
        meta.setAttribute("content", config.dark.bg);
      } else if (origMedia.includes("light")) {
        meta.setAttribute("content", config.light.bg);
      } else {
        meta.setAttribute("content", activeBg);
      }
    } else {
      // Remove stale prefers-color-scheme media query while user overrides OS theme
      meta.removeAttribute("media");
      meta.setAttribute("content", activeBg);
    }
  });

  // Always keep dynamic theme-color meta synced with active resolved background
  let themeColorMeta = document.querySelector(
    'meta[name="theme-color"][data-dynamic="true"]',
  );
  if (!themeColorMeta) {
    themeColorMeta = document.createElement("meta");
    themeColorMeta.setAttribute("name", "theme-color");
    themeColorMeta.setAttribute("data-dynamic", "true");
    document.head.appendChild(themeColorMeta);
  }
  themeColorMeta.setAttribute("content", activeBg);
}

function injectThemeStyle(config: ThemeConfig) {
  if (typeof document === "undefined") return;
  const id = "artman-theme-vars";
  let styleEl = document.getElementById(id) as HTMLStyleElement | null;
  if (!styleEl) {
    styleEl = document.createElement("style");
    styleEl.id = id;
    document.head.appendChild(styleEl);
  }
  const cssText = buildThemeCssString(config);
  if (styleEl.textContent !== cssText) {
    styleEl.textContent = cssText;
  }

  const root = document.documentElement;
  const rawMode = root.getAttribute("data-theme-mode");
  const mode: ThemeMode =
    rawMode === "light" || rawMode === "dark" || rawMode === "system"
      ? rawMode
      : "system";
  const resolved: ResolvedTheme =
    root.getAttribute("data-theme") === "dark" ? "dark" : "light";
  syncThemeColorMeta(config, mode, resolved);
}

export function ArtmanThemeProvider({
  initialConfig = DEFAULT_THEME_CONFIG,
  children,
}: {
  initialConfig?: ThemeConfig;
  children: React.ReactNode;
}) {
  const [mode, setModeState] = useState<ThemeMode>("system");
  const [resolvedTheme, setResolvedTheme] = useState<ResolvedTheme>("light");
  const [mounted, setMounted] = useState(false);
  const [themeConfig, setThemeConfigState] = useState<ThemeConfig>(initialConfig);
  const [previewConfig, setPreviewConfig] = useState<ThemeConfig | null>(null);
  const activeConfigRef = useRef<ThemeConfig>(initialConfig);

  // Sync initial DOM state set by the inline FOUC-prevention script
  useEffect(() => {
    let savedMode: ThemeMode = "system";
    try {
      const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
      if (stored === "light" || stored === "dark" || stored === "system") {
        savedMode = stored;
      }
    } catch {
      // ignore storage errors
    }

    const resolved = resolveMode(savedMode);
    setModeState(savedMode);
    setResolvedTheme(resolved);
    applyThemeAttributes(savedMode, resolved, false);
    injectThemeStyle(activeConfigRef.current);
    setMounted(true);
  }, []);

  // React to OS color-scheme changes while mode === "system"
  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const handleChange = () => {
      if (mode === "system") {
        const nextResolved = mq.matches ? "dark" : "light";
        setResolvedTheme(nextResolved);
        applyThemeAttributes("system", nextResolved, true);
        injectThemeStyle(activeConfigRef.current);
      }
    };
    mq.addEventListener("change", handleChange);
    return () => mq.removeEventListener("change", handleChange);
  }, [mode]);

  // Sync theme mode across browser tabs
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key !== THEME_STORAGE_KEY) return;
      const nextMode: ThemeMode =
        e.newValue === "light" || e.newValue === "dark" || e.newValue === "system"
          ? e.newValue
          : "system";
      const nextResolved = resolveMode(nextMode);
      setModeState(nextMode);
      setResolvedTheme(nextResolved);
      applyThemeAttributes(nextMode, nextResolved, true);
      injectThemeStyle(activeConfigRef.current);
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const activeConfig = previewConfig ?? themeConfig;
  useEffect(() => {
    activeConfigRef.current = activeConfig;
    if (mounted) {
      injectThemeStyle(activeConfig);
    }
  }, [activeConfig, mounted]);

  const setMode = useCallback((nextMode: ThemeMode) => {
    const nextResolved = resolveMode(nextMode);
    setModeState(nextMode);
    setResolvedTheme(nextResolved);
    try {
      if (nextMode === "system") {
        window.localStorage.removeItem(THEME_STORAGE_KEY);
      } else {
        window.localStorage.setItem(THEME_STORAGE_KEY, nextMode);
      }
    } catch {
      // ignore storage errors
    }
    applyThemeAttributes(nextMode, nextResolved, true);
    injectThemeStyle(activeConfigRef.current);
  }, []);

  const toggleLightDark = useCallback(() => {
    const next: ThemeMode = resolvedTheme === "dark" ? "light" : "dark";
    setMode(next);
  }, [resolvedTheme, setMode]);

  const setThemeConfig = useCallback((config: ThemeConfig) => {
    setThemeConfigState(config);
    setPreviewConfig(null);
    activeConfigRef.current = config;
    injectThemeStyle(config);
  }, []);

  const applyLivePreview = useCallback((config: ThemeConfig | null) => {
    setPreviewConfig(config);
    const target = config ?? themeConfig;
    activeConfigRef.current = target;
    injectThemeStyle(target);
  }, [themeConfig]);

  const value = useMemo<ThemeContextValue>(
    () => ({
      mode,
      resolvedTheme,
      mounted,
      setMode,
      toggleLightDark,
      themeConfig: activeConfig,
      setThemeConfig,
      livePreviewActive: previewConfig !== null,
      applyLivePreview,
    }),
    [
      mode,
      resolvedTheme,
      mounted,
      setMode,
      toggleLightDark,
      activeConfig,
      setThemeConfig,
      previewConfig,
      applyLivePreview,
    ],
  );

  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}

export function useArtmanTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    return {
      mode: "system",
      resolvedTheme: "light",
      mounted: false,
      setMode: () => {},
      toggleLightDark: () => {},
      themeConfig: DEFAULT_THEME_CONFIG,
      setThemeConfig: () => {},
      livePreviewActive: false,
      applyLivePreview: () => {},
    };
  }
  return ctx;
}
