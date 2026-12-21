"use client";
import { validMix } from "@/lib/cartons";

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
  const currentVariant = variants[selectedColorIndex] ?? null;
  const availableSizes = (currentVariant?.sizes ?? []).filter((row:any)=>validMix(row.pairSizes));

  const images = useMemo(
    () =>
      currentVariant?.images?.map((i: any) => i.url) ||
      product?.images?.map((i: any) => i.url) ||
      [],
    [currentVariant, product],
  );

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 pt-4 pb-32 dark:bg-gray-900">
        <div className="mx-auto max-w-2xl px-4">
          <div className="animate-pulse space-y-4">
            <div className="h-80 rounded-2xl bg-gray-300 dark:bg-gray-700" />
            <div className="h-8 w-1/2 rounded bg-gray-300 dark:bg-gray-700" />
            <div className="h-6 w-1/3 rounded bg-gray-300 dark:bg-gray-700" />
          </div>
        </div>
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-50 pb-32 dark:bg-gray-900">
        <p className="text-gray-600 dark:text-gray-400">خطا در دریافت محصول</p>
      </div>
    );
  }

  const displayImage = images[currentImageIndex] || "/images/default-shoe.png";

  const displayPrice = currentVariant?.price ?? product.price ?? 0;

  const handleAddToCart = async () => {
    if (!selectedSizeId) {
      showToast({
        type: "error",
        message: "لطفاً کارتن را انتخاب کنید",
      });
      return;
    }

    await addItem({
      productId: product.id,
      quantity,
      color: currentVariant?.color || product.color || undefined,
      sizeId: selectedSizeId ?? undefined,
    });
  };

  return (
    <div className="min-h-screen bg-gray-50 pb-40 dark:bg-gray-900">
      <div className="mx-auto max-w-2xl px-4 py-4">
        {/* Back */}
        <div className="mb-6 flex items-center justify-end">
          <Link
            href="/"
            className="rounded-lg p-2 transition hover:bg-gray-200 dark:hover:bg-gray-700"
          >
            بازگشت
          </Link>
        </div>

        {/* Image */}
        <div className="mb-6 rounded-2xl bg-white p-4 shadow dark:bg-gray-800">
          <div className="relative aspect-square overflow-hidden rounded-xl">
            <Image
              src={displayImage}
              alt={product.name}
              fill
              className="object-cover"
            />
          </div>

          {images.length > 1 && (
            <div className="mt-3 flex gap-2 overflow-x-auto">
              {images.map((img, idx) => (
                <button
                  key={idx}
                  onClick={() => setCurrentImageIndex(idx)}
                  className={`relative h-12 w-12 rounded-lg border-2 ${
                    currentImageIndex === idx
                      ? "border-cyan-500"
                      : "border-gray-300"
                  }`}
                >
                  <Image src={img} alt="" fill className="object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Info */}
        <div className="space-y-4">
          <div className="rounded-2xl bg-white p-4 shadow dark:bg-gray-800">
            <h1 className="mb-2 text-2xl font-bold">{product.name}</h1>
            <p className="text-xl font-bold">
              {displayPrice.toLocaleString()} تومان برای هر جفت
            </p>
          </div>

          {/* Colors */}
          {variants.length > 0 && (
            <div className="rounded-2xl bg-white p-4 shadow dark:bg-gray-800">
              <h3 className="mb-3 font-bold">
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
                        ? "scale-110 border-cyan-500 ring-2 ring-cyan-200"
                        : "border-gray-300"
                    }`}
                    style={{ backgroundColor: colorMap[v.color] || "#ccc" }}
                    title={v.color}
                    aria-label={`انتخاب رنگ ${v.color}`}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Sizes */}
          {availableSizes.length > 0 && (
            <div className="rounded-2xl bg-white p-4 shadow dark:bg-gray-800">
              <h3 className="mb-3 font-bold">ترکیب کارتن</h3>
              <div className="flex flex-wrap gap-2">
                {availableSizes.map((s: { id: number; size: string; stock: number; pairSizes: number[] }) => {
                  const outOfStock = s.stock <= 0;
                  const isSelected = selectedSizeId === s.id;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      disabled={outOfStock}
                      onClick={() => setSelectedSizeId(s.id)}
                      className={`rounded-lg border px-3 py-1.5 text-sm font-medium transition ${
                        outOfStock
                          ? "cursor-not-allowed border-gray-200 bg-gray-100 text-gray-400 line-through dark:border-gray-700 dark:bg-gray-700/50"
                          : isSelected
                            ? "border-cyan-500 bg-cyan-50 text-cyan-700 dark:bg-cyan-900/30 dark:text-cyan-300"
                            : "border-gray-300 hover:border-cyan-400 dark:border-gray-600"
                      }`}
                    >
                      {s.size} • {(displayPrice * s.pairSizes.length).toLocaleString("fa-IR")} تومان
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Button */}
      <div className="fixed inset-x-0 bottom-24 z-40 border-t bg-white/95 p-4 backdrop-blur-sm dark:border-gray-700 dark:bg-gray-800/95">
        <div className="mx-auto max-w-2xl">
          <button
            type="button"
            onClick={handleAddToCart}
            disabled={cartLoading || !selectedSizeId}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-cyan-500 py-3 font-bold text-white transition hover:bg-cyan-600 disabled:opacity-50"
          >
            {cartLoading ? "در حال افزودن..." : availableSizes.length ? "افزودن یک کارتن به سبد" : "کارتن برای این رنگ تعریف نشده"}
          </button>
        </div>
      </div>
    </div>
  );
}
