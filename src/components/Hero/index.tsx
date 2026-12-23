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
import ArtmanMagnetic from "@/components/artman/ArtmanMagnetic";
import { loadGsapCore } from "@/lib/gsap-motion";

interface FeaturedShoe {
  id: string;
  name: string;
  color: string;
  cartonLabel: string;
  tag: string;
  src: string;
  alt: string;
  swatch: string;
}

const FEATURED_SHOES: FeaturedShoe[] = [
  {
    id: "jordan",
    name: "مدل جردن",
    color: "کرم کلاسیک",
    cartonLabel: "کارتن تک‌رنگ • ۱۰ و ۱۲ جفتی",
    tag: "پرفروش عمده",
    src: "/images/products/jordan/jordan-kerem.webp",
    alt: "کفش جردن کرم آرتمان شوز",
    swatch: "#D8CBB8",
  },
  {
    id: "lacoste",
    name: "مدل لاکوست",
    color: "سفید مشکی",
    cartonLabel: "کارتن تک‌رنگ • ترکیب سایز مشخص",
    tag: "طراحی روزمره",
    src: "/images/products/lacoste/lacoste-sefid-meshki.webp",
    alt: "کفش لاکوست سفید مشکی آرتمان شوز",
    swatch: "#F5F2EB",
  },
  {
    id: "dokhat",
    name: "مدل دو خط",
    color: "مشکی سفید",
    cartonLabel: "کارتن تک‌رنگ • ارسال فوری",
    tag: "محبوب فروشگاه‌ها",
    src: "/images/products/doKhat/doKhat-meshki-sefid.webp",
    alt: "کفش دو خط مشکی سفید آرتمان شوز",
    swatch: "#110F13",
  },
];

const AUTO_INTERVAL_MS = 5500;

export default function WholesaleHero() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [autoPaused, setAutoPaused] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [hasInteracted, setHasInteracted] = useState(false);
  const [prefersReduced, setPrefersReduced] = useState(false);

  const tiltRef = useRef<HTMLDivElement>(null);
  const stageImgRef = useRef<HTMLImageElement>(null);
  const metaRef = useRef<HTMLDivElement>(null);
  const quickTiltRef = useRef<{
    rx: (v: number) => void;
    ry: (v: number) => void;
  } | null>(null);
  const loadingQuickRef = useRef(false);

  const activeShoe = FEATURED_SHOES[activeIndex];

  useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setPrefersReduced(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setPrefersReduced(e.matches);
    mq.addEventListener?.("change", onChange);
    return () => mq.removeEventListener?.("change", onChange);
  }, []);

  const animateModelSwitch = useCallback(async (dir: number) => {
    if (typeof window === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    // Lazy-load GSAP only on interactive/auto switch (zero initial-load cost)
    const gsap = await loadGsapCore();
    if (stageImgRef.current) {
      gsap.fromTo(
        stageImgRef.current,
        {
          opacity: 0.25,
          scale: 1.06,
          x: dir > 0 ? -18 : 18,
          rotate: dir > 0 ? -3 : 3,
          clipPath: "inset(0 10% 0 0 round 12px)",
        },
        {
          opacity: 1,
          scale: 1.18,
          x: 0,
          rotate: 0,
          clipPath: "inset(0 0% 0 0 round 12px)",
          duration: 0.56,
          ease: "expo.out",
          clearProps: "opacity,transform,clipPath",
        },
      );
    }
    if (metaRef.current) {
      gsap.fromTo(
        metaRef.current,
        { opacity: 0.3, y: 10 },
        {
          opacity: 1,
          y: 0,
          duration: 0.4,
          ease: "power3.out",
          clearProps: "opacity,transform",
        },
      );
    }
  }, []);

  const handleSelectModel = useCallback(
    (index: number, isManual = true) => {
      const normalized =
        (index + FEATURED_SHOES.length) % FEATURED_SHOES.length;
      if (normalized === activeIndex) return;
      const dir = normalized > activeIndex ? 1 : -1;
      setActiveIndex(normalized);
      if (isManual) setHasInteracted(true);
      void animateModelSwitch(dir);
    },
    [activeIndex, animateModelSwitch],
  );

  // Subtle editorial auto-rotation (stops on hover, reduced motion, or pause)
  useEffect(() => {
    if (autoPaused || isHovered || prefersReduced) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => {
        const next = (prev + 1) % FEATURED_SHOES.length;
        void animateModelSwitch(1);
        return next;
      });
    }, AUTO_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [autoPaused, isHovered, prefersReduced, animateModelSwitch]);

  useEffect(() => {
    return () => {
      quickTiltRef.current = null;
    };
  }, []);

  const ensureQuickTilt = useCallback(async () => {
    if (quickTiltRef.current || loadingQuickRef.current || prefersReduced) return;
    if (!tiltRef.current) return;
    loadingQuickRef.current = true;
    try {
      const gsap = await loadGsapCore();
      if (!tiltRef.current) return;
      quickTiltRef.current = {
        rx: gsap.quickTo(tiltRef.current, "rotationX", {
          duration: 0.48,
          ease: "power3.out",
        }),
        ry: gsap.quickTo(tiltRef.current, "rotationY", {
          duration: 0.48,
          ease: "power3.out",
        }),
      };
    } finally {
      loadingQuickRef.current = false;
    }
  }, [prefersReduced]);

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const card = tiltRef.current;
      if (!card || e.pointerType !== "mouse" || prefersReduced) return;

      if (!quickTiltRef.current) {
        void ensureQuickTilt();
      }

      const rect = card.getBoundingClientRect();
      const px = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
      const py = Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height));
      const rx = (0.5 - py) * 9;
      const ry = (px - 0.5) * 11;

      if (quickTiltRef.current) {
        quickTiltRef.current.rx(rx);
        quickTiltRef.current.ry(ry);
      } else {
        card.style.setProperty("--tilt-rx", `${rx.toFixed(2)}deg`);
        card.style.setProperty("--tilt-ry", `${ry.toFixed(2)}deg`);
      }
      card.style.setProperty("--glare-x", `${Math.round(px * 100)}%`);
      card.style.setProperty("--glare-y", `${Math.round(py * 100)}%`);
      card.style.setProperty("--glare-opacity", "1");
    },
    [prefersReduced, ensureQuickTilt],
  );

  const handlePointerLeave = useCallback(() => {
    setIsHovered(false);
    const card = tiltRef.current;
    if (!card) return;
    if (quickTiltRef.current) {
      quickTiltRef.current.rx(0);
      quickTiltRef.current.ry(0);
    } else {
      card.style.setProperty("--tilt-rx", "0deg");
      card.style.setProperty("--tilt-ry", "0deg");
    }
    card.style.setProperty("--glare-opacity", "0");
  }, []);

  const progressActive = !autoPaused && !isHovered && !prefersReduced;

  return (
    <section
      dir="rtl"
      className="mx-auto max-w-7xl overflow-x-clip px-3 pt-3 pb-2 sm:px-6 sm:pt-5"
    >
      <div
        className="artman-diagonal-cut relative grid grid-cols-1 items-center gap-5 overflow-hidden rounded-[22px] border border-[#E4E3DE] bg-[#F6F6F5] p-3.5 sm:gap-6 sm:p-6 md:grid-cols-12 lg:gap-9 lg:p-8"
        style={{ backgroundColor: "#F6F6F5", borderColor: "#E4E3DE" }}
      >
        {/* Oversized kinetic ghost watermark drifting subtly with scroll */}
        <span
          aria-hidden="true"
          className="artman-hero-watermark pointer-events-none absolute right-2 bottom-[-18px] select-none font-extrabold tracking-[0.14em] text-[#110F13]/[0.035] sm:bottom-[-28px]"
        >
          ARTMAN
        </span>

        {/* Subtle decorative compass drafting arc */}
        <svg
          aria-hidden="true"
          viewBox="0 0 400 400"
          className="artman-orbit-slow pointer-events-none absolute -bottom-24 -left-24 h-64 w-64 opacity-[0.07] sm:h-88 sm:w-88"
          fill="none"
        >
          <circle cx="200" cy="200" r="185" stroke="#110F13" strokeWidth="1.5" />
          <circle
            cx="200"
            cy="200"
            r="138"
            stroke="#C9AF0F"
            strokeWidth="1.5"
            strokeDasharray="6 6"
          />
          <circle cx="200" cy="200" r="90" stroke="#110F13" strokeWidth="1" />
        </svg>

        {/* Interactive Charcoal & Gold Showcase Stage */}
        <div
          className="artman-hero-tilt-wrap order-1 min-w-0 md:order-2 md:col-span-6 lg:col-span-6"
          onMouseEnter={() => setIsHovered(true)}
          onFocus={() => setIsHovered(true)}
          onBlur={() => setIsHovered(false)}
        >
          <div
            ref={tiltRef}
            onPointerMove={handlePointerMove}
            onPointerLeave={handlePointerLeave}
            className="artman-hero-tilt-card relative overflow-hidden rounded-[20px] border border-[#110F13] bg-[#110F13] p-3 shadow-[0_20px_50px_rgba(17,15,19,0.22)] sm:p-4"
            style={{ backgroundColor: "#110F13", borderColor: "#110F13" }}
          >
            {/* Diagonal golden ribbon */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-1.5"
              style={{
                background:
                  "linear-gradient(115deg, #C9AF0F 0%, #C9AF0F 58%, #242129 58%, #242129 100%)",
              }}
            />

            {/* Rotating editorial stamp seal inside top-left stage corner */}
            <svg
              aria-hidden="true"
              viewBox="0 0 92 92"
              className="artman-stamp-spin pointer-events-none absolute top-11 left-3 z-20 hidden h-16 w-16 opacity-90 sm:block"
            >
              <defs>
                <path
                  id="artman-stamp-path"
                  d="M46,46 m-32,0 a32,32 0 1,1 64,0 a32,32 0 1,1 -64,0"
                />
              </defs>
              <circle
                cx="46"
                cy="46"
                r="43"
                fill="rgba(17,15,19,0.82)"
                stroke="#C9AF0F"
                strokeWidth="1.2"
              />
              <text
                fill="#C9AF0F"
                fontSize="8.5"
                fontWeight="700"
                letterSpacing="1.6"
              >
                <textPath href="#artman-stamp-path">
                  ARTMAN • WHOLESALE • HIDJ •
                </textPath>
              </text>
              <circle cx="46" cy="46" r="14" fill="#C9AF0F" />
              <text
                x="46"
                y="50"
                textAnchor="middle"
                fill="#110F13"
                fontSize="11"
                fontWeight="800"
              >
                ۱۰/۱۲
              </text>
            </svg>

            {/* Soft golden spotlight glow behind shoe */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  "radial-gradient(64% 58% at 50% 44%, rgba(201,175,15,0.24) 0%, rgba(201,175,15,0.06) 46%, transparent 72%)",
              }}
            />

            {/* Top stage bar */}
            <div className="relative z-10 mb-2.5 flex items-center justify-between gap-2 px-1 pt-1">
              <span
                className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold"
                style={{ backgroundColor: "#C9AF0F", color: "#110F13" }}
              >
                <span
                  aria-hidden="true"
                  className="artman-pulse-dot h-1.5 w-1.5 rounded-full bg-[#110F13]"
                />
                {activeShoe.tag}
              </span>

              <div className="flex items-center gap-1.5">
                <span className="artman-tabular text-[11px] font-semibold tracking-wider text-[#E4E3DE]">
                  {(activeIndex + 1).toLocaleString("fa-IR").padStart(2, "۰")} /{" "}
                  {FEATURED_SHOES.length
                    .toLocaleString("fa-IR")
                    .padStart(2, "۰")}
                </span>
                <button
                  type="button"
                  onClick={() => setAutoPaused((p) => !p)}
                  aria-label={
                    autoPaused ? "شروع چرخش خودکار مدل‌ها" : "توقف چرخش خودکار مدل‌ها"
                  }
                  className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border border-white/20 bg-white/10 text-[#C9AF0F] transition-colors hover:bg-[#C9AF0F] hover:text-[#110F13]"
                >
                  {autoPaused ? (
                    <Play className="h-3 w-3" aria-hidden="true" />
                  ) : (
                    <Pause className="h-3 w-3" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            {/* Shoe pedestal frame */}
            <div className="relative overflow-hidden rounded-[16px] border border-white/10 bg-[#FFFFFF]">
              {/* Subtle blueprint crosshair */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 z-10 opacity-[0.06]"
                style={{
                  backgroundImage:
                    "linear-gradient(to right, #110F13 1px, transparent 1px), linear-gradient(to bottom, #110F13 1px, transparent 1px)",
                  backgroundSize: "48px 48px",
                }}
              />

              <div className="artman-shoe-float relative aspect-[4/3] w-full overflow-hidden">
                <img
                  ref={stageImgRef}
                  src={activeShoe.src}
                  alt={activeShoe.alt}
                  width={864}
                  height={648}
                  loading="eager"
                  decoding="sync"
                  fetchPriority="high"
                  className="h-full w-full scale-[1.18] object-cover object-[50%_42%]"
                />
              </div>

              <div
                aria-hidden="true"
                className="artman-shadow-breathe pointer-events-none absolute right-1/4 bottom-2 left-1/4 h-2.5 rounded-full bg-[#110F13]/20 blur-md"
              />

              {/* Subtle carousel prev/next buttons */}
              <button
                type="button"
                onClick={() => handleSelectModel(activeIndex - 1)}
                aria-label="مدل قبلی"
                className="absolute top-1/2 right-2 z-20 flex h-9 w-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-[#110F13]/15 bg-[#FFFFFF]/90 text-[#110F13] shadow-sm backdrop-blur-xs transition-[transform,background-color,color] duration-200 hover:scale-105 hover:bg-[#110F13] hover:text-[#C9AF0F]"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => handleSelectModel(activeIndex + 1)}
                aria-label="مدل بعدی"
                className="absolute top-1/2 left-2 z-20 flex h-9 w-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-[#110F13]/15 bg-[#FFFFFF]/90 text-[#110F13] shadow-sm backdrop-blur-xs transition-[transform,background-color,color] duration-200 hover:scale-105 hover:bg-[#110F13] hover:text-[#C9AF0F]"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {/* Bottom progress indicator bar */}
            <div
              aria-hidden="true"
              className="mt-2.5 h-0.5 w-full overflow-hidden rounded-full bg-white/15"
            >
              <div
                key={`${activeIndex}-${hasInteracted ? "m" : "a"}`}
                className={`artman-carousel-progress h-full w-full rounded-full bg-[#C9AF0F] ${
                  progressActive ? "is-running" : ""
                }`}
              />
            </div>

            {/* Bottom info & model switcher */}
            <div className="relative z-10 mt-2.5 flex flex-wrap items-center justify-between gap-2.5 px-1">
              <div ref={metaRef} className="min-w-0">
                <p className="truncate text-sm font-bold text-[#FFFFFF] sm:text-base">
                  {activeShoe.name} — {activeShoe.color}
                </p>
                <p className="truncate text-[11px] text-[#E4E3DE]/85">
                  {activeShoe.cartonLabel}
                </p>
              </div>

              <div
                className="flex items-center gap-1.5"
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
                      className={`flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border-2 transition-transform duration-200 ${
                        isActive
                          ? "scale-105 border-[#C9AF0F] bg-white/15"
                          : "border-white/25 bg-white/5 hover:border-white/60"
                      }`}
                    >
                      <span
                        className="h-5 w-5 rounded-full border border-black/25"
                        style={{ backgroundColor: shoe.swatch }}
                        aria-hidden="true"
                      />
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Interactive specular glare overlay */}
            <div
              className="artman-hero-glare absolute inset-0 rounded-[20px]"
              aria-hidden="true"
            />
          </div>
        </div>

        {/* Copy & Actions Column */}
        <div className="relative z-10 order-2 flex min-w-0 flex-col gap-3.5 md:order-1 md:col-span-6 lg:col-span-6 lg:gap-4">
          <div className="artman-hero-rise flex flex-wrap items-center gap-2">
            <span
              className="inline-flex items-center gap-1.5 rounded-full border border-[#E3D47E] bg-[#FBF7DF] px-3 py-1 text-xs font-bold text-[#110F13]"
              style={{
                backgroundColor: "#FBF7DF",
                borderColor: "#E3D47E",
                color: "#110F13",
              }}
            >
              <span
                aria-hidden="true"
                className="h-2 w-2 rounded-full bg-[#C9AF0F]"
              />
              پخش عمده کفش کارتنی آرتمان
            </span>
          </div>

          <h1
            className="artman-hero-rise artman-hero-rise-d1 text-2xl leading-[1.55] font-extrabold text-[#110F13] sm:text-3xl lg:text-[2.65rem]"
            style={{ color: "#110F13" }}
          >
            پخش عمدهٔ کفش،{" "}
            <span className="relative inline-block pb-1">
              <span className="relative z-10">روشن و بی‌دردسر</span>
              <span
                aria-hidden="true"
                className="artman-underline-draw absolute right-0 -bottom-0.5 left-0 h-2 rounded-full bg-[#C9AF0F]/70 sm:h-2.5"
              />
            </span>
          </h1>

          <p className="artman-hero-rise artman-hero-rise-d2 text-sm leading-7 text-[#4B494E] sm:text-base">
            مدل‌های تک‌رنگ با ترکیب سایز مشخص و قیمت شفاف هر کارتن. سفارش را
            آنلاین ثبت کنید و ارسال و مرسوله را لحظه‌ای پیگیری نمایید.
          </p>

          <div className="artman-hero-rise artman-hero-rise-d3 flex flex-col gap-2.5 pt-1 sm:flex-row sm:items-center">
            <ArtmanMagnetic strength={0.22} className="w-full sm:w-auto">
              <Link
                href="/products"
                className="artman-cta-sweep group inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-[14px] px-6 py-3 text-sm font-bold shadow-[0_8px_22px_rgba(201,175,15,0.32)] transition-[transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:shadow-[0_12px_28px_rgba(201,175,15,0.42)] active:scale-[0.98] motion-reduce:transform-none sm:min-h-[52px] sm:w-auto sm:rounded-[16px] sm:text-base"
                style={{ backgroundColor: "#C9AF0F", color: "#110F13" }}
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
              className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-[14px] border border-[#110F13]/20 bg-[#FFFFFF] px-5 py-3 text-sm font-semibold text-[#110F13] transition-colors hover:border-[#110F13] hover:bg-[#110F13] hover:text-[#FFFFFF] sm:min-h-[52px] sm:w-auto sm:rounded-[16px]"
            >
              <span>مرور سریع مدل‌ها</span>
              <ArrowDown className="h-4 w-4 shrink-0" aria-hidden="true" />
            </a>
          </div>

          {/* Compact wholesale highlights */}
          <dl className="artman-hero-rise artman-hero-rise-d4 grid grid-cols-3 gap-2 border-t border-[#E4E3DE] pt-3.5 sm:gap-3">
            <div className="min-w-0 rounded-[12px] border border-[#E4E3DE] bg-[#FFFFFF] p-2.5 transition-colors hover:border-[#C9AF0F] sm:p-3">
              <dt className="flex items-center gap-1 text-[10px] font-medium text-[#4B494E] sm:text-xs">
                <Layers
                  className="h-3.5 w-3.5 shrink-0 text-[#725E00]"
                  aria-hidden="true"
                />
                <span className="truncate">کارتن</span>
              </dt>
              <dd className="artman-tabular mt-1 text-xs font-bold text-[#110F13] sm:text-sm">
                ۱۰ و ۱۲ جفتی
              </dd>
            </div>

            <div className="min-w-0 rounded-[12px] border border-[#E4E3DE] bg-[#FFFFFF] p-2.5 transition-colors hover:border-[#C9AF0F] sm:p-3">
              <dt className="flex items-center gap-1 text-[10px] font-medium text-[#4B494E] sm:text-xs">
                <Truck
                  className="h-3.5 w-3.5 shrink-0 text-[#725E00]"
                  aria-hidden="true"
                />
                <span className="truncate">پیگیری</span>
              </dt>
              <dd className="mt-1 text-xs font-bold text-[#110F13] sm:text-sm">
                لحظه‌ای ارسال
              </dd>
            </div>

            <div className="min-w-0 rounded-[12px] border border-[#E4E3DE] bg-[#FFFFFF] p-2.5 transition-colors hover:border-[#C9AF0F] sm:p-3">
              <dt className="flex items-center gap-1 text-[10px] font-medium text-[#4B494E] sm:text-xs">
                <ShieldCheck
                  className="h-3.5 w-3.5 shrink-0 text-[#725E00]"
                  aria-hidden="true"
                />
                <span className="truncate">تسویه</span>
              </dt>
              <dd className="mt-1 text-xs font-bold text-[#110F13] sm:text-sm">
                خارج از سایت
              </dd>
            </div>
          </dl>
        </div>
      </div>
    </section>
  );
}
