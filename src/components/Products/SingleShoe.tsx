"use client";

import { useState, useMemo, memo } from "react";
import { useParams } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { Shoe } from "@/types/shoe";
import { EyeIcon } from "@heroicons/react/24/outline";
import {
  calculateEffectivePairPrice,
  VARIANT_AVAILABILITY_LABEL,
  type VariantAvailabilityStatus,
} from "@/lib/pricing";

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

const colorMap: Record<string, string> = {
  سفید: "#FFFFFF",
  مشکی: "#000000",
  کرم: "#F5F5DC",
  آبی: "#007BFF",
  قرمز: "#EF4444",
  صورتی: "#EC4899",
  سبز: "#22C55E",
  طوسی: "#9CA3AF",
  قهوه‌ای: "#8B4513",
  سرمه‌ای: "#1E3A8A",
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
  }) => (
    <button
      type="button"
      onClick={onClick}
      className={`h-5 w-5 rounded-full border-2 transition-all ${
        isActive ? "border-lime-400 ring-2 ring-lime-300/60" : "border-gray-300"
      }`}
      style={{ backgroundColor: colorMap[color] || "#ccc" }}
      aria-label={`انتخاب رنگ ${color}`}
    />
  ),
);

ColorButton.displayName = "ColorButton";

export default memo(function SingleShoe({ shoe }: SingleShoeProps) {
  const params = useParams();
  const [selectedVariant, setSelectedVariant] = useState(0);

  const currentShoe = shoe as AugmentedShoe;
  const variants = useMemo(() => currentShoe?.variants ?? [], [currentShoe]);

  const hasVariants = variants.length > 0;
  const variant = hasVariants ? (variants[selectedVariant] as any) : null;

  const images = useMemo(
    () =>
      variant?.images?.map((i: { url: string }) => i.url) ||
      currentShoe?.images?.map((i) => i.url) ||
      [],
    [variant, currentShoe],
  );

  const selectedImage = images[0] || "/images/default-shoe.png";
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

  const isCurrentPage = params?.id?.toString() === currentShoe?.id?.toString();
  if (!currentShoe?.id) return null;

  return (
    <article className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm dark:border-[#34363a] dark:bg-[#1c1e21]">
      <div className="relative aspect-square bg-gray-100 dark:bg-[#141518]">
        <Image
          src={selectedImage}
          alt={currentShoe.name}
          fill
          className="object-cover"
        />

        {!isCurrentPage && (
          <Link
            href={`/products/${currentShoe.id}`}
            aria-label={`مشاهده ${currentShoe.name}`}
            className="absolute inset-0 flex items-center justify-center bg-black/20 opacity-0 transition hover:opacity-100"
          >
            <EyeIcon className="h-8 w-8 text-white" />
          </Link>
        )}

        <span className="absolute top-2.5 right-2.5 rounded-lg bg-black/75 px-2 py-0.5 text-[11px] font-semibold text-white">
          {availLabel}
        </span>
      </div>

      <div className="flex flex-col gap-2.5 p-4">
        <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-gray-500 dark:text-[#afb1b8]">
          {currentShoe.category && (
            <span className="rounded bg-gray-100 px-2 py-0.5 dark:bg-[#141518]">
              {currentShoe.category}
            </span>
          )}
          {currentShoe.subCategory && (
            <span className="rounded bg-gray-100 px-2 py-0.5 dark:bg-[#141518]">
              {currentShoe.subCategory}
            </span>
          )}
        </div>

        <h3 className="text-sm font-bold text-gray-900 dark:text-white">
          {currentShoe.name}
        </h3>

        {hasVariants && (
          <div className="flex flex-wrap gap-2">
            {variants.map((v, idx) => (
              <ColorButton
                key={v.id ?? idx}
                color={v.color}
                isActive={idx === selectedVariant}
                onClick={() => setSelectedVariant(idx)}
              />
            ))}
          </div>
        )}

        <div className="flex flex-wrap items-baseline gap-2">
          <span className="font-bold text-gray-900 dark:text-white">
            {pricing.effectivePairPrice.toLocaleString("fa-IR")} تومان / جفت
          </span>
          {pricing.hasActiveDiscount && (
            <del className="text-xs text-gray-400">
              {pricing.basePairPrice.toLocaleString("fa-IR")}
            </del>
          )}
        </div>

        <div className="flex gap-2">
          <Link
            style={{ backgroundColor: "var(--brand-accent, #c4fa62)" }}
            className="inline-flex w-full items-center justify-center rounded-xl px-4 py-2 text-sm font-bold text-[#111111] transition hover:brightness-95"
            href={`/products/${currentShoe.id}`}
          >
            انتخاب کارتن
          </Link>
        </div>
      </div>
    </article>
  );
});
