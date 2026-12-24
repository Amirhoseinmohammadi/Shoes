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
    <main
      dir="rtl"
      className="min-h-screen overflow-x-clip bg-[var(--artman-bg)] text-[var(--artman-ink)]"
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(FAQ_JSON_LD).replace(/</g, "\\u003c"),
        }}
      />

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
          <span className="font-semibold text-[var(--artman-ink)]">سوالات متداول</span>
        </nav>

        <header className="rounded-[24px] border border-[var(--artman-border)] bg-[var(--artman-card)] p-6 sm:p-8">
          <span className="inline-flex items-center rounded-full border border-[var(--artman-gold-border)] bg-[var(--artman-gold-soft)] px-3 py-1 text-xs font-bold text-[var(--artman-gold-ink)]">
            راهنمای خرید عمده
          </span>
          <h1 className="mt-4 text-2xl font-extrabold leading-snug text-[var(--artman-ink)] sm:text-3xl">
            سوالات متداول
          </h1>
          <p className="mt-3 text-sm leading-8 text-[var(--artman-ink-muted)] sm:text-base">
            پاسخ به پرتکرارترین پرسش‌های مغازه‌داران و همکاران دربارهٔ سفارش
            کارتنی، ترکیب سایز، تسویهٔ خارج از سایت و پیگیری ارسال.
          </p>
        </header>

        <section className="mt-8 space-y-3" aria-label="فهرست سوالات متداول">
          {FAQ_ITEMS.map((item) => (
            <details
              key={item.question}
              className="group rounded-[18px] border border-[var(--artman-border)] bg-[var(--artman-card)] open:border-[var(--artman-gold)] open:bg-[var(--artman-gold-soft)]"
            >
              <summary className="flex min-h-[54px] cursor-pointer list-none items-center justify-between gap-3 px-5 py-3.5 text-sm font-bold text-[var(--artman-ink)] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--artman-gold)] sm:text-base [&::-webkit-details-marker]:hidden">
                <span>{item.question}</span>
                <ChevronDown
                  className="h-5 w-5 shrink-0 text-[var(--artman-gold-ink)] transition-transform duration-200 group-open:rotate-180"
                  aria-hidden="true"
                />
              </summary>
              <div className="border-t border-[var(--artman-border)] px-5 pt-3 pb-4 text-sm leading-8 text-[var(--artman-ink-muted)]">
                {item.answer}
              </div>
            </details>
          ))}
        </section>

        <section className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-[20px] border border-[var(--artman-border)] bg-[var(--artman-card)] p-5 sm:p-6">
          <div>
            <h2 className="text-base font-bold text-[var(--artman-ink)]">
              پرسش دیگری دارید؟
            </h2>
            <p className="mt-1 text-xs leading-6 text-[var(--artman-ink-muted)]">
              می‌توانید شرایط فروش عمده، ارسال و راه‌های ارتباطی را بررسی کنید.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Link
              href="/contact"
              className="inline-flex min-h-[44px] items-center justify-center rounded-[12px] bg-[var(--artman-charcoal)] px-5 text-xs font-bold text-[var(--artman-primary-ink)] transition-opacity hover:opacity-90"
            >
              تماس با ما
            </Link>
            <Link
              href="/products"
              className="inline-flex min-h-[44px] items-center justify-center rounded-[12px] bg-[var(--artman-btn-bg)] px-5 text-xs font-bold text-[var(--artman-btn-fg)] transition-colors hover:bg-[var(--artman-btn-hover)]"
            >
              مشاهدهٔ محصولات
            </Link>
          </div>
        </section>
      </div>
    </main>
  );
}
