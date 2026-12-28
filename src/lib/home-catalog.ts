import { validMix } from "@/lib/cartons";
import {
  calculateEffectivePairPrice,
  canPurchaseVariantCarton,
  VARIANT_AVAILABILITY_LABEL,
  type VariantAvailabilityStatus,
} from "@/lib/pricing";
import { resolveTransparentProductImage } from "@/lib/product-images";

export const HOME_CONTACT_FALLBACK_PHONE = "09190605862";
export const HOME_PLACEHOLDER_PHONE = "09120000000";
export const HOME_STORE_ADDRESS = "زنجان، شهر هیدج، شهرک صنعتی";
export const HOME_INSTAGRAM_HANDLE = "artman_shoes_designer";
export const HOME_INSTAGRAM_URL = "https://instagram.com/artman_shoes_designer";

/** Decorative pastel backgrounds for product images only (never product color labels). */
export const HOME_PASTEL_BACKGROUNDS = [
  "var(--artman-pastel-lavender)",
  "var(--artman-pastel-peach)",
  "var(--artman-pastel-gray)",
  "var(--artman-pastel-cream)",
  "var(--artman-pastel-blue)",
  "var(--artman-pastel-sage)",
] as const;

export const HOME_AGE_CATEGORIES = [
  { key: "نقلی", label: "نقلی", bg: "var(--artman-pastel-peach)" },
  { key: "دختر", label: "دختر", bg: "var(--artman-pastel-lavender)" },
  { key: "پسر", label: "پسر", bg: "var(--artman-pastel-blue)" },
  { key: "میانه", label: "میانه", bg: "var(--artman-pastel-sage)" },
] as const;

export type HomeAgeCategoryKey = (typeof HOME_AGE_CATEGORIES)[number]["key"];

export interface HomeProductSize {
  id?: number;
  size?: string;
  pairSizes?: number[] | null;
  stock?: number | null;
}

export interface HomeProductImage {
  id?: number;
  url?: string | null;
}

export interface HomeProductVariant {
  id?: number;
  color?: string | null;
  price?: number | null;
  availabilityStatus?: VariantAvailabilityStatus | string | null;
  allowPresale?: boolean | null;
  presaleLeadTime?: string | null;
  images?: HomeProductImage[] | null;
  sizes?: HomeProductSize[] | null;
}

export interface HomeProduct {
  id: number;
  name: string;
  brand?: string | null;
  price: number;
  discountType?: "PERCENT" | "FIXED" | null;
  discountValue?: number | null;
  discountStartsAt?: string | Date | null;
  discountEndsAt?: string | Date | null;
  description?: string | null;
  image?: string | null;
  category?: string | null;
  subCategory?: string | null;
  isActive?: boolean;
  variants?: HomeProductVariant[] | null;
}

export interface HomeVariantSnapshot {
  variantId: number | null;
  color: string | null;
  imageUrl: string | null;
  cartonCapacity: number | null;
  minSize: number | null;
  maxSize: number | null;
  sizeRangeLabel: string | null;
  specLine: string;
  effectivePairPrice: number;
  basePairPrice: number;
  hasActiveDiscount: boolean;
  cartonPrice: number | null;
  hasPriceVariance: boolean;
  availabilityStatus: VariantAvailabilityStatus;
  availabilityLabel: string;
  isOrderable: boolean;
  isPresale: boolean;
}

export interface HomeCategoryTile {
  key: HomeAgeCategoryKey;
  label: string;
  bg: string;
  count: number;
  sizeRangeLabel: string | null;
  imageUrl: string | null;
}

export interface HomeStoreInfo {
  phone: string;
  telHref: string;
  phoneDisplayFa: string;
  cashTermsEnabled: boolean;
  checkTermsEnabled: boolean;
}

const FA_DIGITS = "۰۱۲۳۴۵۶۷۸۹";

export function toFaDigits(value: string | number): string {
  return String(value).replace(/\d/g, (digit) => FA_DIGITS[Number(digit)]);
}

export function formatFaPrice(value: number): string {
  const safe = Number.isFinite(value) ? Math.max(0, Math.round(value)) : 0;
  return safe.toLocaleString("fa-IR");
}

export function formatTelHref(phone: string): string {
  const cleaned = phone.replace(/[^\d+]/g, "");
  if (cleaned.startsWith("+")) return `tel:${cleaned}`;
  if (cleaned.startsWith("0")) return `tel:+98${cleaned.slice(1)}`;
  return `tel:${cleaned}`;
}

export function resolveHomeSupportPhone(rawPhone?: string | null): string {
  const trimmed = rawPhone?.trim();
  if (!trimmed || trimmed === HOME_PLACEHOLDER_PHONE) {
    return HOME_CONTACT_FALLBACK_PHONE;
  }
  return trimmed;
}

export function getPastelBackground(index: number): string {
  const safeIndex = Math.abs(index) % HOME_PASTEL_BACKGROUNDS.length;
  return HOME_PASTEL_BACKGROUNDS[safeIndex];
}

function getValidSizes(variant: HomeProductVariant | null | undefined): HomeProductSize[] {
  if (!Array.isArray(variant?.sizes)) return [];
  return variant.sizes.filter((row) => validMix(row?.pairSizes));
}

function getFirstImageUrl(variant: HomeProductVariant | null | undefined): string | null {
  if (!Array.isArray(variant?.images)) return null;
  for (const img of variant.images) {
    const url = img?.url?.trim();
    if (url) return url;
  }
  return null;
}

function computeSizeBounds(pairSizes: number[]): { minSize: number; maxSize: number; label: string } {
  let minSize = pairSizes[0];
  let maxSize = pairSizes[0];
  for (const s of pairSizes) {
    if (s < minSize) minSize = s;
    if (s > maxSize) maxSize = s;
  }
  const label =
    minSize === maxSize
      ? toFaDigits(minSize)
      : `${toFaDigits(minSize)}–${toFaDigits(maxSize)}`;
  return { minSize, maxSize, label };
}

function checkOrderableRow(variant: HomeProductVariant, row: HomeProductSize) {
  return canPurchaseVariantCarton(variant, Number(row.stock) || 0, 1);
}

function getVariantPricing(product: HomeProduct, variant: HomeProductVariant | null) {
  const rawPrice =
    typeof variant?.price === "number" && Number.isFinite(variant.price) && variant.price > 0
      ? variant.price
      : Number(product.price) || 0;

  return calculateEffectivePairPrice({
    price: rawPrice,
    discountType: product.discountType,
    discountValue: product.discountValue,
    discountStartsAt: product.discountStartsAt,
    discountEndsAt: product.discountEndsAt,
  });
}

/**
 * Selects a single coherent variant so image, color, size range, capacity, stock,
 * and price always belong to the exact same variant (never mixed across variants).
 */
export function getHomeVariantSnapshot(
  product: HomeProduct,
  preferredVariantIndex?: number,
): HomeVariantSnapshot {
  const variants = Array.isArray(product.variants) ? product.variants : [];

  let chosenVariant: HomeProductVariant | null = null;
  let chosenRow: HomeProductSize | null = null;
  let chosenOrderable = false;
  let chosenPresale = false;

  const hasPreferredIndex =
    typeof preferredVariantIndex === "number" &&
    Number.isInteger(preferredVariantIndex) &&
    preferredVariantIndex >= 0 &&
    preferredVariantIndex < variants.length;

  if (hasPreferredIndex) {
    const selected = variants[preferredVariantIndex];
    chosenVariant = selected;
    const validRows = getValidSizes(selected);
    const firstOrderable = validRows.find(
      (row) => checkOrderableRow(selected, row).allowed,
    );
    if (firstOrderable) {
      chosenRow = firstOrderable;
      const check = checkOrderableRow(selected, firstOrderable);
      chosenOrderable = check.allowed;
      chosenPresale = check.isPresale;
    } else if (validRows.length > 0) {
      chosenRow = validRows[0];
      const check = checkOrderableRow(selected, validRows[0]);
      chosenOrderable = check.allowed;
      chosenPresale = check.isPresale;
    }
  } else {
    // 1. Prefer the first orderable variant + valid carton row (preferring one with an image if equal)
    let firstOrderableCandidate: {
      variant: HomeProductVariant;
      row: HomeProductSize;
      isPresale: boolean;
    } | null = null;

    for (const variant of variants) {
      const validRows = getValidSizes(variant);
      const hasImg = Boolean(getFirstImageUrl(variant));
      for (const row of validRows) {
        const check = checkOrderableRow(variant, row);
        if (check.allowed) {
          if (!firstOrderableCandidate) {
            firstOrderableCandidate = { variant, row, isPresale: check.isPresale };
          }
          if (hasImg) {
            chosenVariant = variant;
            chosenRow = row;
            chosenOrderable = true;
            chosenPresale = check.isPresale;
            break;
          }
        }
      }
      if (chosenVariant) break;
    }

    if (!chosenVariant && firstOrderableCandidate) {
      chosenVariant = firstOrderableCandidate.variant;
      chosenRow = firstOrderableCandidate.row;
      chosenOrderable = true;
      chosenPresale = firstOrderableCandidate.isPresale;
    }

    // 2. Fallback to the first variant with a valid carton row (out of stock / non-orderable)
    if (!chosenVariant) {
      for (const variant of variants) {
        const validRows = getValidSizes(variant);
        if (validRows.length > 0) {
          chosenVariant = variant;
          chosenRow = validRows[0];
          const check = checkOrderableRow(variant, chosenRow);
          chosenOrderable = check.allowed;
          chosenPresale = check.isPresale;
          break;
        }
      }
    }

    // 3. Fallback to first variant (or null when product has no variants)
    if (!chosenVariant && variants.length > 0) {
      chosenVariant = variants[0];
      chosenOrderable = false;
    }
  }

  const pricing = getVariantPricing(product, chosenVariant);

  // Strict single-variant image rule: only fall back to product.image if product has no variants.
  const imageUrl = chosenVariant
    ? getFirstImageUrl(chosenVariant)
    : product.image?.trim() || null;

  const color = chosenVariant?.color?.trim() || null;
  const pairSizes = Array.isArray(chosenRow?.pairSizes) ? chosenRow.pairSizes : null;
  const bounds = pairSizes && pairSizes.length > 0 ? computeSizeBounds(pairSizes) : null;
  const cartonCapacity = pairSizes ? pairSizes.length : null;
  const cartonPrice =
    cartonCapacity !== null ? pricing.effectivePairPrice * cartonCapacity : null;

  // Detect whether different valid options on this product produce different carton prices.
  const distinctCartonPrices = new Set<number>();
  for (const variant of variants) {
    const vPricing = getVariantPricing(product, variant);
    for (const row of getValidSizes(variant)) {
      if (Array.isArray(row.pairSizes)) {
        distinctCartonPrices.add(vPricing.effectivePairPrice * row.pairSizes.length);
      }
    }
  }
  const hasPriceVariance = distinctCartonPrices.size > 1;

  const rawStatus = (chosenVariant?.availabilityStatus ??
    (chosenOrderable ? "AVAILABLE" : "OUT_OF_STOCK")) as VariantAvailabilityStatus;
  const availabilityLabel =
    VARIANT_AVAILABILITY_LABEL[rawStatus] ?? (chosenOrderable ? "موجود" : "ناموجود");

  const specParts = [
    bounds?.label ?? null,
    cartonCapacity !== null ? `${toFaDigits(cartonCapacity)} جفت` : null,
    color,
  ].filter((part): part is string => Boolean(part));

  return {
    variantId: typeof chosenVariant?.id === "number" ? chosenVariant.id : null,
    color,
    imageUrl,
    cartonCapacity,
    minSize: bounds?.minSize ?? null,
    maxSize: bounds?.maxSize ?? null,
    sizeRangeLabel: bounds?.label ?? null,
    specLine: specParts.join(" • "),
    effectivePairPrice: pricing.effectivePairPrice,
    basePairPrice: pricing.basePairPrice,
    hasActiveDiscount: pricing.hasActiveDiscount,
    cartonPrice,
    hasPriceVariance,
    availabilityStatus: rawStatus,
    availabilityLabel,
    isOrderable: chosenOrderable,
    isPresale: chosenPresale,
  };
}

export function isHomeProductOrderable(product: HomeProduct): boolean {
  const variants = Array.isArray(product.variants) ? product.variants : [];
  if (variants.length === 0) return false;
  return variants.some((variant) => {
    const validRows = getValidSizes(variant);
    return validRows.some((row) => checkOrderableRow(variant, row).allowed);
  });
}

/**
 * Builds the 4 age category tiles strictly from real active products.
 * Categories with zero products are omitted (no empty tiles, no fabricated size ranges).
 */
export function buildHomeAgeCategoryTiles(products: HomeProduct[]): HomeCategoryTile[] {
  const tiles: HomeCategoryTile[] = [];

  for (const cfg of HOME_AGE_CATEGORIES) {
    const matched = products.filter(
      (product) => product.isActive !== false && product.category?.trim() === cfg.key,
    );
    if (matched.length === 0) continue;

    let minSize = Number.POSITIVE_INFINITY;
    let maxSize = Number.NEGATIVE_INFINITY;

    let orderableImageUrl: string | null = null;
    let fallbackImageUrl: string | null = null;

    for (const product of matched) {
      const snap = getHomeVariantSnapshot(product);
      if (snap.imageUrl) {
        if (!fallbackImageUrl) fallbackImageUrl = snap.imageUrl;
        if (!orderableImageUrl && snap.isOrderable) orderableImageUrl = snap.imageUrl;
      }

      const variants = Array.isArray(product.variants) ? product.variants : [];
      for (const variant of variants) {
        for (const row of getValidSizes(variant)) {
          if (!Array.isArray(row.pairSizes)) continue;
          for (const s of row.pairSizes) {
            if (s < minSize) minSize = s;
            if (s > maxSize) maxSize = s;
          }
        }
      }
    }

    const sizeRangeLabel =
      Number.isFinite(minSize) && Number.isFinite(maxSize)
        ? minSize === maxSize
          ? `سایز ${toFaDigits(minSize)}`
          : `سایز ${toFaDigits(minSize)}–${toFaDigits(maxSize)}`
        : null;

    tiles.push({
      key: cfg.key,
      label: cfg.label,
      bg: cfg.bg,
      count: matched.length,
      sizeRangeLabel,
      imageUrl: orderableImageUrl ?? fallbackImageUrl,
    });
  }

  return tiles;
}

export function pickHomeHeroProduct(
  products: HomeProduct[],
): { product: HomeProduct; snapshot: HomeVariantSnapshot } | null {
  const active = products.filter((p) => p?.isActive !== false);
  if (active.length === 0) return null;

  const enriched = active.map((product) => ({
    product,
    snapshot: getHomeVariantSnapshot(product),
  }));

  const preferredOrderableWithImage = enriched.find(
    (entry) =>
      entry.snapshot.isOrderable &&
      Boolean(entry.snapshot.imageUrl) &&
      entry.product.name.includes("جردن"),
  );
  if (preferredOrderableWithImage) return preferredOrderableWithImage;

  const anyOrderableWithImage = enriched.find(
    (entry) => entry.snapshot.isOrderable && Boolean(entry.snapshot.imageUrl),
  );
  if (anyOrderableWithImage) return anyOrderableWithImage;

  const anyWithImage = enriched.find((entry) => Boolean(entry.snapshot.imageUrl));
  if (anyWithImage) return anyWithImage;

  return enriched[0] ?? null;
}

export const HOME_JORDAN_CREAM_SOURCE_IMAGE =
  "/images/products/jordan/jordan-kerem.webp";
export const HOME_JORDAN_CREAM_TRANSPARENT_HERO =
  "/images/hero/jordan-transparent.webp";

export function resolveHomeHeroImage(
  featured: { product: HomeProduct; snapshot: HomeVariantSnapshot } | null,
): { imageUrl: string | null; isTransparentCutout: boolean } {
  const sourceUrl = featured?.snapshot.imageUrl?.trim() || null;
  if (!sourceUrl) {
    return { imageUrl: null, isTransparentCutout: false };
  }

  const normalizedSource = sourceUrl.split("?")[0].toLowerCase();
  const isJordanCream =
    normalizedSource === HOME_JORDAN_CREAM_SOURCE_IMAGE ||
    normalizedSource.endsWith("/jordan-kerem.webp");

  if (isJordanCream) {
    return {
      imageUrl: HOME_JORDAN_CREAM_TRANSPARENT_HERO,
      isTransparentCutout: true,
    };
  }

  const transparentUrl = resolveTransparentProductImage(sourceUrl);
  if (transparentUrl && transparentUrl !== sourceUrl) {
    return { imageUrl: transparentUrl, isTransparentCutout: true };
  }

  return { imageUrl: sourceUrl, isTransparentCutout: false };
}

export function normalizeProductListPayload(input: unknown): HomeProduct[] {
  if (Array.isArray(input)) return input as HomeProduct[];
  if (input && typeof input === "object") {
    const obj = input as Record<string, unknown>;
    if (Array.isArray(obj.data)) return obj.data as HomeProduct[];
    if (Array.isArray(obj.products)) return obj.products as HomeProduct[];
  }
  return [];
}
