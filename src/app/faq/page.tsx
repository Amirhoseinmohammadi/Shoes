import type { Metadata } from "next";
import Link from "next/link";
import { ChevronDown } from "lucide-react";

export const metadata: Metadata = {
  title: "سوالات متداول",
  description:
    "پاسخ به پرسش‌های پرتکرار همکاران دربارهٔ خرید عمده و کارتنی کفش، رنگ و سایزبندی کارتن، شرایط فروش نقدی و چکی، پیگیری مرسوله و امتیاز تحویل سفارش در آرتمن شوز.",
  alternates: {
    canonical: "/faq",
  },
};

const FAQ_ITEMS = [
  {
    question: "آیا امکان خرید تک‌جفت وجود دارد؟",
    answer:
      "خیر. فروش در آرتمن شوز فقط به‌صورت عمده و کارتنی انجام می‌شود و امکان سفارش تک‌جفت یا کارتن چندرنگ وجود ندارد.",
  },
  {
    question: "رنگ و سایزبندی داخل هر کارتن چگونه است؟",
    answer:
      "هر مدل کفش می‌تواند در چند رنگ عرضه شود، اما هر کارتن یک رنگ، با سایزبندی متنوع (حداقل دو سایز مختلف) و ظرفیت ۱۰ یا ۱۲ جفت است. جدول دقیق تعداد جفت هر سایز پیش از افزودن به سبد خرید نمایش داده می‌شود.",
  },
  {
    question: "آیا می‌توانم هم‌زمان چند رنگ از یک مدل سفارش دهم؟",
    answer:
      "بله. تصاویر، موجودی، قیمت و ترکیب سایز برای هر رنگ به‌صورت مستقل ثبت و مدیریت می‌شود و می‌توانید کارتن‌های چند رنگ مختلف از یک مدل را هم‌زمان به سبد خرید اضافه کنید.",
  },
  {
    question: "قیمت نمایش‌داده‌شده مربوط به کارتن است یا هر جفت؟",
    answer:
      "قیمت اصلی نمایش‌داده‌شده، قیمت کارتن است و قیمت هر جفت نیز به‌عنوان قیمت فرعی برای مقایسهٔ آسان‌تر کنار آن درج می‌شود. همهٔ قیمت‌ها به تومان هستند.",
  },
  {
    question: "شرایط فروش نقدی و چکی چگونه انجام می‌شود؟",
    answer:
      "سفارش با دکمهٔ «ثبت سفارش» در سایت ثبت می‌شود و درگاه پرداخت آنلاین فعال نیست. تسویهٔ نقدی یا چکی مطابق شرایط فروش فعال فروشگاه و به‌صورت خارج از سایت، پس از هماهنگی با تیم فروش انجام می‌شود.",
  },
  {
    question: "چگونه می‌توانم وارد حساب کاربری شوم؟",
    answer:
      "ورود به حساب کاربری به‌صورت مستقل با شماره موبایل یا ایمیل تأییدشده انجام می‌شود. همچنین می‌توانید از صفحهٔ حساب کاربری، راه تماس دوم خود را تأیید و متصل کنید.",
  },
  {
    question: "پس از ثبت سفارش، ارسال و مرسوله را چگونه پیگیری کنم؟",
    answer:
      "در صفحهٔ «سفارش‌های من» می‌توانید وضعیت سفارش (در انتظار بررسی، تأییدشده، در حال آماده‌سازی، ارسال‌شده و تحویل‌شده) و پس از ارسال، نام باربری / روش ارسال و کد مرسوله / بیجک را مشاهده و کپی کنید.",
  },
  {
    question: "امتیاز خرید عمده چه زمانی به حساب من اضافه می‌شود؟",
    answer:
      "ثبت سفارش به‌تنهایی امتیازی ایجاد نمی‌کند. امتیاز هر سفارش پس از تغییر وضعیت آن به «تحویل‌شده» در حساب کاربری شما منظور می‌شود و با رسیدن به آستانه‌های فعال، کد تخفیف شخصی برایتان نمایش داده خواهد شد.",
  },
];

const FAQ_JSON_LD = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: FAQ_ITEMS.map((item) => ({
    "@type": "Question",
    name: item.question,
    acceptedAnswer: {
      "@type": "Answer",
      text: item.answer,
    },
  })),
};

export default function FaqPage() {
  return (
    <div
      dir="rtl"
      className="min-h-screen overflow-x-clip bg-[var(--artman-bg)] text-[var(--artman-ink)]"
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(FAQ_JSON_LD).replace(/</g, "\\u003c"),
        }}
      />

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
              سوالات متداول
            </span>
          </nav>

          <header className="rounded-[28px] border border-[var(--artman-border)] bg-[var(--artman-card)] p-6 sm:p-8 lg:p-10">
            <span className="inline-flex items-center rounded-full bg-[var(--artman-btn-bg)] px-3.5 py-1.5 text-xs font-extrabold text-[var(--artman-btn-fg)]">
              راهنمای خرید عمده
            </span>
            <h1 className="mt-4 text-2xl font-extrabold leading-snug tracking-tight text-[var(--artman-ink)] sm:text-3xl lg:text-4xl">
              سوالات متداول
            </h1>
            <p className="mt-4 text-sm leading-8 text-[var(--artman-ink-muted)] sm:text-base">
              پاسخ به پرتکرارترین پرسش‌های مغازه‌داران و همکاران دربارهٔ سفارش
              کارتنی، ترکیب سایز، تسویهٔ خارج از سایت و پیگیری ارسال.
            </p>
          </header>

          <section className="mt-8 space-y-3" aria-label="فهرست سوالات متداول">
            {FAQ_ITEMS.map((item) => (
              <details
                key={item.question}
                className="group overflow-hidden rounded-[18px] border border-[var(--artman-border)] bg-[var(--artman-card)] transition-colors duration-200 open:border-[var(--artman-btn-bg)]"
              >
                <summary className="flex min-h-[56px] cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 text-sm font-bold leading-7 text-[var(--artman-ink)] transition-colors hover:bg-[var(--artman-soft)] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--artman-btn-bg)] sm:px-6 sm:text-base [&::-webkit-details-marker]:hidden">
                  <span>{item.question}</span>
                  <span
                    aria-hidden="true"
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[var(--artman-border)] bg-[var(--artman-soft)] text-[var(--artman-ink)] transition-colors duration-200 group-open:border-[var(--artman-btn-bg)] group-open:bg-[var(--artman-btn-bg)] group-open:text-[var(--artman-btn-fg)]"
                  >
                    <ChevronDown className="h-4 w-4 transition-transform duration-200 group-open:rotate-180" />
                  </span>
                </summary>
                <div className="border-t border-[var(--artman-border)] bg-[var(--artman-soft)] px-5 py-4 text-sm leading-8 text-[var(--artman-ink-muted)] sm:px-6">
                  {item.answer}
                </div>
              </details>
            ))}
          </section>

          <section className="mt-8 flex flex-col items-start justify-between gap-4 rounded-[24px] border border-[var(--artman-border)] bg-[var(--artman-card)] p-5 sm:flex-row sm:items-center sm:p-6">
            <div>
              <h2 className="text-base font-bold text-[var(--artman-ink)]">
                پرسش دیگری دارید؟
              </h2>
              <p className="mt-1 text-xs leading-7 text-[var(--artman-ink-muted)] sm:text-sm">
                می‌توانید شرایط فروش عمده، ارسال و راه‌های ارتباطی را بررسی کنید.
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <Link
                href="/contact"
                className="inline-flex min-h-[44px] items-center justify-center rounded-full bg-[var(--artman-charcoal)] px-5 text-xs font-bold text-[var(--artman-primary-ink)] transition-opacity hover:opacity-90"
              >
                تماس با ما
              </Link>
              <Link
                href="/products"
                className="inline-flex min-h-[44px] items-center justify-center rounded-full bg-[var(--artman-btn-bg)] px-5 text-xs font-extrabold text-[var(--artman-btn-fg)] transition-colors hover:bg-[var(--artman-btn-hover)]"
              >
                مشاهدهٔ محصولات
              </Link>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
