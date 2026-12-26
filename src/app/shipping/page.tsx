import type { Metadata } from "next";
import Link from "next/link";
import { ClipboardCheck, PackageCheck, Truck } from "lucide-react";

export const metadata: Metadata = {
  title: "ارسال و پیگیری مرسوله",
  description:
    "نحوهٔ آماده‌سازی، ثبت باربری / روش ارسال و پیگیری سفارش‌های عمده با کد مرسوله / بیجک در آرتمن شوز.",
  alternates: {
    canonical: "/shipping",
  },
};

const STEPS = [
  {
    icon: ClipboardCheck,
    step: "مرحلهٔ ۱",
    title: "ثبت و بررسی سفارش",
    description:
      "پس از ثبت سفارش، وضعیت آن به «در انتظار بررسی» تغییر می‌کند و کد پیگیری سفارش برای شما نمایش داده می‌شود.",
  },
  {
    icon: PackageCheck,
    step: "مرحلهٔ ۲",
    title: "تأیید و آماده‌سازی کارتن‌ها",
    description:
      "پس از هماهنگی شرایط فروش نقدی یا چکی خارج از سایت، سفارش وارد مرحلهٔ «تأییدشده» و «در حال آماده‌سازی» می‌شود.",
  },
  {
    icon: Truck,
    step: "مرحلهٔ ۳",
    title: "تحویل به باربری و ثبت کد مرسوله",
    description:
      "پس از تحویل مرسوله، نام باربری / روش ارسال و کد مرسوله / بیجک در بخش سفارش‌های شما ثبت می‌شود تا به‌راحتی پیگیری کنید.",
  },
];

export default function ShippingPage() {
  return (
    <div
      dir="rtl"
      className="min-h-screen overflow-x-clip bg-[var(--artman-bg)] text-[var(--artman-ink)]"
    >
      <div className="mx-auto w-full max-w-[1200px] px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
        <div className="mx-auto max-w-4xl">
          <nav
            aria-label="مسیر صفحه"
            className="mb-6 flex flex-wrap items-center gap-2 text-xs text-[var(--artman-ink-muted)]"
          >
            <Link
              href="/"
              className="rounded-full px-1.5 py-1 font-medium transition-colors hover:text-[var(--artman-ink)]"
            >
              صفحهٔ اصلی
            </Link>
            <span aria-hidden="true" className="text-[var(--artman-ink-muted)]">
              /
            </span>
            <span className="font-semibold text-[var(--artman-ink)]">
              ارسال و پیگیری مرسوله
            </span>
          </nav>

          <header className="rounded-[28px] border border-[var(--artman-border)] bg-[var(--artman-card)] p-6 sm:p-8 lg:p-10">
            <span className="inline-flex items-center rounded-full bg-[var(--artman-btn-bg)] px-3.5 py-1.5 text-xs font-extrabold text-[var(--artman-btn-fg)]">
              رهگیری با باربری و کد مرسوله
            </span>
            <h1 className="mt-4 text-2xl font-extrabold leading-snug tracking-tight text-[var(--artman-ink)] sm:text-3xl lg:text-4xl">
              ارسال و پیگیری مرسوله
            </h1>
            <p className="mt-4 text-sm leading-8 text-[var(--artman-ink-muted)] sm:text-base">
              روند ارسال سفارش‌های عمده در آرتمن شوز از طریق ثبت نام باربری یا
              روش ارسال و کد مرسوله / بیجک در حساب کاربری شما پیگیری می‌شود.
            </p>
          </header>

          <section
            className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-3"
            aria-label="مراحل ارسال"
          >
            {STEPS.map(({ icon: Icon, step, title, description }) => (
              <article
                key={step}
                className="rounded-[24px] border border-[var(--artman-border)] bg-[var(--artman-card)] p-5 sm:p-6"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex h-11 w-11 items-center justify-center rounded-[18px] border border-[var(--artman-border)] bg-[var(--artman-inverse-bg)] text-[var(--artman-inverse-fg)]">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <span className="rounded-full border border-[var(--artman-border)] bg-[var(--artman-soft)] px-3 py-1 text-xs font-bold text-[var(--artman-ink-muted)]">
                    {step}
                  </span>
                </div>
                <h2 className="mt-4 text-base font-bold text-[var(--artman-ink)]">
                  {title}
                </h2>
                <p className="mt-2 text-sm leading-8 text-[var(--artman-ink-muted)]">
                  {description}
                </p>
              </article>
            ))}
          </section>

          <section className="mt-8 rounded-[24px] border border-[var(--artman-status-pending-border)] bg-[var(--artman-status-pending-bg)] p-5 sm:p-6">
            <h2 className="text-base font-bold text-[var(--artman-ink)]">
              هزینهٔ ارسال، باربری‌ها و زمان آماده‌سازی
            </h2>
            <p className="mt-2 text-sm leading-8 text-[var(--artman-ink-muted)]">
              فهرست نهایی باربری‌های طرف قرارداد، هزینهٔ ارسال و زمان دقیق
              آماده‌سازی بسته به شهر مقصد، تعداد کارتن و وضعیت موجودی (آمادهٔ
              ارسال یا پیش‌فروش)، هنگام هماهنگی نهایی پس از ثبت سفارش مشخص می‌شود.
              تا پیش از تأیید نهایی مدیریت، نرخ یا وعدهٔ ارسال ثابت در سایت درج
              نمی‌شود.
            </p>
          </section>

          <section className="mt-8 flex flex-wrap gap-3">
            <Link
              href="/orders"
              className="inline-flex min-h-[46px] items-center justify-center rounded-full bg-[var(--artman-btn-bg)] px-6 text-sm font-extrabold text-[var(--artman-btn-fg)] transition-colors hover:bg-[var(--artman-btn-hover)]"
            >
              پیگیری سفارش‌های من
            </Link>
            <Link
              href="/faq"
              className="inline-flex min-h-[46px] items-center justify-center rounded-full border border-[var(--artman-border)] bg-[var(--artman-card)] px-5 text-sm font-semibold text-[var(--artman-ink)] transition-colors hover:bg-[var(--artman-soft)]"
            >
              سوالات متداول
            </Link>
            <Link
              href="/contact"
              className="inline-flex min-h-[46px] items-center justify-center rounded-full border border-[var(--artman-border)] bg-[var(--artman-card)] px-5 text-sm font-semibold text-[var(--artman-ink)] transition-colors hover:bg-[var(--artman-soft)]"
            >
              تماس با ما
            </Link>
          </section>
        </div>
      </div>
    </div>
  );
}
