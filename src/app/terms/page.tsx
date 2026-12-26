import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "قوانین و شرایط فروش عمده",
  description:
    "شرایط فروش عمده و کارتنی آرتمن شوز؛ عرضهٔ چندرنگ مدل‌ها، ساختار کارتن ۱۰ و ۱۲ جفتی، موجودی مستقل هر رنگ، تسویهٔ نقدی و چکی خارج از سایت و امتیاز پس از تحویل.",
  alternates: {
    canonical: "/terms",
  },
};

const SECTIONS = [
  {
    title: "۱. عرضهٔ چندرنگ مدل‌ها و ساختار کارتن",
    body: "هر مدل کفش می‌تواند در چند رنگ عرضه شود، اما هر کارتن یک رنگ، با سایزبندی متنوع (حداقل دو سایز مختلف) و ظرفیت ۱۰ یا ۱۲ جفت است. فروش تک‌جفت و ارائهٔ کارتن چندرنگ در آرتمن شوز مجاز نیست.",
  },
  {
    title: "۲. موجودی مستقل هر رنگ و سفارش هم‌زمان",
    body: "تصاویر، قیمت، موجودی و ترکیب سایز بر اساس رنگ و بسته‌بندی هر کارتن به‌صورت مستقل مدیریت و هنگام ثبت سفارش کسر می‌شود. همکاران می‌توانند هم‌زمان چند رنگ از یک مدل را در یک سفارش انتخاب کنند.",
  },
  {
    title: "۳. قیمت‌گذاری و واحد پول",
    body: "قیمت اصلی نمایش‌داده‌شده مربوط به هر کارتن و قیمت فرعی مربوط به هر جفت است. تمامی مبالغ در فروشگاه به تومان درج می‌شوند.",
  },
  {
    title: "۴. شرایط فروش و تسویهٔ خارج از سایت",
    body: "ثبت سفارش از طریق دکمهٔ «ثبت سفارش» انجام می‌شود و درگاه پرداخت آنلاین در سایت فعال نیست. تسویهٔ نقدی یا چکی بر اساس شرایط فروش فعال در فروشگاه و به‌صورت خارج از سایت، پس از هماهنگی با تیم فروش انجام می‌شود.",
  },
  {
    title: "۵. اطلاعات تحویل‌گیرنده و ثبت سفارش",
    body: "در هنگام ثبت سفارش، درج دقیق نام تحویل‌گیرنده، شماره تماس و نشانی تحویل الزامی است. سفارش پس از ثبت در وضعیت «در انتظار بررسی» قرار می‌گیرد و یک کد پیگیری اختصاصی برای آن صادر می‌شود.",
  },
  {
    title: "۶. امتیاز و کد تخفیف شخصی",
    body: "ثبت سفارش به‌تنهایی امتیازی ایجاد نمی‌کند. امتیاز خرید عمده تنها پس از تغییر وضعیت سفارش به «تحویل‌شده» به حساب کاربری اضافه می‌شود و با رسیدن به آستانه‌های فعال، کد تخفیف شخصی صادر خواهد شد.",
  },
  {
    title: "۷. شرایط بازگشت، تعویض و اطلاعات حقوقی",
    body: "ضوابط دقیق مرجوعی، تعویض کارتن و اطلاعات ثبتی رسمی فروشگاه پس از تأیید نهایی مالک مجموعه در همین صفحه به‌روزرسانی می‌شود. پیش از نهایی کردن سفارش، می‌توانید برای اطمینان از ترکیب سایز و شرایط فروش با پشتیبانی هماهنگ کنید.",
  },
];

export default function TermsPage() {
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
              قوانین و شرایط فروش عمده
            </span>
          </nav>

          <header className="rounded-[28px] border border-[var(--artman-border)] bg-[var(--artman-card)] p-6 sm:p-8 lg:p-10">
            <span className="inline-flex items-center rounded-full bg-[var(--artman-btn-bg)] px-3.5 py-1.5 text-xs font-extrabold text-[var(--artman-btn-fg)]">
              ضوابط خرید عمده و کارتنی
            </span>
            <h1 className="mt-4 text-2xl font-extrabold leading-snug tracking-tight text-[var(--artman-ink)] sm:text-3xl lg:text-4xl">
              قوانین و شرایط فروش عمده
            </h1>
            <p className="mt-4 text-sm leading-8 text-[var(--artman-ink-muted)] sm:text-base">
              این صفحه قواعد اصلی انتخاب کارتن، موجودی رنگ‌ها، شرایط فروش نقدی و
              چکی و نحوهٔ تخصیص امتیاز در آرتمن شوز را به‌صورت شفاف توضیح می‌دهد.
            </p>
          </header>

          <div className="mt-8 space-y-4">
            {SECTIONS.map((section) => (
              <section
                key={section.title}
                className="rounded-[24px] border border-[var(--artman-border)] bg-[var(--artman-card)] p-5 sm:p-6"
              >
                <h2 className="text-base font-bold text-[var(--artman-ink)] sm:text-lg">
                  {section.title}
                </h2>
                <p className="mt-2.5 text-sm leading-8 text-[var(--artman-ink-muted)]">
                  {section.body}
                </p>
              </section>
            ))}
          </div>

          <section className="mt-8 flex flex-wrap gap-3 text-xs font-semibold text-[var(--artman-ink)]">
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
            <Link
              href="/products"
              className="inline-flex min-h-[44px] items-center rounded-full bg-[var(--artman-btn-bg)] px-5 font-extrabold text-[var(--artman-btn-fg)] transition-colors hover:bg-[var(--artman-btn-hover)]"
            >
              بازگشت به کاتالوگ عمده
            </Link>
          </section>
        </div>
      </div>
    </div>
  );
}
