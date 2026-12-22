"use client";

import { useState, useMemo, memo } from "react";
import Link from "next/link";
import type { Shoe } from "@/types/shoe";
import { validMix } from "@/lib/cartons";
import {
  calculateEffectivePairPrice,
  VARIANT_AVAILABILITY_LABEL,
  type VariantAvailabilityStatus,
} from "@/lib/pricing";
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
    const isLight =
      color === "سفید" || color === "کرم" || color === "شنی";
    return (
      <button
        type="button"
        onClick={onClick}
        aria-label={`انتخاب رنگ ${color}`}
        aria-pressed={isActive}
        title={color}
        className={`flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-full transition sm:h-7 sm:w-7 ${
          isActive
            ? "ring-2 ring-[var(--artman-forest)] ring-offset-1 ring-offset-[var(--artman-ivory-elevated)]"
            : "hover:ring-1 hover:ring-[var(--artman-sand-strong)]"
        }`}
      >
        <span
          className={`h-4 w-4 rounded-full sm:h-5 sm:w-5 ${
            isLight
              ? "border border-[var(--artman-sand-strong)]"
              : "border border-black/15"
          }`}
          style={{ backgroundColor: swatch }}
          aria-hidden="true"
        />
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

  const metaParts = [currentShoe.category, currentShoe.subCategory].filter(
    Boolean,
  );

  return (
    <article className="flex h-full min-w-0 flex-col overflow-hidden rounded-[18px] border border-[var(--artman-sand-strong)]/80 bg-[var(--artman-ivory-elevated)] shadow-[var(--artman-shadow-soft)] transition-shadow hover:shadow-[var(--artman-shadow-card)]">
      <Link
        href={`/products/${currentShoe.id}`}
        className="block p-1.5 pb-0 sm:p-2 sm:pb-0"
        aria-label={`مشاهده جزئیات ${currentShoe.name}`}
      >
        <ProductImage
          src={primaryImage}
          alt={currentShoe.name}
          aspectClass="aspect-[4/3]"
          className="rounded-[14px]"
          badge={
            <ArtmanBadge
              tone={getBadgeTone(availStatus)}
              label={availLabel}
              className="px-2 py-0.5 text-[10px] shadow-sm sm:px-2.5 sm:text-[11px]"
            />
          }
        />
      </Link>

      <div className="flex min-w-0 flex-1 flex-col gap-2 p-2.5 sm:gap-2.5 sm:p-3.5">
        {metaParts.length > 0 && (
          <p className="truncate text-[10px] font-medium text-[var(--artman-ink-muted)] sm:text-xs">
            {metaParts.join(" • ")}
          </p>
        )}

        <h3 className="line-clamp-2 min-w-0 text-[13px] leading-snug font-bold break-words text-[var(--artman-ink)] sm:text-sm">
          <Link
            href={`/products/${currentShoe.id}`}
            className="transition-colors hover:text-[var(--artman-forest)]"
          >
            {currentShoe.name}
          </Link>
        </h3>

        {hasVariants && (
          <div className="flex flex-wrap items-center gap-0.5 sm:gap-1">
            {variants.map((v, idx) => (
              <ColorButton
                key={v.id ?? idx}
                color={v.color}
                isActive={idx === safeVariantIndex}
                onClick={() => setSelectedVariant(idx)}
              />
            ))}
          </div>
        )}

        {cartonCapacity !== null && (
          <div className="flex flex-wrap items-center gap-1 text-[10px] sm:gap-1.5 sm:text-[11px]">
            <span className="rounded-md border border-[var(--artman-sand-strong)]/80 bg-[var(--artman-sand-soft)] px-1.5 py-0.5 font-medium text-[var(--artman-ink)] sm:px-2">
              کارتن {formatFaNumber(cartonCapacity)} جفتی
            </span>
            {cartonRange && (
              <span className="truncate text-[var(--artman-ink-muted)]">
                {cartonRange}
              </span>
            )}
          </div>
        )}

        <div className="artman-tabular mt-auto flex flex-col gap-0.5 pt-1">
          {cartonPrice !== null ? (
            <>
              <div className="flex flex-wrap items-baseline gap-1">
                <span className="text-[13px] font-bold text-[var(--artman-ink)] sm:text-base">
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
              <span className="text-[13px] font-bold text-[var(--artman-ink)] sm:text-base">
                {formatToman(pricing.effectivePairPrice)}
              </span>
              <span className="text-[10px] text-[var(--artman-ink-muted)] sm:text-xs">
                / جفت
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
          className="mt-0.5 inline-flex min-h-[44px] w-full items-center justify-center rounded-[12px] bg-[var(--artman-forest)] px-2.5 py-2 text-center text-xs font-semibold text-[#FCFAF4] transition-colors hover:bg-[var(--artman-forest-hover)] sm:rounded-[14px] sm:px-4 sm:text-sm"
        >
          انتخاب کارتن
        </Link>
      </div>
    </article>
  );
});
