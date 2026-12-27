"use client";

import { memo, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, ImageOff } from "lucide-react";
import { COLOR_SWATCH_MAP } from "@/components/artman/ui";
import {
  formatFaPrice,
  getHomeVariantSnapshot,
  getPastelBackground,
  toFaDigits,
  type HomeProduct,
} from "@/lib/home-catalog";
import { resolveTransparentProductImage } from "@/lib/product-images";

interface HomeProductCardProps {
  product: HomeProduct;
  index: number;
  showColorSwatches?: boolean;
}

export default memo(function HomeProductCard({
  product,
  index,
  showColorSwatches = true,
}: HomeProductCardProps) {
  const [selectedVariantIndex, setSelectedVariantIndex] = useState<number | null>(
    null,
  );
  const [transparentFailed, setTransparentFailed] = useState(false);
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
  const transparentUrl = resolveTransparentProductImage(snapshot.imageUrl);
  const usingTransparent =
    Boolean(transparentUrl) &&
    transparentUrl !== snapshot.imageUrl &&
    !transparentFailed;
  const resolvedImageUrl = usingTransparent
    ? transparentUrl
    : snapshot.imageUrl;
  const showImage = Boolean(resolvedImageUrl) && !imageFailed;
  const altText = `${product.name}${snapshot.color ? ` - رنگ ${snapshot.color}` : ""}`;

  return (
    <article className="group flex h-full min-w-0 flex-col rounded-[22px] border border-[var(--artman-border)] bg-[var(--artman-card)] p-2 transition-[border-color,box-shadow] duration-200 hover:border-[var(--artman-sand-strong)] hover:shadow-[var(--artman-shadow-soft)] sm:rounded-[28px] sm:p-3.5">
      {/* Pastel product image frame (decorative background only) */}
      <Link
        href={`/products/${product.id}`}
        aria-label={`مشاهده جزئیات ${product.name}`}
        className="artman-product-media relative block aspect-[1/0.88] min-h-[144px] w-full overflow-hidden rounded-[16px] sm:aspect-[1/0.84] sm:min-h-[196px] sm:rounded-[22px]"
        style={{ backgroundColor: pastelBg }}
      >
        {showImage ? (
          <Image
            src={resolvedImageUrl!}
            alt={altText}
            fill
            loading="lazy"
            sizes="(max-width: 767px) 44vw, (max-width: 1200px) 30vw, 340px"
            onError={() => {
              if (usingTransparent) {
                setTransparentFailed(true);
              } else {
                setImageFailed(true);
              }
            }}
            className="scale-[1.12] object-contain p-1.5 drop-shadow-[0_10px_16px_rgba(0,0,0,0.16)] transition-transform duration-300 ease-out group-hover:scale-[1.18] motion-reduce:transform-none dark:drop-shadow-[0_12px_20px_rgba(0,0,0,0.45)] sm:p-3"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 px-2 text-center text-[var(--artman-ink-muted)]">
            <ImageOff className="h-6 w-6 opacity-65 sm:h-7 sm:w-7" aria-hidden="true" />
            <span className="text-[11px] font-medium sm:text-xs">
              تصویر ثبت نشده
            </span>
          </div>
        )}

        {snapshot.cartonCapacity !== null && (
          <span className="pointer-events-none absolute top-2 left-2 z-10 rounded-full border border-[var(--artman-border)] bg-[var(--artman-card)]/90 px-2 py-0.5 text-[10px] font-bold text-[var(--artman-ink)] backdrop-blur-sm tabular-nums sm:top-2.5 sm:left-2.5 sm:px-2.5 sm:text-[11px]">
            {toFaDigits(snapshot.cartonCapacity)} جفت
          </span>
        )}

        {!snapshot.isOrderable && (
          <span className="pointer-events-none absolute top-2 right-2 z-10 rounded-full bg-[var(--artman-charcoal)] px-2 py-0.5 text-[10px] font-bold text-[var(--artman-primary-ink)] sm:top-2.5 sm:right-2.5 sm:px-2.5 sm:text-[11px]">
            ناموجود
          </span>
        )}
      </Link>

      {/* Card body: single-variant data only */}
      <div className="flex min-w-0 flex-1 flex-col pt-2.5 sm:pt-3.5">
        <h3 className="line-clamp-2 min-w-0 text-[14px] leading-snug font-black break-words text-[var(--artman-ink)] sm:text-[19px]">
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
            className="mt-2 flex flex-wrap items-center gap-1"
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
                      setTransparentFailed(false);
                      setImageFailed(false);
                      setSelectedVariantIndex(vIdx);
                    }
                  }}
                  aria-label={`انتخاب رنگ ${colorName}`}
                  aria-pressed={isActive}
                  title={colorName}
                  className={`flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full transition-[transform,box-shadow] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--artman-focus-ring)] focus-visible:ring-offset-1 focus-visible:ring-offset-[var(--artman-card)] motion-reduce:transition-none ${
                    isActive
                      ? "ring-2 ring-[var(--artman-focus-ring)] ring-offset-1 ring-offset-[var(--artman-card)]"
                      : "hover:scale-105"
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className="h-5 w-5 rounded-full border border-[var(--artman-border)]"
                    style={{ backgroundColor: swatchColor }}
                  />
                </button>
              );
            })}
          </div>
        )}

        <div className="mt-auto pt-3 sm:pt-4">
          <div className="flex flex-wrap items-baseline gap-x-1 gap-y-0.5 tabular-nums">
            <span className="break-words text-[16px] leading-tight font-black text-[var(--artman-ink)] sm:text-[22px]">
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

          <Link
            href={`/products/${product.id}`}
            className={`mt-2.5 inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-full px-2.5 py-2 text-center text-[12px] font-bold transition-colors duration-200 sm:mt-3.5 sm:min-h-[44px] sm:text-[14px] ${
              snapshot.isOrderable
                ? "artman-btn-dark artman-product-cta bg-[var(--artman-charcoal)] text-[var(--artman-primary-ink)] hover:bg-[var(--artman-charcoal-soft)]"
                : "artman-product-cta-muted border border-[var(--artman-border)] bg-[var(--artman-soft)] text-[var(--artman-ink)] hover:bg-[var(--artman-sand)]"
            }`}
          >
            <span>{snapshot.isOrderable ? "انتخاب کارتن" : "مشاهده موجودی"}</span>
            <ArrowLeft className="h-3.5 w-3.5 shrink-0 transition-transform duration-200 group-hover:-translate-x-0.5 motion-reduce:transform-none sm:h-4 sm:w-4" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </article>
  );
});
