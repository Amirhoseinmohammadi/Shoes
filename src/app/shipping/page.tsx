import type { Metadata } from "next";
import Link from "next/link";
import { ClipboardCheck, PackageCheck, Truck } from "lucide-react";

export const metadata: Metadata = {
  title: "ارسال و پیگیری مرسوله",
  description:
    "نحوهٔ آماده‌سازی، ثبت باربری / روش ارسال و پیگیری سفارش‌های عمده با کد مرسوله / بیجک در آرتمان شوز.",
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
      className="min-h-screen overflow-x-clip bg-[#FFFFFF] text-[#110F13]"
    >
      <div
        aria-hidden="true"
        className="h-[3px] w-full bg-[linear-gradient(120deg,#110F13_0%,#110F13_58%,#C9AF0F_58%,#C9AF0F_84%,#E3D47E_84%,#110F13_86%,#110F13_100%)]"
      />

      <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-12">
        <nav aria-label="مسیر صفحه" className="mb-6 flex flex-wrap items-center gap-2 text-xs text-[#4B494E]">
          <Link href="/" className="font-medium hover:text-[#110F13]">
            صفحهٔ اصلی
          </Link>
          <span aria-hidden="true">/</span>
          <span className="font-semibold text-[#110F13]">ارسال و پیگیری مرسوله</span>
        </nav>

        <header className="rounded-[24px] border border-[#E4E3DE] bg-[#F6F6F5] p-6 sm:p-8">
          <span className="inline-flex items-center rounded-full border border-[#E3D47E] bg-[#FBF7DF] px-3 py-1 text-xs font-bold text-[#725E00]">
            رهگیری با باربری و کد مرسوله
          </span>
          <h1 className="mt-4 text-2xl font-extrabold leading-snug text-[#110F13] sm:text-3xl">
            ارسال و پیگیری مرسوله
          </h1>
          <p className="mt-3 text-sm leading-8 text-[#4B494E] sm:text-base">
            روند ارسال سفارش‌های عمده در آرتمان شوز از طریق ثبت نام باربری یا
            روش ارسال و کد مرسوله / بیجک در حساب کاربری شما پیگیری می‌شود.
          </p>
        </header>

        <section className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-3" aria-label="مراحل ارسال">
          {STEPS.map(({ icon: Icon, step, title, description }) => (
            <article
              key={step}
              className="rounded-[20px] border border-[#E4E3DE] bg-[#FFFFFF] p-5"
            >
              <div className="flex items-center justify-between">
                <div className="flex h-10 w-10 items-center justify-center rounded-[12px] bg-[#110F13] text-[#C9AF0F]">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </div>
                <span className="rounded-full bg-[#F6F6F5] px-2.5 py-0.5 text-[11px] font-bold text-[#4B494E]">
                  {step}
                </span>
              </div>
              <h2 className="mt-3 text-base font-bold text-[#110F13]">
                {title}
              </h2>
              <p className="mt-1.5 text-sm leading-7 text-[#4B494E]">
                {description}
              </p>
            </article>
          ))}
        </section>

        <section className="mt-8 rounded-[20px] border border-[#E3D47E] bg-[#FBF7DF]/70 p-5 sm:p-6">
          <h2 className="text-base font-bold text-[#110F13]">
            هزینهٔ ارسال، باربری‌ها و زمان آماده‌سازی
          </h2>
          <p className="mt-2 text-sm leading-8 text-[#4B494E]">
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
            className="inline-flex min-h-[46px] items-center justify-center rounded-[14px] bg-[#C9AF0F] px-6 text-sm font-extrabold text-[#110F13] transition-colors hover:bg-[#A68E0C]"
          >
            پیگیری سفارش‌های من
          </Link>
          <Link
            href="/faq"
            className="inline-flex min-h-[46px] items-center justify-center rounded-[14px] border border-[#E4E3DE] bg-[#F6F6F5] px-5 text-sm font-semibold text-[#110F13] transition-colors hover:bg-[#ECEBE5]"
          >
            سوالات متداول
          </Link>
          <Link
            href="/contact"
            className="inline-flex min-h-[46px] items-center justify-center rounded-[14px] border border-[#E4E3DE] bg-[#FFFFFF] px-5 text-sm font-semibold text-[#110F13] transition-colors hover:bg-[#F6F6F5]"
          >
            تماس با ما
          </Link>
        </section>
      </div>
    </main>
  );
}
