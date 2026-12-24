import type { Metadata } from "next";
import Link from "next/link";
import { Clock, MapPin, Package, Phone, Shield } from "lucide-react";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "تماس با ما",
  description:
    "راه‌های ارتباط با پشتیبانی آرتمن شوز، پیگیری سفارش‌های عمده، بررسی شرایط فروش نقدی و چکی و راهنمای بازیابی حساب کاربری.",
  alternates: {
    canonical: "/contact",
  },
};

const PLACEHOLDER_PHONE = "09120000000";

async function getConfirmedSupportPhone(): Promise<string | null> {
  try {
    const setting = await prisma.storeSetting.findUnique({
      where: { id: 1 },
      select: { supportPhone: true },
    });
    const raw = setting?.supportPhone?.trim();
    if (!raw || raw === PLACEHOLDER_PHONE) return null;
    return raw;
  } catch (error) {
    console.warn("contact: DB unavailable for store settings", error);
    return null;
  }
}

export default async function ContactPage() {
  const supportPhone = await getConfirmedSupportPhone();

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
          <span className="font-semibold text-[var(--artman-ink)]">تماس با ما</span>
        </nav>

        <header className="rounded-[24px] border border-[var(--artman-border)] bg-[var(--artman-card)] p-6 sm:p-8">
          <span className="inline-flex items-center rounded-full border border-[var(--artman-gold-border)] bg-[var(--artman-gold-soft)] px-3 py-1 text-xs font-bold text-[var(--artman-gold-ink)]">
            پشتیبانی همکاران عمده
          </span>
          <h1 className="mt-4 text-2xl font-extrabold leading-snug text-[var(--artman-ink)] sm:text-3xl">
            تماس با آرتمن شوز
          </h1>
          <p className="mt-3 text-sm leading-8 text-[var(--artman-ink-muted)] sm:text-base">
            برای هماهنگی شرایط فروش نقدی و چکی، پیگیری ارسال کارتن‌ها یا طرح پرسش
            دربارهٔ موجودی رنگ‌ها می‌توانید از راه‌های زیر استفاده کنید.
          </p>
        </header>

        <section className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2" aria-label="اطلاعات تماس">
          <article className="rounded-[20px] border border-[var(--artman-border)] bg-[var(--artman-card)] p-5">
            <div className="flex h-10 w-10 items-center justify-center rounded-[12px] border border-[var(--artman-gold-border)] bg-[var(--artman-inverse-bg)] text-[var(--artman-inverse-fg)]">
              <Phone className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2 className="mt-3 text-base font-bold text-[var(--artman-ink)]">
              شماره تماس پشتیبانی
            </h2>
            {supportPhone ? (
              <div className="mt-2 space-y-1">
                <a
                  href={`tel:${supportPhone.replace(/\s+/g, "")}`}
                  dir="ltr"
                  className="artman-ltr inline-flex min-h-[44px] items-center rounded-[12px] border border-[var(--artman-gold-border)] bg-[var(--artman-gold-soft)] px-4 py-2 font-mono text-base font-bold text-[var(--artman-ink)] transition-colors hover:border-[var(--artman-gold)]"
                >
                  {supportPhone}
                </a>
                <p className="text-xs leading-6 text-[var(--artman-ink-muted)]">
                  ثبت‌شده در تنظیمات فروشگاه آرتمن شوز.
                </p>
              </div>
            ) : (
              <p className="mt-2 rounded-[12px] border border-dashed border-[var(--artman-border)] bg-[var(--artman-soft)] p-3 text-xs leading-6 text-[var(--artman-ink-muted)]">
                در حال تکمیل — شماره تماس مستقیم پس از تأیید نهایی مدیریت در
                این بخش نمایش داده می‌شود.
              </p>
            )}
          </article>

          <article className="rounded-[20px] border border-[var(--artman-border)] bg-[var(--artman-card)] p-5">
            <div className="flex h-10 w-10 items-center justify-center rounded-[12px] border border-[var(--artman-gold-border)] bg-[var(--artman-inverse-bg)] text-[var(--artman-inverse-fg)]">
              <MapPin className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2 className="mt-3 text-base font-bold text-[var(--artman-ink)]">
              نشانی فروشگاه / انبار
            </h2>
            <p className="mt-2 rounded-[12px] border border-dashed border-[var(--artman-border)] bg-[var(--artman-soft)] p-3 text-xs leading-6 text-[var(--artman-ink-muted)]">
              در حال تکمیل — نشانی دقیق و تأییدشدهٔ فروشگاه پس از اعلام مالک
              مجموعه در این بخش درج خواهد شد.
            </p>
          </article>

          <article className="rounded-[20px] border border-[var(--artman-border)] bg-[var(--artman-card)] p-5 sm:col-span-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-[12px] border border-[var(--artman-gold-border)] bg-[var(--artman-inverse-bg)] text-[var(--artman-inverse-fg)]">
              <Clock className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2 className="mt-3 text-base font-bold text-[var(--artman-ink)]">
              ساعات پاسخ‌گویی
            </h2>
            <p className="mt-2 rounded-[12px] border border-dashed border-[var(--artman-border)] bg-[var(--artman-soft)] p-3 text-xs leading-6 text-[var(--artman-ink-muted)]">
              در حال تکمیل — ساعات دقیق پاسخ‌گویی تلفنی و حضوری پس از تأیید
              مدیریت منتشر می‌شود. ثبت سفارش در سایت در تمام ساعات شبانه‌روز انجام
              می‌شود و هماهنگی آن در زمان بررسی توسط تیم فروشگاه صورت می‌گیرد.
            </p>
          </article>
        </section>

        <section className="mt-8" aria-labelledby="self-service-title">
          <h2
            id="self-service-title"
            className="mb-4 text-lg font-extrabold text-[var(--artman-ink)]"
          >
            پیگیری سریع سفارش و حساب کاربری
          </h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="flex flex-col justify-between rounded-[20px] border border-[var(--artman-border)] bg-[var(--artman-card)] p-5">
              <div>
                <Package className="h-5 w-5 text-[var(--artman-gold-ink)]" aria-hidden="true" />
                <h3 className="mt-2 text-base font-bold text-[var(--artman-ink)]">
                  پیگیری سفارش و کد مرسوله
                </h3>
                <p className="mt-1.5 text-sm leading-7 text-[var(--artman-ink-muted)]">
                  وضعیت بررسی، آماده‌سازی، نام باربری / روش ارسال و کد مرسوله
                  در صفحهٔ سفارش‌های شما قابل مشاهده است.
                </p>
              </div>
              <Link
                href="/orders"
                className="mt-4 inline-flex min-h-[44px] w-fit items-center justify-center rounded-[12px] bg-[var(--artman-charcoal)] px-4 text-xs font-bold text-[var(--artman-primary-ink)] transition-opacity hover:opacity-90"
              >
                مشاهدهٔ سفارش‌ها
              </Link>
            </div>

            <div className="flex flex-col justify-between rounded-[20px] border border-[var(--artman-border)] bg-[var(--artman-card)] p-5">
              <div>
                <Shield className="h-5 w-5 text-[var(--artman-gold-ink)]" aria-hidden="true" />
                <h3 className="mt-2 text-base font-bold text-[var(--artman-ink)]">
                  ورود و بازیابی حساب کاربری
                </h3>
                <p className="mt-1.5 text-sm leading-7 text-[var(--artman-ink-muted)]">
                  در صورت تداخل شماره موبایل یا ایمیل یا نیاز به بررسی حساب قدیمی،
                  می‌توانید درخواست بازیابی حساب خود را ثبت کنید.
                </p>
              </div>
              <Link
                href="/profile"
                className="mt-4 inline-flex min-h-[44px] w-fit items-center justify-center rounded-[12px] border border-[var(--artman-border)] bg-[var(--artman-soft)] px-4 text-xs font-bold text-[var(--artman-ink)] transition-colors hover:bg-[var(--artman-border)]/60"
              >
                رفتن به حساب کاربری
              </Link>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
