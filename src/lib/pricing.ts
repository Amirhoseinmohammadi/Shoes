export const SRS_CATEGORIES = [
  "نقلی",
  "دختر",
  "پسر",
  "میانه",
  "مردانه",
] as const;

export const SRS_SUBCATEGORIES = [
  "صندل",
  "کتونی",
  "اسپرت",
  "روزمره",
  "رسمی",
] as const;

export type VariantAvailabilityStatus =
  | "AVAILABLE"
  | "IN_PRODUCTION"
  | "LOW_STOCK"
  | "OUT_OF_STOCK"
  | "MADE_TO_ORDER";

export const VARIANT_AVAILABILITY_LABEL: Record<
  VariantAvailabilityStatus,
  string
> = {
  AVAILABLE: "موجود",
  IN_PRODUCTION: "در حال تولید",
  LOW_STOCK: "رو به اتمام",
  OUT_OF_STOCK: "اتمام موجودی",
  MADE_TO_ORDER: "قابل تولید",
};

export interface DiscountFields {
  price: number;
  discountType?: "PERCENT" | "FIXED" | null;
  discountValue?: number | null;
  discountStartsAt?: string | Date | null;
  discountEndsAt?: string | Date | null;
}

export function calculateEffectivePairPrice(
  product: DiscountFields,
  now = new Date(),
) {
  const basePairPrice = Math.max(0, Number(product.price) || 0);
  const value = Number(product.discountValue ?? 0);

  if (!product.discountType || !Number.isFinite(value) || value <= 0) {
    return {
      basePairPrice,
      effectivePairPrice: basePairPrice,
      discountPerPair: 0,
      hasActiveDiscount: false,
    };
  }

  const startsAt = product.discountStartsAt
    ? new Date(product.discountStartsAt)
    : null;
  const endsAt = product.discountEndsAt ? new Date(product.discountEndsAt) : null;

  if (startsAt && !Number.isNaN(startsAt.getTime()) && now < startsAt) {
    return {
      basePairPrice,
      effectivePairPrice: basePairPrice,
      discountPerPair: 0,
      hasActiveDiscount: false,
    };
  }

  if (endsAt && !Number.isNaN(endsAt.getTime()) && now > endsAt) {
    return {
      basePairPrice,
      effectivePairPrice: basePairPrice,
      discountPerPair: 0,
      hasActiveDiscount: false,
    };
  }

  let effectivePairPrice = basePairPrice;
  if (product.discountType === "PERCENT") {
    const pct = Math.min(100, Math.max(0, value));
    effectivePairPrice = Math.max(0, Math.round(basePairPrice * (1 - pct / 100)));
  } else if (product.discountType === "FIXED") {
    effectivePairPrice = Math.max(0, basePairPrice - value);
  }

  const discountPerPair = Math.max(0, basePairPrice - effectivePairPrice);

  return {
    basePairPrice,
    effectivePairPrice,
    discountPerPair,
    hasActiveDiscount: discountPerPair > 0,
  };
}

export interface VariantAvailabilityInput {
  availabilityStatus?: VariantAvailabilityStatus | string | null;
  allowPresale?: boolean | null;
  presaleLeadTime?: string | null;
}

export function canPurchaseVariantCarton(
  variant: VariantAvailabilityInput | null | undefined,
  cartonStock: number,
  requestedQty = 1,
): {
  allowed: boolean;
  isPresale: boolean;
  reason?: string;
  leadTime?: string | null;
} {
  const status = (variant?.availabilityStatus ??
    "AVAILABLE") as VariantAvailabilityStatus;
  const allowPresale = Boolean(variant?.allowPresale);
  const leadTime = variant?.presaleLeadTime?.trim() || null;

  if (status === "OUT_OF_STOCK") {
    return {
      allowed: false,
      isPresale: false,
      reason: "این رنگ در حال حاضر به اتمام رسیده است",
    };
  }

  if (
    (status === "IN_PRODUCTION" || status === "MADE_TO_ORDER") &&
    !allowPresale
  ) {
    return {
      allowed: false,
      isPresale: false,
      reason: "این رنگ در حال تولید است و مجوز پیش‌فروش ندارد",
    };
  }

  if (cartonStock <= 0) {
    if (
      allowPresale &&
      (status === "IN_PRODUCTION" || status === "MADE_TO_ORDER") &&
      leadTime
    ) {
      return {
        allowed: true,
        isPresale: true,
        leadTime,
      };
    }

    return {
      allowed: false,
      isPresale: false,
      reason: "موجودی کارتن این رنگ به اتمام رسیده است",
    };
  }

  if (requestedQty > cartonStock) {
    if (
      allowPresale &&
      (status === "IN_PRODUCTION" || status === "MADE_TO_ORDER") &&
      leadTime
    ) {
      return { allowed: true, isPresale: true, leadTime };
    }
    return {
      allowed: false,
      isPresale: false,
      reason: `موجودی کافی برای کارتن انتخابی نیست. حداکثر موجودی: ${cartonStock}`,
    };
  }

  return {
    allowed: true,
    isPresale: false,
    leadTime: allowPresale ? leadTime : null,
  };
}

export interface SitePalette {
  accent: string;
  bg: string;
  card: string;
  line: string;
}

export const DEFAULT_PALETTE: SitePalette = {
  accent: "#C9AF0F",
  bg: "#FFFFFF",
  card: "#F6F6F5",
  line: "#E4E3DE",
};

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

export function sanitizePalette(input: unknown): SitePalette | null {
  if (!input || typeof input !== "object") return null;
  const obj = input as Record<string, unknown>;
  const accent = typeof obj.accent === "string" ? obj.accent.trim() : "";
  const bg = typeof obj.bg === "string" ? obj.bg.trim() : "";
  const card = typeof obj.card === "string" ? obj.card.trim() : "";
  const line = typeof obj.line === "string" ? obj.line.trim() : "";

  if (
    !HEX_COLOR_RE.test(accent) ||
    !HEX_COLOR_RE.test(bg) ||
    !HEX_COLOR_RE.test(card) ||
    !HEX_COLOR_RE.test(line)
  ) {
    return null;
  }

  return { accent, bg, card, line };
}
