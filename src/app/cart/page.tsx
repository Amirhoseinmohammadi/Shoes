"use client";

import { useState } from "react";
import { useCart, CartItem } from "@/contexts/CartContext";
import { useToast } from "@/contexts/ToastContext";
import Image from "next/image";
import Link from "next/link";
import CheckoutModal from "@/components/CheckoutModal";

/* ================= HELPERS ================= */

const formatQuantity = (quantity: number) => `${quantity} جفت`;

const calculateTotal = (items: CartItem[]) =>
  items.reduce((total, item) => {
    const price = Number(item.price) || 0;
    const quantity = Number(item.quantity) || 0;
    return total + price * quantity;
  }, 0);

/* ================= ITEM CARD ================= */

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
  const quantityIncrement = 1;
  const itemPrice = Number(item.price) || 0;
  const itemQuantity = Number(item.quantity) || 0;
  const itemTotal = itemPrice * itemQuantity;
  const atMaxStock =
    typeof item.stock === "number" && itemQuantity >= item.stock;

  return (
    <div className="rounded-2xl bg-white p-4 shadow-sm dark:bg-gray-800">
      <div className="mb-4 flex gap-4">
        <Image
          src={item.image || "/images/default-shoe.png"}
          alt={item.name}
          width={80}
          height={80}
          className="h-20 w-20 rounded-xl object-cover"
        />

        <div className="min-w-0 flex-1">
          <Link
            href={`/products/${item.productId}`}
            className="block truncate text-sm font-bold hover:text-cyan-600 dark:hover:text-cyan-400"
          >
            {item.name}
          </Link>
          {item.brand && (
            <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
              برند: {item.brand}
            </p>
          )}
          {(item.color || item.size) && (
            <div className="mt-1.5 flex flex-wrap gap-1.5 text-xs">
              {item.color && (
                <span className="rounded-md bg-gray-100 px-2 py-0.5 text-gray-700 dark:bg-gray-700 dark:text-gray-200">
                  رنگ: {item.color}
                </span>
              )}
              {item.size && (
                <span className="rounded-md bg-gray-100 px-2 py-0.5 text-gray-700 dark:bg-gray-700 dark:text-gray-200">
                  سایز: {item.size}
                </span>
              )}
            </div>
          )}
          <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
            قیمت واحد: {itemPrice.toLocaleString()} تومان
          </p>
        </div>

        <div className="text-left">
          <p className="font-bold">{itemTotal.toLocaleString()} تومان</p>
          <p className="text-xs text-gray-500 dark:text-gray-400">
            {formatQuantity(itemQuantity)}
          </p>
        </div>
      </div>

      <div className="flex items-center justify-between border-t border-gray-100 pt-3 dark:border-gray-700">
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={loading || itemQuantity <= 1}
            onClick={() =>
              onUpdateQuantity(
                item.id,
                Math.max(1, itemQuantity - quantityIncrement),
              )
            }
            aria-label="کاهش تعداد"
            className="h-8 w-8 rounded-lg bg-gray-100 font-bold transition hover:bg-gray-200 disabled:opacity-40 dark:bg-gray-700 dark:hover:bg-gray-600"
          >
            −
          </button>
          <span className="min-w-[2rem] text-center font-bold">
            {itemQuantity}
          </span>
          <button
            type="button"
            disabled={loading || atMaxStock}
            onClick={() =>
              onUpdateQuantity(item.id, itemQuantity + quantityIncrement)
            }
            aria-label="افزایش تعداد"
            className="h-8 w-8 rounded-lg bg-gray-100 font-bold transition hover:bg-gray-200 disabled:opacity-40 dark:bg-gray-700 dark:hover:bg-gray-600"
          >
            +
          </button>
          {typeof item.stock === "number" && (
            <span className="mr-1 text-xs text-gray-400">
              (موجودی: {item.stock})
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

/* ================= PAGE ================= */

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
      <div className="flex min-h-screen items-center justify-center bg-gray-50 dark:bg-gray-900">
        <div className="text-center">
          <div className="mx-auto mb-3 h-8 w-8 animate-spin rounded-full border-4 border-cyan-500 border-t-transparent" />
          <p className="text-sm text-gray-600 dark:text-gray-400">
            در حال بارگذاری سبد خرید...
          </p>
        </div>
      </div>
    );
  }

  if (cartItems.length === 0) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-50 dark:bg-gray-900">
        <div className="text-center">
          <h1 className="mb-4 text-2xl font-bold">سبد خرید خالی است</h1>
          <Link
            href="/products"
            className="inline-block rounded-full bg-cyan-500 px-6 py-3 font-medium text-white transition hover:bg-cyan-600"
          >
            مشاهده محصولات
          </Link>
        </div>
      </div>
    );
  }

  const total = calculateTotal(cartItems);

  return (
    <div className="min-h-screen bg-gray-200 dark:bg-gray-900">
      <div className="mx-auto max-w-2xl space-y-3 px-4 py-4 pb-8">
        <div className="flex items-center justify-between px-1">
          <h1 className="text-lg font-bold">سبد خرید ({cartItems.length})</h1>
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

        <div className="rounded-2xl bg-white p-6 dark:bg-gray-800">
          <div className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span>تعداد کل اقلام</span>
              <span>
                {cartItems.reduce((sum, i) => sum + i.quantity, 0)} جفت
              </span>
            </div>
            <div className="flex justify-between border-t border-gray-100 pt-2 text-lg font-bold dark:border-gray-700">
              <span>مبلغ قابل پرداخت</span>
              <span className="text-cyan-600 dark:text-cyan-400">
                {total.toLocaleString()} تومان
              </span>
            </div>
          </div>

          <div className="mt-4 flex gap-3">
            <Link
              href="/products"
              className="flex-1 rounded-full border border-gray-300 py-3 text-center font-medium transition hover:bg-gray-50 dark:border-gray-600 dark:hover:bg-gray-700"
            >
              خرید بیشتر
            </Link>
            <button
              type="button"
              disabled={loading}
              onClick={handleOpenCheckout}
              className="flex-1 rounded-full bg-cyan-500 py-3 font-bold text-white transition hover:bg-cyan-600 disabled:opacity-50"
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
