"use client";

import { memo } from "react";
import type { Shoe } from "@/types/shoe";
import type { HomeProduct } from "@/lib/home-catalog";
import HomeProductCard from "@/components/Home/HomeProductCard";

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
  index?: number;
  showColorSwatches?: boolean;
}

export default memo(function SingleShoe({
  shoe,
  index,
  showColorSwatches = true,
}: SingleShoeProps) {
  if (!shoe?.id) return null;

  const fallbackImage =
    shoe.image ?? shoe.images?.[0]?.url ?? null;

  const normalizedProduct: HomeProduct = {
    ...(shoe as unknown as HomeProduct),
    image: fallbackImage,
  };

  return (
    <HomeProductCard
      product={normalizedProduct}
      index={index ?? shoe.id}
      showColorSwatches={showColorSwatches}
    />
  );
});
