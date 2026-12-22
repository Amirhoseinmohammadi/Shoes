"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Minus, Plus, ShoppingBag, Trash2 } from "lucide-react";
import { useCart, CartItem } from "@/contexts/CartContext";
import { useToast } from "@/contexts/ToastContext";
import CheckoutModal, { summarizeCartons } from "@/components/CheckoutModal";
import {
  ArtmanBadge,
  ArtmanButton,
  ArtmanCard,
  ArtmanEmptyState,
  ProductImage,
  SizeMixTable,
  formatFaNumber,
  formatMillionsLabel,
  formatToman,
} from "@/components/artman/ui";

const calculateTotal = (items: CartItem[]) =>
  items.reduce((total, item) => {
    const price = Number(item.price) || 0;
    const quantity = Number(item.quantity) || 0;
    return total + price * quantity;
  }, 0);

const CartItemCard = ({
  item,
  loading,
  onUpdateQuantity,
  onRemove,
}: {
  item: CartItem;
  loading: boolean;
  onUpdateQuantity: (id: number, qty: number) => void;
  onRemove: (id: number) => void;
}) => {
  const itemPrice = Number(item.price) || 0;
  const itemQuantity = Number(item.quantity) || 0;
  const itemTotal = itemPrice * itemQuantity;
  const atMaxStock =
    !item.isPresale &&
    typeof item.stock === "number" &&
    itemQuantity >= item.stock;
  const hasPairSizes =
    Array.isArray(item.pairSizes) && item.pairSizes.length > 0;
  const pairsCount = hasPairSizes
    ? item.pairSizes!.length * itemQuantity
    : null;

  return (
    <ArtmanCard className="space-y-3 p-3.5 sm:p-4">
      <div className="flex items-start gap-3">
        <div className="w-20 shrink-0">
          <Link href={`/products/${item.productId}`} className="block">
            <ProductImage
              src={item.image}
              alt={item.name}
              aspectClass="aspect-square"
              className="rounded-[12px]"
            />
          </Link>
        </div>

        <div className="min-w-0 flex-1 space-y-1.5">
          <Link
            href={`/products/${item.productId}`}
            className="block text-sm leading-snug font-bold break-words text-[var(--artman-ink)] transition-colors hover:text-[var(--artman-forest)]"
          >
            {item.name}
          </Link>

          {item.brand && (
            <p className="text-xs text-[var(--artman-ink-muted)]">
              برند: {item.brand}
            </p>
          )}

          {(item.color || item.size || item.isPresale) && (
            <div className="flex flex-wrap gap-1.5 text-xs">
              {item.color && (
                <ArtmanBadge tone="sand" label={`رنگ: ${item.color}`} className="px-2 py-0.5 text-[11px]" />
              )}
              {item.size && (
                <span className="rounded-full border border-[var(--artman-sand-strong)]/70 bg-[var(--artman-sand-soft)] px-2 py-0.5 text-[11px] break-words text-[var(--artman-ink-muted)]">
                  {item.size}
                </span>
              )}
              {item.isPresale && item.presaleLeadTime && (
                <ArtmanBadge
                  tone="forest"
                  label={`پیش‌فروش • ${item.presaleLeadTime}`}
                  className="px-2 py-0.5 text-[11px]"
                />
              )}
            </div>
          )}

          <p className="artman-tabular text-xs text-[var(--artman-ink-muted)]">
            هر کارتن: {formatToman(itemPrice)}
          </p>
        </div>
      </div>

      {hasPairSizes && (
        <SizeMixTable
          pairSizes={item.pairSizes!}
          capacity={item.pairSizes!.length}
          compact
        />
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--artman-sand)] pt-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 rounded-[12px] border border-[var(--artman-sand-strong)] bg-[var(--artman-sand-soft)] p-0.5">
            <button
              type="button"
              disabled={loading || itemQuantity <= 1}
              onClick={() =>
                onUpdateQuantity(item.id, Math.max(1, itemQuantity - 1))
              }
              aria-label="کاهش تعداد"
              className="flex h-[44px] w-[44px] cursor-pointer items-center justify-center rounded-[10px] bg-[var(--artman-ivory-elevated)] text-[var(--artman-ink)] transition-colors hover:bg-[var(--artman-sand)] disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Minus className="h-4 w-4" aria-hidden="true" />
            </button>
            <span className="artman-tabular min-w-[32px] text-center text-sm font-bold text-[var(--artman-ink)]">
              {formatFaNumber(itemQuantity)}
            </span>
            <button
              type="button"
              disabled={loading || atMaxStock}
              onClick={() => onUpdateQuantity(item.id, itemQuantity + 1)}
              aria-label="افزایش تعداد"
              className="flex h-[44px] w-[44px] cursor-pointer items-center justify-center rounded-[10px] bg-[var(--artman-ivory-elevated)] text-[var(--artman-ink)] transition-colors hover:bg-[var(--artman-sand)] disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={() => onRemove(item.id)}
            aria-label={`حذف ${item.name} از سبد خرید`}
            className="inline-flex min-h-[44px] cursor-pointer items-center gap-1 rounded-[12px] px-2.5 text-xs font-medium text-[var(--artman-status-danger-fg)] transition-colors hover:bg-[var(--artman-status-danger-bg)] disabled:opacity-50"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            حذف
          </button>
        </div>

        <div className="artman-tabular text-left">
          <p className="text-sm font-bold text-[var(--artman-forest)] sm:text-base">
            {formatToman(itemTotal)}
          </p>
          <p className="text-xs text-[var(--artman-ink-muted)]">
            {formatFaNumber(itemQuantity)} کارتن
            {pairsCount !== null ? ` (${formatFaNumber(pairsCount)} جفت)` : ""}
          </p>
          {typeof item.stock === "number" && !item.isPresale && (
            <p className="text-[11px] text-[var(--artman-ink-muted)]">
              موجودی: {formatFaNumber(item.stock)} کارتن
            </p>
          )}
        </div>
      </div>
    </ArtmanCard>
  );
};

const CartPageContent = () => {
  const {
    cartItems,
    removeItem,
    updateItemQuantity,
    clearCart,
    refreshCart,
    loading,
    isAuthenticated,
    telegramUser,
  } = useCart();

  const { showToast } = useToast();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [modalOpen, setModalOpen] = useState(false);
  const autoOpenedCheckoutRef = useRef(false);

  const shouldAutoOpenCheckout = searchParams.get("checkout") === "1";

  useEffect(() => {
    if (
      shouldAutoOpenCheckout &&
      !autoOpenedCheckoutRef.current &&
      isAuthenticated &&
      !loading &&
      cartItems.length > 0
    ) {
      autoOpenedCheckoutRef.current = true;
      setModalOpen(true);
    }
  }, [shouldAutoOpenCheckout, isAuthenticated, loading, cartItems.length]);

  const handleRemove = (itemId: number) => {
    showToast({
      type: "warning",
      message: "آیا از حذف این محصول مطمئن هستید؟",
      action: async () => {
        await removeItem(itemId);
      },
      actionLabel: "حذف",
      cancelLabel: "لغو",
    });
  };

  const handleClearCart = () => {
    showToast({
      type: "warning",
      message: "آیا از خالی کردن سبد خرید مطمئن هستید؟",
      action: async () => {
        await clearCart();
      },
      actionLabel: "پاک کردن",
      cancelLabel: "لغو",
    });
  };

  const handleUpdateQuantity = async (itemId: number, qty: number) => {
    if (qty <= 0) return handleRemove(itemId);
    await updateItemQuantity(itemId, qty);
  };

  const handleConfirmOrder = async (data: {
    name: string;
    phone: string;
    address?: string;
    orderId: number;
    trackingCode: string;
  }) => {
    setModalOpen(false);
    await refreshCart();
    showToast({
      type: "success",
      message: data.trackingCode
        ? `سفارش شما با کد پیگیری ${data.trackingCode} ثبت شد`
        : "سفارش شما با موفقیت ثبت شد",
    });
  };

  const handleOpenCheckout = () => {
    if (!isAuthenticated) {
      showToast({
        type: "warning",
        message: "برای ثبت نهایی سفارش، لطفاً وارد حساب خود شوید",
        action: () => {
          router.push("/login?next=/cart?checkout=1");
        },
        actionLabel: "ورود به حساب",
        cancelLabel: "بعداً",
      });
      return;
    }
    setModalOpen(true);
  };

  if (loading && cartItems.length === 0) {
    return (
      <div
        dir="rtl"
        className="flex min-h-[70vh] items-center justify-center bg-[var(--artman-ivory)] px-4"
      >
        <div className="text-center">
          <div className="mx-auto mb-3 h-9 w-9 animate-spin rounded-full border-4 border-[var(--artman-forest)] border-t-transparent" />
          <p className="text-sm font-medium text-[var(--artman-ink-muted)]">
            در حال بارگذاری سبد خرید...
          </p>
        </div>
      </div>
    );
  }

  if (cartItems.length === 0) {
    return (
      <div
        dir="rtl"
        className="flex min-h-[70vh] items-center justify-center bg-[var(--artman-ivory)] px-4 py-10"
      >
        <ArtmanEmptyState
          className="w-full max-w-md"
          icon={<ShoppingBag className="h-6 w-6" aria-hidden="true" />}
          title="سبد خرید خالی است"
          description="هنوز کارتن کفشی به سبد خرید اضافه نکرده‌اید. می‌توانید از کاتالوگ عمده مدل دلخواه خود را انتخاب کنید."
          action={
            <Link
              href="/products"
              className="inline-flex min-h-[44px] items-center justify-center rounded-[14px] bg-[var(--artman-forest)] px-6 py-2.5 text-sm font-semibold text-[#FCFAF4] transition-colors hover:bg-[var(--artman-forest-hover)]"
            >
              مشاهده محصولات
            </Link>
          }
        />
      </div>
    );
  }

  const total = calculateTotal(cartItems);
  const summary = summarizeCartons(cartItems);

  return (
    <div
      dir="rtl"
      className="min-h-screen overflow-x-clip bg-[var(--artman-ivory)] px-3 py-5 pb-10 sm:px-6 sm:py-6"
    >
      <div className="mx-auto max-w-2xl space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 px-0.5">
          <h1 className="text-xl font-bold text-[var(--artman-ink)] sm:text-2xl">
            سبد خرید ({formatFaNumber(cartItems.length)})
          </h1>
          <button
            type="button"
            disabled={loading}
            onClick={handleClearCart}
            className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-[12px] px-3 text-xs font-medium text-[var(--artman-status-danger-fg)] transition-colors hover:bg-[var(--artman-status-danger-bg)] disabled:opacity-50 sm:text-sm"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            پاک کردن سبد خرید
          </button>
        </div>

        {!isAuthenticated && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-[16px] border border-[var(--artman-status-pending-border)] bg-[var(--artman-status-pending-bg)] p-3.5 text-[var(--artman-status-pending-fg)]">
            <p className="min-w-0 flex-1 text-xs leading-relaxed font-medium">
              سبد خرید شما به‌صورت موقت ذخیره شده است. برای ثبت نهایی سفارش،
              لطفاً وارد حساب خود شوید.
            </p>
            <Link
              href="/login?next=/cart?checkout=1"
              className="inline-flex min-h-[40px] shrink-0 items-center justify-center rounded-[12px] bg-[var(--artman-forest)] px-4 py-2 text-xs font-semibold text-[#FCFAF4] transition-colors hover:bg-[var(--artman-forest-hover)]"
            >
              ورود / ثبت‌نام
            </Link>
          </div>
        )}

        <div className="space-y-3">
          {cartItems.map((item) => (
            <CartItemCard
              key={item.id}
              item={item}
              loading={loading}
              onUpdateQuantity={handleUpdateQuantity}
              onRemove={handleRemove}
            />
          ))}
        </div>

        {/* Summary Card */}
        <ArtmanCard tone="forest" className="space-y-4">
          <div className="artman-tabular space-y-2.5 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[var(--artman-ink-muted)]">
              <span>جمع کارتن و جفت</span>
              <span className="font-bold text-[var(--artman-ink)]">
                {summary.summaryLabel}
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--artman-forest-border)] pt-3">
              <span className="text-base font-bold text-[var(--artman-ink)]">
                مبلغ قابل پرداخت
              </span>
              <div className="text-left">
                <span className="block text-lg font-bold text-[var(--artman-forest)] sm:text-xl">
                  {formatToman(total)}
                </span>
                <span className="block text-xs font-medium text-[var(--artman-ink-muted)]">
                  {formatMillionsLabel(total)}
                </span>
              </div>
            </div>
          </div>

          <p className="rounded-[12px] border border-[var(--artman-forest-border)] bg-[var(--artman-ivory-elevated)] px-3 py-2 text-xs font-medium text-[var(--artman-ink-muted)]">
            پرداخت خارج از اپ انجام می‌شود.
          </p>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <Link
              href="/products"
              className="inline-flex min-h-[48px] items-center justify-center rounded-[14px] border border-[var(--artman-sand-strong)] bg-[var(--artman-ivory-elevated)] px-4 py-2.5 text-sm font-semibold text-[var(--artman-ink)] transition-colors hover:bg-[var(--artman-sand-soft)]"
            >
              خرید بیشتر
            </Link>
            <ArtmanButton
              size="lg"
              fullWidth
              disabled={loading}
              onClick={handleOpenCheckout}
            >
              تکمیل سفارش
            </ArtmanButton>
          </div>
        </ArtmanCard>
      </div>

      <CheckoutModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        onConfirm={handleConfirmOrder}
        cartItems={cartItems}
        totalPrice={total}
        telegramUser={telegramUser}
      />
    </div>
  );
};

const CartPage = () => (
  <Suspense
    fallback={
      <div
        dir="rtl"
        className="flex min-h-[70vh] items-center justify-center bg-[var(--artman-ivory)] px-4"
      >
        <div className="text-center">
          <div className="mx-auto mb-3 h-9 w-9 animate-spin rounded-full border-4 border-[var(--artman-forest)] border-t-transparent" />
          <p className="text-sm font-medium text-[var(--artman-ink-muted)]">
            در حال بارگذاری سبد خرید...
          </p>
        </div>
      </div>
    }
  >
    <CartPageContent />
  </Suspense>
);

export default CartPage;
