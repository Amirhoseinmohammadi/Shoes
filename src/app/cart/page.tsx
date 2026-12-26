"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  Check,
  FileText,
  Minus,
  Package,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Tag,
  Trash2,
  Wallet,
} from "lucide-react";
import { useCart, CartItem } from "@/contexts/CartContext";
import { useToast } from "@/contexts/ToastContext";
import type { LoyaltyCouponItem } from "@/types/order";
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
  ArtmanEmptyState,
  ProductImage,
  SizeMixTable,
  formatFaNumber,
  formatMillionsLabel,
  formatToman,
} from "@/components/artman/ui";
import { ARTMAN_EASE } from "@/components/artman/ArtmanMotion";
import { AnimatedNumber } from "@/components/artman/ArtmanFeedbackAnimations";

const calculateTotal = (items: CartItem[]) =>
  items.reduce((total, item) => {
    const price = Number(item.price) || 0;
    const quantity = Number(item.quantity) || 0;
    return total + price * quantity;
  }, 0);

function computeCouponDiscount(
  coupon: LoyaltyCouponItem | undefined,
  subtotal: number,
): number {
  if (!coupon) return 0;
  if (coupon.rewardType === "FIXED_COUPON") {
    const amount = Math.max(0, Math.floor(Number(coupon.discountAmount) || 0));
    return Math.min(subtotal, amount);
  }
  const percent = Math.max(0, Number(coupon.percent) || 0);
  return Math.min(subtotal, Math.floor((subtotal * percent) / 100));
}

function formatCouponOptionLabel(coupon: LoyaltyCouponItem): string {
  const valueLabel =
    coupon.rewardType === "FIXED_COUPON"
      ? `${formatToman(Math.max(0, Math.floor(Number(coupon.discountAmount) || 0)))} تخفیف`
      : `${formatFaNumber(Number(coupon.percent) || 0)}٪ تخفیف`;
  const title = coupon.label?.trim();
  return title
    ? `${coupon.code} — ${valueLabel} (${title})`
    : `${coupon.code} — ${valueLabel}`;
}

const CartItemCard = ({
  item,
  loading,
  onUpdateQuantity,
  onRemove,
  prefersReduced,
}: {
  item: CartItem;
  loading: boolean;
  onUpdateQuantity: (id: number, qty: number) => void;
  onRemove: (id: number) => void;
  prefersReduced: boolean;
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
    <motion.article
      layout={!prefersReduced}
      initial={prefersReduced ? false : { opacity: 0, y: 12, scale: 0.985 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={
        prefersReduced
          ? { opacity: 0 }
          : { opacity: 0, x: 28, scale: 0.97, transition: { duration: 0.22 } }
      }
      transition={
        prefersReduced ? { duration: 0 } : { duration: 0.28, ease: ARTMAN_EASE }
      }
      className="min-w-0 space-y-4 rounded-[24px] border border-[var(--artman-border)] bg-[var(--artman-card)] p-4 shadow-[var(--artman-shadow-soft)] sm:rounded-[28px] sm:p-6"
    >
      <div className="flex min-w-0 items-start gap-4">
        <div className="w-24 shrink-0 sm:w-28">
          <Link
            href={`/products/${item.productId}`}
            className="block rounded-[18px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--artman-focus-ring,var(--artman-gold))]"
          >
            <ProductImage
              src={item.image}
              alt={item.name}
              fit="contain"
              aspectClass="aspect-square"
              className="rounded-[18px] border border-[var(--artman-border)] bg-[var(--artman-media-bg)] p-2"
              imgClassName="artman-home-photo-blend"
            />
          </Link>
        </div>

        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex items-start justify-between gap-2">
            <Link
              href={`/products/${item.productId}`}
              className="block min-w-0 text-sm leading-snug font-extrabold break-words text-[var(--artman-ink)] transition-colors hover:text-[var(--artman-gold-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--artman-focus-ring,var(--artman-gold))] sm:text-base"
            >
              {item.name}
            </Link>
            <button
              type="button"
              disabled={loading}
              onClick={() => onRemove(item.id)}
              aria-label={`حذف ${item.name} از سبد خرید`}
              className="flex h-11 w-11 min-h-[44px] min-w-[44px] shrink-0 cursor-pointer items-center justify-center rounded-full text-[var(--artman-ink-muted)] transition-colors hover:bg-[var(--artman-status-danger-bg)] hover:text-[var(--artman-status-danger-fg)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--artman-focus-ring,var(--artman-gold))] disabled:opacity-50"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          {(item.color ||
            pairsPerCarton !== null ||
            item.size ||
            item.isPresale) && (
            <div className="flex flex-wrap gap-2 text-xs">
              {item.color && (
                <span className="inline-flex items-center rounded-full border border-[var(--artman-border)] bg-[var(--artman-soft)] px-3 py-1 text-[11px] font-semibold text-[var(--artman-ink)]">
                  رنگ: {item.color}
                </span>
              )}
              {pairsPerCarton !== null && (
                <ArtmanBadge
                  tone="gold"
                  label={`کارتن ${formatFaNumber(pairsPerCarton)} جفتی`}
                  className="px-3 py-1 text-[11px] font-bold"
                />
              )}
              {item.size && !hasPairSizes && (
                <span className="rounded-full border border-[var(--artman-border)] bg-[var(--artman-soft)] px-3 py-1 text-[11px] break-words text-[var(--artman-ink-muted)]">
                  {item.size}
                </span>
              )}
              {item.isPresale && item.presaleLeadTime && (
                <ArtmanBadge
                  tone="dark"
                  label={`پیش‌فروش • ${item.presaleLeadTime}`}
                  className="px-3 py-1 text-[11px]"
                />
              )}
            </div>
          )}

          <p className="artman-tabular text-xs font-medium text-[var(--artman-ink-muted)]">
            هر کارتن:{" "}
            <span className="font-bold text-[var(--artman-ink)]">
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

      <div className="artman-tabular grid grid-cols-2 gap-3 rounded-[18px] border border-[var(--artman-border)] bg-[var(--artman-soft)] p-3.5 text-xs sm:grid-cols-3 sm:p-4">
        <div className="min-w-0">
          <span className="block text-[11px] text-[var(--artman-ink-muted)]">تعداد کارتن</span>
          <span className="mt-1 block font-extrabold text-[var(--artman-ink)]">
            <AnimatedNumber value={itemQuantity} suffix=" کارتن" />
          </span>
        </div>
        <div className="min-w-0">
          <span className="block text-[11px] text-[var(--artman-ink-muted)]">مجموع جفت</span>
          <span className="mt-1 block font-extrabold text-[var(--artman-ink)]">
            {pairsCount !== null ? (
              <AnimatedNumber value={pairsCount} suffix=" جفت" />
            ) : (
              "نامشخص"
            )}
          </span>
        </div>
        <div className="col-span-2 min-w-0 border-t border-[var(--artman-border)] pt-2.5 sm:col-span-1 sm:border-t-0 sm:pt-0 sm:text-left">
          <span className="block text-[11px] text-[var(--artman-ink-muted)]">
            مبلغ این ردیف
          </span>
          <span className="mt-1 block text-sm font-extrabold text-[var(--artman-ink)]">
            <AnimatedNumber value={itemTotal} suffix=" تومان" />
          </span>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex items-center gap-1 rounded-full border border-[var(--artman-border)] bg-[var(--artman-soft)] p-1">
            <motion.button
              type="button"
              disabled={loading || itemQuantity <= 1}
              whileTap={
                prefersReduced || loading || itemQuantity <= 1
                  ? undefined
                  : { scale: 0.9 }
              }
              onClick={() =>
                onUpdateQuantity(item.id, Math.max(1, itemQuantity - 1))
              }
              aria-label="کاهش تعداد"
              className="flex h-11 w-11 min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-full border border-[var(--artman-border)] bg-[var(--artman-ivory-elevated)] text-[var(--artman-ink)] shadow-[var(--artman-shadow-soft)] transition-colors hover:bg-[var(--artman-gold-soft)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--artman-focus-ring,var(--artman-gold))] disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Minus className="h-4 w-4" aria-hidden="true" />
            </motion.button>
            <motion.span
              key={itemQuantity}
              initial={prefersReduced ? false : { scale: 1.18 }}
              animate={{ scale: 1 }}
              transition={{ duration: 0.18, ease: ARTMAN_EASE }}
              className="artman-tabular min-w-[36px] text-center text-sm font-extrabold text-[var(--artman-ink)]"
            >
              {formatFaNumber(itemQuantity)}
            </motion.span>
            <motion.button
              type="button"
              disabled={loading || atMaxStock}
              whileTap={
                prefersReduced || loading || atMaxStock
                  ? undefined
                  : { scale: 0.9 }
              }
              onClick={() => onUpdateQuantity(item.id, itemQuantity + 1)}
              aria-label="افزایش تعداد"
              className="flex h-11 w-11 min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-full border border-[var(--artman-border)] bg-[var(--artman-ivory-elevated)] text-[var(--artman-ink)] shadow-[var(--artman-shadow-soft)] transition-colors hover:bg-[var(--artman-gold-soft)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--artman-focus-ring,var(--artman-gold))] disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
            </motion.button>
          </div>

          {typeof item.stock === "number" && !item.isPresale && (
            <p className="artman-tabular text-[11px] font-medium text-[var(--artman-ink-muted)]">
              موجودی: {formatFaNumber(item.stock)} کارتن
            </p>
          )}
        </div>

        <button
          type="button"
          disabled={loading}
          onClick={() => onRemove(item.id)}
          className="inline-flex min-h-[44px] cursor-pointer items-center gap-1 rounded-full px-4 text-xs font-semibold text-[var(--artman-status-danger-fg)] transition-colors hover:bg-[var(--artman-status-danger-bg)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--artman-focus-ring,var(--artman-gold))] disabled:opacity-50"
        >
          حذف
        </button>
      </div>
    </motion.article>
  );
};

const CartLoadingSkeleton = () => (
  <div
    role="status"
    aria-live="polite"
    className="mx-auto w-full max-w-[1200px] min-w-0 px-4 py-6 pb-[calc(112px+env(safe-area-inset-bottom))] sm:px-6 sm:py-8 md:pb-12 lg:px-8"
  >
    <span className="sr-only">در حال بارگذاری سبد خرید...</span>
    <div className="mb-6 flex items-center justify-between gap-4">
      <div className="space-y-2">
        <div className="h-7 w-48 animate-pulse rounded-full bg-[var(--artman-soft)]" />
        <div className="h-4 w-36 animate-pulse rounded-full bg-[var(--artman-soft)]" />
      </div>
      <div className="h-11 w-28 animate-pulse rounded-full bg-[var(--artman-soft)]" />
    </div>
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start lg:gap-8">
      <div className="space-y-4">
        {[0, 1].map((idx) => (
          <div
            key={idx}
            className="space-y-4 rounded-[24px] border border-[var(--artman-border)] bg-[var(--artman-card)] p-4 sm:rounded-[28px] sm:p-6"
          >
            <div className="flex items-start gap-4">
              <div className="h-24 w-24 shrink-0 animate-pulse rounded-[18px] bg-[var(--artman-media-bg)] sm:h-28 sm:w-28" />
              <div className="min-w-0 flex-1 space-y-2.5">
                <div className="h-5 w-3/4 animate-pulse rounded-full bg-[var(--artman-soft)]" />
                <div className="h-3.5 w-1/3 animate-pulse rounded-full bg-[var(--artman-soft)]" />
                <div className="flex gap-2">
                  <div className="h-6 w-20 animate-pulse rounded-full bg-[var(--artman-soft)]" />
                  <div className="h-6 w-24 animate-pulse rounded-full bg-[var(--artman-soft)]" />
                </div>
              </div>
            </div>
            <div className="h-16 w-full animate-pulse rounded-[18px] bg-[var(--artman-soft)]" />
            <div className="flex items-center justify-between">
              <div className="h-12 w-36 animate-pulse rounded-full bg-[var(--artman-soft)]" />
              <div className="h-11 w-16 animate-pulse rounded-full bg-[var(--artman-soft)]" />
            </div>
          </div>
        ))}
      </div>
      <div className="space-y-4 rounded-[24px] border border-[var(--artman-border)] bg-[var(--artman-card)] p-5 sm:rounded-[28px] sm:p-6">
        <div className="h-6 w-32 animate-pulse rounded-full bg-[var(--artman-soft)]" />
        <div className="space-y-3">
          <div className="h-4 w-full animate-pulse rounded-full bg-[var(--artman-soft)]" />
          <div className="h-4 w-full animate-pulse rounded-full bg-[var(--artman-soft)]" />
          <div className="h-4 w-5/6 animate-pulse rounded-full bg-[var(--artman-soft)]" />
        </div>
        <div className="h-24 w-full animate-pulse rounded-[18px] bg-[var(--artman-soft)]" />
        <div className="h-12 w-full animate-pulse rounded-full bg-[var(--artman-soft)]" />
        <div className="h-12 w-full animate-pulse rounded-full bg-[var(--artman-soft)]" />
      </div>
    </div>
  </div>
);

const CartPageContent = () => {
  const prefersReduced = Boolean(useReducedMotion());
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
  const [coupons, setCoupons] = useState<LoyaltyCouponItem[]>([]);
  const [selectedLoyaltyCode, setSelectedLoyaltyCode] = useState("");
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
    if (!isAuthenticated) {
      setCoupons([]);
      setSelectedLoyaltyCode("");
      return;
    }
    let cancelled = false;
    fetch("/api/profile", { credentials: "include", cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (cancelled || !data) return;
        const p = data.profile ?? data.data?.profile;
        const list: LoyaltyCouponItem[] =
          p?.loyaltyCoupons ??
          (Array.isArray(data.loyaltyCoupons)
            ? data.loyaltyCoupons.filter((c: LoyaltyCouponItem) => !c.isUsed)
            : []);
        setCoupons(Array.isArray(list) ? list : []);
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [isAuthenticated]);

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
    // Keep CheckoutModal open so CartonClosingSuccess stays visible until user closes or navigates to /orders
    setSelectedLoyaltyCode("");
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

  const total = useMemo(() => calculateTotal(cartItems), [cartItems]);
  const summary = useMemo(() => summarizeCartons(cartItems), [cartItems]);
  const selectedCoupon = useMemo(
    () => coupons.find((c) => c.code === selectedLoyaltyCode),
    [coupons, selectedLoyaltyCode],
  );
  const couponDiscount = computeCouponDiscount(selectedCoupon, total);
  const finalTotal = Math.max(0, total - couponDiscount);
  const enabledTerms: PublicCheckoutTerm[] = checkoutTerms
    ? [checkoutTerms.cash, checkoutTerms.check].filter((t) => t.enabled)
    : [];

  return (
    <div dir="rtl" className="min-h-screen overflow-x-clip bg-[var(--artman-bg)]">
      {loading && cartItems.length === 0 ? (
        <CartLoadingSkeleton />
      ) : cartItems.length === 0 ? (
        <div className="mx-auto flex min-h-[70vh] w-full max-w-[1200px] items-center justify-center px-4 py-12 pb-[calc(112px+env(safe-area-inset-bottom))] sm:px-6 md:pb-12 lg:px-8">
          <ArtmanEmptyState
            className="w-full max-w-md rounded-[28px] border border-[var(--artman-border)] bg-[var(--artman-card)] p-8 shadow-[var(--artman-shadow-soft)]"
            icon={
              <ShoppingBag
                className="h-6 w-6 text-[var(--artman-ink)]"
                aria-hidden="true"
              />
            }
            title="سبد خرید خالی است"
            description="هنوز کارتن کفشی به سبد خرید اضافه نکرده‌اید. می‌توانید از کاتالوگ عمده مدل دلخواه خود را انتخاب کنید."
            action={
              <Link
                href="/products"
                className="artman-btn-brand inline-flex min-h-[48px] items-center justify-center rounded-full bg-[var(--artman-btn-bg)] px-7 py-2.5 text-sm font-extrabold text-[var(--artman-btn-fg)] transition-colors hover:bg-[var(--artman-btn-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--artman-focus-ring,var(--artman-gold))]"
              >
                مشاهده محصولات
              </Link>
            }
          />
        </div>
      ) : (
        <>
          <div className="mx-auto w-full max-w-[1200px] min-w-0 px-4 py-6 pb-[calc(188px+env(safe-area-inset-bottom,0px))] sm:px-6 sm:py-8 md:pb-12 lg:px-8">
            {/* Header */}
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <h1 className="text-xl font-extrabold text-[var(--artman-ink)] sm:text-2xl">
                  سبد خرید ({formatFaNumber(cartItems.length)} ردیف)
                </h1>
                <p className="artman-tabular mt-1 text-xs font-medium text-[var(--artman-ink-muted)] sm:text-sm">
                  {formatFaNumber(
                    new Set(cartItems.map((i) => i.productId)).size,
                  )}{" "}
                  مدل •{" "}
                  <AnimatedNumber
                    value={summary.totalCartons}
                    suffix=" کارتن"
                  />
                  {summary.totalPairs !== null && (
                    <>
                      <span> • </span>
                      <AnimatedNumber
                        value={summary.totalPairs}
                        suffix=" جفت"
                      />
                    </>
                  )}
                </p>
              </div>
              <button
                type="button"
                disabled={loading}
                onClick={handleClearCart}
                className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-full border border-[var(--artman-border)] bg-[var(--artman-card)] px-4 text-xs font-semibold text-[var(--artman-status-danger-fg)] transition-colors hover:border-[var(--artman-status-danger-border)] hover:bg-[var(--artman-status-danger-bg)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--artman-focus-ring,var(--artman-gold))] disabled:opacity-50 sm:text-sm"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                پاک کردن سبد
              </button>
            </div>

            {!isAuthenticated && (
              <div
                role="status"
                className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-[24px] border border-[var(--artman-status-warning-border)] bg-[var(--artman-status-warning-bg)] p-4 text-[var(--artman-status-warning-fg)] sm:p-5"
              >
                <p className="min-w-0 flex-1 text-xs leading-relaxed font-semibold sm:text-sm">
                  سبد خرید شما به‌صورت موقت ذخیره شده است. برای ثبت نهایی سفارش،
                  لطفاً وارد حساب خود شوید.
                </p>
                <Link
                  href="/login?next=/cart?checkout=1"
                  className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-full bg-[var(--artman-charcoal)] px-5 py-2 text-xs font-bold text-[var(--artman-primary-ink)] transition-colors hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--artman-focus-ring,var(--artman-gold))]"
                >
                  ورود / ثبت‌نام
                </Link>
              </div>
            )}

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start lg:gap-8">
              {/* Cart Items */}
              <div className="min-w-0 space-y-4">
                <AnimatePresence initial={false}>
                  {cartItems.map((item) => (
                    <CartItemCard
                      key={item.id}
                      item={item}
                      loading={loading}
                      onUpdateQuantity={handleUpdateQuantity}
                      onRemove={handleRemove}
                      prefersReduced={prefersReduced}
                    />
                  ))}
                </AnimatePresence>
              </div>

              {/* Summary Card */}
              <aside className="min-w-0 lg:sticky lg:top-24">
                <div className="relative min-w-0 space-y-5 overflow-hidden rounded-[24px] border border-[var(--artman-border)] bg-[var(--artman-card)] p-5 shadow-[var(--artman-shadow-card)] sm:rounded-[28px] sm:p-6">
                  {/* Diagonal gold hairline accent */}
                  <div
                    aria-hidden="true"
                    className="-mx-5 -mt-5 h-[3px] w-auto bg-[linear-gradient(122deg,var(--artman-charcoal)_0%,var(--artman-charcoal)_54%,var(--artman-gold)_54%,var(--artman-gold)_84%,var(--artman-gold-border)_84%,var(--artman-charcoal)_86%,var(--artman-charcoal)_100%)] sm:-mx-6 sm:-mt-6"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -top-10 -left-10 h-28 w-28 rotate-12 rounded-full bg-[radial-gradient(circle,color-mix(in_srgb,var(--artman-gold)_12%,transparent)_0%,transparent_70%)]"
                  />

                  <div className="relative flex items-center justify-between gap-2">
                    <h2 className="flex items-center gap-2 text-base font-extrabold text-[var(--artman-ink)]">
                      <Package
                        className="h-4.5 w-4.5 text-[var(--artman-gold-ink)]"
                        aria-hidden="true"
                      />
                      خلاصه سفارش
                    </h2>
                    <span className="rounded-full border border-[var(--artman-border)] bg-[var(--artman-soft)] px-3 py-1 text-[11px] font-semibold text-[var(--artman-ink-muted)]">
                      عمده‌فروشی
                    </span>
                  </div>

                  {/* Live animated summary metrics */}
                  <div className="artman-tabular space-y-3 text-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[var(--artman-ink-muted)]">
                      <span>تعداد کارتن</span>
                      <span className="font-bold text-[var(--artman-ink)]">
                        <AnimatedNumber
                          value={summary.totalCartons}
                          suffix=" کارتن"
                        />
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-[var(--artman-ink-muted)]">
                      <span>مجموع جفت</span>
                      <span className="font-bold text-[var(--artman-ink)]">
                        {summary.totalPairs !== null ? (
                          <AnimatedNumber
                            value={summary.totalPairs}
                            suffix=" جفت"
                          />
                        ) : (
                          "نامشخص"
                        )}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-[var(--artman-ink-muted)]">
                      <span>جمع اقلام</span>
                      <span className="font-bold text-[var(--artman-ink)]">
                        <AnimatedNumber value={total} suffix=" تومان" />
                      </span>
                    </div>

                    {couponDiscount > 0 && (
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[var(--artman-status-delivered-fg)]">
                        <span>کد تخفیف شخصی</span>
                        <span className="font-bold">
                          −<AnimatedNumber
                            value={couponDiscount}
                            suffix=" تومان"
                          />
                        </span>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--artman-border)] pt-3.5">
                      <span className="text-sm font-extrabold text-[var(--artman-ink)]">
                        مبلغ کل سفارش
                      </span>
                      <div className="text-left">
                        <span className="block text-lg font-extrabold text-[var(--artman-ink)] sm:text-xl">
                          <AnimatedNumber value={finalTotal} suffix=" تومان" />
                        </span>
                        <span className="block text-xs font-semibold text-[var(--artman-gold-ink)]">
                          {formatMillionsLabel(finalTotal)}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Coupon / discount preview */}
                  {isAuthenticated && coupons.length > 0 && (
                    <div className="space-y-2.5 rounded-[18px] border border-[var(--artman-border)] bg-[var(--artman-soft)] p-3.5">
                      <label
                        htmlFor="cart-loyalty-preview"
                        className="flex items-center gap-1.5 text-xs font-bold text-[var(--artman-ink)]"
                      >
                        <Tag
                          className="h-3.5 w-3.5 text-[var(--artman-gold-ink)]"
                          aria-hidden="true"
                        />
                        کد تخفیف شخصی ({formatFaNumber(coupons.length)} کد فعال)
                      </label>
                      <select
                        id="cart-loyalty-preview"
                        value={selectedLoyaltyCode}
                        onChange={(e) => setSelectedLoyaltyCode(e.target.value)}
                        className="artman-select box-border min-h-[44px] w-full rounded-[14px] border border-[var(--artman-border)] bg-[var(--artman-ivory-elevated)] px-3.5 py-2.5 text-xs font-medium text-[var(--artman-ink)] outline-none transition focus:border-[var(--artman-btn-bg)] focus-visible:ring-2 focus-visible:ring-[var(--artman-focus-ring,var(--artman-gold))]"
                      >
                        <option value="">انتخاب کد تخفیف (اختیاری)</option>
                        {coupons.map((c) => (
                          <option key={c.code} value={c.code}>
                            {formatCouponOptionLabel(c)}
                          </option>
                        ))}
                      </select>
                      {selectedCoupon && (
                        <p className="flex items-center gap-1.5 rounded-[12px] border border-[var(--artman-status-delivered-border)] bg-[var(--artman-status-delivered-bg)] px-2.5 py-1.5 text-[11px] font-bold text-[var(--artman-status-delivered-fg)]">
                          <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          کد تخفیف در مرحله ثبت سفارش نیز اعمال می‌شود.
                        </p>
                      )}
                    </div>
                  )}

                  {/* Offline Cash/Check terms preview */}
                  <section
                    aria-label="شرایط نقدی و چکی سفارش"
                    className="min-w-0 space-y-2.5 rounded-[18px] border border-[var(--artman-status-pending-border)] bg-[var(--artman-status-pending-bg)] p-4"
                  >
                    <h3 className="flex items-center gap-1.5 text-xs font-bold text-[var(--artman-status-pending-fg)]">
                      <Wallet className="h-3.5 w-3.5" aria-hidden="true" />
                      شرایط فروش (تسویه خارج از سایت)
                    </h3>

                    {termsLoading ? (
                      <p className="text-xs text-[var(--artman-ink-muted)]">
                        در حال دریافت شرایط فروش...
                      </p>
                    ) : enabledTerms.length === 0 ? (
                      <p
                        role="alert"
                        className="rounded-[12px] border border-[var(--artman-status-danger-border)] bg-[var(--artman-status-danger-bg)] p-2.5 text-xs font-medium text-[var(--artman-status-danger-fg)]"
                      >
                        در حال حاضر هیچ شرایط فروشی فعال نیست. لطفاً با
                        پشتیبانی فروشگاه تماس بگیرید.
                      </p>
                    ) : (
                      <ul className="space-y-2">
                        {enabledTerms.map((term) => (
                          <li
                            key={term.method}
                            className="rounded-[14px] border border-[var(--artman-border)] bg-[var(--artman-ivory-elevated)] p-3 text-xs leading-relaxed break-words"
                          >
                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                                  term.method === "CASH"
                                    ? "bg-[var(--artman-charcoal)] text-[var(--artman-primary-ink)]"
                                    : "bg-[var(--artman-btn-bg)] text-[var(--artman-btn-fg)]"
                                }`}
                              >
                                {term.method === "CASH" ? (
                                  <Wallet
                                    className="h-3 w-3"
                                    aria-hidden="true"
                                  />
                                ) : (
                                  <FileText
                                    className="h-3 w-3"
                                    aria-hidden="true"
                                  />
                                )}
                                {term.label}
                              </span>
                            </div>
                            <p className="mt-1.5 text-[var(--artman-ink-muted)]">
                              {term.description}
                            </p>
                          </li>
                        ))}
                      </ul>
                    )}
                  </section>

                  <p className="flex items-center gap-2 rounded-[14px] border border-[var(--artman-border)] bg-[var(--artman-soft)] px-3.5 py-3 text-xs leading-relaxed font-semibold break-words text-[var(--artman-ink)]">
                    <ShieldCheck
                      className="h-4 w-4 shrink-0 text-[var(--artman-gold-ink)]"
                      aria-hidden="true"
                    />
                    تسویه و هماهنگی چک خارج از سایت انجام می‌شود.
                  </p>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-1">
                    <button
                      type="button"
                      disabled={loading}
                      onClick={handleOpenCheckout}
                      className={`inline-flex min-h-[48px] w-full cursor-pointer items-center justify-center rounded-full px-6 py-3 text-sm font-extrabold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--artman-focus-ring,var(--artman-gold))] active:scale-[0.98] disabled:cursor-not-allowed ${
                        loading
                          ? "bg-[var(--artman-border)] text-[var(--artman-ink-muted)]"
                          : "artman-btn-brand bg-[var(--artman-btn-bg)] text-[var(--artman-btn-fg)] hover:bg-[var(--artman-btn-hover)]"
                      }`}
                    >
                      ثبت سفارش
                    </button>
                    <Link
                      href="/products"
                      className="inline-flex min-h-[48px] items-center justify-center rounded-full border border-[var(--artman-border)] bg-[var(--artman-ivory-elevated)] px-5 py-2.5 text-sm font-semibold text-[var(--artman-ink)] transition-colors hover:bg-[var(--artman-soft)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--artman-focus-ring,var(--artman-gold))]"
                    >
                      خرید بیشتر
                    </Link>
                  </div>
                </div>
              </aside>
            </div>
          </div>

          {/* Mobile Sticky Checkout Bar above Floating BottomNavigation (~76px tall at bottom-[12px]) */}
          <motion.div
            initial={prefersReduced ? false : { y: 24, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={
              prefersReduced
                ? { duration: 0 }
                : { duration: 0.28, ease: ARTMAN_EASE }
            }
            className="artman-sticky-purchase fixed right-4 left-4 bottom-[calc(88px+env(safe-area-inset-bottom,0px))] z-[35] md:hidden"
          >
            <div className="mx-auto flex max-w-[460px] items-center justify-between gap-3 rounded-[24px] border border-[var(--artman-border)] bg-[var(--artman-card)]/95 px-4 py-3 shadow-[var(--artman-shadow-elevated)] backdrop-blur-lg">
              <div className="artman-tabular min-w-0">
                <span className="block truncate text-[11px] font-medium text-[var(--artman-ink-muted)]">
                  <AnimatedNumber
                    value={summary.totalCartons}
                    suffix=" کارتن"
                  />
                  {summary.totalPairs !== null && (
                    <>
                      <span> • </span>
                      <AnimatedNumber
                        value={summary.totalPairs}
                        suffix=" جفت"
                      />
                    </>
                  )}
                </span>
                <span className="block truncate text-sm font-extrabold text-[var(--artman-ink)]">
                  <AnimatedNumber value={finalTotal} suffix=" تومان" />
                </span>
              </div>

              <button
                type="button"
                disabled={loading}
                onClick={handleOpenCheckout}
                className={`inline-flex min-h-[48px] shrink-0 cursor-pointer items-center justify-center rounded-full px-6 py-2.5 text-sm font-extrabold whitespace-nowrap shadow-sm transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--artman-focus-ring,var(--artman-gold))] active:scale-[0.97] disabled:cursor-not-allowed ${
                  loading
                    ? "bg-[var(--artman-border)] text-[var(--artman-ink-muted)]"
                    : "artman-btn-brand bg-[var(--artman-btn-bg)] text-[var(--artman-btn-fg)] hover:bg-[var(--artman-btn-hover)]"
                }`}
              >
                ثبت سفارش
              </button>
            </div>
          </motion.div>
        </>
      )}

      {/* Mounted outside empty-cart branch so CartonClosingSuccess stays visible after refreshCart() empties the cart */}
      <CheckoutModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        onConfirm={handleConfirmOrder}
        cartItems={cartItems}
        totalPrice={total}
        initialLoyaltyCode={selectedLoyaltyCode}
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
        className="min-h-screen overflow-x-clip bg-[var(--artman-bg)]"
      >
        <CartLoadingSkeleton />
      </div>
    }
  >
    <CartPageContent />
  </Suspense>
);

export default CartPage;
