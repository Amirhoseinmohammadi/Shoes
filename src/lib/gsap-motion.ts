"use client";

type GsapModule = typeof import("gsap").default;
type ScrollTriggerClass = typeof import("gsap/ScrollTrigger").ScrollTrigger;
type FlipClass = typeof import("gsap/Flip").Flip;
type SplitTextClass = typeof import("gsap/SplitText").SplitText;

let cachedGsap: GsapModule | null = null;
let cachedScrollTrigger: ScrollTriggerClass | null = null;
let cachedFlip: FlipClass | null = null;
let cachedSplitText: SplitTextClass | null = null;

export function prefersReducedMotion(): boolean {
  if (typeof window === "undefined") return true;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function canHoverFine(): boolean {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(hover: hover) and (pointer: fine)").matches;
}

export async function loadGsapCore(): Promise<GsapModule> {
  if (cachedGsap) return cachedGsap;
  const mod = await import("gsap");
  cachedGsap = mod.default;
  return cachedGsap;
}

export async function loadGsapScrollTrigger(): Promise<{
  gsap: GsapModule;
  ScrollTrigger: ScrollTriggerClass;
}> {
  const [gsap, stMod] = await Promise.all([
    loadGsapCore(),
    cachedScrollTrigger
      ? Promise.resolve({ ScrollTrigger: cachedScrollTrigger })
      : import("gsap/ScrollTrigger"),
  ]);
  if (!cachedScrollTrigger) {
    cachedScrollTrigger = stMod.ScrollTrigger;
    gsap.registerPlugin(cachedScrollTrigger);
  }
  return { gsap, ScrollTrigger: cachedScrollTrigger };
}

export async function loadGsapFlip(): Promise<{
  gsap: GsapModule;
  Flip: FlipClass;
}> {
  const [gsap, flipMod] = await Promise.all([
    loadGsapCore(),
    cachedFlip ? Promise.resolve({ Flip: cachedFlip }) : import("gsap/Flip"),
  ]);
  if (!cachedFlip) {
    cachedFlip = flipMod.Flip;
    gsap.registerPlugin(cachedFlip);
  }
  return { gsap, Flip: cachedFlip };
}

export async function loadGsapSplitText(): Promise<{
  gsap: GsapModule;
  SplitText: SplitTextClass;
}> {
  const [gsap, splitMod] = await Promise.all([
    loadGsapCore(),
    cachedSplitText
      ? Promise.resolve({ SplitText: cachedSplitText })
      : import("gsap/SplitText"),
  ]);
  if (!cachedSplitText) {
    cachedSplitText = splitMod.SplitText;
    gsap.registerPlugin(cachedSplitText);
  }
  return { gsap, SplitText: cachedSplitText };
}
