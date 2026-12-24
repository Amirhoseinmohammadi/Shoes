import type { Metadata } from "next";
import Link from "next/link";
import { Clock, MapPin, Package, Phone, Shield } from "lucide-react";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "تماس با ما",
  description:
    "راه‌های ارتباط با پشتیبانی آرتمان شوز، پیگیری سفارش‌های عمده، بررسی شرایط فروش نقدی و چکی و راهنمای بازیابی حساب کاربری.",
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
          <span className="font-semibold text-[#110F13]">تماس با ما</span>
        </nav>

        <header className="rounded-[24px] border border-[#E4E3DE] bg-[#F6F6F5] p-6 sm:p-8">
          <span className="inline-flex items-center rounded-full border border-[#E3D47E] bg-[#FBF7DF] px-3 py-1 text-xs font-bold text-[#725E00]">
            پشتیبانی همکاران عمده
          </span>
          <h1 className="mt-4 text-2xl font-extrabold leading-snug text-[#110F13] sm:text-3xl">
            تماس با آرتمان شوز
          </h1>
          <p className="mt-3 text-sm leading-8 text-[#4B494E] sm:text-base">
            برای هماهنگی شرایط فروش نقدی و چکی، پیگیری ارسال کارتن‌ها یا طرح پرسش
            دربارهٔ موجودی رنگ‌ها می‌توانید از راه‌های زیر استفاده کنید.
          </p>
        </header>

        <section className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2" aria-label="اطلاعات تماس">
          <article className="rounded-[20px] border border-[#E4E3DE] bg-[#FFFFFF] p-5">
            <div className="flex h-10 w-10 items-center justify-center rounded-[12px] bg-[#110F13] text-[#C9AF0F]">
              <Phone className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2 className="mt-3 text-base font-bold text-[#110F13]">
              شماره تماس پشتیبانی
            </h2>
            {supportPhone ? (
              <div className="mt-2 space-y-1">
                <a
                  href={`tel:${supportPhone.replace(/\s+/g, "")}`}
                  dir="ltr"
                  className="artman-ltr inline-flex min-h-[44px] items-center rounded-[12px] border border-[#E3D47E] bg-[#FBF7DF] px-4 py-2 font-mono text-base font-bold text-[#110F13] hover:bg-[#F3E9B2]"
                >
                  {supportPhone}
                </a>
                <p className="text-xs leading-6 text-[#4B494E]">
                  ثبت‌شده در تنظیمات فروشگاه آرتمان شوز.
                </p>
              </div>
            ) : (
              <p className="mt-2 rounded-[12px] border border-dashed border-[#D0CFC8] bg-[#F6F6F5] p-3 text-xs leading-6 text-[#4B494E]">
                در حال تکمیل — شماره تماس مستقیم پس از تأیید نهایی مدیریت در
                این بخش نمایش داده می‌شود.
              </p>
            )}
          </article>

          <article className="rounded-[20px] border border-[#E4E3DE] bg-[#FFFFFF] p-5">
            <div className="flex h-10 w-10 items-center justify-center rounded-[12px] bg-[#110F13] text-[#C9AF0F]">
              <MapPin className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2 className="mt-3 text-base font-bold text-[#110F13]">
              نشانی فروشگاه / انبار
            </h2>
            <p className="mt-2 rounded-[12px] border border-dashed border-[#D0CFC8] bg-[#F6F6F5] p-3 text-xs leading-6 text-[#4B494E]">
              در حال تکمیل — نشانی دقیق و تأییدشدهٔ فروشگاه پس از اعلام مالک
              مجموعه در این بخش درج خواهد شد.
            </p>
          </article>

          <article className="rounded-[20px] border border-[#E4E3DE] bg-[#FFFFFF] p-5 sm:col-span-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-[12px] bg-[#110F13] text-[#C9AF0F]">
              <Clock className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2 className="mt-3 text-base font-bold text-[#110F13]">
              ساعات پاسخ‌گویی
            </h2>
            <p className="mt-2 rounded-[12px] border border-dashed border-[#D0CFC8] bg-[#F6F6F5] p-3 text-xs leading-6 text-[#4B494E]">
              در حال تکمیل — ساعات دقیق پاسخ‌گویی تلفنی و حضوری پس از تأیید
              مدیریت منتشر می‌شود. ثبت سفارش در سایت در تمام ساعات شبانه‌روز انجام
              می‌شود و هماهنگی آن در زمان بررسی توسط تیم فروشگاه صورت می‌گیرد.
            </p>
          </article>
        </section>

        <section className="mt-8" aria-labelledby="self-service-title">
          <h2
            id="self-service-title"
            className="mb-4 text-lg font-extrabold text-[#110F13]"
          >
            پیگیری سریع سفارش و حساب کاربری
          </h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="flex flex-col justify-between rounded-[20px] border border-[#E4E3DE] bg-[#F6F6F5] p-5">
              <div>
                <Package className="h-5 w-5 text-[#725E00]" aria-hidden="true" />
                <h3 className="mt-2 text-base font-bold text-[#110F13]">
                  پیگیری سفارش و کد مرسوله
                </h3>
                <p className="mt-1.5 text-sm leading-7 text-[#4B494E]">
                  وضعیت بررسی، آماده‌سازی، نام باربری / روش ارسال و کد مرسوله
                  در صفحهٔ سفارش‌های شما قابل مشاهده است.
                </p>
              </div>
              <Link
                href="/orders"
                className="mt-4 inline-flex min-h-[44px] w-fit items-center justify-center rounded-[12px] bg-[#110F13] px-4 text-xs font-bold text-[#FFFFFF] transition-opacity hover:opacity-90"
              >
                مشاهدهٔ سفارش‌ها
              </Link>
            </div>

            <div className="flex flex-col justify-between rounded-[20px] border border-[#E4E3DE] bg-[#F6F6F5] p-5">
              <div>
                <Shield className="h-5 w-5 text-[#725E00]" aria-hidden="true" />
                <h3 className="mt-2 text-base font-bold text-[#110F13]">
                  ورود و بازیابی حساب کاربری
                </h3>
                <p className="mt-1.5 text-sm leading-7 text-[#4B494E]">
                  در صورت تداخل شماره موبایل یا ایمیل یا نیاز به بررسی حساب قدیمی،
                  می‌توانید درخواست بازیابی حساب خود را ثبت کنید.
                </p>
              </div>
              <Link
                href="/profile"
                className="mt-4 inline-flex min-h-[44px] w-fit items-center justify-center rounded-[12px] border border-[#E4E3DE] bg-[#FFFFFF] px-4 text-xs font-bold text-[#110F13] transition-colors hover:bg-[#ECEBE5]"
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
