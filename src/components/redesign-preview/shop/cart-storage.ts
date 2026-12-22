import { CartItem, Product, ProductVariant } from "../mock-data";

export const ARTMAN_PREVIEW_CART_KEY = "artman_preview_cart_v1";

export type ShopView = "catalog" | "product" | "review";

export function makeCartItemKey(
  productId: string,
  variantId: string,
  cartonId: string,
): string {
  return `${productId}__${variantId}__${cartonId}`;
}

export function isVariantAvailable(variant: ProductVariant): boolean {
  if (variant.availabilityStatus !== "AVAILABLE") return false;
  const carton = variant.cartons[0];
  return Boolean(carton && carton.stock > 0);
}

export function isProductAvailable(product: Product): boolean {
  return product.variants.some(isVariantAvailable);
}

export function getFirstAvailableVariant(product: Product): ProductVariant {
  return product.variants.find(isVariantAvailable) ?? product.variants[0];
}

export function getCartTotals(items: CartItem[]): {
  totalCartons: number;
  totalPairs: number;
  totalAmount: number;
} {
  let totalCartons = 0;
  let totalPairs = 0;
  let totalAmount = 0;

  for (const item of items) {
    totalCartons += item.cartonCount;
    totalPairs += item.cartonCount * item.capacity;
    totalAmount += item.cartonCount * item.cartonPrice;
  }

  return { totalCartons, totalPairs, totalAmount };
}

function isValidCartItem(value: unknown): value is CartItem {
  if (!value || typeof value !== "object") return false;
  const item = value as Partial<CartItem>;
  return (
    typeof item.key === "string" &&
    typeof item.productId === "string" &&
    typeof item.productName === "string" &&
    typeof item.brand === "string" &&
    typeof item.variantId === "string" &&
    typeof item.color === "string" &&
    typeof item.cartonId === "string" &&
    (item.capacity === 10 || item.capacity === 12) &&
    Array.isArray(item.pairSizes) &&
    typeof item.pairPrice === "number" &&
    typeof item.cartonPrice === "number" &&
    typeof item.cartonCount === "number" &&
    item.cartonCount > 0 &&
    typeof item.maxStock === "number"
  );
}

export function loadPreviewCart(): CartItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(ARTMAN_PREVIEW_CART_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isValidCartItem);
  } catch {
    return [];
  }
}

export function savePreviewCart(items: CartItem[]): void {
  if (typeof window === "undefined") return;
  try {
    if (items.length === 0) {
      window.localStorage.removeItem(ARTMAN_PREVIEW_CART_KEY);
    } else {
      window.localStorage.setItem(ARTMAN_PREVIEW_CART_KEY, JSON.stringify(items));
    }
  } catch {
    // Ignore storage quota or private-mode errors in preview.
  }
}
