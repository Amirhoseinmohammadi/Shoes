interface HomeMarqueeProps {
  showCashAndCheckTerms: boolean;
}

const BASE_BENEFITS = [
  "هر کارتن یک رنگ",
  "سایزبندی متنوع",
  "کارتن‌های ۱۰ و ۱۲ جفتی",
  "پیگیری با کد مرسوله",
];

export default function HomeMarquee({ showCashAndCheckTerms }: HomeMarqueeProps) {
  const items = showCashAndCheckTerms
    ? [...BASE_BENEFITS, "تسویه نقدی و چکی"]
    : BASE_BENEFITS;

  return (
    <div
      aria-label="ویژگی‌های سفارش عمده"
      className="artman-home-marquee artman-marquee-band w-full overflow-hidden bg-[var(--artman-btn-bg)] py-3 text-[var(--artman-btn-fg)] sm:py-3.5"
    >
      <div className="artman-home-marquee-track">
        {[0, 1].map((dupIndex) => (
          <ul
            key={dupIndex}
            aria-hidden={dupIndex === 1 ? true : undefined}
            className={`flex shrink-0 items-center ${
              dupIndex === 1 ? "artman-home-marquee-duplicate" : ""
            }`}
          >
            {items.map((label, idx) => (
              <li
                key={`${dupIndex}-${idx}`}
                className="flex shrink-0 items-center whitespace-nowrap text-[14px] font-extrabold tracking-tight text-[var(--artman-btn-fg)] sm:text-[15px]"
              >
                <span className="px-4 sm:px-5">{label}</span>
                <span
                  aria-hidden="true"
                  className="text-[11px] leading-none opacity-75"
                >
                  ✦
                </span>
              </li>
            ))}
          </ul>
        ))}
      </div>
    </div>
  );
}
