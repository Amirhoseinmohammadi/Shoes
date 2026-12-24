"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Layers, Sparkles, Truck } from "lucide-react";
import {
  loadGsapScrollTrigger,
  prefersReducedMotion,
} from "@/lib/gsap-motion";
import ArtmanMagnetic from "@/components/artman/ArtmanMagnetic";

interface RunwaySlide {
  id: string;
  num: string;
  latin: string;
  title: string;
  color: string;
  tag: string;
  summary: string;
  specs: string[];
  src: string;
  alt: string;
}

const RUNWAY_SLIDES: RunwaySlide[] = [
  {
    id: "jordan",
    num: "۰۱",
    latin: "JORDAN",
    title: "جردن کرم کلاسیک",
    color: "رنگ کرم (هر کارتن یک رنگ)",
    tag: "مدل منتخب",
    summary:
      "طراحی کلاسیک برای ویترین فروشگاه‌ها با زیره خوش‌فرم، دوخت تمیز و ترکیب سایز استاندارد در کارتن.",
    specs: ["کارتن ۱۰ و ۱۲ جفتی", "هر کارتن یک رنگ", "سایزبندی متنوع"],
    src: "/images/products/jordan/jordan-kerem.webp",
    alt: "کفش جردن کرم آرتمن شوز",
  },
  {
    id: "lacoste",
    num: "۰۲",
    latin: "LACOSTE",
    title: "لاکوست سفید مشکی",
    color: "سفید مشکی",
    tag: "استایل روزمره",
    summary:
      "ترکیب رنگ ماندگار و سبک، مناسب ویترین چهارفصل؛ آماده برای ثبت سفارش و شارژ مجدد فروشگاه.",
    specs: ["هر کارتن یک رنگ", "سایزبندی متنوع", "مناسب چهارفصل"],
    src: "/images/products/lacoste/lacoste-sefid-meshki.webp",
    alt: "کفش لاکوست سفید مشکی آرتمن شوز",
  },
  {
    id: "dokhat",
    num: "۰۳",
    latin: "DO KHAT",
    title: "دو خط مشکی سفید",
    color: "مشکی سفید",
    tag: "مدل کاربردی",
    summary:
      "مدل پرکاربرد با رنگ‌بندی ساده، آماده ثبت سفارش کارتنی و پیگیری ارسال.",
    specs: ["هر کارتن یک رنگ", "سایزبندی متنوع", "پیگیری با کد مرسوله"],
    src: "/images/products/doKhat/doKhat-meshki-sefid.webp",
    alt: "کفش دو خط مشکی سفید آرتمن شوز",
  },
];

export default function ArtmanGsapShowcase() {
  const sectionRef = useRef<HTMLElement>(null);
  const triggerRef = useRef<any>(null);
  const [activeSlide, setActiveSlide] = useState(0);

  const jumpToSlide = useCallback((index: number) => {
    const st = triggerRef.current;
    setActiveSlide(index);
    if (!st || typeof window === "undefined") return;
    const progress =
      RUNWAY_SLIDES.length <= 1 ? 0 : index / (RUNWAY_SLIDES.length - 1);
    const targetY = st.start + (st.end - st.start) * progress;
    window.scrollTo({ top: targetY, behavior: "smooth" });
  }, []);

  useEffect(() => {
    const section = sectionRef.current;
    if (!section || typeof window === "undefined") return;
    if (prefersReducedMotion()) return;

    let ctx: { revert: () => void } | null = null;
    let mm: { revert: () => void; add: (...args: any[]) => void } | null = null;
    let started = false;
    let cancelled = false;

    const init = async () => {
      if (started || cancelled || !sectionRef.current) return;
      started = true;

      const { gsap, ScrollTrigger } = await loadGsapScrollTrigger();
      if (cancelled || !sectionRef.current) return;

      mm = gsap.matchMedia();

      // Desktop / Tablet: Awwwards-style pinned ScrollTrigger runway
      mm.add("(min-width: 768px) and (prefers-reduced-motion: no-preference)", () => {
        ctx = gsap.context(() => {
          const pinTarget = section.querySelector<HTMLElement>("[data-runway-pin]");
          const compassRing = section.querySelector<HTMLElement>("[data-compass-ring]");
          const progressBar = section.querySelector<HTMLElement>("[data-runway-progress]");
          const ghostWords = gsap.utils.toArray<HTMLElement>(
            "[data-runway-latin]",
            section,
          );
          const photoLayers = gsap.utils.toArray<HTMLElement>(
            "[data-runway-photo]",
            section,
          );
          const copyLayers = gsap.utils.toArray<HTMLElement>(
            "[data-runway-copy]",
            section,
          );

          if (!pinTarget || photoLayers.length < 3 || copyLayers.length < 3) return;

          // Initial states for slides 2 & 3 (slide 1 starts completely visible)
          gsap.set(photoLayers.slice(1), {
            autoAlpha: 0,
            scale: 0.9,
            y: 36,
            rotation: -5,
            clipPath: "inset(14% 0% 0% 0% round 18px)",
          });
          gsap.set(copyLayers.slice(1), {
            autoAlpha: 0,
            y: 28,
            pointerEvents: "none",
          });
          gsap.set(ghostWords.slice(1), {
            autoAlpha: 0,
            x: 80,
          });
          gsap.set(copyLayers[0], { pointerEvents: "auto" });
          gsap.set(progressBar, { scaleX: 0.08, transformOrigin: "right center" });

          const tl = gsap.timeline({
            defaults: { ease: "power2.inOut" },
            scrollTrigger: {
              trigger: pinTarget,
              start: "center center",
              end: "+=1700",
              pin: true,
              scrub: 0.85,
              anticipatePin: 1,
              invalidateOnRefresh: true,
              onUpdate: (self) => {
                const idx = Math.min(
                  RUNWAY_SLIDES.length - 1,
                  Math.round(self.progress * (RUNWAY_SLIDES.length - 1)),
                );
                setActiveSlide((prev) => (prev === idx ? prev : idx));
              },
            },
          });

          triggerRef.current = tl.scrollTrigger;

          // Continuous scroll-linked golden compass rotation & scrub bar
          tl.to(
            compassRing,
            { rotation: 210, ease: "none", duration: 2 },
            0,
          ).to(
            progressBar,
            { scaleX: 1, ease: "none", duration: 2 },
            0,
          );

          // Transition 0 -> 1
          tl.to(
            photoLayers[0],
            {
              autoAlpha: 0,
              scale: 1.08,
              y: -36,
              rotation: 5,
              clipPath: "inset(0% 0% 18% 0% round 18px)",
              duration: 0.55,
            },
            0.35,
          )
            .to(
              copyLayers[0],
              { autoAlpha: 0, y: -24, pointerEvents: "none", duration: 0.4 },
              0.35,
            )
            .to(
              ghostWords[0],
              { autoAlpha: 0, x: -90, duration: 0.5 },
              0.35,
            )
            .to(
              photoLayers[1],
              {
                autoAlpha: 1,
                scale: 1,
                y: 0,
                rotation: 0,
                clipPath: "inset(0% 0% 0% 0% round 18px)",
                duration: 0.6,
              },
              0.42,
            )
            .to(
              copyLayers[1],
              { autoAlpha: 1, y: 0, pointerEvents: "auto", duration: 0.5 },
              0.5,
            )
            .to(
              ghostWords[1],
              { autoAlpha: 1, x: 0, duration: 0.6 },
              0.45,
            );

          // Transition 1 -> 2
          tl.to(
            photoLayers[1],
            {
              autoAlpha: 0,
              scale: 1.08,
              y: -36,
              rotation: -4,
              clipPath: "inset(0% 0% 18% 0% round 18px)",
              duration: 0.55,
            },
            1.25,
          )
            .to(
              copyLayers[1],
              { autoAlpha: 0, y: -24, pointerEvents: "none", duration: 0.4 },
              1.25,
            )
            .to(
              ghostWords[1],
              { autoAlpha: 0, x: -90, duration: 0.5 },
              1.25,
            )
            .to(
              photoLayers[2],
              {
                autoAlpha: 1,
                scale: 1,
                y: 0,
                rotation: 0,
                clipPath: "inset(0% 0% 0% 0% round 18px)",
                duration: 0.6,
              },
              1.32,
            )
            .to(
              copyLayers[2],
              { autoAlpha: 1, y: 0, pointerEvents: "auto", duration: 0.5 },
              1.4,
            )
            .to(
              ghostWords[2],
              { autoAlpha: 1, x: 0, duration: 0.6 },
              1.35,
            );

          // Hold final frame slightly before unpinning
          tl.to({}, { duration: 0.15 });
        }, section);

        return () => {
          triggerRef.current = null;
          ctx?.revert();
        };
      });

      // Mobile: lightweight staggered ScrollTrigger entrance (zero pinning!)
      mm.add("(max-width: 767px) and (prefers-reduced-motion: no-preference)", () => {
        const cards = gsap.utils.toArray<HTMLElement>(
          "[data-mobile-runway-card]",
          section,
        );
        cards.forEach((card) => {
          gsap.fromTo(
            card,
            { y: 24, opacity: 0.2 },
            {
              y: 0,
              opacity: 1,
              duration: 0.55,
              ease: "power3.out",
              clearProps: "transform,opacity",
              scrollTrigger: {
                trigger: card,
                start: "top 88%",
                once: true,
              },
            },
          );
        });
      });

      ScrollTrigger.refresh();
    };

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          observer.disconnect();
          void init();
        }
      },
      { rootMargin: "350px 0px" },
    );

    observer.observe(section);

    return () => {
      cancelled = true;
      observer.disconnect();
      triggerRef.current = null;
      ctx?.revert();
      mm?.revert();
    };
  }, []);

  return (
    <section
      ref={sectionRef}
      dir="rtl"
      aria-label="مدل‌های منتخب عمدهٔ آرتمن شوز"
      className="mx-auto max-w-7xl px-3 pt-4 pb-1 sm:px-6 sm:pt-6"
    >
      {/* Desktop & Tablet Pinned GSAP ScrollTrigger Runway */}
      <div
        data-runway-pin
        className="relative hidden overflow-hidden rounded-[24px] border border-[var(--artman-gold)]/25 bg-[var(--artman-inverse-bg)] p-6 text-[var(--artman-inverse-fg)] shadow-[var(--artman-shadow-elevated)] md:block lg:p-9"
      >
        {/* Top diagonal golden bar */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-1.5"
          style={{
            background:
              "linear-gradient(112deg, var(--artman-gold) 0%, var(--artman-gold) 52%, var(--artman-inverse-fg) 52%, var(--artman-inverse-fg) 100%)",
            opacity: 0.9,
          }}
        />

        {/* Ambient golden spotlight */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(50% 62% at 26% 50%, color-mix(in srgb, var(--artman-gold) 22%, transparent) 0%, color-mix(in srgb, var(--artman-gold) 5%, transparent) 48%, transparent 74%)",
          }}
        />

        {/* Oversized kinetic Latin wordmark synced to scroll */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-6 top-6 z-0 overflow-hidden select-none"
        >
          <div className="relative h-24 lg:h-28">
            {RUNWAY_SLIDES.map((slide, idx) => (
              <span
                key={slide.id}
                data-runway-latin
                className="absolute inset-x-0 top-0 font-black tracking-[0.14em] whitespace-nowrap text-[var(--artman-inverse-fg)]/[0.045]"
                style={{
                  fontSize: "clamp(3.8rem, 7.5vw, 6.8rem)",
                  lineHeight: 0.9,
                  opacity: idx === 0 ? 1 : 0,
                }}
              >
                {slide.latin}
              </span>
            ))}
          </div>
        </div>

        {/* Top header bar */}
        <div className="relative z-10 mb-5 flex items-center justify-between gap-4">
          <div className="inline-flex items-center gap-2 rounded-full border border-[var(--artman-gold)]/40 bg-[var(--artman-gold)]/15 px-3 py-1 text-xs font-bold text-[var(--artman-gold)]">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>مدل‌های منتخب عمده</span>
          </div>

          <div className="flex items-center gap-2 text-xs text-[var(--artman-inverse-fg)]/80">
            <span className="artman-tabular font-bold text-[var(--artman-gold)]">
              {RUNWAY_SLIDES[activeSlide].num}
            </span>
            <span>/</span>
            <span className="artman-tabular">۰۳</span>
          </div>
        </div>

        {/* Main 2-column stage */}
        <div className="relative z-10 grid grid-cols-12 items-center gap-6 lg:gap-10">
          {/* RTL Right Column: Stacked Editorial Copy */}
          <div className="relative col-span-6 min-h-[290px] lg:col-span-6 lg:min-h-[320px]">
            {RUNWAY_SLIDES.map((slide, idx) => (
              <div
                key={slide.id}
                data-runway-copy
                className="absolute inset-0 flex flex-col justify-center gap-4"
                style={{ opacity: idx === 0 ? 1 : 0 }}
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className="rounded-full bg-[var(--artman-btn-bg)] px-3 py-1 text-xs font-bold text-[var(--artman-btn-fg)]"
                  >
                    {slide.tag}
                  </span>
                  <span className="rounded-full border border-[var(--artman-inverse-fg)]/15 bg-[var(--artman-inverse-fg)]/5 px-3 py-1 text-xs font-medium text-[var(--artman-inverse-fg)]/85">
                    {slide.color}
                  </span>
                </div>

                <h2 className="text-3xl leading-[1.25] font-extrabold text-[var(--artman-inverse-fg)] lg:text-4xl">
                  {slide.title}
                </h2>

                <p className="max-w-lg text-sm leading-7 text-[var(--artman-inverse-fg)]/80 lg:text-[15px]">
                  {slide.summary}
                </p>

                <div className="flex flex-wrap gap-2">
                  {slide.specs.map((spec) => (
                    <span
                      key={spec}
                      className="inline-flex items-center gap-1.5 rounded-[10px] border border-[var(--artman-inverse-fg)]/15 bg-[var(--artman-inverse-fg)]/[0.06] px-2.5 py-1.5 text-xs font-medium text-[var(--artman-inverse-fg)]"
                    >
                      <Layers
                        className="h-3.5 w-3.5 text-[var(--artman-gold)]"
                        aria-hidden="true"
                      />
                      {spec}
                    </span>
                  ))}
                </div>

                <div className="flex items-center gap-3 pt-1">
                  <ArtmanMagnetic strength={0.2}>
                    <Link
                      href="/products"
                      className="artman-cta-sweep inline-flex min-h-[46px] items-center gap-2 rounded-[14px] bg-[var(--artman-btn-bg)] px-5 py-2.5 text-sm font-bold text-[var(--artman-btn-fg)] transition-transform hover:-translate-y-0.5 hover:bg-[var(--artman-btn-hover)] active:scale-[0.98]"
                    >
                      <span>جزئیات و رنگ‌های {slide.title}</span>
                      <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                    </Link>
                  </ArtmanMagnetic>
                  <span className="inline-flex items-center gap-1.5 text-xs text-[var(--artman-inverse-fg)]/75">
                    <Truck className="h-3.5 w-3.5 text-[var(--artman-gold)]" aria-hidden="true" />
                    پیگیری با کد مرسوله
                  </span>
                </div>
              </div>
            ))}
          </div>

          {/* RTL Left Column: Rotating Drafting Compass + Morphing Sneaker Stage */}
          <div className="relative col-span-6 flex items-center justify-center lg:col-span-6">
            {/* Scroll-rotated golden compass ring */}
            <svg
              data-compass-ring
              aria-hidden="true"
              viewBox="0 0 360 360"
              className="pointer-events-none absolute h-[310px] w-[310px] opacity-35 lg:h-[370px] lg:w-[370px]"
              fill="none"
            >
              <circle
                cx="180"
                cy="180"
                r="172"
                stroke="var(--artman-gold)"
                strokeWidth="1.2"
                strokeDasharray="6 10"
              />
              <circle
                cx="180"
                cy="180"
                r="148"
                stroke="var(--artman-inverse-fg)"
                strokeOpacity="0.2"
                strokeWidth="1"
              />
              <line x1="180" y1="2" x2="180" y2="24" stroke="var(--artman-gold)" strokeWidth="2" />
              <line x1="180" y1="336" x2="180" y2="358" stroke="var(--artman-gold)" strokeWidth="2" />
              <line x1="2" y1="180" x2="24" y2="180" stroke="var(--artman-gold)" strokeWidth="2" />
              <line x1="336" y1="180" x2="358" y2="180" stroke="var(--artman-gold)" strokeWidth="2" />
            </svg>

            {/* Stacked sneaker frames */}
            <div className="relative aspect-[4/3] w-full max-w-[440px]">
              {RUNWAY_SLIDES.map((slide, idx) => (
                <div
                  key={slide.id}
                  data-runway-photo
                  className="absolute inset-0 overflow-hidden rounded-[20px] border-2 border-[var(--artman-gold)]/55 bg-[#F5F5F3] shadow-[0_22px_50px_rgba(0,0,0,0.45)]"
                  style={{ opacity: idx === 0 ? 1 : 0 }}
                >
                  <img
                    src={slide.src}
                    alt={slide.alt}
                    width={864}
                    height={648}
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full scale-[1.16] object-cover object-[50%_42%]"
                  />
                  <span
                    className="artman-tabular absolute right-3 bottom-3 rounded-full border border-[var(--artman-gold)]/30 bg-[var(--artman-inverse-bg)]/90 px-3 py-1 text-xs font-bold text-[var(--artman-gold)]"
                  >
                    {slide.num} — {slide.latin}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Bottom Interactive Chapter Switcher & Scroll Scrub Bar */}
        <div className="relative z-10 mt-6 border-t border-[var(--artman-inverse-fg)]/15 pt-4">
          <div className="mb-2.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              {RUNWAY_SLIDES.map((slide, idx) => {
                const isActive = idx === activeSlide;
                return (
                  <button
                    key={slide.id}
                    type="button"
                    onClick={() => jumpToSlide(idx)}
                    aria-current={isActive ? "step" : undefined}
                    className={`cursor-pointer rounded-full border px-3.5 py-1.5 text-xs font-bold transition-colors ${
                      isActive
                        ? "border-[var(--artman-gold)] bg-[var(--artman-btn-bg)] text-[var(--artman-btn-fg)]"
                        : "border-[var(--artman-inverse-fg)]/20 bg-[var(--artman-inverse-fg)]/5 text-[var(--artman-inverse-fg)]/80 hover:border-[var(--artman-gold)]/60 hover:text-[var(--artman-inverse-fg)]"
                    }`}
                  >
                    <span className="artman-tabular ml-1">{slide.num}</span>
                    {slide.latin}
                  </button>
                );
              })}
            </div>
            <span className="text-[11px] text-[var(--artman-inverse-fg)]/70">
              برای دیدن مدل بعدی، صفحه را پایین بکشید
            </span>
          </div>

          <div
            aria-hidden="true"
            className="h-1 w-full overflow-hidden rounded-full bg-[var(--artman-inverse-fg)]/15"
          >
            <div
              data-runway-progress
              className="h-full w-full rounded-full bg-[var(--artman-gold)]"
              style={{ transformOrigin: "right center", transform: "scaleX(0.33)" }}
            />
          </div>
        </div>
      </div>

      {/* Mobile Compact Deck (Zero pinning jank, crisp 360px overflow-safe) */}
      <div className="space-y-3 md:hidden">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-base font-extrabold text-[var(--artman-ink)]">
            ویترین مدل‌های منتخب
          </h2>
          <span className="rounded-full border border-[var(--artman-gold-border)] bg-[var(--artman-gold-soft)] px-2.5 py-0.5 text-[10px] font-bold text-[var(--artman-gold-ink)]">
            پخش عمده
          </span>
        </div>

        <div className="grid grid-cols-1 gap-2.5">
          {RUNWAY_SLIDES.map((slide) => (
            <article
              key={slide.id}
              data-mobile-runway-card
              className="flex min-w-0 items-center gap-3 overflow-hidden rounded-[18px] border border-[var(--artman-gold)]/25 bg-[var(--artman-inverse-bg)] p-2.5 text-[var(--artman-inverse-fg)]"
            >
              <div className="relative h-24 w-28 shrink-0 overflow-hidden rounded-[12px] bg-[#F5F5F3]">
                <img
                  src={slide.src}
                  alt={slide.alt}
                  width={448}
                  height={336}
                  loading="lazy"
                  decoding="async"
                  className="h-full w-full scale-[1.18] object-cover object-[50%_42%]"
                />
              </div>
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-center gap-1.5">
                  <span className="artman-tabular rounded-full bg-[var(--artman-btn-bg)] px-2 py-0.5 text-[10px] font-bold text-[var(--artman-btn-fg)]">
                    {slide.num}
                  </span>
                  <span className="truncate text-[10px] text-[var(--artman-inverse-fg)]/80">
                    {slide.tag}
                  </span>
                </div>
                <h3 className="truncate text-sm font-bold text-[var(--artman-inverse-fg)]">
                  {slide.title}
                </h3>
                <p className="line-clamp-2 text-[11px] leading-5 text-[var(--artman-inverse-fg)]/80">
                  {slide.summary}
                </p>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
