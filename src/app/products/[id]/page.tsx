"use client";
import { validMix } from "@/lib/cartons";
import {
  calculateEffectivePairPrice,
  canPurchaseVariantCarton,
  VARIANT_AVAILABILITY_LABEL,
  type VariantAvailabilityStatus,
} from "@/lib/pricing";

import { useState, useMemo } from "react";
import { useParams } from "next/navigation";
import { useApi } from "@/hooks/useApi";
import { useCart } from "@/contexts/CartContext";
import { useToast } from "@/contexts/ToastContext";
import Image from "next/image";
import Link from "next/link";

const colorMap: Record<string, string> = {
  سفید: "#FFFFFF",
  مشکی: "#000000",
  کرم: "#F5F5DC",
  آبی: "#007BFF",
  قرمز: "#EF4444",
  صورتی: "#EC4899",
  سبز: "#22C55E",
  طوسی: "#9CA3AF",
  قهوه_ای: "#8B4513",
  "قهوه‌ای": "#8B4513",
  سرمه‌ای: "#1E3A8A",
};

export default function ProductPage() {
  const { id } = useParams();
  const productId = id ? parseInt(id as string, 10) : undefined;

  const { data: product, error, isLoading } = useApi.useProduct(productId!);
  const { addItem, loading: cartLoading } = useCart();
  const { showToast } = useToast();

  const [selectedSizeId, setSelectedSizeId] = useState<number | null>(null);
  const [selectedColorIndex, setSelectedColorIndex] = useState(0);
  const [quantity] = useState(1);
  const [currentImageIndex, setCurrentImageIndex] = useState(0);

  const variants = product?.variants ?? [];
  const currentVariant = (variants[selectedColorIndex] ?? null) as any;
  const availableSizes = (currentVariant?.sizes ?? []).filter((row: any) =>
    validMix(row.pairSizes),
  );

  const images = useMemo(
    () =>
      currentVariant?.images?.map((i: any) => i.url) ||
      product?.images?.map((i: any) => i.url) ||
      [],
    [currentVariant, product],
  );

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 pt-4 pb-32 dark:bg-[#101113]">
        <div className="mx-auto max-w-2xl px-4">
          <div className="animate-pulse space-y-4">
            <div className="h-80 rounded-2xl bg-gray-300 dark:bg-[#1c1e21]" />
            <div className="h-8 w-1/2 rounded bg-gray-300 dark:bg-[#1c1e21]" />
            <div className="h-6 w-1/3 rounded bg-gray-300 dark:bg-[#1c1e21]" />
          </div>
        </div>
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-50 pb-32 dark:bg-[#101113]">
        <p className="text-gray-600 dark:text-[#afb1b8]">خطا در دریافت محصول</p>
      </div>
    );
  }

  const displayImage = images[currentImageIndex] || "/images/default-shoe.png";
  const p = product as any;
  const pricing = calculateEffectivePairPrice({
    price: Number(currentVariant?.price ?? p.price ?? 0),
    discountType: p.discountType,
    discountValue: p.discountValue,
    discountStartsAt: p.discountStartsAt,
    discountEndsAt: p.discountEndsAt,
  });

  const availStatus = (currentVariant?.availabilityStatus ??
    "AVAILABLE") as VariantAvailabilityStatus;
  const availLabel = VARIANT_AVAILABILITY_LABEL[availStatus] ?? "موجود";

  const selectedSizeRow = availableSizes.find(
    (s: any) => s.id === selectedSizeId,
  );
  const selectedPurchaseCheck = selectedSizeRow
    ? canPurchaseVariantCarton(currentVariant, selectedSizeRow.stock, quantity)
    : null;

  const variantBlockedReason =
    availStatus === "OUT_OF_STOCK"
      ? "این رنگ در حال حاضر به اتمام رسیده است"
      : (availStatus === "IN_PRODUCTION" || availStatus === "MADE_TO_ORDER") &&
          !currentVariant?.allowPresale
        ? "این رنگ در حال تولید است و مجوز پیش‌فروش ندارد"
        : null;

  const handleAddToCart = async () => {
    if (!selectedSizeId || !selectedSizeRow) {
      showToast({
        type: "error",
        message: "لطفاً کارتن را انتخاب کنید",
      });
      return;
    }

    if (selectedPurchaseCheck && !selectedPurchaseCheck.allowed) {
      showToast({
        type: "error",
        message: selectedPurchaseCheck.reason || "این کارتن قابل سفارش نیست",
      });
      return;
    }

    await addItem({
      productId: product.id,
      quantity,
      color: currentVariant?.color || product.color || undefined,
      sizeId: selectedSizeId,
    });
  };

  return (
    <div dir="rtl" className="min-h-screen bg-gray-50 pb-44 dark:bg-[#101113]">
      <div className="mx-auto max-w-2xl px-4 py-4">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex flex-wrap gap-1.5 text-xs">
            {p.category && (
              <span className="rounded-lg bg-gray-200 px-2.5 py-1 text-gray-800 dark:bg-[#1c1e21] dark:text-[#fafafa]">
                {p.category}
              </span>
            )}
            {p.subCategory && (
              <span className="rounded-lg bg-gray-200 px-2.5 py-1 text-gray-800 dark:bg-[#1c1e21] dark:text-[#afb1b8]">
                {p.subCategory}
              </span>
            )}
          </div>
          <Link
            href="/"
            className="rounded-lg px-3 py-1.5 text-sm transition hover:bg-gray-200 dark:text-[#fafafa] dark:hover:bg-[#1c1e21]"
          >
            بازگشت
          </Link>
        </div>

        <div className="mb-5 rounded-2xl border border-gray-200 bg-white p-4 shadow-sm dark:border-[#34363a] dark:bg-[#1c1e21]">
          <div className="relative aspect-square overflow-hidden rounded-xl bg-gray-100 dark:bg-[#141518]">
            <Image
              src={displayImage}
              alt={product.name}
              fill
              className="object-cover"
            />
          </div>

          {images.length > 1 && (
            <div className="mt-3 flex gap-2 overflow-x-auto">
              {images.map((img: string, idx: number) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setCurrentImageIndex(idx)}
                  className={`relative h-12 w-12 shrink-0 overflow-hidden rounded-lg border-2 ${
                    currentImageIndex === idx
                      ? "border-lime-400"
                      : "border-gray-300 dark:border-[#34363a]"
                  }`}
                >
                  <Image src={img} alt="" fill className="object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-4">
          <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm dark:border-[#34363a] dark:bg-[#1c1e21]">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <h1 className="text-xl font-bold text-gray-900 sm:text-2xl dark:text-white">
                {product.name}
              </h1>
              <span className="rounded-lg border border-gray-200 bg-gray-100 px-2.5 py-1 text-xs font-semibold text-gray-800 dark:border-[#34363a] dark:bg-[#141518] dark:text-[#c4fa62]">
                {availLabel}
              </span>
            </div>

            <div className="mt-2 flex flex-wrap items-baseline gap-2.5">
              <p className="text-lg font-bold text-gray-900 dark:text-white">
                {pricing.effectivePairPrice.toLocaleString("fa-IR")} تومان برای هر جفت
              </p>
              {pricing.hasActiveDiscount && (
                <del className="text-sm text-gray-400">
                  {pricing.basePairPrice.toLocaleString("fa-IR")} تومان
                </del>
              )}
            </div>

            {currentVariant?.allowPresale && currentVariant?.presaleLeadTime && (
              <p className="mt-2 rounded-xl border border-lime-400/40 bg-lime-300/10 p-2.5 text-xs font-medium text-lime-900 dark:text-[#c4fa62]">
                پیش‌فروش مجاز • موعد تحویل: {currentVariant.presaleLeadTime}
              </p>
            )}

            {variantBlockedReason && (
              <p className="mt-2 rounded-xl border border-red-400/40 bg-red-500/10 p-2.5 text-xs font-medium text-red-700 dark:text-red-300">
                {variantBlockedReason}
              </p>
            )}
          </div>

          {variants.length > 0 && (
            <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm dark:border-[#34363a] dark:bg-[#1c1e21]">
              <h3 className="mb-3 font-bold text-gray-900 dark:text-white">
                رنگ{currentVariant?.color ? `: ${currentVariant.color}` : ""}
              </h3>
              <div className="flex flex-wrap gap-3">
                {variants.map((v: any, idx: number) => (
                  <button
                    key={v.id ?? idx}
                    type="button"
                    onClick={() => {
                      setSelectedColorIndex(idx);
                      setSelectedSizeId(null);
                      setCurrentImageIndex(0);
                    }}
                    className={`h-10 w-10 rounded-full border-4 transition ${
                      selectedColorIndex === idx
                        ? "scale-110 border-lime-400 ring-2 ring-lime-300/50"
                        : "border-gray-300 dark:border-[#34363a]"
                    }`}
                    style={{ backgroundColor: colorMap[v.color] || "#ccc" }}
                    title={v.color}
                    aria-label={`انتخاب رنگ ${v.color}`}
                  />
                ))}
              </div>
            </div>
          )}

          {availableSizes.length > 0 && (
            <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm dark:border-[#34363a] dark:bg-[#1c1e21]">
              <h3 className="mb-3 font-bold text-gray-900 dark:text-white">
                ترکیب کارتن
              </h3>
              <div className="flex flex-wrap gap-2">
                {availableSizes.map(
                  (s: {
                    id: number;
                    size: string;
                    stock: number;
                    pairSizes: number[];
                  }) => {
                    const check = canPurchaseVariantCarton(
                      currentVariant,
                      s.stock,
                      1,
                    );
                    const isSelected = selectedSizeId === s.id;
                    return (
                      <button
                        key={s.id}
                        type="button"
                        disabled={!check.allowed}
                        onClick={() => setSelectedSizeId(s.id)}
                        style={
                          isSelected && check.allowed
                            ? {
                                borderColor: "var(--brand-accent, #c4fa62)",
                              }
                            : undefined
                        }
                        className={`rounded-xl border px-3 py-2 text-right text-sm font-medium transition ${
                          !check.allowed
                            ? "cursor-not-allowed border-gray-200 bg-gray-100 text-gray-400 line-through dark:border-[#34363a] dark:bg-[#141518] dark:text-gray-600"
                            : isSelected
                              ? "bg-lime-100 text-lime-950 dark:bg-[#c4fa62]/15 dark:text-[#c4fa62]"
                              : "border-gray-300 hover:border-lime-400 dark:border-[#34363a] dark:text-[#fafafa]"
                        }`}
                      >
                        <span className="block">{s.size}</span>
                        <span className="mt-0.5 block text-xs opacity-85">
                          {(
                            pricing.effectivePairPrice * s.pairSizes.length
                          ).toLocaleString("fa-IR")}{" "}
                          تومان •{" "}
                          {check.isPresale
                            ? `پیش‌فروش (${check.leadTime})`
                            : s.stock > 0
                              ? `موجودی: ${s.stock.toLocaleString("fa-IR")} کارتن`
                              : "ناموجود"}
                        </span>
                      </button>
                    );
                  },
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="fixed inset-x-0 bottom-24 z-40 border-t border-gray-200 bg-white/95 p-4 backdrop-blur-sm dark:border-[#34363a] dark:bg-[#1c1e21]/95">
        <div className="mx-auto max-w-2xl">
          <button
            type="button"
            onClick={handleAddToCart}
            disabled={
              cartLoading ||
              !selectedSizeId ||
              Boolean(selectedPurchaseCheck && !selectedPurchaseCheck.allowed)
            }
            style={{ backgroundColor: "var(--brand-accent, #c4fa62)" }}
            className="flex w-full items-center justify-center gap-2 rounded-full py-3 font-bold text-[#111111] transition hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-45"
          >
            {cartLoading
              ? "در حال افزودن..."
              : variantBlockedReason
                ? variantBlockedReason
                : availableSizes.length
                  ? selectedPurchaseCheck?.isPresale
                    ? "افزودن یک کارتن پیش‌فروش به سبد"
                    : "افزودن یک کارتن به سبد"
                  : "کارتن برای این رنگ تعریف نشده"}
          </button>
        </div>
      </div>
    </div>
  );
}
