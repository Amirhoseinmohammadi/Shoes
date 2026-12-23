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
  ArtmanButton,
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
      className="min-w-0 space-y-3.5 rounded-[20px] border border-[#E4E3DE] bg-[#FFFFFF] p-4 shadow-[0_6px_22px_rgba(17,15,19,0.045)] sm:p-5"
    >
      <div className="flex min-w-0 items-start gap-3.5">
        <div className="w-24 shrink-0 sm:w-28">
          <Link href={`/products/${item.productId}`} className="block">
            <ProductImage
              src={item.image}
              alt={item.name}
              fit="contain"
              aspectClass="aspect-square"
              className="rounded-[16px] bg-[#F5F5F3] p-2"
            />
          </Link>
        </div>

        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex items-start justify-between gap-2">
            <Link
              href={`/products/${item.productId}`}
              className="block min-w-0 text-sm leading-snug font-extrabold break-words text-[#110F13] transition-colors hover:text-[#725E00] sm:text-base"
            >
              {item.name}
            </Link>
            <button
              type="button"
              disabled={loading}
              onClick={() => onRemove(item.id)}
              aria-label={`حذف ${item.name} از سبد خرید`}
              className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-[12px] text-[#4B494E] transition-colors hover:bg-[var(--artman-status-danger-bg)] hover:text-[var(--artman-status-danger-fg)] disabled:opacity-50"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          {item.brand && (
            <p className="text-xs font-medium text-[#4B494E]">
              برند: {item.brand}
            </p>
          )}

          {(item.color ||
            pairsPerCarton !== null ||
            item.size ||
            item.isPresale) && (
            <div className="flex flex-wrap gap-1.5 text-xs">
              {item.color && (
                <span className="inline-flex items-center rounded-full bg-[#F5F5F3] px-2.5 py-0.5 text-[11px] font-semibold text-[#110F13]">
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
              {item.size && !hasPairSizes && (
                <span className="rounded-full bg-[#F5F5F3] px-2.5 py-0.5 text-[11px] break-words text-[#4B494E]">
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
            هر کارتن:{" "}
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

      <div className="artman-tabular grid grid-cols-2 gap-2.5 rounded-[16px] bg-[#F5F5F3] p-3 text-xs sm:grid-cols-3">
        <div className="min-w-0">
          <span className="block text-[11px] text-[#4B494E]">تعداد کارتن</span>
          <span className="mt-0.5 block font-extrabold text-[#110F13]">
            <AnimatedNumber value={itemQuantity} suffix=" کارتن" />
          </span>
        </div>
        <div className="min-w-0">
          <span className="block text-[11px] text-[#4B494E]">مجموع جفت</span>
          <span className="mt-0.5 block font-extrabold text-[#110F13]">
            {pairsCount !== null ? (
              <AnimatedNumber value={pairsCount} suffix=" جفت" />
            ) : (
              "نامشخص"
            )}
          </span>
        </div>
        <div className="col-span-2 min-w-0 border-t border-[#E4E3DE] pt-2 sm:col-span-1 sm:border-t-0 sm:pt-0 sm:text-left">
          <span className="block text-[11px] text-[#4B494E]">
            مبلغ این ردیف
          </span>
          <span className="mt-0.5 block text-sm font-extrabold text-[#110F13]">
            <AnimatedNumber value={itemTotal} suffix=" تومان" />
          </span>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2.5 pt-0.5">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex items-center gap-1 rounded-[14px] border border-[#E4E3DE] bg-[#F5F5F3] p-1">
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
              className="flex h-[40px] w-[40px] cursor-pointer items-center justify-center rounded-[10px] border border-[#E4E3DE] bg-[#FFFFFF] text-[#110F13] shadow-[0_1px_4px_rgba(17,15,19,0.06)] transition-colors hover:bg-[#FBF7DF] disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Minus className="h-4 w-4" aria-hidden="true" />
            </motion.button>
            <motion.span
              key={itemQuantity}
              initial={prefersReduced ? false : { scale: 1.18 }}
              animate={{ scale: 1 }}
              transition={{ duration: 0.18, ease: ARTMAN_EASE }}
              className="artman-tabular min-w-[34px] text-center text-sm font-extrabold text-[#110F13]"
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
              className="flex h-[40px] w-[40px] cursor-pointer items-center justify-center rounded-[10px] border border-[#E4E3DE] bg-[#FFFFFF] text-[#110F13] shadow-[0_1px_4px_rgba(17,15,19,0.06)] transition-colors hover:bg-[#FBF7DF] disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
            </motion.button>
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
          className="inline-flex min-h-[40px] cursor-pointer items-center gap-1 rounded-[12px] px-2.5 text-xs font-semibold text-[var(--artman-status-danger-fg)] transition-colors hover:bg-[var(--artman-status-danger-bg)] disabled:opacity-50"
        >
          حذف
        </button>
      </div>
    </motion.article>
  );
};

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
    <div dir="rtl" className="min-h-screen overflow-x-clip bg-[#F5F5F3]">
      {loading && cartItems.length === 0 ? (
        <div className="flex min-h-[70vh] items-center justify-center bg-[#FFFFFF] px-4">
          <div className="text-center">
            <div className="mx-auto mb-3 h-9 w-9 animate-spin rounded-full border-4 border-[#C9AF0F] border-t-transparent" />
            <p className="text-sm font-medium text-[#4B494E]">
              در حال بارگذاری سبد خرید...
            </p>
          </div>
        </div>
      ) : cartItems.length === 0 ? (
        <div className="flex min-h-[70vh] items-center justify-center bg-[#FFFFFF] px-4 py-10">
          <ArtmanEmptyState
            className="w-full max-w-md rounded-[20px] border-[#E4E3DE] bg-[#F5F5F3] shadow-[0_8px_24px_rgba(17,15,19,0.04)]"
            icon={
              <ShoppingBag
                className="h-6 w-6 text-[#110F13]"
                aria-hidden="true"
              />
            }
            title="سبد خرید خالی است"
            description="هنوز کارتن کفشی به سبد خرید اضافه نکرده‌اید. می‌توانید از کاتالوگ عمده مدل دلخواه خود را انتخاب کنید."
            action={
              <Link
                href="/products"
                className="inline-flex min-h-[46px] items-center justify-center rounded-[14px] px-6 py-2.5 text-sm font-bold transition-colors hover:bg-[#A68E0C]"
                style={{ backgroundColor: "#C9AF0F", color: "#110F13" }}
              >
                مشاهده محصولات
              </Link>
            }
          />
        </div>
      ) : (
        <>
          <div className="mx-auto max-w-5xl min-w-0 px-3 py-5 pb-44 sm:px-6 sm:py-7 md:pb-12">
            {/* Header */}
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 px-0.5 sm:mb-5">
              <div className="min-w-0">
                <h1 className="text-xl font-extrabold text-[#110F13] sm:text-2xl">
                  سبد خرید ({formatFaNumber(cartItems.length)} ردیف)
                </h1>
                <p className="artman-tabular mt-0.5 text-xs font-medium text-[#4B494E]">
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
                className="inline-flex min-h-[42px] cursor-pointer items-center gap-1.5 rounded-[12px] px-3 text-xs font-semibold text-[var(--artman-status-danger-fg)] transition-colors hover:bg-[var(--artman-status-danger-bg)] disabled:opacity-50 sm:text-sm"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                پاک کردن سبد
              </button>
            </div>

            {!isAuthenticated && (
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-[20px] border border-[#E3D47E] bg-[#FBF7DF] p-3.5 text-[#725E00] sm:p-4">
                <p className="min-w-0 flex-1 text-xs leading-relaxed font-medium text-[#110F13]">
                  سبد خرید شما به‌صورت موقت ذخیره شده است. برای ثبت نهایی سفارش،
                  لطفاً وارد حساب خود شوید.
                </p>
                <Link
                  href="/login?next=/cart?checkout=1"
                  className="inline-flex min-h-[42px] shrink-0 items-center justify-center rounded-[12px] px-4 py-2 text-xs font-bold transition-colors hover:bg-[#242129]"
                  style={{ backgroundColor: "#110F13", color: "#FFFFFF" }}
                >
                  ورود / ثبت‌نام
                </Link>
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start lg:gap-6">
              {/* Cart Items */}
              <div className="min-w-0 space-y-3.5">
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
                <div className="relative min-w-0 space-y-4 overflow-hidden rounded-[20px] border border-[#E4E3DE] bg-[#FFFFFF] p-4 shadow-[0_12px_32px_rgba(17,15,19,0.065)] sm:p-5">
                  {/* Diagonal gold hairline accent */}
                  <div
                    aria-hidden="true"
                    className="-mx-4 -mt-4 h-[3px] w-auto bg-[linear-gradient(122deg,#110F13_0%,#110F13_54%,#C9AF0F_54%,#C9AF0F_84%,#E3D47E_84%,#110F13_86%,#110F13_100%)] sm:-mx-5 sm:-mt-5"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -top-10 -left-10 h-28 w-28 rotate-12 rounded-full bg-[radial-gradient(circle,rgba(201,175,15,0.12)_0%,transparent_70%)]"
                  />

                  <div className="relative flex items-center justify-between gap-2">
                    <h2 className="flex items-center gap-2 text-base font-extrabold text-[#110F13]">
                      <Package
                        className="h-4.5 w-4.5 text-[#725E00]"
                        aria-hidden="true"
                      />
                      خلاصه سفارش
                    </h2>
                    <span className="rounded-full bg-[#F5F5F3] px-2.5 py-0.5 text-[11px] font-semibold text-[#4B494E]">
                      عمده‌فروشی
                    </span>
                  </div>

                  {/* Live animated summary metrics */}
                  <div className="artman-tabular space-y-2.5 text-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[#4B494E]">
                      <span>تعداد کارتن</span>
                      <span className="font-bold text-[#110F13]">
                        <AnimatedNumber
                          value={summary.totalCartons}
                          suffix=" کارتن"
                        />
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-[#4B494E]">
                      <span>مجموع جفت</span>
                      <span className="font-bold text-[#110F13]">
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

                    <div className="flex flex-wrap items-center justify-between gap-2 text-[#4B494E]">
                      <span>جمع اقلام</span>
                      <span className="font-bold text-[#110F13]">
                        <AnimatedNumber value={total} suffix=" تومان" />
                      </span>
                    </div>

                    {couponDiscount > 0 && (
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[#725E00]">
                        <span>کد تخفیف شخصی</span>
                        <span className="font-bold">
                          −<AnimatedNumber
                            value={couponDiscount}
                            suffix=" تومان"
                          />
                        </span>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E4E3DE] pt-3">
                      <span className="text-sm font-extrabold text-[#110F13]">
                        مبلغ کل سفارش
                      </span>
                      <div className="text-left">
                        <span className="block text-lg font-extrabold text-[#110F13] sm:text-xl">
                          <AnimatedNumber value={finalTotal} suffix=" تومان" />
                        </span>
                        <span className="block text-xs font-semibold text-[#725E00]">
                          {formatMillionsLabel(finalTotal)}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Coupon / discount preview */}
                  {isAuthenticated && coupons.length > 0 && (
                    <div className="space-y-2 rounded-[16px] border border-[#E4E3DE] bg-[#F5F5F3] p-3">
                      <label
                        htmlFor="cart-loyalty-preview"
                        className="flex items-center gap-1.5 text-xs font-bold text-[#110F13]"
                      >
                        <Tag
                          className="h-3.5 w-3.5 text-[#725E00]"
                          aria-hidden="true"
                        />
                        کد تخفیف شخصی ({formatFaNumber(coupons.length)} کد فعال)
                      </label>
                      <select
                        id="cart-loyalty-preview"
                        value={selectedLoyaltyCode}
                        onChange={(e) => setSelectedLoyaltyCode(e.target.value)}
                        className="artman-select box-border min-h-11 w-full rounded-[12px] border border-[#D0CFC8] bg-[#FFFFFF] px-3 py-2 text-xs font-medium text-[#110F13]"
                      >
                        <option value="">انتخاب کد تخفیف (اختیاری)</option>
                        {coupons.map((c) => (
                          <option key={c.code} value={c.code}>
                            {formatCouponOptionLabel(c)}
                          </option>
                        ))}
                      </select>
                      {selectedCoupon && (
                        <p className="flex items-center gap-1 text-[11px] font-bold text-[#725E00]">
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          کد تخفیف در مرحله ثبت سفارش نیز اعمال می‌شود.
                        </p>
                      )}
                    </div>
                  )}

                  {/* Offline Cash/Check terms preview */}
                  <section
                    aria-label="شرایط نقدی و چکی سفارش"
                    className="min-w-0 space-y-2 rounded-[16px] border border-[#E3D47E] bg-[#FBF7DF]/60 p-3.5"
                  >
                    <h3 className="flex items-center gap-1.5 text-xs font-bold text-[#725E00]">
                      <Wallet className="h-3.5 w-3.5" aria-hidden="true" />
                      شرایط فروش (تسویه خارج از سایت)
                    </h3>

                    {termsLoading ? (
                      <p className="text-xs text-[#4B494E]">
                        در حال دریافت شرایط تسویه...
                      </p>
                    ) : enabledTerms.length === 0 ? (
                      <p className="text-xs font-medium text-[var(--artman-status-danger-fg)]">
                        در حال حاضر هیچ روش تسویه‌ای فعال نیست. لطفاً با
                        پشتیبانی فروشگاه تماس بگیرید.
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
                                className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold"
                                style={
                                  term.method === "CASH"
                                    ? {
                                        backgroundColor: "#110F13",
                                        color: "#FFFFFF",
                                      }
                                    : {
                                        backgroundColor: "#C9AF0F",
                                        color: "#110F13",
                                      }
                                }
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
                            <p className="mt-1.5 text-[#4B494E]">
                              {term.description}
                            </p>
                          </li>
                        ))}
                      </ul>
                    )}
                  </section>

                  <p className="flex items-center gap-2 rounded-[12px] bg-[#F5F5F3] px-3 py-2.5 text-xs leading-relaxed font-semibold break-words text-[#110F13]">
                    <ShieldCheck
                      className="h-4 w-4 shrink-0 text-[#725E00]"
                      aria-hidden="true"
                    />
                    تسویه و هماهنگی چک خارج از سایت انجام می‌شود.
                  </p>

                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-1">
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
                      className="font-extrabold"
                    >
                      ثبت سفارش
                    </ArtmanButton>
                    <Link
                      href="/products"
                      className="inline-flex min-h-[48px] items-center justify-center rounded-[14px] border border-[#E4E3DE] bg-[#FFFFFF] px-4 py-2.5 text-sm font-semibold text-[#110F13] transition-colors hover:bg-[#F5F5F3]"
                    >
                      خرید بیشتر
                    </Link>
                  </div>
                </div>
              </aside>
            </div>
          </div>

          {/* Mobile Sticky Checkout Bar above BottomNavigation */}
          <motion.div
            initial={prefersReduced ? false : { y: 24, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={
              prefersReduced
                ? { duration: 0 }
                : { duration: 0.28, ease: ARTMAN_EASE }
            }
            className="fixed right-0 bottom-[calc(4.9rem+env(safe-area-inset-bottom))] left-0 z-30 px-3 md:hidden"
          >
            <div className="mx-auto flex max-w-lg items-center justify-between gap-3 rounded-[20px] border border-[#E4E3DE] bg-white/95 px-3.5 py-2.5 shadow-[0_10px_30px_rgba(17,15,19,0.14)] backdrop-blur-lg">
              <div className="artman-tabular min-w-0">
                <span className="block truncate text-[11px] font-medium text-[#4B494E]">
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
                <span className="block truncate text-sm font-extrabold text-[#110F13]">
                  <AnimatedNumber value={finalTotal} suffix=" تومان" />
                </span>
              </div>

              <button
                type="button"
                disabled={loading}
                onClick={handleOpenCheckout}
                style={
                  !loading
                    ? { backgroundColor: "#C9AF0F", color: "#110F13" }
                    : undefined
                }
                className="inline-flex min-h-[44px] shrink-0 cursor-pointer items-center justify-center rounded-[14px] px-5 py-2.5 text-sm font-extrabold whitespace-nowrap shadow-sm transition-transform active:scale-[0.97] disabled:cursor-not-allowed disabled:bg-[#E4E3DE] disabled:text-[#4B494E]"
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
