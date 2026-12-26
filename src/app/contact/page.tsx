import type { Metadata } from "next";
import Link from "next/link";
import { Clock, MapPin, Package, Phone, Shield } from "lucide-react";
import { prisma } from "@/lib/prisma";
import {
  formatTelHref,
  HOME_INSTAGRAM_HANDLE,
  HOME_INSTAGRAM_URL,
  HOME_PLACEHOLDER_PHONE,
  HOME_STORE_ADDRESS,
  resolveHomeSupportPhone,
  toFaDigits,
} from "@/lib/home-catalog";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "تماس با ما",
  description:
    "راه‌های ارتباط با پشتیبانی آرتمن شوز، پیگیری سفارش‌های عمده، بررسی شرایط فروش نقدی و چکی و راهنمای بازیابی حساب کاربری.",
  alternates: {
    canonical: "/contact",
  },
};

async function getContactInfo(): Promise<{
  phone: string;
  telHref: string;
  phoneDisplayFa: string;
  fromStoreSetting: boolean;
}> {
  try {
    const setting = await prisma.storeSetting.findUnique({
      where: { id: 1 },
      select: { supportPhone: true },
    });
    const raw = setting?.supportPhone?.trim();
    const fromStoreSetting = Boolean(raw && raw !== HOME_PLACEHOLDER_PHONE);
    const phone = resolveHomeSupportPhone(raw);
    return {
      phone,
      telHref: formatTelHref(phone),
      phoneDisplayFa: toFaDigits(phone),
      fromStoreSetting,
    };
  } catch (error) {
    console.warn("contact: DB unavailable for store settings", error);
    const phone = resolveHomeSupportPhone(null);
    return {
      phone,
      telHref: formatTelHref(phone),
      phoneDisplayFa: toFaDigits(phone),
      fromStoreSetting: false,
    };
  }
}

export default async function ContactPage() {
  const contact = await getContactInfo();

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
              تماس با ما
            </span>
          </nav>

          <header className="rounded-[28px] border border-[var(--artman-border)] bg-[var(--artman-card)] p-6 sm:p-8 lg:p-10">
            <span className="inline-flex items-center rounded-full bg-[var(--artman-btn-bg)] px-3.5 py-1.5 text-xs font-extrabold text-[var(--artman-btn-fg)]">
              پشتیبانی همکاران عمده
            </span>
            <h1 className="mt-4 text-2xl font-extrabold leading-snug tracking-tight text-[var(--artman-ink)] sm:text-3xl lg:text-4xl">
              تماس با آرتمن شوز
            </h1>
            <p className="mt-4 text-sm leading-8 text-[var(--artman-ink-muted)] sm:text-base">
              برای هماهنگی شرایط فروش نقدی و چکی، پیگیری ارسال کارتن‌ها یا طرح پرسش
              دربارهٔ موجودی رنگ‌ها می‌توانید از راه‌های زیر استفاده کنید.
            </p>
          </header>

          <section
            className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2"
            aria-label="اطلاعات تماس"
          >
            <article className="rounded-[24px] border border-[var(--artman-border)] bg-[var(--artman-card)] p-5 sm:p-6">
              <div className="flex h-11 w-11 items-center justify-center rounded-[18px] border border-[var(--artman-border)] bg-[var(--artman-inverse-bg)] text-[var(--artman-inverse-fg)]">
                <Phone className="h-5 w-5" aria-hidden="true" />
              </div>
              <h2 className="mt-4 text-base font-bold text-[var(--artman-ink)]">
                شماره تماس پشتیبانی
              </h2>
              <div className="mt-3 space-y-2">
                <a
                  href={contact.telHref}
                  dir="ltr"
                  aria-label={`تماس با شماره ${contact.phoneDisplayFa}`}
                  className="artman-ltr inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[var(--artman-btn-bg)] px-5 py-2 font-mono text-base font-extrabold text-[var(--artman-btn-fg)] tabular-nums transition-colors hover:bg-[var(--artman-btn-hover)]"
                >
                  <Phone className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{contact.phoneDisplayFa}</span>
                </a>
                <p className="text-xs leading-6 text-[var(--artman-ink-muted)]">
                  {contact.fromStoreSetting
                    ? "ثبت‌شده در تنظیمات فروشگاه آرتمن شوز."
                    : "شماره تماس مستقیم پشتیبانی فروش عمده آرتمن شوز."}
                </p>
              </div>
            </article>

            <article className="rounded-[24px] border border-[var(--artman-border)] bg-[var(--artman-card)] p-5 sm:p-6">
              <div className="flex h-11 w-11 items-center justify-center rounded-[18px] border border-[var(--artman-border)] bg-[var(--artman-inverse-bg)] text-[var(--artman-inverse-fg)]">
                <MapPin className="h-5 w-5" aria-hidden="true" />
              </div>
              <h2 className="mt-4 text-base font-bold text-[var(--artman-ink)]">
                نشانی فروشگاه / انبار
              </h2>
              <p className="mt-3 text-sm leading-7 font-medium text-[var(--artman-ink)]">
                {HOME_STORE_ADDRESS}
              </p>
              <p className="mt-2 text-xs leading-6 text-[var(--artman-ink-muted)]">
                اینستاگرام:{" "}
                <a
                  href={HOME_INSTAGRAM_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  dir="ltr"
                  className="artman-ltr inline-block font-semibold text-[var(--artman-ink)] underline-offset-4 hover:underline"
                >
                  {HOME_INSTAGRAM_HANDLE}
                </a>
              </p>
            </article>

            <article className="rounded-[24px] border border-[var(--artman-border)] bg-[var(--artman-card)] p-5 sm:col-span-2 sm:p-6">
              <div className="flex h-11 w-11 items-center justify-center rounded-[18px] border border-[var(--artman-border)] bg-[var(--artman-inverse-bg)] text-[var(--artman-inverse-fg)]">
                <Clock className="h-5 w-5" aria-hidden="true" />
              </div>
              <h2 className="mt-4 text-base font-bold text-[var(--artman-ink)]">
                ساعات پاسخ‌گویی
              </h2>
              <p className="mt-3 rounded-[18px] border border-dashed border-[var(--artman-border)] bg-[var(--artman-soft)] p-3.5 text-xs leading-7 text-[var(--artman-ink-muted)]">
                در حال تکمیل — ساعات دقیق پاسخ‌گویی تلفنی و حضوری پس از تأیید
                مدیریت منتشر می‌شود. ثبت سفارش در سایت در تمام ساعات شبانه‌روز انجام
                می‌شود و هماهنگی آن در زمان بررسی توسط تیم فروشگاه صورت می‌گیرد.
              </p>
            </article>
          </section>

          <section className="mt-8" aria-labelledby="self-service-title">
            <h2
              id="self-service-title"
              className="mb-4 text-lg font-extrabold text-[var(--artman-ink)] sm:text-xl"
            >
              پیگیری سریع سفارش و حساب کاربری
            </h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="flex flex-col justify-between rounded-[24px] border border-[var(--artman-border)] bg-[var(--artman-card)] p-5 sm:p-6">
                <div>
                  <div className="flex h-10 w-10 items-center justify-center rounded-[18px] border border-[var(--artman-border)] bg-[var(--artman-soft)] text-[var(--artman-ink)]">
                    <Package className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <h3 className="mt-3 text-base font-bold text-[var(--artman-ink)]">
                    پیگیری سفارش و کد مرسوله
                  </h3>
                  <p className="mt-2 text-sm leading-8 text-[var(--artman-ink-muted)]">
                    وضعیت بررسی، آماده‌سازی، نام باربری / روش ارسال و کد مرسوله
                    در صفحهٔ سفارش‌های شما قابل مشاهده است.
                  </p>
                </div>
                <Link
                  href="/orders"
                  className="mt-5 inline-flex min-h-[44px] w-fit items-center justify-center rounded-full bg-[var(--artman-charcoal)] px-5 text-xs font-bold text-[var(--artman-primary-ink)] transition-opacity hover:opacity-90"
                >
                  مشاهدهٔ سفارش‌ها
                </Link>
              </div>

              <div className="flex flex-col justify-between rounded-[24px] border border-[var(--artman-border)] bg-[var(--artman-card)] p-5 sm:p-6">
                <div>
                  <div className="flex h-10 w-10 items-center justify-center rounded-[18px] border border-[var(--artman-border)] bg-[var(--artman-soft)] text-[var(--artman-ink)]">
                    <Shield className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <h3 className="mt-3 text-base font-bold text-[var(--artman-ink)]">
                    ورود و بازیابی حساب کاربری
                  </h3>
                  <p className="mt-2 text-sm leading-8 text-[var(--artman-ink-muted)]">
                    در صورت تداخل شماره موبایل یا ایمیل یا نیاز به بررسی حساب قدیمی،
                    می‌توانید درخواست بازیابی حساب خود را ثبت کنید.
                  </p>
                </div>
                <Link
                  href="/profile"
                  className="mt-5 inline-flex min-h-[44px] w-fit items-center justify-center rounded-full border border-[var(--artman-border)] bg-[var(--artman-soft)] px-5 text-xs font-bold text-[var(--artman-ink)] transition-colors hover:bg-[var(--artman-charcoal)] hover:text-[var(--artman-primary-ink)]"
                >
                  رفتن به حساب کاربری
                </Link>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
