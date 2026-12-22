import Link from "next/link";
import { ArrowLeft, Store } from "lucide-react";
import { ArtmanBadge, ProductImage } from "@/components/artman/ui";

export default function WholesaleHero() {
  return (
    <section
      dir="rtl"
      className="mx-auto max-w-7xl px-4 pt-5 sm:px-6 sm:pt-7"
    >
      <div className="grid grid-cols-1 items-center gap-6 rounded-[22px] border border-[var(--artman-sand-strong)]/80 bg-[var(--artman-sand-soft)] p-5 sm:p-8 lg:grid-cols-12 lg:gap-10">
        <div className="flex flex-col gap-4 lg:col-span-6">
          <div className="flex flex-wrap items-center gap-2">
            <ArtmanBadge tone="forest" label="پخش عمده کفش کارتنی" />
            <ArtmanBadge tone="sand" label="کارتن‌های ۱۰ و ۱۲ جفتی" />
          </div>
          <h1 className="text-2xl font-bold leading-snug text-[var(--artman-ink)] sm:text-4xl">
            پخش عمدهٔ کفش، روشن و بی‌دردسر
          </h1>
          <p className="text-sm leading-7 text-[var(--artman-ink-muted)] sm:text-base">
            مدل‌های تک‌رنگ با ترکیب سایز مشخص و قیمت شفاف هر کارتن. سفارش را آنلاین ثبت کنید و ارسال و مرسوله را لحظه‌ای پیگیری نمایید.
          </p>
          <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:flex-wrap">
            <Link
              href="/products"
              className="inline-flex min-h-[50px] items-center justify-center gap-2 rounded-[16px] bg-[var(--artman-forest)] px-6 py-3 text-sm font-semibold text-[#FCFAF4] transition-colors hover:bg-[var(--artman-forest-hover)] sm:text-base"
            >
              <Store className="h-5 w-5" aria-hidden="true" />
              <span>مشاهدهٔ مدل‌ها</span>
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            </Link>
            <a
              href="#catalog"
              className="inline-flex min-h-[50px] items-center justify-center gap-2 rounded-[16px] border border-[var(--artman-sand-strong)] bg-[var(--artman-ivory-elevated)] px-6 py-3 text-sm font-semibold text-[var(--artman-ink)] transition-colors hover:bg-[var(--artman-sand)] sm:text-base"
            >
              <span>مرور سریع کاتالوگ</span>
            </a>
          </div>
          <p className="text-xs text-[var(--artman-ink-muted)]">
            پرداخت خارج از اپ انجام می‌شود.
          </p>
        </div>

        <div className="lg:col-span-6">
          <div className="overflow-hidden rounded-[20px] border border-[var(--artman-sand-strong)]/80 bg-[var(--artman-ivory-elevated)] p-3 shadow-[var(--artman-shadow-card)] sm:p-4">
            <ProductImage
              src="/images/products/jordan/jordan-kerem.webp"
              alt="کفش جردن کرم آرتمان شوز"
              aspectClass="aspect-[4/3]"
              priority
              badge={<ArtmanBadge tone="forest" label="کارتن تک‌رنگ" />}
            />
          </div>
        </div>
      </div>
    </section>
  );
}
