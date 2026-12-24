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
    <main
      dir="rtl"
      className="min-h-screen overflow-x-clip bg-[var(--artman-bg)] text-[var(--artman-ink)]"
    >
      <div
        aria-hidden="true"
        className="h-[3px] w-full"
        style={{
          backgroundImage:
            "linear-gradient(120deg, var(--artman-inverse-bg) 0%, var(--artman-inverse-bg) 58%, var(--artman-gold) 58%, var(--artman-gold) 84%, var(--artman-gold-border) 84%, var(--artman-inverse-bg) 86%, var(--artman-inverse-bg) 100%)",
        }}
      />

      <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-12">
        <nav aria-label="مسیر صفحه" className="mb-6 flex flex-wrap items-center gap-2 text-xs text-[var(--artman-ink-muted)]">
          <Link href="/" className="font-medium hover:text-[var(--artman-ink)]">
            صفحهٔ اصلی
          </Link>
          <span aria-hidden="true">/</span>
          <span className="font-semibold text-[var(--artman-ink)]">ارسال و پیگیری مرسوله</span>
        </nav>

        <header className="rounded-[24px] border border-[var(--artman-border)] bg-[var(--artman-card)] p-6 sm:p-8">
          <span className="inline-flex items-center rounded-full border border-[var(--artman-gold-border)] bg-[var(--artman-gold-soft)] px-3 py-1 text-xs font-bold text-[var(--artman-gold-ink)]">
            رهگیری با باربری و کد مرسوله
          </span>
          <h1 className="mt-4 text-2xl font-extrabold leading-snug text-[var(--artman-ink)] sm:text-3xl">
            ارسال و پیگیری مرسوله
          </h1>
          <p className="mt-3 text-sm leading-8 text-[var(--artman-ink-muted)] sm:text-base">
            روند ارسال سفارش‌های عمده در آرتمن شوز از طریق ثبت نام باربری یا
            روش ارسال و کد مرسوله / بیجک در حساب کاربری شما پیگیری می‌شود.
          </p>
        </header>

        <section className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-3" aria-label="مراحل ارسال">
          {STEPS.map(({ icon: Icon, step, title, description }) => (
            <article
              key={step}
              className="rounded-[20px] border border-[var(--artman-border)] bg-[var(--artman-card)] p-5"
            >
              <div className="flex items-center justify-between">
                <div className="flex h-10 w-10 items-center justify-center rounded-[12px] border border-[var(--artman-gold-border)] bg-[var(--artman-inverse-bg)] text-[var(--artman-inverse-fg)]">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </div>
                <span className="rounded-full border border-[var(--artman-border)] bg-[var(--artman-soft)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--artman-ink-muted)]">
                  {step}
                </span>
              </div>
              <h2 className="mt-3 text-base font-bold text-[var(--artman-ink)]">
                {title}
              </h2>
              <p className="mt-1.5 text-sm leading-7 text-[var(--artman-ink-muted)]">
                {description}
              </p>
            </article>
          ))}
        </section>

        <section className="mt-8 rounded-[20px] border border-[var(--artman-gold-border)] bg-[var(--artman-gold-soft)] p-5 sm:p-6">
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
            className="inline-flex min-h-[46px] items-center justify-center rounded-[14px] bg-[var(--artman-btn-bg)] px-6 text-sm font-extrabold text-[var(--artman-btn-fg)] transition-colors hover:bg-[var(--artman-btn-hover)]"
          >
            پیگیری سفارش‌های من
          </Link>
          <Link
            href="/faq"
            className="inline-flex min-h-[46px] items-center justify-center rounded-[14px] border border-[var(--artman-border)] bg-[var(--artman-card)] px-5 text-sm font-semibold text-[var(--artman-ink)] transition-colors hover:bg-[var(--artman-soft)]"
          >
            سوالات متداول
          </Link>
          <Link
            href="/contact"
            className="inline-flex min-h-[46px] items-center justify-center rounded-[14px] border border-[var(--artman-border)] bg-[var(--artman-card)] px-5 text-sm font-semibold text-[var(--artman-ink)] transition-colors hover:bg-[var(--artman-soft)]"
          >
            تماس با ما
          </Link>
        </section>
      </div>
    </main>
  );
}
