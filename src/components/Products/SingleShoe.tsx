"use client";

import { useState, useMemo, memo } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import type { Shoe } from "@/types/shoe";
import { validMix } from "@/lib/cartons";
import {
  calculateEffectivePairPrice,
  VARIANT_AVAILABILITY_LABEL,
  type VariantAvailabilityStatus,
} from "@/lib/pricing";
import { ColorCrossfade } from "@/components/artman/ArtmanMotion";
import {
  ArtmanBadge,
  COLOR_SWATCH_MAP,
  ProductImage,
  formatFaNumber,
  formatToman,
  getCartonRangeText,
} from "@/components/artman/ui";

interface AugmentedShoe extends Shoe {
  color?: string;
  subCategory?: string | null;
  discountType?: "PERCENT" | "FIXED" | null;
  discountValue?: number | null;
  discountStartsAt?: string | null;
  discountEndsAt?: string | null;
  images?: { url: string }[];
}

interface SingleShoeProps {
  shoe: AugmentedShoe;
  telegramUser?: unknown;
}

const getBadgeTone = (
  status: VariantAvailabilityStatus,
): "forest" | "danger" | "pending" => {
  if (status === "OUT_OF_STOCK") return "danger";
  if (status === "IN_PRODUCTION" || status === "MADE_TO_ORDER") return "pending";
  return "forest";
};

const ColorButton = memo(
  ({
    color,
    isActive,
    onClick,
  }: {
    color: string;
    isActive: boolean;
    onClick: () => void;
  }) => {
    const swatch = COLOR_SWATCH_MAP[color] || "#d5cbb8";
    const isLight = color === "سفید" || color === "کرم" || color === "شنی";
    return (
      <button
        type="button"
        onClick={onClick}
        aria-label={`انتخاب رنگ ${color}`}
        aria-pressed={isActive}
        title={color}
        className="group/swatch relative flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full before:absolute before:-inset-0.5 before:content-[''] sm:h-9 sm:w-9"
      >
        <span
          className={`flex h-5 w-5 items-center justify-center rounded-full transition-[transform,box-shadow] duration-200 motion-reduce:transition-none sm:h-6 sm:w-6 ${
            isActive
              ? "scale-105 ring-2 ring-[var(--artman-ink)] ring-offset-1 ring-offset-[var(--artman-card)]"
              : "group-hover/swatch:scale-105 group-hover/swatch:ring-1 group-hover/swatch:ring-[var(--artman-border)]"
          }`}
          aria-hidden="true"
        >
          <span
            className={`h-4 w-4 rounded-full sm:h-5 sm:w-5 ${
              isLight ? "border border-[var(--artman-sand-strong)]" : "border border-black/15"
            }`}
            style={{ backgroundColor: swatch }}
          />
        </span>
      </button>
    );
  },
);

ColorButton.displayName = "ColorButton";

export default memo(function SingleShoe({ shoe }: SingleShoeProps) {
  const [selectedVariant, setSelectedVariant] = useState(0);

  const currentShoe = shoe as AugmentedShoe;
  const variants = useMemo(() => currentShoe?.variants ?? [], [currentShoe]);

  const hasVariants = variants.length > 0;
  const safeVariantIndex =
    selectedVariant < variants.length ? selectedVariant : 0;
  const variant = hasVariants ? (variants[safeVariantIndex] as any) : null;

  const images = useMemo(
    () =>
      variant?.images?.map((i: { url: string }) => i.url).filter(Boolean) ||
      currentShoe?.images?.map((i) => i.url).filter(Boolean) ||
      [],
    [variant, currentShoe],
  );

  const primaryImage = images[0] || null;

  const pricing = calculateEffectivePairPrice({
    price: Number(variant?.price ?? currentShoe?.price ?? 0),
    discountType: currentShoe.discountType,
    discountValue: currentShoe.discountValue,
    discountStartsAt: currentShoe.discountStartsAt,
    discountEndsAt: currentShoe.discountEndsAt,
  });

  const availStatus = (variant?.availabilityStatus ??
    "AVAILABLE") as VariantAvailabilityStatus;
  const availLabel = VARIANT_AVAILABILITY_LABEL[availStatus] ?? "موجود";

  const validCartonRow = useMemo(() => {
    const sizes: any[] = Array.isArray(variant?.sizes) ? variant.sizes : [];
    return sizes.find((row) => validMix(row?.pairSizes)) ?? null;
  }, [variant]);

  const cartonCapacity = validCartonRow
    ? (validCartonRow.pairSizes as number[]).length
    : null;
  const cartonRange = validCartonRow
    ? getCartonRangeText(validCartonRow.pairSizes as number[])
    : null;
  const cartonPrice =
    cartonCapacity !== null ? pricing.effectivePairPrice * cartonCapacity : null;
  const baseCartonPrice =
    cartonCapacity !== null ? pricing.basePairPrice * cartonCapacity : null;

  if (!currentShoe?.id) return null;

  const safeTransitionId = String(currentShoe.id).replace(
    /[^a-zA-Z0-9_-]/g,
    "-",
  );
  const metaParts = [
    currentShoe.brand,
    currentShoe.category,
    currentShoe.subCategory,
  ].filter(Boolean);

  return (
    <article
      className="group artman-card-lift artman-card-accent-top flex h-full min-w-0 flex-col overflow-hidden rounded-[20px] border border-[var(--artman-border)] bg-[var(--artman-card)] shadow-[var(--artman-shadow-soft)]"
    >
      {/* Clean studio image frame with smooth color crossfade */}
      <Link
        href={`/products/${currentShoe.id}`}
        className="relative block p-1.5 pb-0 sm:p-2 sm:pb-0"
        aria-label={`مشاهده جزئیات ${currentShoe.name}`}
      >
        <div className="relative overflow-hidden rounded-[16px] bg-[var(--artman-media-bg)]">
          <ColorCrossfade
            colorKey={`${safeVariantIndex}-${primaryImage ?? "empty"}`}
            duration={0.24}
          >
            <ProductImage
              src={primaryImage}
              alt={`${currentShoe.name}${variant?.color ? ` - رنگ ${variant.color}` : ""}`}
              aspectClass="aspect-[4/3]"
              fit="contain"
              viewTransitionName={`product-img-${safeTransitionId}`}
              className="rounded-[16px] bg-[var(--artman-media-bg)]"
              imgClassName="group-hover:scale-[1.04] motion-reduce:group-hover:scale-100"
            />
          </ColorCrossfade>

          <div className="pointer-events-none absolute top-2 right-2 z-10 sm:top-2.5 sm:right-2.5">
            <ArtmanBadge
              tone={getBadgeTone(availStatus)}
              label={availLabel}
              className="px-2 py-0.5 text-[10px] shadow-xs backdrop-blur-xs sm:px-2.5 sm:text-[11px]"
            />
          </div>
        </div>
      </Link>

      {/* Minimalist Card Body */}
      <div className="flex min-w-0 flex-1 flex-col gap-2 p-2.5 sm:gap-2.5 sm:p-3.5">
        {metaParts.length > 0 && (
          <p className="truncate text-[10px] font-medium text-[var(--artman-ink-muted)] sm:text-xs">
            {metaParts.slice(0, 2).join(" • ")}
          </p>
        )}

        <h3 className="line-clamp-2 min-w-0 text-[13px] leading-snug font-bold break-words text-[var(--artman-ink)] sm:text-sm">
          <Link
            href={`/products/${currentShoe.id}`}
            className="transition-colors hover:text-[var(--artman-gold-ink)]"
          >
            {currentShoe.name}
          </Link>
        </h3>

        {hasVariants && (
          <div className="-mx-1 flex flex-wrap items-center gap-0.5 sm:gap-1">
            {variants.map((v, idx) => (
              <ColorButton
                key={v.id ?? idx}
                color={v.color}
                isActive={idx === safeVariantIndex}
                onClick={() => {
                  if (idx !== safeVariantIndex) {
                    setSelectedVariant(idx);
                  }
                }}
              />
            ))}
          </div>
        )}

        {cartonCapacity !== null && (
          <div className="flex flex-wrap items-center gap-1 text-[10px] sm:gap-1.5 sm:text-[11px]">
            <span
              className="rounded-md border border-[var(--artman-border)] bg-[var(--artman-soft)] px-1.5 py-0.5 font-medium text-[var(--artman-ink)] sm:px-2"
            >
              کارتن {formatFaNumber(cartonCapacity)} جفتی
            </span>
            {cartonRange && (
              <span className="truncate text-[var(--artman-ink-muted)]">{cartonRange}</span>
            )}
          </div>
        )}

        <div className="artman-tabular mt-auto flex flex-col gap-0.5 pt-1">
          {cartonPrice !== null ? (
            <>
              <div className="flex flex-wrap items-baseline gap-1">
                <span className="text-[13px] font-extrabold text-[var(--artman-ink)] sm:text-[15px]">
                  {formatToman(cartonPrice)}
                </span>
                {pricing.hasActiveDiscount && baseCartonPrice !== null && (
                  <del className="text-[10px] text-[var(--artman-ink-muted)]/80 sm:text-xs">
                    {formatFaNumber(baseCartonPrice)}
                  </del>
                )}
              </div>
              <span className="text-[10px] text-[var(--artman-ink-muted)] sm:text-xs">
                هر جفت {formatToman(pricing.effectivePairPrice)}
              </span>
            </>
          ) : (
            <div className="flex flex-wrap items-baseline gap-1.5">
              <span className="text-[13px] font-extrabold text-[var(--artman-ink)] sm:text-[15px]">
                {formatToman(pricing.effectivePairPrice)}
              </span>
              <span className="text-[10px] text-[var(--artman-ink-muted)] sm:text-xs">
                هر جفت
              </span>
              {pricing.hasActiveDiscount && (
                <del className="text-[10px] text-[var(--artman-ink-muted)]/80 sm:text-xs">
                  {formatFaNumber(pricing.basePairPrice)}
                </del>
              )}
            </div>
          )}
        </div>

        <Link
          href={`/products/${currentShoe.id}`}
          className="artman-cta-sweep mt-0.5 inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-[14px] bg-[var(--artman-charcoal)] px-2.5 py-2 text-center text-xs font-semibold text-[var(--artman-primary-ink)] transition-[transform,opacity,background-color] duration-200 hover:bg-[var(--artman-charcoal-soft)] active:scale-[0.97] motion-reduce:transition-none sm:px-4 sm:text-sm"
        >
          <span>انتخاب کارتن</span>
          <ArrowLeft
            className="h-3.5 w-3.5 shrink-0 text-[var(--artman-gold)] transition-transform duration-200 group-hover:-translate-x-1 motion-reduce:transform-none"
            aria-hidden="true"
          />
        </Link>
      </div>
    </article>
  );
});
