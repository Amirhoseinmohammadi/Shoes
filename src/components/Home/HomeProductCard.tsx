"use client";

import { memo, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ImageOff } from "lucide-react";
import { COLOR_SWATCH_MAP } from "@/components/artman/ui";
import {
  formatFaPrice,
  getHomeVariantSnapshot,
  getPastelBackground,
  type HomeProduct,
} from "@/lib/home-catalog";

interface HomeProductCardProps {
  product: HomeProduct;
  index: number;
  showColorSwatches?: boolean;
}

export default memo(function HomeProductCard({
  product,
  index,
  showColorSwatches = false,
}: HomeProductCardProps) {
  const [selectedVariantIndex, setSelectedVariantIndex] = useState<number | null>(
    null,
  );
  const [imageFailed, setImageFailed] = useState(false);

  const variants = useMemo(
    () => (Array.isArray(product?.variants) ? product.variants : []),
    [product?.variants],
  );

  const snapshot = useMemo(
    () =>
      getHomeVariantSnapshot(
        product,
        selectedVariantIndex !== null ? selectedVariantIndex : undefined,
      ),
    [product, selectedVariantIndex],
  );

  const activeVariantIndex = useMemo(() => {
    if (
      selectedVariantIndex !== null &&
      selectedVariantIndex >= 0 &&
      selectedVariantIndex < variants.length
    ) {
      return selectedVariantIndex;
    }
    if (snapshot.variantId !== null) {
      const matched = variants.findIndex((v) => v?.id === snapshot.variantId);
      if (matched >= 0) return matched;
    }
    return variants.length > 0 ? 0 : -1;
  }, [selectedVariantIndex, snapshot.variantId, variants]);

  if (!product?.id) return null;

  const pastelBg = getPastelBackground(index);
  const showImage = Boolean(snapshot.imageUrl) && !imageFailed;
  const altText = `${product.name}${snapshot.color ? ` - رنگ ${snapshot.color}` : ""}`;

  return (
    <article className="group flex h-full min-w-0 flex-col rounded-[24px] border border-[var(--artman-border)] bg-[var(--artman-card)] p-2.5 transition-[border-color,box-shadow] duration-200 hover:border-[var(--artman-sand-strong)] hover:shadow-[var(--artman-shadow-soft)] sm:rounded-[28px] sm:p-4">
      {/* Pastel product image frame (decorative background only) */}
      <Link
        href={`/products/${product.id}`}
        aria-label={`مشاهده جزئیات ${product.name}`}
        className="artman-product-media relative block aspect-[1/0.9] min-h-[140px] w-full overflow-hidden rounded-[18px] sm:aspect-[1/0.86] sm:min-h-[190px] sm:rounded-[22px]"
        style={{ backgroundColor: pastelBg }}
      >
        {showImage ? (
          <Image
            src={snapshot.imageUrl!}
            alt={altText}
            fill
            loading="lazy"
            sizes="(max-width: 767px) 44vw, (max-width: 1200px) 30vw, 340px"
            onError={() => setImageFailed(true)}
            className="artman-home-photo-blend object-contain p-2 transition-transform duration-200 group-hover:scale-[1.03] motion-reduce:transform-none sm:p-4"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 px-2 text-center text-[var(--artman-ink-muted)]">
            <ImageOff className="h-6 w-6 opacity-65 sm:h-7 sm:w-7" aria-hidden="true" />
            <span className="text-[11px] font-medium sm:text-xs">
              تصویر ثبت نشده
            </span>
          </div>
        )}

        {!snapshot.isOrderable && (
          <span className="pointer-events-none absolute top-2 right-2 z-10 rounded-full bg-[var(--artman-charcoal)] px-2 py-0.5 text-[10px] font-bold text-[var(--artman-primary-ink)] sm:top-2.5 sm:right-2.5 sm:px-2.5 sm:text-[11px]">
            ناموجود
          </span>
        )}
      </Link>

      {/* Card body: single-variant data only */}
      <div className="flex min-w-0 flex-1 flex-col pt-3 sm:pt-4">
        <h3 className="line-clamp-2 min-w-0 text-[14px] leading-snug font-black break-words text-[var(--artman-ink)] sm:text-[20px]">
          <Link
            href={`/products/${product.id}`}
            className="transition-colors duration-150 hover:text-[var(--artman-ink-muted)]"
          >
            {product.name}
          </Link>
        </h3>

        {snapshot.specLine && (
          <p className="mt-1 break-words text-[11px] leading-snug font-medium text-[var(--artman-ink-muted)] sm:text-[13px]">
            {snapshot.specLine}
          </p>
        )}

        {showColorSwatches && variants.length > 0 && (
          <div
            className="mt-1.5 flex flex-wrap items-center"
            role="group"
            aria-label={`انتخاب رنگ برای ${product.name}`}
          >
            {variants.map((variant, vIdx) => {
              const colorName = variant?.color?.trim() || "نامشخص";
              const swatchColor =
                COLOR_SWATCH_MAP[colorName] || "var(--artman-sand-strong)";
              const isActive = vIdx === activeVariantIndex;
              return (
                <button
                  key={variant?.id ?? `${product.id}-v-${vIdx}`}
                  type="button"
                  onClick={() => {
                    if (vIdx !== activeVariantIndex) {
                      setImageFailed(false);
                      setSelectedVariantIndex(vIdx);
                    }
                  }}
                  aria-label={`انتخاب رنگ ${colorName}`}
                  aria-pressed={isActive}
                  title={colorName}
                  className="flex h-11 w-11 min-h-[44px] min-w-[44px] shrink-0 cursor-pointer items-center justify-center rounded-full transition-colors duration-150 hover:bg-[var(--artman-soft)]/70"
                >
                  <span
                    aria-hidden="true"
                    className={`flex h-6 w-6 items-center justify-center rounded-full transition-[transform,box-shadow] duration-150 motion-reduce:transition-none ${
                      isActive
                        ? "scale-105 ring-2 ring-[var(--artman-focus-ring)] ring-offset-1 ring-offset-[var(--artman-card)]"
                        : "hover:scale-105"
                    }`}
                  >
                    <span
                      className="h-5 w-5 rounded-full border border-[var(--artman-border)]"
                      style={{ backgroundColor: swatchColor }}
                    />
                  </span>
                </button>
              );
            })}
          </div>
        )}

        <div className="mt-auto pt-2.5 sm:pt-3.5">
          <div className="flex flex-wrap items-baseline gap-x-1 gap-y-0.5 tabular-nums">
            <span className="text-[15px] leading-tight font-black text-[var(--artman-ink)] sm:text-[23px]">
              {formatFaPrice(snapshot.effectivePairPrice)}
            </span>
            <span className="text-[10px] font-medium whitespace-nowrap text-[var(--artman-ink-muted)] sm:text-[12px]">
              تومان/جفت
            </span>
            {snapshot.hasActiveDiscount && (
              <del className="text-[10px] text-[var(--artman-ink-muted)] opacity-75 sm:text-[12px]">
                {formatFaPrice(snapshot.basePairPrice)}
              </del>
            )}
          </div>

          {snapshot.cartonPrice !== null && (
            <p className="mt-0.5 break-words text-[11px] leading-snug font-medium text-[var(--artman-ink-muted)] tabular-nums sm:mt-1 sm:text-[13px]">
              {snapshot.hasPriceVariance && selectedVariantIndex === null
                ? "کارتن: از "
                : "کارتن: "}
              {formatFaPrice(snapshot.cartonPrice)} تومان
            </p>
          )}
        </div>

        <Link
          href={`/products/${product.id}`}
          className={`mt-2.5 inline-flex min-h-[44px] w-full items-center justify-center rounded-full px-2.5 py-2 text-center text-[12px] font-bold transition-colors duration-200 sm:mt-3.5 sm:text-[14px] ${
            snapshot.isOrderable
              ? "artman-btn-dark artman-product-cta bg-[var(--artman-charcoal)] text-[var(--artman-primary-ink)] hover:bg-[var(--artman-charcoal-soft)]"
              : "artman-product-cta-muted border border-[var(--artman-border)] bg-[var(--artman-soft)] text-[var(--artman-ink)] hover:bg-[var(--artman-sand)]"
          }`}
        >
          {snapshot.isOrderable ? "انتخاب کارتن" : "مشاهده موجودی"}
        </Link>
      </div>
    </article>
  );
});
