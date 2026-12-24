"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowDown,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Layers,
  Pause,
  Play,
  ShieldCheck,
  Truck,
} from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";
import ArtmanMagnetic from "@/components/artman/ArtmanMagnetic";
import {
  ARTMAN_EASE,
  ShoeStageReveal,
} from "@/components/artman/ArtmanMotion";

interface FeaturedShoe {
  id: string;
  name: string;
  color: string;
  cartonLabel: string;
  tag: string;
  src: string;
  alt: string;
  swatch: string;
  accentTint: string;
}

const FA_DIGITS = "۰۱۲۳۴۵۶۷۸۹";
function toFaPadded(value: number): string {
  return String(value)
    .replace(/\d/g, (d) => FA_DIGITS[Number(d)])
    .padStart(2, "۰");
}

const FEATURED_SHOES: FeaturedShoe[] = [
  {
    id: "jordan",
    name: "مدل جردن",
    color: "کرم کلاسیک",
    cartonLabel: "هر کارتن یک رنگ • ۱۰ و ۱۲ جفتی",
    tag: "مدل منتخب",
    src: "/images/products/jordan/jordan-kerem.webp",
    alt: "کفش جردن کرم آرتمن شوز",
    swatch: "#D8CBB8",
    accentTint: "#C9AF0F",
  },
  {
    id: "lacoste",
    name: "مدل لاکوست",
    color: "سفید مشکی",
    cartonLabel: "هر کارتن یک رنگ • سایزبندی متنوع",
    tag: "طراحی روزمره",
    src: "/images/products/lacoste/lacoste-sefid-meshki.webp",
    alt: "کفش لاکوست سفید مشکی آرتمن شوز",
    swatch: "#F5F2EB",
    accentTint: "#4A6FA5",
  },
  {
    id: "dokhat",
    name: "مدل دو خط",
    color: "مشکی سفید",
    cartonLabel: "هر کارتن یک رنگ • سایزبندی متنوع",
    tag: "مدل کاربردی",
    src: "/images/products/doKhat/doKhat-meshki-sefid.webp",
    alt: "کفش دو خط مشکی سفید آرتمن شوز",
    swatch: "#110F13",
    accentTint: "#6B6870",
  },
];

const AUTO_INTERVAL_MS = 5500;
const SWIPE_THRESHOLD_PX = 40;

export default function WholesaleHero() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [autoPaused, setAutoPaused] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [cycleSeed, setCycleSeed] = useState(0);
  const [swipeDir, setSwipeDir] = useState(1);

  const prefersReduced = useReducedMotion() ?? false;
  const dragStartRef = useRef<{ x: number; y: number; active: boolean }>({
    x: 0,
    y: 0,
    active: false,
  });

  const activeShoe = FEATURED_SHOES[activeIndex];

  const handleSelectModel = useCallback(
    (index: number) => {
      const normalized =
        (index + FEATURED_SHOES.length) % FEATURED_SHOES.length;
      if (normalized === activeIndex) return;
      setSwipeDir(normalized > activeIndex ? 1 : -1);
      setActiveIndex(normalized);
      setCycleSeed((s) => s + 1);
    },
    [activeIndex],
  );

  // Editorial auto-rotation (paused on hover, focus, pause toggle, or reduced motion)
  useEffect(() => {
    if (autoPaused || isHovered || prefersReduced) return;
    const timer = window.setInterval(() => {
      setSwipeDir(1);
      setActiveIndex((prev) => (prev + 1) % FEATURED_SHOES.length);
      setCycleSeed((s) => s + 1);
    }, AUTO_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [autoPaused, isHovered, prefersReduced]);

  const handlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if ((e.target as HTMLElement).closest("button, a")) return;
      dragStartRef.current = { x: e.clientX, y: e.clientY, active: true };
    },
    [],
  );

  const handlePointerUp = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (!dragStartRef.current.active) return;
      const dx = e.clientX - dragStartRef.current.x;
      const dy = e.clientY - dragStartRef.current.y;
      dragStartRef.current.active = false;

      if (Math.abs(dx) < SWIPE_THRESHOLD_PX || Math.abs(dx) < Math.abs(dy)) {
        return;
      }
      // Swipe left -> next model; swipe right -> previous model
      if (dx < 0) {
        handleSelectModel(activeIndex + 1);
      } else {
        handleSelectModel(activeIndex - 1);
      }
    },
    [activeIndex, handleSelectModel],
  );

  const handlePointerCancel = useCallback(() => {
    dragStartRef.current.active = false;
  }, []);

  const progressRunning = !autoPaused && !isHovered && !prefersReduced;

  return (
    <section
      dir="rtl"
      aria-label="معرفی آرتمن شوز"
      className="mx-auto max-w-7xl overflow-x-clip px-3 pt-3 pb-2 sm:px-6 sm:pt-5 sm:pb-3"
    >
      <div className="relative grid grid-cols-1 items-center gap-3.5 md:grid-cols-12 md:gap-8 lg:gap-12">
        {/* Studio Showcase Stage (#F5F5F3 airy editorial backdrop) */}
        <div
          className="order-1 min-w-0 md:order-2 md:col-span-6 lg:col-span-7"
          onMouseEnter={() => setIsHovered(true)}
          onMouseLeave={() => setIsHovered(false)}
          onFocus={() => setIsHovered(true)}
          onBlur={() => setIsHovered(false)}
        >
          <div
            onPointerDown={handlePointerDown}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerCancel}
            className="relative flex min-h-[215px] touch-pan-y select-none flex-col justify-between overflow-hidden rounded-[24px] border border-[var(--artman-border)] bg-[var(--artman-media-bg)] px-3 pt-2.5 pb-2.5 shadow-[var(--artman-shadow-soft)] sm:min-h-[380px] sm:px-5 sm:pt-4 sm:pb-5 lg:min-h-[450px]"
          >
            {/* Subtle diagonal brand cut accent (business-card motif, strictly clipped) */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-0 right-0 h-20 w-40 overflow-hidden sm:h-24 sm:w-52"
            >
              <div
                className="h-full w-full"
                style={{
                  background:
                    "linear-gradient(135deg, color-mix(in srgb, var(--artman-gold) 20%, transparent) 0%, color-mix(in srgb, var(--artman-gold) 4%, transparent) 55%, transparent 56%)",
                  clipPath: "polygon(0 0, 100% 0, 100% 100%)",
                }}
              />
            </div>

            {/* Subtle top hairline gold/charcoal geometric accent */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-[3px]"
              style={{
                background:
                  "linear-gradient(110deg, var(--artman-gold) 0%, var(--artman-gold) 44%, var(--artman-charcoal) 44%, var(--artman-charcoal) 62%, transparent 62%)",
              }}
            />

            {/* Subtle ambient colorway radial tint spanning full studio stage */}
            <motion.div
              key={`stage-tint-${activeShoe.id}`}
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
              initial={prefersReduced ? false : { opacity: 0.4 }}
              animate={{ opacity: 1 }}
              transition={
                prefersReduced
                  ? { duration: 0 }
                  : { duration: 0.45, ease: ARTMAN_EASE }
              }
              style={{
                background: `radial-gradient(72% 66% at 50% 48%, ${activeShoe.accentTint}20 0%, ${activeShoe.accentTint}08 50%, transparent 80%)`,
              }}
            />

            {/* Giant faded ARTMAN watermark typography behind the sneaker */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden"
            >
              <span
                className="whitespace-nowrap font-black tracking-[0.14em] text-[var(--artman-ink)] opacity-[0.045]"
                style={{
                  fontSize: "clamp(3.2rem, 11vw, 7.6rem)",
                  lineHeight: 0.9,
                }}
              >
                ARTMAN
              </span>
            </div>

            {/* Top bar: tag + slide counter + pause/play */}
            <div className="relative z-20 flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--artman-border)] bg-[var(--artman-card)]/90 px-3 py-1.5 text-[11px] font-bold text-[var(--artman-ink)] shadow-[var(--artman-shadow-soft)] backdrop-blur-xs">
                <span
                  aria-hidden="true"
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: "var(--artman-gold)" }}
                />
                {activeShoe.tag}
              </span>

              <div className="flex items-center gap-1.5">
                <span className="artman-tabular rounded-full border border-[var(--artman-border)] bg-[var(--artman-card)]/85 px-2.5 py-1 text-[11px] font-semibold text-[var(--artman-ink-muted)] backdrop-blur-xs">
                  {toFaPadded(activeIndex + 1)} /{" "}
                  {toFaPadded(FEATURED_SHOES.length)}
                </span>
                <button
                  type="button"
                  onClick={() => setAutoPaused((p) => !p)}
                  aria-label={
                    autoPaused
                      ? "شروع چرخش خودکار مدل‌ها"
                      : "توقف چرخش خودکار مدل‌ها"
                  }
                  className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-[var(--artman-border)] bg-[var(--artman-card)]/90 text-[var(--artman-ink)] shadow-[var(--artman-shadow-soft)] backdrop-blur-xs transition-colors hover:border-[var(--artman-charcoal)] hover:bg-[var(--artman-charcoal)] hover:text-[var(--artman-gold)] sm:h-10 sm:w-10"
                >
                  {autoPaused ? (
                    <Play className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            {/* Center sneaker showcase stage */}
            <div className="relative z-10 my-1 flex flex-1 items-center justify-center sm:my-2">
              <ShoeStageReveal
                transitionKey={activeShoe.id}
                accentColor="var(--artman-media-bg)"
                tiltDeg={swipeDir > 0 ? -2.4 : 2.4}
                showShadow={true}
                className="flex w-full items-center justify-center py-1"
              >
                <div className="relative mx-auto flex h-[155px] w-full max-w-[540px] items-center justify-center sm:h-auto sm:aspect-[4/3]">
                  <img
                    src={activeShoe.src}
                    alt={activeShoe.alt}
                    width={960}
                    height={720}
                    loading="eager"
                    decoding="sync"
                    fetchPriority="high"
                    draggable={false}
                    className="h-full w-full select-none rounded-[16px] object-contain object-center mix-blend-multiply dark:mix-blend-normal"
                  />
                </div>
              </ShoeStageReveal>

              {/* Crisp navigation arrows */}
              <button
                type="button"
                onClick={() => handleSelectModel(activeIndex - 1)}
                aria-label="مدل قبلی"
                className="absolute top-1/2 right-0 z-20 flex h-10 w-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-[var(--artman-border)] bg-[var(--artman-card)]/90 text-[var(--artman-ink)] shadow-[var(--artman-shadow-soft)] backdrop-blur-xs transition-[transform,background-color,color,border-color] duration-200 hover:scale-105 hover:border-[var(--artman-charcoal)] hover:bg-[var(--artman-charcoal)] hover:text-[var(--artman-gold)] active:scale-95 motion-reduce:transform-none sm:h-11 sm:w-11"
              >
                <ChevronRight className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => handleSelectModel(activeIndex + 1)}
                aria-label="مدل بعدی"
                className="absolute top-1/2 left-0 z-20 flex h-10 w-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-[var(--artman-border)] bg-[var(--artman-card)]/90 text-[var(--artman-ink)] shadow-[var(--artman-shadow-soft)] backdrop-blur-xs transition-[transform,background-color,color,border-color] duration-200 hover:scale-105 hover:border-[var(--artman-charcoal)] hover:bg-[var(--artman-charcoal)] hover:text-[var(--artman-gold)] active:scale-95 motion-reduce:transform-none sm:h-11 sm:w-11"
              >
                <ChevronLeft className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />
              </button>
            </div>

            {/* Bottom bar: colorway info + animated indicator dots */}
            <div className="relative z-20 flex flex-wrap items-center justify-between gap-2.5 border-t border-[var(--artman-border)] pt-3">
              <motion.div
                key={`meta-${activeShoe.id}`}
                initial={prefersReduced ? false : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={
                  prefersReduced
                    ? { duration: 0 }
                    : { duration: 0.28, ease: ARTMAN_EASE }
                }
                className="flex min-w-0 items-center gap-2.5"
              >
                <span
                  aria-hidden="true"
                  className="h-7 w-7 shrink-0 rounded-full border border-[var(--artman-border)] shadow-inner"
                  style={{ backgroundColor: activeShoe.swatch }}
                />
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-[var(--artman-ink)] sm:text-base">
                    {activeShoe.name}{" "}
                    <span className="font-medium text-[var(--artman-ink-muted)]">
                      — {activeShoe.color}
                    </span>
                  </p>
                  <p className="truncate text-[11px] text-[var(--artman-ink-muted)]">
                    {activeShoe.cartonLabel}
                  </p>
                </div>
              </motion.div>

              {/* Animated progress dots */}
              <div
                className="flex items-center gap-1"
                role="tablist"
                aria-label="انتخاب مدل ویژه"
                onKeyDown={(e) => {
                  if (e.key === "ArrowLeft") {
                    e.preventDefault();
                    handleSelectModel(activeIndex + 1);
                  } else if (e.key === "ArrowRight") {
                    e.preventDefault();
                    handleSelectModel(activeIndex - 1);
                  }
                }}
              >
                {FEATURED_SHOES.map((shoe, idx) => {
                  const isActive = idx === activeIndex;
                  return (
                    <button
                      key={shoe.id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      aria-label={`نمایش ${shoe.name} ${shoe.color}`}
                      onClick={() => handleSelectModel(idx)}
                      className="flex h-9 cursor-pointer items-center justify-center rounded-full px-1 transition-colors hover:bg-[var(--artman-soft)]"
                    >
                      <span
                        className={`relative block h-2 overflow-hidden rounded-full transition-[width,background-color] duration-300 ${
                          isActive
                            ? "w-8 bg-[var(--artman-ink)]/20"
                            : "w-2 bg-[var(--artman-sand-strong)] hover:bg-[var(--artman-ink)]/45"
                        }`}
                      >
                        {isActive && (
                          <span
                            key={`dot-${activeIndex}-${cycleSeed}`}
                            className={`artman-carousel-progress block h-full w-full rounded-full bg-[var(--artman-gold)] ${
                              progressRunning ? "is-running" : ""
                            }`}
                            style={
                              progressRunning
                                ? undefined
                                : { transform: "scaleX(1)" }
                            }
                          />
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Copy & Actions Column */}
        <div className="relative z-10 order-2 flex min-w-0 flex-col gap-2.5 md:order-1 md:col-span-6 md:gap-4 lg:col-span-5 lg:gap-5">
          {/* Wholesale badge (logo lives in TopBar — avoid duplicate on mobile) */}
          <div className="artman-hero-rise flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--artman-gold-border)] bg-[var(--artman-gold-soft)] px-3 py-1 text-xs font-bold text-[var(--artman-gold-ink)]">
              پخش عمدهٔ کفش کارتنی آرتمن شوز
            </span>
          </div>

          <h1 className="artman-hero-rise artman-hero-rise-d1 text-2xl leading-[1.55] font-extrabold text-[var(--artman-ink)] sm:text-3xl lg:text-[2.6rem]">
            پخش عمدهٔ کفش،{" "}
            <span className="relative inline-block pb-1">
              <span className="relative z-10">روشن و بی‌دردسر</span>
              <span
                aria-hidden="true"
                className="artman-underline-draw absolute right-0 -bottom-0.5 left-0 h-2 rounded-full bg-[var(--artman-gold)]/75 sm:h-2.5"
              />
            </span>
          </h1>

          {/* Diagonal business-card accent rule */}
          <div
            aria-hidden="true"
            className="artman-hero-rise artman-hero-rise-d1 h-[3px] w-20 rounded-full"
            style={{
              background:
                "linear-gradient(110deg, var(--artman-gold) 0%, var(--artman-gold) 62%, var(--artman-charcoal) 62%, var(--artman-charcoal) 100%)",
            }}
          />

          <p className="artman-hero-rise artman-hero-rise-d2 text-[13px] leading-6 text-[var(--artman-ink-muted)] sm:text-base sm:leading-7">
            هر مدل در چند رنگ عرضه می‌شود؛ هر کارتن یک رنگ، با سایزبندی متنوع و
            قیمت شفاف است. سفارش را ثبت کنید و ارسال را با کد مرسوله پیگیری
            کنید.
          </p>

          <div className="artman-hero-rise artman-hero-rise-d3 flex flex-col gap-2.5 pt-1 sm:flex-row sm:items-center">
            <ArtmanMagnetic strength={0.2} className="w-full sm:w-auto">
              <Link
                href="/products"
                className="artman-cta-sweep group inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-[16px] bg-[var(--artman-btn-bg)] px-6 py-3 text-sm font-bold text-[var(--artman-btn-fg)] shadow-[var(--artman-shadow-card)] transition-[transform,box-shadow,background-color] duration-200 hover:-translate-y-0.5 hover:bg-[var(--artman-btn-hover)] active:scale-[0.98] motion-reduce:transform-none sm:min-h-[52px] sm:w-auto sm:text-base"
              >
                <span>مشاهدهٔ رنگ‌ها و کارتن‌ها</span>
                <ArrowLeft
                  className="h-4 w-4 shrink-0 transition-transform duration-200 group-hover:-translate-x-1 motion-reduce:transform-none"
                  aria-hidden="true"
                />
              </Link>
            </ArtmanMagnetic>

            <a
              href="#catalog"
              className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-[16px] border border-[var(--artman-border)] bg-[var(--artman-card)] px-5 py-3 text-sm font-semibold text-[var(--artman-ink)] transition-colors hover:border-[var(--artman-charcoal)] hover:bg-[var(--artman-charcoal)] hover:text-[var(--artman-primary-ink)] sm:min-h-[52px] sm:w-auto"
            >
              <span>مرور سریع مدل‌ها</span>
              <ArrowDown className="h-4 w-4 shrink-0" aria-hidden="true" />
            </a>
          </div>

          {/* Compact wholesale highlights */}
          <dl className="artman-hero-rise artman-hero-rise-d4 grid grid-cols-3 gap-2 border-t border-[var(--artman-border)] pt-4 sm:gap-3">
            <div className="min-w-0 rounded-[14px] border border-[var(--artman-border)] bg-[var(--artman-soft)] p-2.5 transition-colors hover:border-[var(--artman-gold)] sm:p-3">
              <dt className="flex items-center gap-1 text-[10px] font-medium text-[var(--artman-ink-muted)] sm:text-xs">
                <Layers
                  className="h-3.5 w-3.5 shrink-0 text-[var(--artman-gold-ink)]"
                  aria-hidden="true"
                />
                <span className="truncate">کارتن</span>
              </dt>
              <dd className="artman-tabular mt-1 text-xs font-bold text-[var(--artman-ink)] sm:text-sm">
                ۱۰ و ۱۲ جفتی
              </dd>
            </div>

            <div className="min-w-0 rounded-[14px] border border-[var(--artman-border)] bg-[var(--artman-soft)] p-2.5 transition-colors hover:border-[var(--artman-gold)] sm:p-3">
              <dt className="flex items-center gap-1 text-[10px] font-medium text-[var(--artman-ink-muted)] sm:text-xs">
                <Truck
                  className="h-3.5 w-3.5 shrink-0 text-[var(--artman-gold-ink)]"
                  aria-hidden="true"
                />
                <span className="truncate">پیگیری</span>
              </dt>
              <dd className="mt-1 text-xs font-bold text-[var(--artman-ink)] sm:text-sm">
                با کد مرسوله
              </dd>
            </div>

            <div className="min-w-0 rounded-[14px] border border-[var(--artman-border)] bg-[var(--artman-soft)] p-2.5 transition-colors hover:border-[var(--artman-gold)] sm:p-3">
              <dt className="flex items-center gap-1 text-[10px] font-medium text-[var(--artman-ink-muted)] sm:text-xs">
                <ShieldCheck
                  className="h-3.5 w-3.5 shrink-0 text-[var(--artman-gold-ink)]"
                  aria-hidden="true"
                />
                <span className="truncate">تسویه</span>
              </dt>
              <dd className="mt-1 text-xs font-bold text-[var(--artman-ink)] sm:text-sm">
                خارج از سایت
              </dd>
            </div>
          </dl>
        </div>
      </div>
    </section>
  );
}
