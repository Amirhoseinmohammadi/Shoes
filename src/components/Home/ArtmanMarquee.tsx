"use client";

import { useState } from "react";
import { Pause, Play } from "lucide-react";

const TICKER_ITEMS = [
  "هر کارتن یک رنگ، با سایزبندی متنوع",
  "کارتن‌های ۱۰ و ۱۲ جفتی شفاف",
  "ثبت سفارش و پیگیری با کد مرسوله",
  "شرایط نقدی و چکی خارج از سایت",
  "امتیاز پس از تحویل سفارش و کد تخفیف شخصی",
  "تولید و پخش آرتمان شوز — هیدج، زنجان",
];

export default function ArtmanMarquee() {
  const [paused, setPaused] = useState(false);

  return (
    <div
      dir="rtl"
      className="mx-auto max-w-7xl overflow-x-clip px-3 pt-3 sm:px-6 sm:pt-4"
    >
      <div
        className={`artman-marquee-wrap relative flex items-center overflow-hidden rounded-[14px] border border-[#110F13] bg-[#110F13] py-2.5 text-[#FFFFFF] ${
          paused ? "artman-marquee-paused" : ""
        }`}
        style={{ backgroundColor: "#110F13", borderColor: "#110F13" }}
      >
        <div className="artman-marquee-fade min-w-0 flex-1 overflow-hidden">
          <div className="artman-marquee-track">
            {[0, 1].map((dupIdx) => (
              <div
                key={dupIdx}
                className="flex shrink-0 items-center gap-6 px-3 sm:gap-8 sm:px-4"
                aria-hidden={dupIdx === 1 ? true : undefined}
              >
                {TICKER_ITEMS.map((item, idx) => (
                  <span
                    key={`${dupIdx}-${idx}`}
                    className="inline-flex shrink-0 items-center gap-3 whitespace-nowrap text-xs font-semibold tracking-tight text-[#FFFFFF] sm:text-sm"
                  >
                    <span
                      aria-hidden="true"
                      className="inline-block h-2 w-2 rotate-45 bg-[#C9AF0F]"
                    />
                    <span>{item}</span>
                  </span>
                ))}
              </div>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={() => setPaused((p) => !p)}
          aria-label={paused ? "پخش نوار اعلان" : "توقف نوار اعلان"}
          className="relative z-10 mr-1.5 ml-2 flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-[10px] border border-white/20 bg-[#242129] text-[#C9AF0F] transition-colors hover:bg-[#C9AF0F] hover:text-[#110F13]"
        >
          {paused ? (
            <Play className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <Pause className="h-3.5 w-3.5" aria-hidden="true" />
          )}
        </button>
      </div>
    </div>
  );
}
