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
          <span className="font-semibold text-[var(--artman-ink)]">درباره ما</span>
        </nav>

        <header className="rounded-[24px] border border-[var(--artman-border)] bg-[var(--artman-card)] p-6 sm:p-8">
          <span className="inline-flex items-center rounded-full border border-[var(--artman-gold-border)] bg-[var(--artman-gold-soft)] px-3 py-1 text-xs font-bold text-[var(--artman-gold-ink)]">
            فروش عمده و کارتنی کفش
          </span>
          <h1 className="mt-4 text-2xl font-extrabold leading-snug text-[var(--artman-ink)] sm:text-3xl">
            دربارهٔ آرتمن شوز
          </h1>
          <p className="mt-3 text-sm leading-8 text-[var(--artman-ink-muted)] sm:text-base">
            آرتمن شوز بستر سفارش عمده و کارتنی کفش برای مغازه‌داران، فروشندگان و
            همکاران بازار است. هدف ما ساده کردن انتخاب مدل، دیدن دقیق ترکیب سایز و
            قیمت هر کارتن و پیگیری شفاف وضعیت سفارش از لحظهٔ ثبت تا تحویل است.
          </p>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            <Link
              href="/products"
              className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-[14px] bg-[var(--artman-btn-bg)] px-6 py-2.5 text-sm font-extrabold text-[var(--artman-btn-fg)] transition-colors hover:bg-[var(--artman-btn-hover)]"
            >
              <span>مشاهدهٔ کاتالوگ عمده</span>
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link
              href="/contact"
              className="inline-flex min-h-[46px] items-center justify-center rounded-[14px] border border-[var(--artman-border)] bg-[var(--artman-soft)] px-6 py-2.5 text-sm font-semibold text-[var(--artman-ink)] transition-colors hover:bg-[var(--artman-border)]/60"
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
                className="rounded-[20px] border border-[var(--artman-border)] bg-[var(--artman-card)] p-5"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-[12px] border border-[var(--artman-gold-border)] bg-[var(--artman-inverse-bg)] text-[var(--artman-inverse-fg)]">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </div>
                <h3 className="mt-3 text-base font-bold text-[var(--artman-ink)]">
                  {title}
                </h3>
                <p className="mt-1.5 text-sm leading-7 text-[var(--artman-ink-muted)]">
                  {description}
                </p>
              </article>
            ))}
          </div>
        </section>

        <section
          className="mt-8 rounded-[20px] border border-[var(--artman-gold-border)] bg-[var(--artman-gold-soft)] p-5 sm:p-6"
          aria-labelledby="about-details-title"
        >
          <h2
            id="about-details-title"
            className="text-base font-bold text-[var(--artman-ink)]"
          >
            اطلاعات تکمیلی فروشگاه
          </h2>
          <p className="mt-2 text-sm leading-7 text-[var(--artman-ink-muted)]">
            اطلاعات رسمی نظیر سال تأسیس، نشانی حضوری دفتر یا انبار و شماره‌های
            ثابت پس از تأیید نهایی مدیریت در این بخش و صفحهٔ{" "}
            <Link
              href="/contact"
              className="font-bold text-[var(--artman-gold-ink)] underline underline-offset-4"
            >
              تماس با ما
            </Link>{" "}
            تکمیل می‌شود.
          </p>
        </section>

        <section className="mt-8 flex flex-wrap gap-3 text-xs font-semibold text-[var(--artman-ink)]">
          <Link
            href="/terms"
            className="inline-flex min-h-[42px] items-center rounded-[12px] border border-[var(--artman-border)] bg-[var(--artman-card)] px-4 transition-colors hover:bg-[var(--artman-soft)]"
          >
            قوانین و شرایط فروش عمده
          </Link>
          <Link
            href="/shipping"
            className="inline-flex min-h-[42px] items-center rounded-[12px] border border-[var(--artman-border)] bg-[var(--artman-card)] px-4 transition-colors hover:bg-[var(--artman-soft)]"
          >
            ارسال و پیگیری مرسوله
          </Link>
          <Link
            href="/faq"
            className="inline-flex min-h-[42px] items-center rounded-[12px] border border-[var(--artman-border)] bg-[var(--artman-card)] px-4 transition-colors hover:bg-[var(--artman-soft)]"
          >
            سوالات متداول
          </Link>
        </section>
      </div>
    </main>
  );
}
