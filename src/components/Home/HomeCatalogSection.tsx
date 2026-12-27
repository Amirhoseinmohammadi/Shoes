"use client";

import { useMemo, useState } from "react";
import { AlertTriangle, Check, PackageOpen, RotateCcw, X } from "lucide-react";
import { useApi } from "@/hooks/useApi";
import {
  buildHomeAgeCategoryTiles,
  isHomeProductOrderable,
  normalizeProductListPayload,
  type HomeAgeCategoryKey,
  type HomeProduct,
} from "@/lib/home-catalog";
import { resolveTransparentProductImage } from "@/lib/product-images";
import HomeProductCard from "./HomeProductCard";

interface HomeCatalogSectionProps {
  initialProducts: HomeProduct[];
}

export default function HomeCatalogSection({
  initialProducts,
}: HomeCatalogSectionProps) {
  const hasInitial = Array.isArray(initialProducts) && initialProducts.length > 0;
  const { data, error, isLoading, mutate } = useApi.useProducts(
    undefined,
    hasInitial
      ? {
          fallbackData: initialProducts,
          revalidateOnMount: false,
          revalidateIfStale: false,
        }
      : undefined,
  );

  const [selectedCategory, setSelectedCategory] =
    useState<HomeAgeCategoryKey | null>(null);
  const [onlyAvailable, setOnlyAvailable] = useState(false);
  const [failedTileImages, setFailedTileImages] = useState<
    Record<string, boolean>
  >({});

  const products = useMemo(() => {
    const fetched = normalizeProductListPayload(data);
    if (fetched.length > 0) return fetched;
    return hasInitial ? initialProducts : [];
  }, [data, hasInitial, initialProducts]);

  const activeProducts = useMemo(
    () => products.filter((item) => item && item.isActive !== false),
    [products],
  );

  const categoryTiles = useMemo(
    () => buildHomeAgeCategoryTiles(activeProducts),
    [activeProducts],
  );

  const filteredProducts = useMemo(() => {
    return activeProducts.filter((product) => {
      const matchesCategory =
        selectedCategory === null ||
        product.category?.trim() === selectedCategory;
      const matchesStock = !onlyAvailable || isHomeProductOrderable(product);
      return matchesCategory && matchesStock;
    });
  }, [activeProducts, selectedCategory, onlyAvailable]);

  const hasActiveFilter = selectedCategory !== null || onlyAvailable;

  const clearFilters = () => {
    setSelectedCategory(null);
    setOnlyAvailable(false);
  };

  const showLoading = isLoading && !hasInitial;
  const showError = Boolean(error) && !hasInitial;

  return (
    <>
      {/* SECTION 04 — AGE CATEGORIES */}
      {categoryTiles.length > 0 && (
        <section aria-label="دسته‌بندی سنی" className="w-full pt-6 sm:pt-8">
          <div className="artman-home-container">
            <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-4 md:gap-4">
              {categoryTiles.map((tile) => {
                const isSelected = selectedCategory === tile.key;
                return (
                  <button
                    key={tile.key}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() =>
                      setSelectedCategory((prev) =>
                        prev === tile.key ? null : tile.key,
                      )
                    }
                    style={{ backgroundColor: tile.bg }}
                    className={`flex min-h-[96px] cursor-pointer items-center justify-between gap-2 rounded-[22px] border px-3 py-3.5 text-right transition-[transform,box-shadow,border-color] duration-200 hover:-translate-y-0.5 motion-reduce:transform-none sm:min-h-[120px] sm:gap-3 sm:rounded-[26px] sm:px-5 sm:py-5 ${
                      isSelected
                        ? "border-[var(--artman-focus-ring)] ring-2 ring-[var(--artman-focus-ring)] ring-offset-2 ring-offset-[var(--artman-bg)]"
                        : "border-[var(--artman-border)]"
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <span className="block text-[20px] leading-tight font-black text-[var(--artman-ink)] sm:text-[26px]">
                        {tile.label}
                      </span>
                      {tile.sizeRangeLabel && (
                        <span className="mt-1 block text-[12px] font-medium text-[var(--artman-ink-muted)] tabular-nums sm:mt-1.5 sm:text-[13px]">
                          {tile.sizeRangeLabel}
                        </span>
                      )}
                    </div>
                    {tile.imageUrl &&
                      (() => {
                        const transparentUrl = resolveTransparentProductImage(
                          tile.imageUrl,
                        );
                        const isUsingTransparent =
                          Boolean(transparentUrl) &&
                          transparentUrl !== tile.imageUrl &&
                          !failedTileImages[tile.key];
                        const resolvedSrc = isUsingTransparent
                          ? transparentUrl!
                          : tile.imageUrl;
                        return (
                          <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-[12px] bg-[var(--artman-media-bg)] p-1 sm:h-16 sm:w-16 sm:rounded-[16px] sm:p-1.5">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={resolvedSrc}
                              alt={`نمونه محصول دسته ${tile.label}`}
                              loading="lazy"
                              onError={() => {
                                if (isUsingTransparent) {
                                  setFailedTileImages((prev) => ({
                                    ...prev,
                                    [tile.key]: true,
                                  }));
                                }
                              }}
                              className={
                                isUsingTransparent
                                  ? "h-full w-full object-contain"
                                  : "artman-photo-blend h-full w-full object-contain"
                              }
                            />
                          </div>
                        );
                      })()}
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* SECTION 05 — PRODUCT CATALOG */}
      <section
        id="catalog"
        aria-labelledby="home-catalog-heading"
        className="w-full scroll-mt-6 pt-8 sm:pt-10"
      >
        <div className="artman-home-container">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 sm:mb-6">
            <h2
              id="home-catalog-heading"
              className="text-[24px] leading-tight font-black text-[var(--artman-ink)] sm:text-[32px]"
            >
              مدل‌های آماده سفارش
            </h2>

            <div className="flex flex-wrap items-center gap-2">
              {hasActiveFilter && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-full border border-[var(--artman-border)] bg-[var(--artman-card)] px-4 text-[13px] font-bold text-[var(--artman-ink)] transition-colors duration-200 hover:bg-[var(--artman-soft)]"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>نمایش همه</span>
                </button>
              )}

              <button
                type="button"
                aria-pressed={onlyAvailable}
                onClick={() => setOnlyAvailable((prev) => !prev)}
                className={`inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-full border px-4 text-[13px] font-bold transition-colors duration-200 ${
                  onlyAvailable
                    ? "artman-btn-dark border-[var(--artman-charcoal)] bg-[var(--artman-charcoal)] text-[var(--artman-primary-ink)]"
                    : "border-[var(--artman-border)] bg-[var(--artman-card)] text-[var(--artman-ink)] hover:bg-[var(--artman-soft)]"
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`flex h-4 w-4 items-center justify-center rounded-full ${
                    onlyAvailable
                      ? "bg-[var(--artman-btn-bg)] text-[var(--artman-btn-fg)]"
                      : "border border-[var(--artman-ink-muted)] opacity-60"
                  }`}
                >
                  {onlyAvailable && <Check className="h-3 w-3 stroke-[3]" />}
                </span>
                <span>فقط موجود</span>
              </button>
            </div>
          </div>

          {showLoading ? (
            <div
              aria-busy="true"
              aria-label="در حال بارگذاری محصولات"
              className="grid grid-cols-2 gap-2.5 sm:gap-4 md:grid-cols-3 md:gap-5"
            >
              {[0, 1, 2, 3, 4, 5].map((skeletonIdx) => (
                <div
                  key={skeletonIdx}
                  className="flex flex-col rounded-[24px] border border-[var(--artman-border)] bg-[var(--artman-card)] p-2.5 sm:rounded-[28px] sm:p-4"
                >
                  <div className="artman-product-media aspect-[1/0.9] min-h-[140px] w-full animate-pulse rounded-[18px] bg-[var(--artman-soft)] sm:aspect-[1/0.86] sm:min-h-[190px] sm:rounded-[22px]" />
                  <div className="mt-3 h-4 w-2/3 animate-pulse rounded bg-[var(--artman-sand)] sm:h-5" />
                  <div className="mt-2 h-3 w-4/5 animate-pulse rounded bg-[var(--artman-soft)]" />
                  <div className="mt-4 h-6 w-1/2 animate-pulse rounded bg-[var(--artman-sand)]" />
                  <div className="mt-2 h-3 w-2/5 animate-pulse rounded bg-[var(--artman-soft)]" />
                  <div className="mt-3.5 h-11 w-full animate-pulse rounded-full bg-[var(--artman-soft)]" />
                </div>
              ))}
            </div>
          ) : showError ? (
            <div className="flex flex-col items-center justify-center rounded-[28px] border border-[var(--artman-border)] bg-[var(--artman-card)] px-6 py-12 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[var(--artman-status-danger-bg)] text-[var(--artman-status-danger-fg)]">
                <AlertTriangle className="h-6 w-6" aria-hidden="true" />
              </div>
              <h3 className="mt-4 text-[18px] font-black text-[var(--artman-ink)]">
                خطا در دریافت محصولات
              </h3>
              <p className="mt-1.5 max-w-md text-[14px] text-[var(--artman-ink-muted)]">
                دریافت فهرست مدل‌ها با مشکل مواجه شد. لطفاً دوباره تلاش کنید.
              </p>
              <button
                type="button"
                onClick={() => void mutate()}
                className="artman-btn-dark mt-5 inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-full bg-[var(--artman-charcoal)] px-6 text-[14px] font-bold text-[var(--artman-primary-ink)] transition-colors duration-200 hover:bg-[var(--artman-charcoal-soft)]"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                <span>تلاش مجدد</span>
              </button>
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-[28px] border border-[var(--artman-border)] bg-[var(--artman-card)] px-6 py-12 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[var(--artman-soft)] text-[var(--artman-ink-muted)]">
                <PackageOpen className="h-6 w-6" aria-hidden="true" />
              </div>
              <h3 className="mt-4 text-[18px] font-black text-[var(--artman-ink)]">
                مدلی یافت نشد
              </h3>
              <p className="mt-1.5 max-w-md text-[14px] text-[var(--artman-ink-muted)]">
                {hasActiveFilter
                  ? "با فیلتر انتخاب‌شده مدلی وجود ندارد. می‌توانید فیلترها را لغو کنید."
                  : "در حال حاضر مدلی در کاتالوگ ثبت نشده است."}
              </p>
              {hasActiveFilter && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="mt-5 inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-full bg-[var(--artman-btn-bg)] px-6 text-[14px] font-extrabold text-[var(--artman-btn-fg)] transition-colors duration-200 hover:bg-[var(--artman-btn-hover)]"
                >
                  <span>نمایش همه مدل‌ها</span>
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2.5 sm:gap-4 md:grid-cols-3 md:gap-5">
              {filteredProducts.map((product, index) => (
                <HomeProductCard
                  key={product.id}
                  product={product}
                  index={index}
                />
              ))}
            </div>
          )}
        </div>
      </section>
    </>
  );
}
