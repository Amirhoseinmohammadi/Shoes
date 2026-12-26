"use client";

import Link from "next/link";
import {
  formatTelHref,
  HOME_CONTACT_FALLBACK_PHONE,
  HOME_INSTAGRAM_HANDLE,
  HOME_INSTAGRAM_URL,
  HOME_STORE_ADDRESS,
  toFaDigits,
} from "@/lib/home-catalog";

interface FooterProps {
  telHref?: string;
  phoneDisplayFa?: string;
}

const Footer = ({
  telHref = formatTelHref(HOME_CONTACT_FALLBACK_PHONE),
  phoneDisplayFa = toFaDigits(HOME_CONTACT_FALLBACK_PHONE),
}: FooterProps) => {
  return (
    <footer
      id="contact-footer"
      dir="rtl"
      role="contentinfo"
      className="mt-8 w-full scroll-mt-20 rounded-t-[28px] border-t border-[var(--artman-border)] bg-[var(--artman-inverse-bg)] text-[var(--artman-inverse-fg)] sm:mt-12 sm:rounded-t-[36px]"
    >
      <div className="mx-auto w-full max-w-[1200px] px-4 pt-9 pb-[calc(116px+env(safe-area-inset-bottom,0px))] sm:px-6 sm:pt-12 md:pb-12 lg:px-8">
        <div className="flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
          <div className="space-y-2">
            <h2 className="text-[26px] leading-tight font-black text-[var(--artman-inverse-fg)] sm:text-[32px]">
              سفارش عمده دارید؟
            </h2>
            <p className="text-[14px] leading-7 text-[var(--artman-inverse-fg)]/80 sm:text-[15px]">
              {HOME_STORE_ADDRESS}
            </p>
            <p className="flex flex-wrap items-center gap-x-1.5 text-[14px] leading-7 text-[var(--artman-inverse-fg)]/80 sm:text-[15px]">
              اینستاگرام:{" "}
              <a
                href={HOME_INSTAGRAM_URL}
                target="_blank"
                rel="noopener noreferrer"
                dir="ltr"
                className="inline-flex min-h-[44px] items-center font-medium text-[var(--artman-inverse-fg)] underline-offset-4 transition-colors duration-200 hover:text-[var(--artman-btn-bg)] hover:underline"
              >
                {HOME_INSTAGRAM_HANDLE}
              </a>
            </p>
          </div>

          <a
            href={telHref}
            dir="ltr"
            aria-label={`تماس با شماره ${phoneDisplayFa}`}
            className="inline-flex min-h-[48px] items-center justify-center rounded-full bg-[var(--artman-btn-bg)] px-7 py-2.5 text-[16px] font-black text-[var(--artman-btn-fg)] tabular-nums transition-colors duration-200 hover:bg-[var(--artman-btn-hover)] sm:text-[17px]"
          >
            {phoneDisplayFa}
          </a>
        </div>

        <div className="mt-8 flex flex-col gap-3 border-t border-[var(--artman-inverse-fg)]/15 pt-5 text-[12px] text-[var(--artman-inverse-fg)]/75 sm:flex-row sm:items-center sm:justify-between sm:text-[13px]">
          <nav
            aria-label="لینک‌های ضروری"
            className="flex flex-wrap items-center gap-x-5 gap-y-2"
          >
            <Link
              href="/"
              className="inline-flex min-h-[44px] items-center transition-colors duration-200 hover:text-[var(--artman-inverse-fg)]"
            >
              خانه
            </Link>
            <Link
              href="/products"
              className="inline-flex min-h-[44px] items-center transition-colors duration-200 hover:text-[var(--artman-inverse-fg)]"
            >
              کاتالوگ کامل
            </Link>
            <Link
              href="/orders"
              className="inline-flex min-h-[44px] items-center transition-colors duration-200 hover:text-[var(--artman-inverse-fg)]"
            >
              پیگیری سفارش‌ها
            </Link>
            <Link
              href="/about"
              className="inline-flex min-h-[44px] items-center transition-colors duration-200 hover:text-[var(--artman-inverse-fg)]"
            >
              درباره ما
            </Link>
            <Link
              href="/terms"
              className="inline-flex min-h-[44px] items-center transition-colors duration-200 hover:text-[var(--artman-inverse-fg)]"
            >
              شرایط فروش
            </Link>
            <Link
              href="/shipping"
              className="inline-flex min-h-[44px] items-center transition-colors duration-200 hover:text-[var(--artman-inverse-fg)]"
            >
              ارسال و پیگیری
            </Link>
            <Link
              href="/faq"
              className="inline-flex min-h-[44px] items-center transition-colors duration-200 hover:text-[var(--artman-inverse-fg)]"
            >
              سوالات متداول
            </Link>
            <Link
              href="/contact"
              className="inline-flex min-h-[44px] items-center transition-colors duration-200 hover:text-[var(--artman-inverse-fg)]"
            >
              تماس با ما
            </Link>
          </nav>

          <p className="shrink-0 text-[var(--artman-inverse-fg)]/65">
            © ۱۴۰۵ آرتمن شوز
          </p>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
