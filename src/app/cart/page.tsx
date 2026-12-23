"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Minus, Plus, ShoppingBag, Trash2 } from "lucide-react";
import { useCart, CartItem } from "@/contexts/CartContext";
import { useToast } from "@/contexts/ToastContext";
import CheckoutModal, {
  getPairsPerCarton,
  summarizeCartons,
} from "@/components/CheckoutModal";
import {
  normalizeCheckoutTerms,
  type PublicCheckoutTerm,
  type PublicCheckoutTerms,
} from "@/lib/settlement-terms";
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
  const pairsPerCarton = getPairsPerCarton(item);
  const pairsCount =
    pairsPerCarton !== null ? pairsPerCarton * itemQuantity : null;

  return (
    <ArtmanCard
      tone="soft"
      className="min-w-0 space-y-3 border border-[#E4E3DE] bg-[#FFFFFF] p-3.5 shadow-[0_2px_10px_rgba(17,15,19,0.05)] sm:p-4"
    >
      <div className="flex min-w-0 items-start gap-3">
        <div className="w-20 shrink-0">
          <Link href={`/products/${item.productId}`} className="block">
            <ProductImage
              src={item.image}
              alt={item.name}
              aspectClass="aspect-square"
              className="rounded-[12px] border border-[#E4E3DE] bg-[#F6F6F5]"
            />
          </Link>
        </div>

        <div className="min-w-0 flex-1 space-y-1.5">
          <Link
            href={`/products/${item.productId}`}
            className="block text-sm leading-snug font-bold break-words text-[#110F13] transition-colors hover:text-[#725E00]"
          >
            {item.name}
          </Link>

          {item.brand && (
            <p className="text-xs text-[#4B494E]">برند: {item.brand}</p>
          )}

          {(item.color || pairsPerCarton !== null || item.size || item.isPresale) && (
            <div className="flex flex-wrap gap-1.5 text-xs">
              {item.color && (
                <span className="inline-flex items-center rounded-full border border-[#E4E3DE] bg-[#F6F6F5] px-2.5 py-0.5 text-[11px] font-medium text-[#110F13]">
                  رنگ: {item.color}
                </span>
              )}
              {pairsPerCarton !== null && (
                <ArtmanBadge
                  tone="gold"
                  label={`کارتن ${formatFaNumber(pairsPerCarton)} جفتی`}
                  className="px-2.5 py-0.5 text-[11px] font-bold"
                />
              )}
              {item.size && (
                <span className="rounded-full border border-[#E4E3DE] bg-[#F6F6F5] px-2 py-0.5 text-[11px] break-words text-[#4B494E]">
                  {item.size}
                </span>
              )}
              {item.isPresale && item.presaleLeadTime && (
                <ArtmanBadge
                  tone="dark"
                  label={`پیش‌فروش • ${item.presaleLeadTime}`}
                  className="px-2 py-0.5 text-[11px]"
                />
              )}
            </div>
          )}

          <p className="artman-tabular text-xs font-medium text-[#4B494E]">
            قیمت هر کارتن:{" "}
            <span className="font-bold text-[#110F13]">
              {formatToman(itemPrice)}
            </span>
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

      <div className="artman-tabular grid grid-cols-2 gap-2 rounded-[12px] border border-[#E4E3DE] bg-[#F6F6F5] p-2.5 text-xs sm:grid-cols-3">
        <div className="min-w-0">
          <span className="block text-[11px] text-[#4B494E]">تعداد کارتن</span>
          <span className="mt-0.5 block font-bold text-[#110F13]">
            {formatFaNumber(itemQuantity)} کارتن
          </span>
        </div>
        <div className="min-w-0">
          <span className="block text-[11px] text-[#4B494E]">مجموع جفت</span>
          <span className="mt-0.5 block font-bold text-[#110F13]">
            {pairsCount !== null ? `${formatFaNumber(pairsCount)} جفت` : "نامشخص"}
          </span>
        </div>
        <div className="col-span-2 min-w-0 border-t border-[#E4E3DE] pt-2 sm:col-span-1 sm:border-t-0 sm:pt-0 sm:text-left">
          <span className="block text-[11px] text-[#4B494E]">مبلغ این ردیف</span>
          <span className="mt-0.5 block text-sm font-bold text-[#110F13]">
            {formatToman(itemTotal)}
          </span>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E4E3DE] pt-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 rounded-[12px] border border-[#E4E3DE] bg-[#F6F6F5] p-0.5">
            <button
              type="button"
              disabled={loading || itemQuantity <= 1}
              onClick={() =>
                onUpdateQuantity(item.id, Math.max(1, itemQuantity - 1))
              }
              aria-label="کاهش تعداد"
              className="flex h-[44px] w-[44px] cursor-pointer items-center justify-center rounded-[10px] border border-[#E4E3DE] bg-[#FFFFFF] text-[#110F13] transition-colors hover:bg-[#FBF7DF] disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Minus className="h-4 w-4" aria-hidden="true" />
            </button>
            <span className="artman-tabular min-w-[32px] text-center text-sm font-bold text-[#110F13]">
              {formatFaNumber(itemQuantity)}
            </span>
            <button
              type="button"
              disabled={loading || atMaxStock}
              onClick={() => onUpdateQuantity(item.id, itemQuantity + 1)}
              aria-label="افزایش تعداد"
              className="flex h-[44px] w-[44px] cursor-pointer items-center justify-center rounded-[10px] border border-[#E4E3DE] bg-[#FFFFFF] text-[#110F13] transition-colors hover:bg-[#FBF7DF] disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          {typeof item.stock === "number" && !item.isPresale && (
            <p className="artman-tabular text-[11px] font-medium text-[#4B494E]">
              موجودی: {formatFaNumber(item.stock)} کارتن
            </p>
          )}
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
  const [checkoutTerms, setCheckoutTerms] =
    useState<PublicCheckoutTerms | null>(null);
  const [termsLoading, setTermsLoading] = useState(false);
  const autoOpenedCheckoutRef = useRef(false);

  const shouldAutoOpenCheckout = searchParams.get("checkout") === "1";

  useEffect(() => {
    let cancelled = false;
    setTermsLoading(true);
    fetch("/api/settings", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (cancelled) return;
        const incoming =
          data?.settings?.checkoutTerms ?? data?.data?.settings?.checkoutTerms;
        const normalized = normalizeCheckoutTerms(
          incoming
            ? {
                cashTermsEnabled: incoming.cash?.enabled,
                cashTermsLabel: incoming.cash?.label,
                cashTermsDescription: incoming.cash?.description,
                checkTermsEnabled: incoming.check?.enabled,
                checkTermsLabel: incoming.check?.label,
                checkTermsDescription: incoming.check?.description,
              }
            : null,
        );
        setCheckoutTerms(normalized);
      })
      .catch(() => {
        if (!cancelled) {
          setCheckoutTerms(normalizeCheckoutTerms(null));
        }
      })
      .finally(() => {
        if (!cancelled) setTermsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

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
        className="flex min-h-[70vh] items-center justify-center bg-[#FFFFFF] px-4"
      >
        <div className="text-center">
          <div className="mx-auto mb-3 h-9 w-9 animate-spin rounded-full border-4 border-[#C9AF0F] border-t-transparent" />
          <p className="text-sm font-medium text-[#4B494E]">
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
        className="flex min-h-[70vh] items-center justify-center bg-[#FFFFFF] px-4 py-10"
      >
        <ArtmanEmptyState
          className="w-full max-w-md border-[#E4E3DE] bg-[#F6F6F5]"
          icon={<ShoppingBag className="h-6 w-6 text-[#110F13]" aria-hidden="true" />}
          title="سبد خرید خالی است"
          description="هنوز کارتن کفشی به سبد خرید اضافه نکرده‌اید. می‌توانید از کاتالوگ عمده مدل دلخواه خود را انتخاب کنید."
          action={
            <Link
              href="/products"
              className="inline-flex min-h-[44px] items-center justify-center rounded-[14px] px-6 py-2.5 text-sm font-bold transition-opacity hover:opacity-90"
              style={{ backgroundColor: "#C9AF0F", color: "#110F13" }}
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
  const enabledTerms: PublicCheckoutTerm[] = checkoutTerms
    ? [checkoutTerms.cash, checkoutTerms.check].filter((t) => t.enabled)
    : [];

  return (
    <div
      dir="rtl"
      className="min-h-screen overflow-x-clip bg-[#F6F6F5] px-3 py-5 pb-10 sm:px-6 sm:py-6"
    >
      <div className="mx-auto max-w-2xl min-w-0 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 px-0.5">
          <h1 className="text-xl font-bold text-[#110F13] sm:text-2xl">
            سبد خرید ({formatFaNumber(cartItems.length)})
          </h1>
          <button
            type="button"
            disabled={loading}
            onClick={handleClearCart}
            className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-[12px] px-3 text-xs font-medium text-[var(--artman-status-danger-fg)] transition-colors hover:bg-[var(--artman-status-danger-bg)] disabled:opacity-50 sm:text-sm"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            پاک کردن سبد خرید
          </button>
        </div>

        {!isAuthenticated && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-[16px] border border-[#E3D47E] bg-[#FBF7DF] p-3.5 text-[#725E00]">
            <p className="min-w-0 flex-1 text-xs leading-relaxed font-medium text-[#110F13]">
              سبد خرید شما به‌صورت موقت ذخیره شده است. برای ثبت نهایی سفارش،
              لطفاً وارد حساب خود شوید.
            </p>
            <Link
              href="/login?next=/cart?checkout=1"
              className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-[12px] px-4 py-2 text-xs font-semibold transition-opacity hover:opacity-90"
              style={{ backgroundColor: "#110F13", color: "#FFFFFF" }}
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
        <ArtmanCard
          tone="soft"
          className="min-w-0 space-y-4 overflow-hidden border border-[#E4E3DE] bg-[#FFFFFF] p-4 shadow-[0_10px_26px_rgba(17,15,19,0.08)] sm:p-5"
        >
          <div className="artman-gold-bar -mx-4 -mt-4 mb-2 w-auto sm:-mx-5 sm:-mt-5" aria-hidden="true" />

          <h2 className="text-base font-bold text-[#110F13]">خلاصه سفارش</h2>

          <div className="artman-tabular space-y-2.5 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[#4B494E]">
              <span>تعداد کارتن</span>
              <span className="font-bold text-[#110F13]">
                {formatFaNumber(summary.totalCartons)} کارتن
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-[#4B494E]">
              <span>مجموع جفت</span>
              <span className="font-bold text-[#110F13]">
                {summary.totalPairs !== null
                  ? `${formatFaNumber(summary.totalPairs)} جفت`
                  : "نامشخص"}
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E4E3DE] pt-3">
              <span className="text-base font-bold text-[#110F13]">
                مبلغ کل سفارش
              </span>
              <div className="text-left">
                <span className="block text-lg font-bold text-[#110F13] sm:text-xl">
                  {formatToman(total)}
                </span>
                <span className="block text-xs font-semibold text-[#725E00]">
                  {formatMillionsLabel(total)}
                </span>
              </div>
            </div>
          </div>

          <section
            aria-label="شرایط نقدی و چکی سفارش"
            className="min-w-0 space-y-2 rounded-[14px] border border-[#E3D47E] bg-[#FBF7DF]/60 p-3.5"
          >
            <h3 className="text-xs font-bold text-[#725E00]">
              شرایط تسویه (نقدی و چکی)
            </h3>

            {termsLoading ? (
              <p className="text-xs text-[#4B494E]">
                در حال دریافت شرایط تسویه...
              </p>
            ) : enabledTerms.length === 0 ? (
              <p className="text-xs font-medium text-[var(--artman-status-danger-fg)]">
                در حال حاضر هیچ روش تسویه‌ای فعال نیست. لطفاً با پشتیبانی
                فروشگاه تماس بگیرید.
              </p>
            ) : (
              <ul className="space-y-2">
                {enabledTerms.map((term) => (
                  <li
                    key={term.method}
                    className="rounded-[12px] border border-[#E4E3DE] bg-[#FFFFFF] p-2.5 text-xs leading-relaxed break-words"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className="inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-bold"
                        style={
                          term.method === "CASH"
                            ? { backgroundColor: "#110F13", color: "#FFFFFF" }
                            : { backgroundColor: "#C9AF0F", color: "#110F13" }
                        }
                      >
                        {term.label}
                      </span>
                    </div>
                    <p className="mt-1.5 text-[#4B494E]">{term.description}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <p className="rounded-[12px] border border-[#E4E3DE] bg-[#F6F6F5] px-3 py-2.5 text-xs leading-relaxed font-semibold break-words text-[#110F13]">
            تسویه و هماهنگی چک خارج از سایت انجام می‌شود.
          </p>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <Link
              href="/products"
              className="inline-flex min-h-[48px] items-center justify-center rounded-[14px] border border-[#E4E3DE] bg-[#FFFFFF] px-4 py-2.5 text-sm font-semibold text-[#110F13] transition-colors hover:bg-[#F6F6F5]"
            >
              خرید بیشتر
            </Link>
            <ArtmanButton
              variant="primary"
              size="lg"
              fullWidth
              disabled={loading}
              onClick={handleOpenCheckout}
              style={
                !loading
                  ? { backgroundColor: "#C9AF0F", color: "#110F13" }
                  : undefined
              }
            >
              ثبت سفارش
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
        className="flex min-h-[70vh] items-center justify-center bg-[#FFFFFF] px-4"
      >
        <div className="text-center">
          <div className="mx-auto mb-3 h-9 w-9 animate-spin rounded-full border-4 border-[#C9AF0F] border-t-transparent" />
          <p className="text-sm font-medium text-[#4B494E]">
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
