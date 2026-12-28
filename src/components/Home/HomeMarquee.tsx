"use client";

import { useEffect, useMemo, useRef, useState } from "react";

interface HomeMarqueeProps {
  showCashAndCheckTerms: boolean;
}

const BASE_BENEFITS = [
  "هر کارتن یک رنگ",
  "سایزبندی متنوع",
  "کارتن‌های ۱۰ و ۱۲ جفتی",
  "پیگیری با کد مرسوله",
];

const INITIAL_REPEAT_COUNT = 5;
const SCROLL_SPEED_PX_PER_SEC = 65;

export default function HomeMarquee({ showCashAndCheckTerms }: HomeMarqueeProps) {
  const items = useMemo(
    () =>
      showCashAndCheckTerms
        ? [...BASE_BENEFITS, "تسویه نقدی و چکی"]
        : BASE_BENEFITS,
    [showCashAndCheckTerms],
  );

  const containerRef = useRef<HTMLDivElement>(null);
  const sampleCycleRef = useRef<HTMLUListElement>(null);
  const [repeatCount, setRepeatCount] = useState(INITIAL_REPEAT_COUNT);
  const [durationSec, setDurationSec] = useState(45);

  useEffect(() => {
    const container = containerRef.current;
    const sampleCycle = sampleCycleRef.current;
    if (!container || !sampleCycle) return;

    const recalc = () => {
      const containerWidth = container.getBoundingClientRect().width;
      const cycleWidth = sampleCycle.getBoundingClientRect().width;
      if (containerWidth <= 0 || cycleWidth <= 0) return;

      // Add +2 safety buffer so ultra-wide screens (1920px+) and font swaps never show a gap.
      const needed = Math.max(3, Math.ceil(containerWidth / cycleWidth) + 2);
      const halfWidth = needed * cycleWidth;
      const nextDuration = Math.max(
        18,
        Math.round((halfWidth / SCROLL_SPEED_PX_PER_SEC) * 10) / 10,
      );

      setRepeatCount((prev) => (prev === needed ? prev : needed));
      setDurationSec((prev) =>
        Math.abs(prev - nextDuration) < 0.2 ? prev : nextDuration,
      );
    };

    recalc();

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver(recalc);
      ro.observe(container);
      ro.observe(sampleCycle);
    }

    window.addEventListener("resize", recalc, { passive: true });
    let cancelled = false;
    if (document.fonts?.ready) {
      document.fonts.ready.then(() => {
        if (!cancelled) recalc();
      });
    }

    return () => {
      cancelled = true;
      ro?.disconnect();
      window.removeEventListener("resize", recalc);
    };
  }, [items]);

  const cycles = useMemo(
    () => Array.from({ length: repeatCount }, (_, i) => i),
    [repeatCount],
  );

  return (
    <div
      ref={containerRef}
      aria-label="ویژگی‌های سفارش عمده"
      className="artman-home-marquee artman-marquee-band relative w-full overflow-hidden bg-[var(--artman-btn-bg)] py-3 text-[var(--artman-btn-fg)] sm:py-3.5"
    >
      {/* Hidden single-cycle ruler for accurate width measurement at all viewports */}
      <ul
        ref={sampleCycleRef}
        aria-hidden="true"
        className="pointer-events-none invisible absolute top-0 right-0 flex w-max shrink-0 items-center"
      >
        {items.map((label, idx) => (
          <li
            key={`measure-${idx}`}
            className="flex shrink-0 items-center whitespace-nowrap text-[14px] font-extrabold tracking-tight sm:text-[15px]"
          >
            <span className="px-4 sm:px-5">{label}</span>
            <span aria-hidden="true" className="text-[11px] leading-none opacity-75">
              ✦
            </span>
          </li>
        ))}
      </ul>

      <div
        className="artman-home-marquee-track"
        style={{
          animationDuration: `${durationSec}s`,
        }}
      >
        {[0, 1].map((dupIndex) => (
          <ul
            key={dupIndex}
            aria-hidden={dupIndex === 1 ? true : undefined}
            className={`flex shrink-0 items-center ${
              dupIndex === 1 ? "artman-home-marquee-duplicate" : ""
            }`}
          >
            {cycles.map((cycleIndex) =>
              items.map((label, idx) => {
                const isRepeat = dupIndex === 1 || cycleIndex > 0;
                return (
                  <li
                    key={`${dupIndex}-${cycleIndex}-${idx}`}
                    aria-hidden={isRepeat ? true : undefined}
                    className={`flex shrink-0 items-center whitespace-nowrap text-[14px] font-extrabold tracking-tight text-[var(--artman-btn-fg)] sm:text-[15px] ${
                      dupIndex === 0 && cycleIndex > 0
                        ? "artman-home-marquee-repeat"
                        : ""
                    }`}
                  >
                    <span className="px-4 sm:px-5">{label}</span>
                    <span
                      aria-hidden="true"
                      className="text-[11px] leading-none opacity-75"
                    >
                      ✦
                    </span>
                  </li>
                );
              }),
            )}
          </ul>
        ))}
      </div>
    </div>
  );
}
