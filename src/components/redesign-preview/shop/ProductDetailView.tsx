"use client";

import React, { useMemo, useState } from "react";
import { ArrowRight, CheckCircle2, Minus, Plus, ShoppingBag } from "lucide-react";
import {
  CartItem,
  Product,
  formatFaNumber,
  formatMillionsLabel,
  formatToman,
  getCartonPrice,
  getCartonSummaryText,
} from "../mock-data";
import {
  ArtmanBadge,
  ArtmanButton,
  ArtmanCard,
  PriceBlock,
  ProductImage,
  SizeMixTable,
} from "../ui";
import { getFirstAvailableVariant, isVariantAvailable, makeCartItemKey } from "./cart-storage";

interface ProductDetailViewProps {
  product: Product;
  cartItems: CartItem[];
  onAddToCart: (item: CartItem) => { added: number; capped: boolean; totalInCart: number };
  onBackToCatalog: () => void;
  onGoToReview: () => void;
}

export function ProductDetailView({
  product,
  cartItems,
  onAddToCart,
  onBackToCatalog,
  onGoToReview,
}: ProductDetailViewProps) {
  const initialVariant = useMemo(() => getFirstAvailableVariant(product), [product]);
  const [selectedVariantId, setSelectedVariantId] = useState<string>(initialVariant.id);
  const [selectedImageIndex, setSelectedImageIndex] = useState<number>(0);
  const [cartonCount, setCartonCount] = useState<number>(1);
  const [banner, setBanner] = useState<{
    message: string;
    detail: string;
    capped: boolean;
  } | null>(null);

  const selectedVariant =
    product.variants.find((v) => v.id === selectedVariantId) ?? initialVariant;
  const carton = selectedVariant.cartons[0];
  const variantAvailable = isVariantAvailable(selectedVariant);
  const maxStock = carton?.stock ?? 0;
  const capacity = carton?.capacity ?? 10;
  const cartonPrice = getCartonPrice(product.pairPrice, capacity);

  const images = selectedVariant.images.length > 0 ? selectedVariant.images : [null];
  const activeImage = images[selectedImageIndex] ?? images[0] ?? null;

  const existingCartKey = carton
    ? makeCartItemKey(product.id, selectedVariant.id, carton.id)
    : "";
  const existingInCart = cartItems.find((item) => item.key === existingCartKey);
  const remainingAddable = Math.max(0, maxStock - (existingInCart?.cartonCount ?? 0));

  const safeCartonCount = variantAvailable
    ? Math.min(Math.max(1, cartonCount), Math.max(1, maxStock))
    : 0;
  const selectedPairs = safeCartonCount * capacity;
  const selectedTotal = safeCartonCount * cartonPrice;

  const totalCartCartons = cartItems.reduce((sum, item) => sum + item.cartonCount, 0);

  function handleSelectVariant(variantId: string) {
    const nextVariant = product.variants.find((v) => v.id === variantId);
    if (!nextVariant || !isVariantAvailable(nextVariant)) return;
    setSelectedVariantId(variantId);
    setSelectedImageIndex(0);
    setCartonCount(1);
    setBanner(null);
  }

  function handleAdd() {
    if (!carton || !variantAvailable) return;
    const item: CartItem = {
      key: makeCartItemKey(product.id, selectedVariant.id, carton.id),
      productId: product.id,
      productName: product.name,
      brand: product.brand,
      variantId: selectedVariant.id,
      color: selectedVariant.color,
      image: selectedVariant.images[0] ?? null,
      cartonId: carton.id,
      capacity: carton.capacity,
      pairSizes: carton.pairSizes,
      pairPrice: product.pairPrice,
      cartonPrice,
      cartonCount: safeCartonCount,
      maxStock: carton.stock,
    };

    const result = onAddToCart(item);
    const totalPairsAdded = result.totalInCart * carton.capacity;
    setBanner({
      message:
        result.added > 0
          ? `${formatFaNumber(result.added)} کارتن «${product.name} — ${selectedVariant.color}» به سفارش اضافه شد.`
          : `حداکثر موجودی رنگ «${selectedVariant.color}» (${formatFaNumber(carton.stock)} کارتن) در سفارش شما قرار دارد.`,
      detail: `جمع این ردیف در سفارش: ${getCartonSummaryText(result.totalInCart, totalPairsAdded)}`,
      capped: result.capped,
    });
  }

  return (
    <div className="flex w-full min-w-0 flex-col gap-4 lg:gap-6">
      {/* Back Action */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBackToCatalog}
          className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-[12px] px-2 text-sm font-medium text-[var(--artman-ink)] hover:bg-[var(--artman-sand-soft)]"
        >
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
          <span>بازگشت به فهرست مدل‌ها</span>
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <ArtmanBadge label={product.category} tone="sand" />
          <ArtmanBadge
            label={variantAvailable ? "موجود برای سفارش" : "ناموجود"}
            tone={variantAvailable ? "forest" : "danger"}
          />
        </div>
      </div>

      {/* Inline Add-to-Cart Confirmation Banner */}
      {banner && (
        <div
          role="status"
          aria-live="polite"
          className="flex flex-col gap-3 rounded-[18px] border border-[var(--artman-forest-border)] bg-[var(--artman-forest-soft)] p-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex min-w-0 items-start gap-2.5">
            <CheckCircle2
              className="mt-0.5 h-5 w-5 shrink-0 text-[var(--artman-forest)]"
              aria-hidden="true"
            />
            <div className="min-w-0 space-y-0.5">
              <p className="text-sm font-semibold text-[var(--artman-ink)]">
                {banner.message}
              </p>
              <p className="artman-tabular text-xs text-[var(--artman-ink-muted)]">
                {banner.detail}
                {banner.capped ? " (محدود به سقف موجودی انبار)" : ""}
              </p>
            </div>
          </div>
          <ArtmanButton
            variant="primary"
            size="md"
            onClick={onGoToReview}
            className="shrink-0"
          >
            <ShoppingBag className="h-4 w-4" aria-hidden="true" />
            <span>مرور سفارش ({formatFaNumber(totalCartCartons)})</span>
          </ArtmanButton>
        </div>
      )}

      {/* Main Responsive Two-Column Layout (RTL: Gallery Start/Right, Order Details End/Left) */}
      <div className="grid w-full min-w-0 grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1.08fr)_minmax(0,0.92fr)] lg:items-start lg:gap-8">
        {/* Right Column (Start in RTL): Product Image Gallery */}
        <section className="flex w-full min-w-0 flex-col gap-3" aria-label="تصاویر محصول">
          <div className="rounded-[20px] border border-[var(--artman-sand-strong)]/80 bg-[var(--artman-ivory-elevated)] p-2.5 shadow-[var(--artman-shadow-soft)] sm:p-3">
            <ProductImage
              key={activeImage ?? `empty-${selectedVariant.id}`}
              src={activeImage}
              alt={`${product.name} — رنگ ${selectedVariant.color}`}
              aspectClass="aspect-[4/3]"
              priority
              badge={
                <ArtmanBadge
                  label={`کارتن تک‌رنگ ${formatFaNumber(capacity)} جفتی`}
                  tone="sand"
                />
              }
            />
          </div>

          {images.length > 1 && (
            <div className="artman-scroll-x flex w-full min-w-0 items-center gap-2.5 pb-1">
              {images.map((imgSrc, idx) => {
                const isSelected = idx === selectedImageIndex;
                return (
                  <button
                    key={`${selectedVariant.id}-thumb-${idx}`}
                    type="button"
                    onClick={() => setSelectedImageIndex(idx)}
                    aria-label={`تصویر ${formatFaNumber(idx + 1)} از ${formatFaNumber(images.length)}`}
                    aria-pressed={isSelected}
                    className={`w-20 shrink-0 cursor-pointer overflow-hidden rounded-[14px] border-2 p-1 transition-all sm:w-24 ${
                      isSelected
                        ? "border-[var(--artman-forest)] bg-[var(--artman-forest-soft)]"
                        : "border-[var(--artman-sand-strong)] bg-[var(--artman-ivory-elevated)] hover:border-[var(--artman-ink-muted)]"
                    }`}
                  >
                    <ProductImage
                      key={imgSrc ?? `thumb-empty-${idx}`}
                      src={imgSrc}
                      alt={`${product.name} - نمای ${formatFaNumber(idx + 1)}`}
                      aspectClass="aspect-[4/3]"
                      className="rounded-[10px]"
                    />
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Left Column (End in RTL): Details, Color Selector, Size Mix, Sticky Order Summary */}
        <section className="flex w-full min-w-0 flex-col gap-4 lg:sticky lg:top-20">
          {/* Title & Brand */}
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--artman-ink-muted)] sm:text-sm">
              <span className="font-semibold text-[var(--artman-forest)]">
                {product.brand}
              </span>
              <span aria-hidden="true">•</span>
              <span>
                {product.category} / {product.subCategory}
              </span>
              {product.isSamplePrice && (
                <ArtmanBadge label="قیمت نمونه" tone="pending" className="text-[11px]" />
              )}
            </div>
            <h1 className="break-words text-xl font-bold leading-snug text-[var(--artman-ink)] sm:text-2xl">
              {product.name}
            </h1>
            <p className="text-sm leading-6 text-[var(--artman-ink-muted)]">
              {product.description}
            </p>
          </div>

          {/* Color Selector Swatches */}
          <ArtmanCard tone="ivory" className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-semibold text-[var(--artman-ink)]">
                انتخاب رنگ کارتن:{" "}
                <span className="text-[var(--artman-forest)]">{selectedVariant.color}</span>
              </span>
              <span className="artman-tabular text-xs text-[var(--artman-ink-muted)]">
                {variantAvailable
                  ? `موجودی: ${formatFaNumber(maxStock)} کارتن`
                  : "ناموجود"}
              </span>
            </div>

            <div
              className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap"
              role="group"
              aria-label="انتخاب رنگ"
            >
              {product.variants.map((variant) => {
                const available = isVariantAvailable(variant);
                const stock = variant.cartons[0]?.stock ?? 0;
                const isSelected = variant.id === selectedVariant.id;

                return (
                  <button
                    key={variant.id}
                    type="button"
                    disabled={!available}
                    aria-disabled={!available}
                    aria-pressed={isSelected}
                    onClick={() => handleSelectVariant(variant.id)}
                    className={`flex min-h-[48px] min-w-0 items-center gap-2.5 rounded-[14px] border px-3 py-2 text-right transition-colors ${
                      !available
                        ? "cursor-not-allowed border-[var(--artman-sand-strong)] bg-[var(--artman-sand-soft)]/70 opacity-70"
                        : isSelected
                          ? "cursor-pointer border-[var(--artman-forest)] bg-[var(--artman-forest-soft)] ring-1 ring-[var(--artman-forest)]"
                          : "cursor-pointer border-[var(--artman-sand-strong)] bg-[var(--artman-ivory)] hover:bg-[var(--artman-sand-soft)]"
                    }`}
                  >
                    <span
                      className={`h-6 w-6 shrink-0 rounded-full border border-[var(--artman-sand-strong)] ${
                        !available ? "relative opacity-50" : ""
                      }`}
                      style={{ backgroundColor: variant.swatch }}
                      aria-hidden="true"
                    />
                    <span className="flex min-w-0 flex-col">
                      <span
                        className={`truncate text-xs font-semibold sm:text-sm ${
                          !available
                            ? "text-[var(--artman-ink-muted)] line-through"
                            : "text-[var(--artman-ink)]"
                        }`}
                      >
                        {variant.color}
                      </span>
                      <span
                        className={`artman-tabular text-[11px] ${
                          available
                            ? "text-[var(--artman-ink-muted)]"
                            : "font-medium text-[var(--artman-status-danger-fg)]"
                        }`}
                      >
                        {available ? `${formatFaNumber(stock)} کارتن` : "ناموجود"}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </ArtmanCard>

          {/* Compact Two-Row Size Mix Matrix */}
          {carton && (
            <ArtmanCard tone="soft" className="space-y-3">
              <SizeMixTable
                pairSizes={carton.pairSizes}
                capacity={carton.capacity}
                compact
              />
            </ArtmanCard>
          )}

          {/* Price + Carton Stepper + Live Order Summary + Primary CTA (in-flow, never covers inputs/table) */}
          <ArtmanCard tone="ivory" className="space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--artman-sand-soft)] pb-3.5">
              <PriceBlock pairPrice={product.pairPrice} capacity={capacity} />
              {existingInCart && (
                <ArtmanBadge
                  label={`در سفارش: ${formatFaNumber(existingInCart.cartonCount)} کارتن`}
                  tone="forest"
                />
              )}
            </div>

            {/* Stepper Row */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-col gap-0.5">
                <span className="text-sm font-semibold text-[var(--artman-ink)]">
                  تعداد کارتن
                </span>
                <span className="artman-tabular text-xs text-[var(--artman-ink-muted)]">
                  {variantAvailable
                    ? `حداکثر موجودی رنگ ${selectedVariant.color}: ${formatFaNumber(maxStock)} کارتن`
                    : "این رنگ در حال حاضر ناموجود است"}
                </span>
              </div>

              <div className="inline-flex items-center gap-1.5 rounded-[16px] border border-[var(--artman-sand-strong)] bg-[var(--artman-sand-soft)] p-1">
                <button
                  type="button"
                  aria-label="کاهش تعداد کارتن"
                  disabled={!variantAvailable || safeCartonCount <= 1}
                  onClick={() => setCartonCount((c) => Math.max(1, c - 1))}
                  className="inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-[12px] bg-[var(--artman-ivory-elevated)] text-[var(--artman-ink)] transition-colors hover:bg-[var(--artman-sand)] disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <Minus className="h-4 w-4" aria-hidden="true" />
                </button>
                <span
                  aria-live="polite"
                  className="artman-tabular min-w-[44px] text-center text-base font-bold text-[var(--artman-ink)]"
                >
                  {formatFaNumber(safeCartonCount)}
                </span>
                <button
                  type="button"
                  aria-label="افزایش تعداد کارتن"
                  disabled={!variantAvailable || safeCartonCount >= maxStock}
                  onClick={() => setCartonCount((c) => Math.min(maxStock, c + 1))}
                  className="inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-[12px] bg-[var(--artman-ivory-elevated)] text-[var(--artman-ink)] transition-colors hover:bg-[var(--artman-sand)] disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Live Calculation Summary */}
            <div className="artman-tabular rounded-[14px] border border-[var(--artman-sand-strong)]/80 bg-[var(--artman-sand-soft)] p-3.5 space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-xs text-[var(--artman-ink-muted)] sm:text-sm">
                <span>انتخاب فعلی</span>
                <span className="font-semibold text-[var(--artman-ink)]">
                  {variantAvailable
                    ? getCartonSummaryText(safeCartonCount, selectedPairs)
                    : "ناموجود"}
                </span>
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-xs font-medium text-[var(--artman-ink-muted)] sm:text-sm">
                  جمع قبل از تخفیف
                </span>
                <div className="text-left">
                  <p className="text-base font-bold text-[var(--artman-forest)] sm:text-lg">
                    {variantAvailable ? formatToman(selectedTotal) : "—"}
                  </p>
                  {variantAvailable && selectedTotal >= 1_000_000 && (
                    <p className="text-[11px] text-[var(--artman-ink-muted)]">
                      {formatMillionsLabel(selectedTotal)}
                    </p>
                  )}
                </div>
              </div>
              {existingInCart && remainingAddable === 0 && (
                <p className="text-xs font-medium text-[var(--artman-status-pending-fg)]">
                  سقف موجودی این رنگ قبلاً در سبد سفارش شما ثبت شده است.
                </p>
              )}
            </div>

            {/* Action Buttons */}
            <div className="flex flex-col gap-2.5">
              <ArtmanButton
                variant="primary"
                size="lg"
                fullWidth
                disabled={!variantAvailable}
                onClick={handleAdd}
              >
                <ShoppingBag className="h-5 w-5" aria-hidden="true" />
                <span>{variantAvailable ? "افزودن به سفارش" : "ناموجود"}</span>
              </ArtmanButton>

              {totalCartCartons > 0 && (
                <ArtmanButton variant="outline" size="md" fullWidth onClick={onGoToReview}>
                  <span>
                    مشاهده و مرور سفارش ({formatFaNumber(totalCartCartons)} کارتن)
                  </span>
                </ArtmanButton>
              )}
            </div>

            <p className="text-center text-xs text-[var(--artman-ink-muted)]">
              فروش فقط به‌صورت کارتن کامل انجام می‌شود • پرداخت خارج از اپ انجام می‌شود.
            </p>
          </ArtmanCard>
        </section>
      </div>
    </div>
  );
}
