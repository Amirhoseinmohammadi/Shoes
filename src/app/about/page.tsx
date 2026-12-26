import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Boxes, CheckCircle2, ShieldCheck, Truck } from "lucide-react";

export const metadata: Metadata = {
  title: "درباره ما",
  description:
    "آشنایی با آرتمن شوز؛ عرضهٔ عمده و کارتنی کفش برای مغازه‌داران و همکاران. هر کارتن یک رنگ، با سایزبندی متنوع (۱۰ و ۱۲ جفتی) و تسویهٔ نقدی یا چکی خارج از سایت.",
  alternates: {
    canonical: "/about",
  },
};

const HIGHLIGHTS = [
  {
    icon: Boxes,
    title: "ساختار شفاف کارتن و رنگ",
    description:
      "هر مدل ممکن است در چند رنگ عرضه شود؛ هر کارتن یک رنگ، با سایزبندی متنوع (حداقل دو سایز مختلف) و ظرفیت ۱۰ یا ۱۲ جفت است.",
  },
  {
    icon: CheckCircle2,
    title: "موجودی مستقل و سفارش هم‌زمان",
    description:
      "تصاویر، موجودی، قیمت و ترکیب سایز برای هر رنگ به‌صورت مستقل ثبت و مدیریت می‌شود و می‌توانید هم‌زمان چند رنگ از یک مدل سفارش دهید.",
  },
  {
    icon: ShieldCheck,
    title: "شرایط فروش نقدی و چکی خارج از سایت",
    description:
      "مبالغ به‌صورت شفاف به تومان نمایش داده می‌شوند و تسویهٔ نقدی یا چکی خارج از سایت و پس از هماهنگی با فروشگاه انجام می‌شود.",
  },
  {
    icon: Truck,
    title: "پیگیری ارسال با کد مرسوله",
    description:
      "پس از ارسال سفارش از طریق باربری یا روش ارسال توافق‌شده، نام باربری و کد مرسوله / بیجک در صفحهٔ سفارش‌ها ثبت می‌شود.",
  },
];

export default function AboutPage() {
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
              درباره ما
            </span>
          </nav>

          <header className="rounded-[28px] border border-[var(--artman-border)] bg-[var(--artman-card)] p-6 sm:p-8 lg:p-10">
            <span className="inline-flex items-center rounded-full bg-[var(--artman-btn-bg)] px-3.5 py-1.5 text-xs font-extrabold text-[var(--artman-btn-fg)]">
              فروش عمده و کارتنی کفش
            </span>
            <h1 className="mt-4 text-2xl font-extrabold leading-snug tracking-tight text-[var(--artman-ink)] sm:text-3xl lg:text-4xl">
              دربارهٔ آرتمن شوز
            </h1>
            <p className="mt-4 text-sm leading-8 text-[var(--artman-ink-muted)] sm:text-base">
              آرتمن شوز بستر سفارش عمده و کارتنی کفش برای مغازه‌داران، فروشندگان و
              همکاران بازار است. هدف ما ساده کردن انتخاب مدل، دیدن دقیق ترکیب سایز و
              قیمت هر کارتن و پیگیری شفاف وضعیت سفارش از لحظهٔ ثبت تا تحویل است.
            </p>
            <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
              <Link
                href="/products"
                className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-full bg-[var(--artman-btn-bg)] px-6 py-2.5 text-sm font-extrabold text-[var(--artman-btn-fg)] transition-colors hover:bg-[var(--artman-btn-hover)]"
              >
                <span>مشاهدهٔ کاتالوگ عمده</span>
                <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
              </Link>
              <Link
                href="/contact"
                className="inline-flex min-h-[46px] items-center justify-center rounded-full border border-[var(--artman-border)] bg-[var(--artman-soft)] px-6 py-2.5 text-sm font-semibold text-[var(--artman-ink)] transition-colors hover:bg-[var(--artman-charcoal)] hover:text-[var(--artman-primary-ink)]"
              >
                تماس با ما و پیگیری سفارش
              </Link>
            </div>
          </header>

          <section className="mt-8" aria-labelledby="about-principles-title">
            <h2
              id="about-principles-title"
              className="mb-4 text-lg font-extrabold text-[var(--artman-ink)] sm:text-xl"
            >
              اصول همکاری در آرتمن شوز
            </h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {HIGHLIGHTS.map(({ icon: Icon, title, description }) => (
                <article
                  key={title}
                  className="rounded-[24px] border border-[var(--artman-border)] bg-[var(--artman-card)] p-5 sm:p-6"
                >
                  <div className="flex h-11 w-11 items-center justify-center rounded-[18px] border border-[var(--artman-border)] bg-[var(--artman-inverse-bg)] text-[var(--artman-inverse-fg)]">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <h3 className="mt-4 text-base font-bold text-[var(--artman-ink)]">
                    {title}
                  </h3>
                  <p className="mt-2 text-sm leading-8 text-[var(--artman-ink-muted)]">
                    {description}
                  </p>
                </article>
              ))}
            </div>
          </section>

          <section
            className="mt-8 rounded-[24px] border border-[var(--artman-status-pending-border)] bg-[var(--artman-status-pending-bg)] p-5 sm:p-6"
            aria-labelledby="about-details-title"
          >
            <h2
              id="about-details-title"
              className="text-base font-bold text-[var(--artman-ink)]"
            >
              اطلاعات تکمیلی فروشگاه
            </h2>
            <p className="mt-2 text-sm leading-8 text-[var(--artman-ink-muted)]">
              اطلاعات رسمی نظیر سال تأسیس، نشانی حضوری دفتر یا انبار و شماره‌های
              ثابت پس از تأیید نهایی مدیریت در این بخش و صفحهٔ{" "}
              <Link
                href="/contact"
                className="font-bold text-[var(--artman-status-pending-fg)] underline underline-offset-4"
              >
                تماس با ما
              </Link>{" "}
              تکمیل می‌شود.
            </p>
          </section>

          <section className="mt-8 flex flex-wrap gap-3 text-xs font-semibold text-[var(--artman-ink)]">
            <Link
              href="/terms"
              className="inline-flex min-h-[44px] items-center rounded-full border border-[var(--artman-border)] bg-[var(--artman-card)] px-5 transition-colors hover:bg-[var(--artman-soft)]"
            >
              قوانین و شرایط فروش عمده
            </Link>
            <Link
              href="/shipping"
              className="inline-flex min-h-[44px] items-center rounded-full border border-[var(--artman-border)] bg-[var(--artman-card)] px-5 transition-colors hover:bg-[var(--artman-soft)]"
            >
              ارسال و پیگیری مرسوله
            </Link>
            <Link
              href="/faq"
              className="inline-flex min-h-[44px] items-center rounded-full border border-[var(--artman-border)] bg-[var(--artman-card)] px-5 transition-colors hover:bg-[var(--artman-soft)]"
            >
              سوالات متداول
            </Link>
          </section>
        </div>
      </div>
    </div>
  );
}
