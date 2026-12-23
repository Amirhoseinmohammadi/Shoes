"use client";

import { useCallback, useEffect, useRef } from "react";
import { Boxes, ClipboardCheck, Truck } from "lucide-react";

const STEPS = [
  {
    num: "۰۱",
    title: "انتخاب کارتن تک‌رنگ",
    desc: "هر مدل با ترکیب سایز مشخص در کارتن‌های ۱۰ یا ۱۲ جفتی آماده سفارش است.",
    icon: Boxes,
    meta: "تک‌رنگ • شفاف",
  },
  {
    num: "۰۲",
    title: "ثبت سفارش آنلاین",
    desc: "تعداد کارتن را انتخاب و سفارش را ثبت کنید؛ تسویه نقدی یا چکی خارج از سایت انجام می‌شود.",
    icon: ClipboardCheck,
    meta: "بدون درگاه بانکی",
  },
  {
    num: "۰۳",
    title: "بسته‌بندی و پیگیری",
    desc: "وضعیت آماده‌سازی، تحویل به باربری و کد مرسوله را لحظه‌ای در حساب کاربری ببینید.",
    icon: Truck,
    meta: "پیگیری لحظه‌ای",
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
      aria-label="روند خرید عمده از آرتمان شوز"
      className="mx-auto max-w-7xl overflow-x-clip px-3 pt-4 pb-1 sm:px-6 sm:pt-6"
    >
      <div
        ref={sectionRef}
        onPointerMove={handlePointerMove}
        className="artman-story-grid artman-spot-container relative grid grid-cols-1 gap-2.5 overflow-hidden rounded-[20px] border border-[#E4E3DE] bg-[#F6F6F5] p-2.5 sm:grid-cols-3 sm:gap-3 sm:p-3.5"
        style={{ backgroundColor: "#F6F6F5", borderColor: "#E4E3DE" }}
      >
        {/* Subtle interactive pointer spotlight glow (non-essential visual polish) */}
        <div
          aria-hidden="true"
          className="artman-spot-layer pointer-events-none absolute inset-0 rounded-[20px]"
        />

        {STEPS.map((step) => {
          const Icon = step.icon;
          return (
            <article
              key={step.num}
              className="artman-story-card group relative z-10 flex min-w-0 flex-col gap-2 overflow-hidden rounded-[16px] border border-[#E4E3DE] bg-[#FFFFFF] p-3.5 transition-[transform,border-color,box-shadow] duration-300 hover:-translate-y-0.5 hover:border-[#C9AF0F] hover:shadow-[0_10px_24px_rgba(17,15,19,0.08)] sm:p-4"
              style={{ backgroundColor: "#FFFFFF", borderColor: "#E4E3DE" }}
            >
              {/* Animated gold top bar on hover */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 h-[3px] origin-right scale-x-0 bg-[#C9AF0F] transition-transform duration-300 group-hover:scale-x-100 motion-reduce:transition-none"
              />

              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] border border-[#110F13]/10 bg-[#110F13] text-[#C9AF0F] transition-transform duration-300 group-hover:scale-105 group-hover:rotate-[-3deg] motion-reduce:transform-none"
                    style={{ backgroundColor: "#110F13", color: "#C9AF0F" }}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span
                    className="rounded-full border border-[#E3D47E] bg-[#FBF7DF] px-2 py-0.5 text-[10px] font-bold text-[#725E00]"
                    style={{
                      backgroundColor: "#FBF7DF",
                      borderColor: "#E3D47E",
                      color: "#725E00",
                    }}
                  >
                    {step.meta}
                  </span>
                </div>
                <span className="artman-tabular text-lg font-extrabold tracking-tight text-[#110F13]/15 transition-colors duration-300 group-hover:text-[#C9AF0F]">
                  {step.num}
                </span>
              </div>

              <h3 className="text-sm font-bold text-[#110F13] sm:text-[15px]">
                {step.title}
              </h3>
              <p className="text-xs leading-6 text-[#4B494E]">{step.desc}</p>
            </article>
          );
        })}
      </div>
    </section>
  );
}
