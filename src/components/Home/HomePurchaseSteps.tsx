"use client";

import { useEffect, useRef, useState } from "react";

const PURCHASE_STEPS = [
  {
    num: "۰۱",
    title: "انتخاب کارتن",
    description: "رنگ و تعداد کارتن را انتخاب کنید.",
  },
  {
    num: "۰۲",
    title: "ثبت سفارش",
    description: "سبد خرید را بررسی و سفارش خود را ثبت کنید.",
  },
  {
    num: "۰۳",
    title: "پیگیری ارسال",
    description: "وضعیت سفارش را از حساب کاربری پیگیری کنید.",
  },
] as const;

type LineDrawState = "idle" | "pending" | "drawn";

export default function HomePurchaseSteps() {
  const sectionRef = useRef<HTMLDivElement>(null);
  const [lineState, setLineState] = useState<LineDrawState>("idle");

  useEffect(() => {
    const el = sectionRef.current;
    if (!el || typeof window === "undefined") return;

    const prefersReduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    if (prefersReduced || typeof IntersectionObserver === "undefined") {
      return;
    }

    setLineState("pending");

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setLineState("drawn");
          observer.disconnect();
        }
      },
      { threshold: 0.25 },
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <section
      id="purchase-steps"
      aria-label="روند خرید عمده"
      className="w-full scroll-mt-6 pt-8 sm:pt-10"
    >
      <div className="artman-home-container">
        <div
          ref={sectionRef}
          data-line-state={lineState}
          className="artman-steps-wrap relative grid grid-cols-1 gap-3.5 sm:gap-4 md:grid-cols-3 md:gap-5"
        >
          {/* Connecting track behind step badges (desktop horizontal RTL, mobile vertical) */}
          <span
            aria-hidden="true"
            className="artman-steps-line-h pointer-events-none absolute top-[42px] right-[12%] left-[12%] z-0 hidden h-[2.5px] rounded-full bg-[var(--artman-btn-bg)] md:block"
          />
          <span
            aria-hidden="true"
            className="artman-steps-line-v pointer-events-none absolute top-7 right-9 bottom-7 z-0 block w-[2.5px] rounded-full bg-[var(--artman-btn-bg)] md:hidden"
          />

          {PURCHASE_STEPS.map((step) => (
            <article
              key={step.num}
              className="relative z-10 flex flex-col items-start rounded-[24px] border border-[var(--artman-border)] bg-[var(--artman-card)] p-6 sm:rounded-[26px] sm:p-7"
            >
              <span
                style={{
                  backgroundColor: "var(--artman-btn-bg, #f5c518)",
                  color: "var(--artman-btn-fg, #1e1c1f)",
                }}
                className="inline-flex min-h-[28px] items-center justify-center rounded-full bg-[var(--artman-btn-bg)] px-3 text-[13px] font-black text-[var(--artman-btn-fg)] tabular-nums"
              >
                {step.num}
              </span>
              <h3 className="mt-4 text-[20px] font-black text-[var(--artman-ink)] sm:text-[22px]">
                {step.title}
              </h3>
              <p className="mt-1.5 text-[14px] leading-7 font-normal text-[var(--artman-ink-muted)] sm:text-[15px]">
                {step.description}
              </p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
