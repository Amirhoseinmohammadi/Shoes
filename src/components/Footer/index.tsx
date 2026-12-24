"use client";
import Link from "next/link";
import { ArtmanLogo } from "@/components/artman/ArtmanLogo";

const Footer = () => {
  return (
    <footer
      dir="rtl"
      className="relative overflow-x-clip border-t border-[var(--artman-border)] bg-[var(--artman-soft)] text-[var(--artman-ink)]"
      role="contentinfo"
    >
      <div className="artman-gold-bar" aria-hidden="true" />
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-12">
        <div className="mb-8 grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-3">
            <ArtmanLogo variant="full" className="h-9 w-auto" />
            <p className="max-w-sm text-sm leading-7 text-[var(--artman-ink-muted)]">
              پخش عمدهٔ کفش کارتنی؛ هر کارتن یک رنگ، با سایزبندی متنوع و قیمت
              شفاف. ثبت و پیگیری سفارش در سامانه انجام می‌شود و تسویه خارج از
              سایت است.
            </p>
          </div>

          <nav aria-label="دسترسی سریع">
            <h3 className="mb-3 text-sm font-bold text-[var(--artman-ink)]">
              دسترسی سریع
            </h3>
            <ul className="space-y-2 text-sm text-[var(--artman-ink-muted)]">
              <li>
                <Link
                  href="/"
                  className="transition-colors hover:text-[var(--artman-forest)]"
                >
                  صفحهٔ اصلی
                </Link>
              </li>
              <li>
                <Link
                  href="/products"
                  className="transition-colors hover:text-[var(--artman-forest)]"
                >
                  کاتالوگ مدل‌ها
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

          <nav aria-label="راهنما و قوانین">
            <h3 className="mb-3 text-sm font-bold text-[var(--artman-ink)]">
              راهنما و قوانین
            </h3>
            <ul className="space-y-2 text-sm text-[var(--artman-ink-muted)]">
              <li>
                <Link
                  href="/about"
                  className="transition-colors hover:text-[var(--artman-forest)]"
                >
                  درباره ما
                </Link>
              </li>
              <li>
                <Link
                  href="/terms"
                  className="transition-colors hover:text-[var(--artman-forest)]"
                >
                  شرایط فروش
                </Link>
              </li>
              <li>
                <Link
                  href="/shipping"
                  className="transition-colors hover:text-[var(--artman-forest)]"
                >
                  ارسال و پیگیری
                </Link>
              </li>
              <li>
                <Link
                  href="/faq"
                  className="transition-colors hover:text-[var(--artman-forest)]"
                >
                  سوالات متداول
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
                    href="/contact"
                    className="transition-colors hover:text-[var(--artman-forest)]"
                  >
                    صفحهٔ تماس با ما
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

        <div className="flex flex-col items-start justify-between gap-2 border-t border-[var(--artman-border)] pt-5 text-xs text-[var(--artman-ink-muted)] sm:flex-row sm:items-center">
          <p>© ۱۴۰۵ آرتمان شوز — همهٔ حقوق محفوظ است.</p>
          <p className="font-medium text-[var(--artman-gold-ink)]">
            تسویه نقدی و چکی خارج از سایت انجام می‌شود.
          </p>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
