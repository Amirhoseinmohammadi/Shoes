"use client";

import React, { useEffect, useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ChevronLeft, LayoutGrid, Package, ShoppingBag } from "lucide-react";
import { CartItem, PREVIEW_PRODUCTS, formatFaNumber } from "../mock-data";
import { CatalogView } from "./CatalogView";
import { OrderReviewView } from "./OrderReviewView";
import { ProductDetailView } from "./ProductDetailView";
import {
  ShopView,
  getCartTotals,
  loadPreviewCart,
  savePreviewCart,
} from "./cart-storage";

function normalizeView(raw: string | null): ShopView {
  if (raw === "product" || raw === "review" || raw === "catalog") {
    return raw;
  }
  return "catalog";
}

export function ShopPreviewApp() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const view = normalizeView(searchParams.get("view"));
  const productIdParam = searchParams.get("product");

  const activeProduct = useMemo(() => {
    if (productIdParam) {
      const found = PREVIEW_PRODUCTS.find((p) => p.id === productIdParam);
      if (found) return found;
    }
    return PREVIEW_PRODUCTS[0];
  }, [productIdParam]);

  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [cartHydrated, setCartHydrated] = useState(false);

  // Hydrate cart safely on client to prevent SSR mismatch.
  useEffect(() => {
    setCartItems(loadPreviewCart());
    setCartHydrated(true);
  }, []);

  // Persist changes only after initial hydration.
  useEffect(() => {
    if (!cartHydrated) return;
    savePreviewCart(cartItems);
  }, [cartItems, cartHydrated]);

  const { totalCartons } = getCartTotals(cartItems);

  function navigate(nextView: ShopView, nextProductId?: string) {
    const params = new URLSearchParams();
    params.set("view", nextView);
    const resolvedProductId = nextProductId ?? activeProduct.id;
    if (nextView === "product" && resolvedProductId) {
      params.set("product", resolvedProductId);
    }
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  function handleAddToCart(newItem: CartItem): {
    added: number;
    capped: boolean;
    totalInCart: number;
  } {
    const existing = cartItems.find((item) => item.key === newItem.key);
    const currentCount = existing?.cartonCount ?? 0;
    const nextCount = Math.min(currentCount + newItem.cartonCount, newItem.maxStock);
    const added = Math.max(0, nextCount - currentCount);
    const capped = currentCount + newItem.cartonCount > newItem.maxStock;

    setCartItems((prev) => {
      const idx = prev.findIndex((item) => item.key === newItem.key);
      if (idx === -1) {
        const clamped = Math.min(newItem.cartonCount, newItem.maxStock);
        return clamped > 0 ? [...prev, { ...newItem, cartonCount: clamped }] : prev;
      }
      const prevItem = prev[idx];
      const clampedNext = Math.min(
        prevItem.cartonCount + newItem.cartonCount,
        prevItem.maxStock,
      );
      const updated = [...prev];
      updated[idx] = { ...prevItem, cartonCount: clampedNext };
      return updated;
    });

    return { added, capped, totalInCart: nextCount };
  }

  function handleUpdateCartonCount(key: string, nextCount: number) {
    setCartItems((prev) =>
      prev.map((item) =>
        item.key === key
          ? {
              ...item,
              cartonCount: Math.max(1, Math.min(nextCount, item.maxStock)),
            }
          : item,
      ),
    );
  }

  function handleRemoveItem(key: string) {
    setCartItems((prev) => prev.filter((item) => item.key !== key));
  }

  function handleClearCart() {
    setCartItems([]);
  }

  const steps: Array<{
    id: ShopView;
    label: string;
    icon: React.ReactNode;
    onClick: () => void;
  }> = [
    {
      id: "catalog",
      label: "فهرست مدل‌ها",
      icon: <LayoutGrid className="hidden h-4 w-4 shrink-0 sm:block" aria-hidden="true" />,
      onClick: () => navigate("catalog"),
    },
    {
      id: "product",
      label: "جزئیات محصول",
      icon: <Package className="hidden h-4 w-4 shrink-0 sm:block" aria-hidden="true" />,
      onClick: () => navigate("product", activeProduct.id),
    },
    {
      id: "review",
      label: `مرور سفارش (${formatFaNumber(totalCartons)})`,
      icon: <ShoppingBag className="hidden h-4 w-4 shrink-0 sm:block" aria-hidden="true" />,
      onClick: () => navigate("review"),
    },
  ];

  return (
    <div className="mx-auto flex w-full max-w-7xl min-w-0 flex-col gap-4 px-3 py-4 sm:gap-5 sm:px-5 sm:py-6">
      {/* Step / Breadcrumb Navigation Bar */}
      <nav
        aria-label="مراحل خرید عمده"
        className="w-full min-w-0 rounded-[16px] border border-[var(--artman-sand-strong)]/80 bg-[var(--artman-ivory-elevated)] p-1.5 shadow-[var(--artman-shadow-soft)]"
      >
        <ol className="flex w-full min-w-0 flex-wrap items-center gap-1 sm:flex-nowrap sm:gap-1.5">
          {steps.map((step, index) => {
            const isActive = view === step.id;
            return (
              <li
                key={step.id}
                className="flex min-w-0 flex-1 items-center gap-1 sm:gap-1.5"
              >
                <button
                  type="button"
                  onClick={step.onClick}
                  aria-current={isActive ? "step" : undefined}
                  className={`flex min-h-[44px] w-full min-w-0 cursor-pointer items-center justify-center gap-1.5 rounded-[12px] px-2 py-2 text-[11px] font-semibold transition-colors sm:px-3 sm:text-sm ${
                    isActive
                      ? "bg-[var(--artman-forest)] text-[#FCFAF4]"
                      : "bg-transparent text-[var(--artman-ink-muted)] hover:bg-[var(--artman-sand-soft)] hover:text-[var(--artman-ink)]"
                  }`}
                >
                  {step.icon}
                  <span className="truncate">{step.label}</span>
                </button>
                {index < steps.length - 1 && (
                  <ChevronLeft
                    className="hidden h-4 w-4 shrink-0 text-[var(--artman-sand-strong)] sm:block"
                    aria-hidden="true"
                  />
                )}
              </li>
            );
          })}
        </ol>
      </nav>

      {/* Active View */}
      {view === "catalog" && (
        <CatalogView
          products={PREVIEW_PRODUCTS}
          onSelectProduct={(id) => navigate("product", id)}
        />
      )}

      {view === "product" && (
        <ProductDetailView
          key={activeProduct.id}
          product={activeProduct}
          cartItems={cartItems}
          onAddToCart={handleAddToCart}
          onBackToCatalog={() => navigate("catalog")}
          onGoToReview={() => navigate("review")}
        />
      )}

      {view === "review" && (
        <OrderReviewView
          cartItems={cartItems}
          onUpdateCartonCount={handleUpdateCartonCount}
          onRemoveItem={handleRemoveItem}
          onClearCart={handleClearCart}
          onBrowseCatalog={() => navigate("catalog")}
          onOpenProduct={(id) => navigate("product", id)}
        />
      )}
    </div>
  );
}
