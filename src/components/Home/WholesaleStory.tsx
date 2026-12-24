"use client";

import { useCallback, useEffect, useRef } from "react";
import { Boxes, ClipboardCheck, Truck } from "lucide-react";

const STEPS = [
  {
    num: "۰۱",
    title: "انتخاب رنگ و کارتن",
    desc: "هر کارتن یک رنگ، با سایزبندی متنوع در بسته‌های ۱۰ یا ۱۲ جفتی آمادهٔ سفارش است.",
    icon: Boxes,
    meta: "یک رنگ • شفاف",
  },
  {
    num: "۰۲",
    title: "ثبت سفارش",
    desc: "تعداد کارتن را انتخاب و سفارش را ثبت کنید؛ تسویه نقدی یا چکی خارج از سایت انجام می‌شود.",
    icon: ClipboardCheck,
    meta: "تسویه خارج از سایت",
  },
  {
    num: "۰۳",
    title: "بسته‌بندی و پیگیری",
    desc: "وضعیت آماده‌سازی، تحویل به باربری و کد مرسوله را در حساب کاربری ببینید.",
    icon: Truck,
    meta: "با کد مرسوله",
  },
];

export default function WholesaleStory() {
  const sectionRef = useRef<HTMLDivElement>(null);
  const rectRef = useRef<DOMRect | null>(null);

  useEffect(() => {
    const el = sectionRef.current;
    if (!el || typeof window === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const updateRect = () => {
      rectRef.current = el.getBoundingClientRect();
    };
    updateRect();

    const ro = new ResizeObserver(updateRect);
    ro.observe(el);
    window.addEventListener("scroll", updateRect, { passive: true });
    return () => {
      ro.disconnect();
      window.removeEventListener("scroll", updateRect);
    };
  }, []);

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const el = sectionRef.current;
      if (!el || e.pointerType !== "mouse") return;
      if (
        typeof window !== "undefined" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ) {
        return;
      }
      const rect = rectRef.current ?? el.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / rect.width) * 100;
      const y = ((e.clientY - rect.top) / rect.height) * 100;
      el.style.setProperty("--spot-x", `${x.toFixed(1)}%`);
      el.style.setProperty("--spot-y", `${y.toFixed(1)}%`);
    },
    [],
  );

  return (
    <section
      dir="rtl"
      aria-label="روند خرید عمده از آرتمن شوز"
      className="mx-auto max-w-7xl overflow-x-clip px-3 pt-4 pb-1 sm:px-6 sm:pt-6"
    >
      <div
        ref={sectionRef}
        onPointerMove={handlePointerMove}
        className="artman-story-grid artman-spot-container relative grid grid-cols-1 gap-2.5 overflow-hidden rounded-[24px] border border-[var(--artman-border)] bg-[var(--artman-soft)] p-2.5 sm:grid-cols-3 sm:gap-3.5 sm:p-4"
      >
        {/* Subtle interactive pointer spotlight glow (non-essential visual polish) */}
        <div
          aria-hidden="true"
          className="artman-spot-layer pointer-events-none absolute inset-0 rounded-[24px]"
        />

        {STEPS.map((step) => {
          const Icon = step.icon;
          return (
            <article
              key={step.num}
              className="artman-story-card group relative z-10 flex min-w-0 flex-col gap-2.5 overflow-hidden rounded-[18px] border border-[var(--artman-border)] bg-[var(--artman-card)] p-4 transition-[transform,border-color,box-shadow] duration-300 hover:-translate-y-0.5 hover:border-[var(--artman-gold)] hover:shadow-[var(--artman-shadow-card)] sm:p-5"
            >
              {/* Animated gold top bar on hover */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 h-[3px] origin-right scale-x-0 bg-[var(--artman-gold)] transition-transform duration-300 group-hover:scale-x-100 motion-reduce:transition-none"
              />

              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] border border-[var(--artman-gold-border)] bg-[var(--artman-inverse-bg)] text-[var(--artman-inverse-fg)] transition-transform duration-300 group-hover:scale-105 group-hover:rotate-[-3deg] motion-reduce:transform-none"
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span
                    className="rounded-full border border-[var(--artman-gold-border)] bg-[var(--artman-gold-soft)] px-2 py-0.5 text-[10px] font-bold text-[var(--artman-gold-ink)]"
                  >
                    {step.meta}
                  </span>
                </div>
                <span className="artman-tabular text-lg font-extrabold tracking-tight text-[var(--artman-ink)]/15 transition-colors duration-300 group-hover:text-[var(--artman-gold-ink)]">
                  {step.num}
                </span>
              </div>

              <h3 className="text-sm font-bold text-[var(--artman-ink)] sm:text-[15px]">
                {step.title}
              </h3>
              <p className="text-xs leading-6 text-[var(--artman-ink-muted)]">{step.desc}</p>
            </article>
          );
        })}
      </div>
    </section>
  );
}
