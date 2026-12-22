"use client";

import { useState } from "react";
import { useCart, CartItem } from "@/contexts/CartContext";
import { useToast } from "@/contexts/ToastContext";
import Image from "next/image";
import Link from "next/link";
import CheckoutModal, { summarizeCartons } from "@/components/CheckoutModal";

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
  const pairsCount = item.pairSizes?.length
    ? item.pairSizes.length * itemQuantity
    : null;

  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm dark:border-[#34363a] dark:bg-[#1c1e21]">
      <div className="mb-4 flex gap-3 sm:gap-4">
        <Image
          src={item.image || "/images/default-shoe.png"}
          alt={item.name}
          width={80}
          height={80}
          className="h-20 w-20 shrink-0 rounded-xl object-cover"
        />

        <div className="min-w-0 flex-1">
          <Link
            href={`/products/${item.productId}`}
            className="block truncate text-sm font-bold text-gray-900 hover:text-lime-600 dark:text-white dark:hover:text-[#c4fa62]"
          >
            {item.name}
          </Link>
          {item.brand && (
            <p className="mt-1 text-xs text-gray-500 dark:text-[#afb1b8]">
              برند: {item.brand}
            </p>
          )}
          {(item.color || item.size) && (
            <div className="mt-1.5 flex flex-wrap gap-1.5 text-xs">
              {item.color && (
                <span className="rounded-md bg-gray-100 px-2 py-0.5 text-gray-700 dark:bg-[#141518] dark:text-[#fafafa]">
                  رنگ: {item.color}
                </span>
              )}
              {item.size && (
                <span className="rounded-md bg-gray-100 px-2 py-0.5 break-words text-gray-700 dark:bg-[#141518] dark:text-[#afb1b8]">
                  {item.size}
                </span>
              )}
              {item.isPresale && item.presaleLeadTime && (
                <span className="rounded-md bg-lime-100 px-2 py-0.5 text-lime-900 dark:bg-lime-300/15 dark:text-[#c4fa62]">
                  پیش‌فروش • {item.presaleLeadTime}
                </span>
              )}
            </div>
          )}
          <p className="mt-1 text-xs text-gray-500 dark:text-[#afb1b8]">
            قیمت هر کارتن: {itemPrice.toLocaleString("fa-IR")} تومان
          </p>
        </div>

        <div className="shrink-0 text-left">
          <p className="font-bold text-gray-900 dark:text-[#c4fa62]">
            {itemTotal.toLocaleString("fa-IR")} تومان
          </p>
          <p className="text-xs text-gray-500 dark:text-[#afb1b8]">
            {itemQuantity.toLocaleString("fa-IR")} کارتن
            {pairsCount !== null
              ? ` (${pairsCount.toLocaleString("fa-IR")} جفت)`
              : ""}
          </p>
        </div>
      </div>

      <div className="flex items-center justify-between border-t border-gray-100 pt-3 dark:border-[#34363a]">
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={loading || itemQuantity <= 1}
            onClick={() =>
              onUpdateQuantity(item.id, Math.max(1, itemQuantity - 1))
            }
            aria-label="کاهش تعداد"
            className="h-8 w-8 rounded-lg bg-gray-100 font-bold transition hover:bg-gray-200 disabled:opacity-40 dark:bg-[#141518] dark:text-white dark:hover:bg-gray-700"
          >
            −
          </button>
          <span className="min-w-[2rem] text-center font-bold dark:text-white">
            {itemQuantity.toLocaleString("fa-IR")}
          </span>
          <button
            type="button"
            disabled={loading || atMaxStock}
            onClick={() => onUpdateQuantity(item.id, itemQuantity + 1)}
            aria-label="افزایش تعداد"
            className="h-8 w-8 rounded-lg bg-gray-100 font-bold transition hover:bg-gray-200 disabled:opacity-40 dark:bg-[#141518] dark:text-white dark:hover:bg-gray-700"
          >
            +
          </button>
          {typeof item.stock === "number" && !item.isPresale && (
            <span className="mr-1 text-xs text-gray-400">
              (موجودی: {item.stock.toLocaleString("fa-IR")})
            </span>
          )}
        </div>

        <button
          type="button"
          disabled={loading}
          onClick={() => onRemove(item.id)}
          className="text-sm font-medium text-red-500 transition hover:text-red-600 disabled:opacity-50"
        >
          حذف
        </button>
      </div>
    </div>
  );
};

const CartPage = () => {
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
  const [modalOpen, setModalOpen] = useState(false);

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
        type: "error",
        message: "برای ثبت نهایی سفارش، لطفاً از طریق تلگرام وارد شوید",
      });
      return;
    }
    setModalOpen(true);
  };

  if (loading && cartItems.length === 0) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-50 dark:bg-[#101113]">
        <div className="text-center">
          <div className="mx-auto mb-3 h-8 w-8 animate-spin rounded-full border-4 border-lime-400 border-t-transparent" />
          <p className="text-sm text-gray-600 dark:text-[#afb1b8]">
            در حال بارگذاری سبد خرید...
          </p>
        </div>
      </div>
    );
  }

  if (cartItems.length === 0) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-50 dark:bg-[#101113]">
        <div className="text-center">
          <h1 className="mb-4 text-2xl font-bold dark:text-white">
            سبد خرید خالی است
          </h1>
          <Link
            href="/products"
            style={{ backgroundColor: "var(--brand-accent, #c4fa62)" }}
            className="inline-block rounded-full px-6 py-3 font-bold text-[#111111] transition hover:brightness-95"
          >
            مشاهده محصولات
          </Link>
        </div>
      </div>
    );
  }

  const total = calculateTotal(cartItems);
  const summary = summarizeCartons(cartItems);

  return (
    <div dir="rtl" className="min-h-screen bg-gray-100 dark:bg-[#101113]">
      <div className="mx-auto max-w-2xl space-y-3 px-4 py-4 pb-8">
        <div className="flex items-center justify-between px-1">
          <h1 className="text-lg font-bold dark:text-white">
            سبد خرید ({cartItems.length.toLocaleString("fa-IR")})
          </h1>
          <button
            type="button"
            disabled={loading}
            onClick={handleClearCart}
            className="text-sm font-medium text-red-500 transition hover:text-red-600 disabled:opacity-50"
          >
            پاک کردن سبد خرید
          </button>
        </div>

        {!isAuthenticated && (
          <div className="rounded-2xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-800 dark:border-amber-700 dark:bg-amber-900/30 dark:text-amber-300">
            سبد خرید شما به‌صورت موقت ذخیره شده است. برای ثبت نهایی سفارش، لطفاً برنامه را از طریق تلگرام باز کنید.
          </div>
        )}

        {cartItems.map((item) => (
          <CartItemCard
            key={item.id}
            item={item}
            loading={loading}
            onUpdateQuantity={handleUpdateQuantity}
            onRemove={handleRemove}
          />
        ))}

        <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-[#34363a] dark:bg-[#1c1e21]">
          <div className="space-y-2 text-sm">
            <div className="flex justify-between text-gray-600 dark:text-[#afb1b8]">
              <span>جمع کارتن و جفت</span>
              <span className="font-semibold text-gray-900 dark:text-white">
                {summary.summaryLabel}
              </span>
            </div>
            <div className="flex justify-between border-t border-gray-100 pt-2 text-lg font-bold dark:border-[#34363a]">
              <span className="dark:text-white">مبلغ قابل پرداخت</span>
              <span className="text-gray-900 dark:text-[#c4fa62]">
                {total.toLocaleString("fa-IR")} تومان
              </span>
            </div>
          </div>

          <div className="mt-4 flex gap-3">
            <Link
              href="/products"
              className="flex-1 rounded-full border border-gray-300 py-3 text-center font-medium transition hover:bg-gray-50 dark:border-[#34363a] dark:text-white dark:hover:bg-[#141518]"
            >
              خرید بیشتر
            </Link>
            <button
              type="button"
              disabled={loading}
              onClick={handleOpenCheckout}
              style={{ backgroundColor: "var(--brand-accent, #c4fa62)" }}
              className="flex-1 rounded-full py-3 font-bold text-[#111111] transition hover:brightness-95 disabled:opacity-50"
            >
              تکمیل سفارش
            </button>
          </div>
        </div>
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

export default CartPage;
