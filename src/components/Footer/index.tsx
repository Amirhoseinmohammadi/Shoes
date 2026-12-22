"use client";
import Link from "next/link";

const Footer = () => {
  const currentYear = new Date().getFullYear();

  return (
    <footer
      dir="rtl"
      className="border-t border-[var(--artman-sand-strong)]/80 bg-[var(--artman-sand-soft)] py-10 text-[var(--artman-ink)]"
      role="contentinfo"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="mb-8 grid grid-cols-1 gap-8 md:grid-cols-3">
          <div>
            <div className="mb-3 flex items-center gap-2.5">
              <span
                className="flex h-8 w-8 items-center justify-center rounded-[10px] bg-[var(--artman-forest)] text-sm font-bold text-[#FCFAF4]"
                aria-hidden="true"
              >
                آ
              </span>
              <h3 className="text-base font-bold text-[var(--artman-ink)]">
                آرتمان شوز
              </h3>
            </div>
            <p className="text-sm leading-7 text-[var(--artman-ink-muted)]">
              پخش عمده کفش کارتنی با ترکیب سایز مشخص و قیمت شفاف. ثبت و پیگیری
              سفارش در سامانه انجام می‌شود و تسویهٔ وجه خارج از اپ است.
            </p>
          </div>

          <nav aria-label="لینک‌های سریع">
            <h3 className="mb-3 text-sm font-bold text-[var(--artman-ink)]">
              دسترسی سریع
            </h3>
            <ul className="space-y-2 text-sm text-[var(--artman-ink-muted)]">
              <li>
                <Link
                  href="/"
                  className="transition-colors hover:text-[var(--artman-forest)]"
                >
                  صفحه اصلی
                </Link>
              </li>
              <li>
                <Link
                  href="/products"
                  className="transition-colors hover:text-[var(--artman-forest)]"
                >
                  فروشگاه و فهرست مدل‌ها
                </Link>
              </li>
              <li>
                <Link
                  href="/cart"
                  className="transition-colors hover:text-[var(--artman-forest)]"
                >
                  سبد خرید
                </Link>
              </li>
              <li>
                <Link
                  href="/orders"
                  className="transition-colors hover:text-[var(--artman-forest)]"
                >
                  پیگیری سفارش‌ها
                </Link>
              </li>
            </ul>
          </nav>

          <div>
            <h3 className="mb-3 text-sm font-bold text-[var(--artman-ink)]">
              تماس با ما
            </h3>
            <address className="not-italic">
              <ul className="space-y-2.5 text-sm text-[var(--artman-ink-muted)]">
                <li>زنجان، شهر هیدج، شهرک صنعتی</li>
                <li>
                  <Link
                    href="mailto:amirmi951@gmail.com"
                    className="artman-ltr inline-block font-medium text-[var(--artman-forest)] hover:underline"
                  >
                    amirmi951@gmail.com
                  </Link>
                </li>
                <li>
                  <Link
                    href="tel:+989190605862"
                    className="artman-ltr artman-tabular inline-block font-medium text-[var(--artman-forest)] hover:underline"
                  >
                    09190605862
                  </Link>
                </li>
              </ul>
            </address>
          </div>
        </div>

        <div className="flex flex-col items-start justify-between gap-2 border-t border-[var(--artman-sand-strong)]/70 pt-5 text-xs text-[var(--artman-ink-muted)] sm:flex-row sm:items-center">
          <p>© {currentYear} آرتمان شوز — تمامی حقوق محفوظ است.</p>
          <p>پرداخت و تسویه خارج از اپ انجام می‌شود.</p>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
