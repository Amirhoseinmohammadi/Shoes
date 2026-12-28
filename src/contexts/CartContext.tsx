"use client";
import { validMix } from "@/lib/cartons";
import {
  calculateEffectivePairPrice,
  canPurchaseVariantCarton,
} from "@/lib/pricing";

import { useAuth } from "@/contexts/AuthContext";
import type { AuthUser } from "@/types/auth";
import type { CartItem, AddToCartInput, CheckoutInput } from "@/types/cart";
import { useToast } from "./ToastContext";
import {
  createContext,
  useContext,
  useState,
  ReactNode,
  useEffect,
  useCallback,
  useMemo,
  useRef,
} from "react";

// CartItem re-exported from @/types/cart
export type { CartItem } from "@/types/cart";

const GUEST_CART_KEY = "guest_cart_cartons_v1";

interface CartContextType {
  cartItems: CartItem[];
  addItem: (data: AddToCartInput) => Promise<boolean>;
  removeItem: (cartItemId: number) => Promise<boolean>;
  updateItemQuantity: (cartItemId: number, qty: number) => Promise<boolean>;
  checkout: (customer: CheckoutInput) => Promise<boolean>;
  clearCart: () => Promise<void>;
  refreshCart: () => Promise<void>;
  loading: boolean;
  totalItems: number;
  totalPrice: number;
  isAuthenticated: boolean;
  telegramUser: AuthUser | null;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

export const useCart = () => {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used inside CartProvider");
  return ctx;
};

interface ApiCartItemRaw {
  id: number;
  productId: number;
  sizeId?: number | null;
  color?: string | null;
  quantity?: number;
  product?: {
    id?: number;
    name?: string;
    brand?: string;
    price?: number;
    discountType?: "PERCENT" | "FIXED" | null;
    discountValue?: number | null;
    discountStartsAt?: string | Date | null;
    discountEndsAt?: string | Date | null;
    image?: string | null;
    variants?: {
      color?: string;
      availabilityStatus?: string;
      allowPresale?: boolean;
      presaleLeadTime?: string | null;
      images?: { url: string }[];
    }[];
  };
  size?: { pairSizes?: number[]; id?: number; label?: string; size?: string; stock?: number } | null;
}

function extractCartItems(data: any): ApiCartItemRaw[] | null {
  if (Array.isArray(data?.cartItems)) return data.cartItems;
  if (Array.isArray(data?.data?.cartItems)) return data.data.cartItems;
  return null;
}

function normalizeApiCartItems(items: ApiCartItemRaw[]): CartItem[] {
  return items.map((item) => {
    const product = item.product || {};
    const matchedVariant = item.color
      ? product.variants?.find((v) => v.color === item.color)
      : undefined;

    const pairsCount = item.size?.pairSizes?.length || 1;
    const pricing = calculateEffectivePairPrice({
      price: Number(product.price ?? 0),
      discountType: product.discountType,
      discountValue: product.discountValue,
      discountStartsAt: product.discountStartsAt,
      discountEndsAt: product.discountEndsAt,
    });
    const availCheck = canPurchaseVariantCarton(
      matchedVariant,
      typeof item.size?.stock === "number" ? item.size.stock : 0,
      Number(item.quantity ?? 1),
    );

    return {
      id: item.id,
      productId: product.id ?? item.productId,
      name: product.name ?? "محصول",
      brand: product.brand ?? "",
      price: pricing.effectivePairPrice * pairsCount,
      originalPrice: pricing.basePairPrice * pairsCount,
      image:
        matchedVariant?.images?.[0]?.url ||
        product.variants?.[0]?.images?.[0]?.url ||
        product.image ||
        "",
      quantity: Number(item.quantity ?? 1),
      color: item.color ?? undefined,
      size: item.size?.label ?? item.size?.size ?? undefined,
      pairSizes: item.size?.pairSizes,
      sizeId: item.sizeId ?? item.size?.id ?? undefined,
      stock: typeof item.size?.stock === "number" ? item.size.stock : undefined,
      isPresale: availCheck.isPresale,
      presaleLeadTime: availCheck.leadTime,
    };
  });
}

function readGuestCart(): CartItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(GUEST_CART_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeGuestCart(items: CartItem[]): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(GUEST_CART_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota errors
  }
}

export const CartProvider = ({ children }: { children: ReactNode }) => {
  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [loading, setLoading] = useState(false);

  const {
    user: telegramUser,
    loading: authLoading,
    setAuthenticatedUser,
  } = useAuth();
  const isAuthenticated = Boolean(telegramUser?.id);
  const { showToast } = useToast();

  const mountedRef = useRef(true);
  const syncingGuestRef = useRef(false);
  const syncPromiseRef = useRef<Promise<boolean> | null>(null);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const handleUnauthorized = useCallback(async () => {
    showToast({
      type: "error",
      message: "جلسه شما منقضی شده است",
    });
    if (mountedRef.current) {
      setCartItems([]);
      setAuthenticatedUser(null);
    }
    await fetch("/api/auth/logout", {
      method: "POST",
      credentials: "include",
    }).catch(() => null);
  }, [setAuthenticatedUser, showToast]);

  const syncGuestCartIfNeeded = useCallback(async (): Promise<boolean> => {
    if (syncPromiseRef.current) {
      return syncPromiseRef.current;
    }
    if (syncingGuestRef.current) {
      return true;
    }

    const guestItems = readGuestCart();
    if (guestItems.length === 0) {
      return true;
    }

    syncingGuestRef.current = true;
    const promise = (async () => {
      const remainingItems: CartItem[] = [];
      let hitUnauthorized = false;

      for (const item of guestItems) {
        if (hitUnauthorized) {
          remainingItems.push(item);
          continue;
        }
        try {
          const res = await fetch("/api/cart", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            credentials: "include",
            body: JSON.stringify({
              productId: item.productId,
              quantity: item.quantity,
              color: item.color,
              sizeId: item.sizeId,
            }),
          });
          if (res.status === 401) {
            hitUnauthorized = true;
            remainingItems.push(item);
            continue;
          }
          if (res.status >= 500) {
            remainingItems.push(item);
          }
        } catch {
          remainingItems.push(item);
        }
      }

      writeGuestCart(remainingItems);

      if (hitUnauthorized) {
        await handleUnauthorized();
        return false;
      }
      return true;
    })().finally(() => {
      syncingGuestRef.current = false;
      syncPromiseRef.current = null;
    });

    syncPromiseRef.current = promise;
    return promise;
  }, [handleUnauthorized]);

  const fetchCart = useCallback(async () => {
    if (authLoading || !mountedRef.current) return;

    if (!isAuthenticated) {
      setCartItems(readGuestCart());
      return;
    }

    try {
      setLoading(true);

      // Wait for guest cart sync to finish once before reading /api/cart
      const syncOk = await syncGuestCartIfNeeded();
      if (!syncOk || !mountedRef.current) return;

      const res = await fetch("/api/cart", {
        credentials: "include",
      });

      if (res.status === 401) {
        await handleUnauthorized();
        return;
      }

      if (!res.ok) return;

      const data = await res.json();
      const items = extractCartItems(data);
      if (!items) return;

      if (mountedRef.current) {
        setCartItems(normalizeApiCartItems(items));
      }
    } catch (err) {
      console.error("fetchCart error:", err);
    } finally {
      if (mountedRef.current) setLoading(false);
    }
  }, [authLoading, isAuthenticated, handleUnauthorized, syncGuestCartIfNeeded]);

  useEffect(() => {
    if (!authLoading) {
      fetchCart();
    }
  }, [authLoading, fetchCart]);

  const addItem = async ({
    productId,
    quantity = 1,
    color,
    sizeId,
  }: AddToCartInput) => {
    if (!isAuthenticated) {
      try {
        setLoading(true);
        const res = await fetch(`/api/products/${productId}`);
        if (!res.ok) {
          showToast({ type: "error", message: "محصول یافت نشد" });
          return false;
        }
        const product = await res.json();
        if (!product || product.isActive === false) {
          showToast({ type: "error", message: "محصول نامعتبر یا غیرفعال" });
          return false;
        }

        let matchedSize: { pairSizes: number[]; id: number; size: string; stock: number } | undefined;
        let resolvedColor = color;

        if (sizeId && Array.isArray(product.variants)) {
          for (const v of product.variants) {
            const found = v.sizes?.find((s: any) => s.id === sizeId);
            if (found) {
              matchedSize = found;
              if (!resolvedColor) resolvedColor = v.color;
              break;
            }
          }
          if (!matchedSize) {
            showToast({ type: "error", message: "کارتن انتخاب‌شده معتبر نیست" });
            return false;
          }
        }

        if (!matchedSize || !validMix(matchedSize.pairSizes)) {showToast({type:"error",message:"کارتن را انتخاب کنید"}); return false;}
        const matchedVariant = resolvedColor
          ? product.variants?.find((v: any) => v.color === resolvedColor)
          : undefined;
        const image =
          matchedVariant?.images?.[0]?.url ||
          product.variants?.[0]?.images?.[0]?.url ||
          product.image ||
          "";

        const current = readGuestCart();
        const existingIdx = current.findIndex(
          (i) =>
            i.productId === productId &&
            (i.color ?? null) === (resolvedColor ?? null) &&
            (i.sizeId ?? null) === (sizeId ?? null),
        );

        const nextQty =
          existingIdx >= 0 ? current[existingIdx].quantity + quantity : quantity;

        const check = canPurchaseVariantCarton(
          matchedVariant,
          matchedSize.stock,
          nextQty,
        );
        if (!check.allowed) {
          showToast({
            type: "error",
            message:
              check.reason ||
              `موجودی کافی برای کارتن انتخابی نیست. حداکثر موجودی: ${matchedSize.stock}`,
          });
          return false;
        }

        const pricing = calculateEffectivePairPrice(product);

        if (existingIdx >= 0) {
          current[existingIdx] = {
            ...current[existingIdx],
            quantity: nextQty,
            price: pricing.effectivePairPrice * matchedSize.pairSizes.length,
            originalPrice: pricing.basePairPrice * matchedSize.pairSizes.length,
            pairSizes: matchedSize.pairSizes,
            stock: matchedSize?.stock ?? current[existingIdx].stock,
            isPresale: check.isPresale,
            presaleLeadTime: check.leadTime,
          };
        } else {
          current.unshift({
            id: Date.now() + Math.floor(Math.random() * 1000),
            productId: product.id,
            name: product.name ?? "محصول",
            brand: product.brand ?? "",
            price: pricing.effectivePairPrice * matchedSize.pairSizes.length,
            originalPrice: pricing.basePairPrice * matchedSize.pairSizes.length,
            image,
            quantity,
            color: resolvedColor ?? undefined,
            size: matchedSize?.size ?? undefined,
            pairSizes: matchedSize.pairSizes,
            sizeId: sizeId ?? undefined,
            stock: matchedSize?.stock ?? undefined,
            isPresale: check.isPresale,
            presaleLeadTime: check.leadTime,
          });
        }

        writeGuestCart(current);
        if (mountedRef.current) setCartItems(current);
        if (typeof window !== "undefined") {
          window.dispatchEvent(new CustomEvent("artman:cart-added"));
        }
        showToast({ type: "success", message: "به سبد خرید اضافه شد" });
        return true;
      } catch (err) {
        console.error(err);
        showToast({ type: "error", message: "خطای ارتباط با سرور" });
        return false;
      } finally {
        if (mountedRef.current) setLoading(false);
      }
    }

    try {
      setLoading(true);

      const res = await fetch("/api/cart", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ productId, quantity, color, sizeId }),
      });

      if (res.status === 401) {
        await handleUnauthorized();
        return false;
      }

      const data = await res.json();

      if (!res.ok || !data.success) {
        showToast({
          type: "error",
          message: data?.error || "خطا در افزودن محصول",
        });
        return false;
      }

      const items = extractCartItems(data);
      if (items && mountedRef.current) {
        setCartItems(normalizeApiCartItems(items));
      } else {
        await fetchCart();
      }

      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("artman:cart-added"));
      }
      showToast({
        type: "success",
        message: "به سبد خرید اضافه شد",
      });

      return true;
    } catch (err) {
      console.error(err);
      showToast({
        type: "error",
        message: "خطای ارتباط با سرور",
      });
      return false;
    } finally {
      if (mountedRef.current) setLoading(false);
    }
  };

  const updateItemQuantity = async (cartItemId: number, qty: number) => {
    if (qty <= 0) {
      return removeItem(cartItemId);
    }

    if (!isAuthenticated) {
      const current = readGuestCart();
      const target = current.find((i) => i.id === cartItemId);
      if (!target) return false;

      if (typeof target.stock === "number" && qty > target.stock) {
        showToast({
          type: "error",
          message: `موجودی کافی برای کارتن انتخابی نیست. حداکثر موجودی: ${target.stock}`,
        });
        return false;
      }

      const updated = current.map((i) =>
        i.id === cartItemId ? { ...i, quantity: qty } : i,
      );
      writeGuestCart(updated);
      if (mountedRef.current) setCartItems(updated);
      return true;
    }

    try {
      setLoading(true);
      const res = await fetch("/api/cart", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ cartItemId, quantity: qty }),
      });

      if (res.status === 401) {
        await handleUnauthorized();
        return false;
      }

      const data = await res.json();
      if (!res.ok || !data.success) {
        showToast({
          type: "error",
          message: data?.error || "خطا در بروزرسانی تعداد",
        });
        return false;
      }

      const items = extractCartItems(data);
      if (items && mountedRef.current) {
        setCartItems(normalizeApiCartItems(items));
      } else {
        await fetchCart();
      }
      return true;
    } catch {
      showToast({ type: "error", message: "خطای ارتباط با سرور" });
      return false;
    } finally {
      if (mountedRef.current) setLoading(false);
    }
  };

  const removeItem = async (cartItemId: number) => {
    if (!isAuthenticated) {
      const updated = readGuestCart().filter((i) => i.id !== cartItemId);
      writeGuestCart(updated);
      if (mountedRef.current) setCartItems(updated);
      showToast({ type: "success", message: "محصول از سبد خرید حذف شد" });
      return true;
    }

    try {
      setLoading(true);
      const res = await fetch(`/api/cart?id=${cartItemId}`, {
        method: "DELETE",
        credentials: "include",
      });

      if (res.status === 401) {
        await handleUnauthorized();
        return false;
      }

      const data = await res.json();
      if (!res.ok || !data.success) {
        showToast({
          type: "error",
          message: data?.error || "خطا در حذف محصول",
        });
        return false;
      }

      const items = extractCartItems(data);
      if (items && mountedRef.current) {
        setCartItems(normalizeApiCartItems(items));
      } else {
        await fetchCart();
      }
      showToast({ type: "success", message: "محصول از سبد خرید حذف شد" });
      return true;
    } catch {
      showToast({ type: "error", message: "خطای ارتباط با سرور" });
      return false;
    } finally {
      if (mountedRef.current) setLoading(false);
    }
  };

  const checkout = async (customer: CheckoutInput) => {
    if (!isAuthenticated) {
      showToast({
        type: "error",
        message: "برای ثبت نهایی سفارش لطفاً وارد حساب خود شوید",
      });
      return false;
    }

    try {
      setLoading(true);

      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          customerName: customer.name,
          customerPhone: customer.phone,
          address: customer.address,
        }),
      });

      if (res.status === 401) {
        await handleUnauthorized();
        return false;
      }

      const data = await res.json();
      if (!res.ok || !data.success) {
        showToast({
          type: "error",
          message: data?.error || "خطا در ثبت سفارش",
        });
        return false;
      }

      if (mountedRef.current) {
        setCartItems([]);
      }

      showToast({
        type: "success",
        message: data.trackingCode
          ? `سفارش با کد پیگیری ${data.trackingCode} ثبت شد`
          : "سفارش ثبت شد",
      });

      return true;
    } catch (err) {
      console.error("checkout error:", err);
      showToast({
        type: "error",
        message: "خطای ارتباط با سرور",
      });
      return false;
    } finally {
      if (mountedRef.current) setLoading(false);
    }
  };

  const clearCart = async () => {
    if (!isAuthenticated) {
      writeGuestCart([]);
      if (mountedRef.current) setCartItems([]);
      return;
    }

    try {
      setLoading(true);
      const res = await fetch("/api/cart/clear", {
        method: "POST",
        credentials: "include",
      });

      if (res.status === 401) {
        await handleUnauthorized();
        return;
      }

      if (res.ok && mountedRef.current) {
        setCartItems([]);
      }
    } catch (err) {
      console.error("clearCart error:", err);
    } finally {
      if (mountedRef.current) setLoading(false);
    }
  };

  const totalItems = useMemo(
    () => cartItems.reduce((sum, i) => sum + i.quantity, 0),
    [cartItems],
  );

  const totalPrice = useMemo(
    () => cartItems.reduce((sum, i) => sum + i.price * i.quantity, 0),
    [cartItems],
  );

  return (
    <CartContext.Provider
      value={{
        cartItems,
        addItem,
        removeItem,
        updateItemQuantity,
        checkout,
        clearCart,
        refreshCart: fetchCart,
        loading: loading || authLoading,
        totalItems,
        totalPrice,
        isAuthenticated,
        telegramUser,
      }}
    >
      {children}
    </CartContext.Provider>
  );
};
