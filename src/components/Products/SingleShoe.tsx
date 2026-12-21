"use client";

import { useState, useMemo, memo } from "react";
import { useParams } from "next/navigation";

import Image from "next/image";
import Link from "next/link";
import { Shoe } from "@/types/shoe";
import { EyeIcon } from "@heroicons/react/24/outline";

interface AugmentedShoe extends Shoe {
  color?: string;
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
      onClick={onClick}
      className={`h-5 w-5 rounded-full border-2 transition-all ${
        isActive ? "border-cyan-500 ring-2 ring-cyan-300" : "border-gray-300"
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
  const variant = hasVariants ? variants[selectedVariant] : null;

  const images = useMemo(
    () =>
      variant?.images?.map((i) => i.url) ||
      currentShoe?.images?.map((i) => i.url) ||
      [],
    [variant, currentShoe],
  );

  const selectedImage = images[0] || "/images/default-shoe.png";

  const displayPrice =
    (variant as unknown as { price?: number })?.price ??
    currentShoe?.price ??
    0;

  const isCurrentPage = params?.id?.toString() === currentShoe?.id?.toString();

  if (!currentShoe?.id) return null;

  return (
    <article className="rounded-2xl bg-white shadow dark:bg-gray-800">
      <div className="relative aspect-square">
        <Image
          src={selectedImage}
          alt={currentShoe.name}
          fill
          className="object-cover"
        />

        {!isCurrentPage && (
          <Link
            href={`/products/${currentShoe.id}`}
            className="absolute inset-0 flex items-center justify-center bg-black/20 opacity-0 hover:opacity-100"
          >
            <EyeIcon className="h-8 w-8 text-white" />
          </Link>
        )}
      </div>

      <div className="flex flex-col gap-3 p-4">
        <h3 className="text-sm font-bold">{currentShoe.name}</h3>

        {hasVariants && (
          <div className="flex gap-2">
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

        <div className="font-bold">
          {displayPrice.toLocaleString()} تومان / جفت
        </div>

        <div className="flex gap-2">
          <Link
            className="rounded-lg bg-lime-300 px-4 py-2 font-bold text-black"
            href={`/products/${currentShoe.id}`}
          >
            انتخاب کارتن
          </Link>
        </div>
      </div>
    </article>
  );
});
