import Link from "next/link";
import { ArrowLeft, PackageCheck, Store } from "lucide-react";
import { PREVIEW_PRODUCTS } from "@/components/redesign-preview/mock-data";
import {
  ArtmanBadge,
  ArtmanCard,
  PriceBlock,
  ProductImage,
  SizeMixTable,
} from "@/components/redesign-preview/ui";

const SWATCHES = [
  { name: "کرم عاجی", hex: "#FCFAF4", role: "زمینهٔ اصلی", textDark: true },
  { name: "شنی گرم", hex: "#E8E2D6", role: "سطح و کارت‌ها", textDark: true },
  { name: "جوهری", hex: "#202720", role: "متن اصلی", textDark: false },
  { name: "سبز جنگلی", hex: "#245747", role: "اقدام اصلی", textDark: false },
];

export default function RedesignPreviewHubPage() {
  const flagship = PREVIEW_PRODUCTS[0];
  const flagshipVariant = flagship.variants[0];
  const flagshipCarton = flagshipVariant.cartons[0];

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-10">
      {/* Editorial Hero */}
      <section className="grid grid-cols-1 items-center gap-6 rounded-[22px] border border-[var(--artman-sand-strong)]/70 bg-[var(--artman-sand-soft)] p-5 sm:p-8 lg:grid-cols-12 lg:gap-10">
        <div className="flex flex-col gap-4 lg:col-span-6">
          <div className="flex flex-wrap items-center gap-2">
            <ArtmanBadge tone="forest" label="زبان بصری بازطراحی آرتمان شوز" />
            <ArtmanBadge tone="sand" label="چیدمان راست‌به‌چپ" />
          </div>
          <h1 className="text-2xl font-bold leading-snug text-[var(--artman-ink)] sm:text-4xl">
            پخش عمدهٔ کفش، روشن و بی‌دردسر
          </h1>
          <p className="text-sm leading-7 text-[var(--artman-ink-muted)] sm:text-base">
            این پیش‌نمایش محلی با پالت کرم و شنی، تأکید سبز تیره و تصاویر واقعی محصولات پروژه ساخته شده تا پیش از ادغام روی کل سایت، جریان خرید کارتنی و پنل ارسال را در موبایل و دسکتاپ بررسی کنید.
          </p>
          <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:flex-wrap">
            <Link
              href="/redesign-preview/shop"
              className="inline-flex min-h-[50px] items-center justify-center gap-2 rounded-[16px] bg-[var(--artman-forest)] px-6 py-3 text-sm font-semibold text-[#FCFAF4] transition-colors hover:bg-[var(--artman-forest-hover)] sm:text-base"
            >
              <Store className="h-5 w-5" aria-hidden="true" />
              <span>مشاهدهٔ فروشگاه عمده</span>
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link
              href="/redesign-preview/admin"
              className="inline-flex min-h-[50px] items-center justify-center gap-2 rounded-[16px] border border-[var(--artman-sand-strong)] bg-[var(--artman-ivory-elevated)] px-6 py-3 text-sm font-semibold text-[var(--artman-ink)] transition-colors hover:bg-[var(--artman-sand)] sm:text-base"
            >
              <PackageCheck className="h-5 w-5" aria-hidden="true" />
              <span>مشاهدهٔ پنل سفارش و ارسال</span>
            </Link>
          </div>
        </div>

        <div className="lg:col-span-6">
          <div className="overflow-hidden rounded-[20px] border border-[var(--artman-sand-strong)]/80 bg-[var(--artman-ivory-elevated)] p-3 shadow-[var(--artman-shadow-card)] sm:p-4">
            <ProductImage
              src={flagshipVariant.images[0]}
              alt={`${flagship.name} رنگ ${flagshipVariant.color}`}
              aspectClass="aspect-[4/3]"
              priority
              badge={<ArtmanBadge tone="forest" label="کارتن ۱۲ جفتی" />}
            />
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 px-1">
              <div>
                <p className="text-sm font-bold text-[var(--artman-ink)]">
                  {flagship.name} — {flagship.brand}
                </p>
                <p className="text-xs text-[var(--artman-ink-muted)]">
                  رنگ {flagshipVariant.color} · هر کارتن یک رنگ، با سایزبندی متنوع
                </p>
              </div>
              <PriceBlock
                pairPrice={flagship.pairPrice}
                capacity={flagshipCarton.capacity}
                emphasizeCarton={false}
              />
            </div>
          </div>
        </div>
      </section>

      {/* Shared visual language strip */}
      <section className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-12">
        <ArtmanCard className="lg:col-span-5">
          <h2 className="text-base font-bold text-[var(--artman-ink)]">
            پالت رنگی مشترک
          </h2>
          <p className="mt-1 text-xs text-[var(--artman-ink-muted)]">
            کنتراست متن و دکمه‌ها روی سطوح کرم و شنی تنظیم شده است.
          </p>
          <div className="mt-4 grid grid-cols-2 gap-3">
            {SWATCHES.map((s) => (
              <div
                key={s.hex}
                className="flex min-h-[76px] flex-col justify-between rounded-[14px] border border-[var(--artman-sand-strong)] p-3"
                style={{
                  backgroundColor: s.hex,
                  color: s.textDark ? "#202720" : "#FCFAF4",
                }}
              >
                <span className="text-sm font-semibold">{s.name}</span>
                <div className="flex items-center justify-between gap-1 text-[11px] opacity-90">
                  <span>{s.role}</span>
                  <span className="artman-ltr font-mono">{s.hex}</span>
                </div>
              </div>
            ))}
          </div>
        </ArtmanCard>

        <ArtmanCard className="lg:col-span-7">
          <h2 className="text-base font-bold text-[var(--artman-ink)]">
            نمونهٔ جدول ترکیب سایز و وضعیت‌ها
          </h2>
          <p className="mt-1 text-xs text-[var(--artman-ink-muted)]">
            هر وضعیت در پنل و فروشگاه علاوه بر رنگ، برچسب متنی روشن دارد.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <ArtmanBadge status="PENDING_CHECK" />
            <ArtmanBadge status="PREPARING" />
            <ArtmanBadge status="READY_TO_SHIP" />
            <ArtmanBadge status="SHIPPED" />
            <ArtmanBadge status="DELIVERED" />
          </div>
          <div className="mt-4">
            <SizeMixTable
              pairSizes={flagshipCarton.pairSizes}
              capacity={flagshipCarton.capacity}
            />
          </div>
          <p className="mt-3 text-xs text-[var(--artman-ink-muted)]">
            یادداشت دارایی‌های تصویری: در عکس‌های فعلی پروژه، واترمارک پایین تصویر موقتاً در کادر پیش‌نمایش برش داده شده است؛ پیشنهاد می‌شود پس از تأیید طرح، عکس‌ها با زمینهٔ روشن و بدون واترمارک جایگزین شوند.
          </p>
        </ArtmanCard>
      </section>
    </div>
  );
}
