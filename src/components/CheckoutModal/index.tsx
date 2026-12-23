"use client";

import {
  useState,
  useEffect,
  useId,
  useMemo,
  useRef,
  type FormEvent,
} from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  Check,
  Copy,
  MapPin,
  Package,
  Phone,
  ShieldCheck,
  Tag,
  User,
  Wallet,
  X,
  FileText,
  ArrowLeft,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import Image from "next/image";
import Link from "next/link";
import type { LoyaltyCouponItem } from "@/types/order";
import {
  normalizeCheckoutTerms,
  type PublicCheckoutTerm,
  type PublicCheckoutTerms,
} from "@/lib/settlement-terms";
import {
  formatMillionsLabel,
  formatToman,
  getSizeCounts,
} from "@/components/artman/ui";
import { ARTMAN_EASE } from "@/components/artman/ArtmanMotion";
import {
  AnimatedNumber,
  CartonClosingSuccess,
} from "@/components/artman/ArtmanFeedbackAnimations";

export interface CheckoutCartItem {
  id?: number;
  productId?: number;
  name?: string;
  brand?: string;
  price?: number;
  image?: string;
  quantity?: number;
  color?: string;
  size?: string;
  sizeId?: number;
  stock?: number;
  pairSizes?: number[];
}

export interface CheckoutModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (data: {
    name: string;
    phone: string;
    address?: string;
    orderId: number;
    trackingCode: string;
  }) => void;
  cartItems: CheckoutCartItem[];
  totalPrice: number;
  initialLoyaltyCode?: string;
  telegramUser?: {
    first_name?: string | null;
    last_name?: string | null;
    username?: string | null;
    photo_url?: string;
    id?: number;
    authPhone?: string | null;
    authEmail?: string | null;
    phoneVerified?: boolean;
    emailVerified?: boolean;
  } | null;
}

interface SubmittedOrderSummary {
  orderId: number;
  trackingCode: string;
  name: string;
  phone: string;
  address: string;
  finalTotal: number;
  discount: number;
  cartonSummaryLabel: string;
  paymentMethod: "CASH" | "CHECK";
  paymentTermLabel: string;
  paymentTermSnapshot: string;
}

const PERSIAN_DIGITS = "۰۱۲۳۴۵۶۷۸۹";
const ARABIC_DIGITS = "٠١٢٣٤٥٦٧٨٩";

export function normalizeDigits(value: string): string {
  return value.replace(/[۰-۹٠-٩]/g, (digit) => {
    const pIdx = PERSIAN_DIGITS.indexOf(digit);
    if (pIdx >= 0) return String(pIdx);
    return String(ARABIC_DIGITS.indexOf(digit));
  });
}

export function formatFa(value: number): string {
  return value.toLocaleString("fa-IR");
}

export function getPairsPerCarton(item: CheckoutCartItem): number | null {
  if (Array.isArray(item.pairSizes) && item.pairSizes.length > 0) {
    return item.pairSizes.length;
  }
  if (typeof item.size === "string" && item.size.trim()) {
    const normalized = normalizeDigits(item.size);
    const match = normalized.match(/(\d+)\s*جفت/);
    if (match) {
      const parsed = Number.parseInt(match[1], 10);
      if (Number.isInteger(parsed) && parsed > 0) return parsed;
    }
  }
  return null;
}

export function summarizeCartons(items: CheckoutCartItem[]) {
  let totalCartons = 0;
  let totalPairs = 0;
  let hasAllPairCounts = items.length > 0;

  for (const item of items) {
    const qty = Math.max(0, Number(item.quantity) || 0);
    totalCartons += qty;
    const pairsPerCarton = getPairsPerCarton(item);
    if (pairsPerCarton === null) {
      hasAllPairCounts = false;
    } else {
      totalPairs += qty * pairsPerCarton;
    }
  }

  return {
    totalCartons,
    totalPairs: hasAllPairCounts ? totalPairs : null,
    summaryLabel: hasAllPairCounts
      ? `${formatFa(totalCartons)} کارتن، ${formatFa(totalPairs)} جفت`
      : `${formatFa(totalCartons)} کارتن`,
  };
}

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

function formatCouponValue(coupon: LoyaltyCouponItem): string {
  if (coupon.rewardType === "FIXED_COUPON") {
    const amount = Math.max(0, Math.floor(Number(coupon.discountAmount) || 0));
    return `${formatToman(amount)} تخفیف`;
  }
  return `${formatFa(Number(coupon.percent) || 0)}٪ تخفیف`;
}

function formatCouponOptionLabel(coupon: LoyaltyCouponItem): string {
  const valueLabel = formatCouponValue(coupon);
  const title = coupon.label?.trim();
  return title
    ? `${coupon.code} — ${valueLabel} (${title})`
    : `${coupon.code} — ${valueLabel}`;
}

export default function CheckoutModal({
  isOpen,
  onClose,
  onConfirm,
  cartItems = [],
  totalPrice = 0,
  initialLoyaltyCode = "",
  telegramUser,
}: CheckoutModalProps) {
  const prefersReduced = useReducedMotion();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<"CASH" | "CHECK">("CASH");
  const [checkoutTerms, setCheckoutTerms] =
    useState<PublicCheckoutTerms | null>(null);
  const [termsLoading, setTermsLoading] = useState(false);
  const [coupons, setCoupons] = useState<LoyaltyCouponItem[]>([]);
  const [loyaltyCode, setLoyaltyCode] = useState(initialLoyaltyCode);
  const [profileLoading, setProfileLoading] = useState(false);
  const [addressTouched, setAddressTouched] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [submittedOrder, setSubmittedOrder] =
    useState<SubmittedOrderSummary | null>(null);
  const [copiedTracking, setCopiedTracking] = useState(false);

  const submittingRef = useRef(false);
  const wasOpenRef = useRef(false);
  const nameInputRef = useRef<HTMLInputElement>(null);
  const phoneInputRef = useRef<HTMLInputElement>(null);
  const addressInputRef = useRef<HTMLTextAreaElement>(null);
  const trackOrdersLinkRef = useRef<HTMLAnchorElement>(null);

  const titleId = useId();
  const nameId = useId();
  const phoneId = useId();
  const addressId = useId();
  const addressErrorId = useId();
  const loyaltySelectId = useId();
  const errorId = useId();

  const { user, isAuthenticated } = useAuth();
  const activeUser = telegramUser ?? user;

  const cartonSummary = useMemo(() => summarizeCartons(cartItems), [cartItems]);

  const enabledTerms = useMemo<PublicCheckoutTerm[]>(() => {
    if (!checkoutTerms) return [];
    return [checkoutTerms.cash, checkoutTerms.check].filter((t) => t.enabled);
  }, [checkoutTerms]);

  const selectedTerm = useMemo<PublicCheckoutTerm | null>(() => {
    if (enabledTerms.length === 0) return null;
    return (
      enabledTerms.find((t) => t.method === paymentMethod) ?? enabledTerms[0]
    );
  }, [enabledTerms, paymentMethod]);

  const selectedCoupon = useMemo(
    () => coupons.find((coupon) => coupon.code === loyaltyCode),
    [coupons, loyaltyCode],
  );
  const loyaltyDiscount = computeCouponDiscount(selectedCoupon, totalPrice);
  const finalTotal = Math.max(0, totalPrice - loyaltyDiscount);

  // Lock body scroll while dialog is open
  useEffect(() => {
    if (!isOpen || typeof window === "undefined") return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen]);

  // Reset transient state & focus first logical field strictly on open edge
  useEffect(() => {
    const wasOpen = wasOpenRef.current;
    wasOpenRef.current = isOpen;

    if (!isOpen) return;

    const fullName = activeUser
      ? `${activeUser.first_name || ""} ${activeUser.last_name || ""}`.trim()
      : "";
    if (fullName) {
      setName((prev) => prev || fullName);
    }

    const verifiedPhone = user?.authPhone || telegramUser?.authPhone || "";
    if (verifiedPhone) {
      setPhone((prev) => prev || verifiedPhone);
    }

    if (!wasOpen) {
      setError("");
      setAddressTouched(false);
      setSubmittedOrder(null);
      setCopiedTracking(false);

      const timer = window.setTimeout(() => {
        if (fullName) {
          addressInputRef.current?.focus();
        } else {
          nameInputRef.current?.focus();
        }
      }, 60);

      return () => window.clearTimeout(timer);
    }
  }, [activeUser, user?.authPhone, telegramUser?.authPhone, isOpen]);

  // Focus track orders link when success screen renders
  useEffect(() => {
    if (!submittedOrder) return;
    const timer = window.setTimeout(() => {
      trackOrdersLinkRef.current?.focus();
    }, 120);
    return () => window.clearTimeout(timer);
  }, [submittedOrder]);

  useEffect(() => {
    if (!isOpen) return;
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
  }, [isOpen]);

  useEffect(() => {
    if (enabledTerms.length === 0) return;
    if (!enabledTerms.some((term) => term.method === paymentMethod)) {
      setPaymentMethod(enabledTerms[0].method);
    }
  }, [enabledTerms, paymentMethod]);

  useEffect(() => {
    setCoupons([]);
    setLoyaltyCode(initialLoyaltyCode || "");
    if (!isOpen || !isAuthenticated) {
      setProfileLoading(false);
      return;
    }
    let cancelled = false;
    setProfileLoading(true);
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
        const safeList = Array.isArray(list) ? list : [];
        setCoupons(safeList);
        if (
          initialLoyaltyCode &&
          safeList.some((c) => c.code === initialLoyaltyCode)
        ) {
          setLoyaltyCode(initialLoyaltyCode);
        } else if (initialLoyaltyCode) {
          setLoyaltyCode("");
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setProfileLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, isAuthenticated, initialLoyaltyCode]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !submittingRef.current) {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  const trimmedName = name.trim();
  const normalizedPhone = normalizeDigits(phone).replace(/\s/g, "").trim();
  const trimmedAddress = address.trim();
  const showEmptyAddressHint =
    !trimmedAddress && (addressTouched || error === "نشانی گیرنده الزامی است");

  const handleCopyTracking = async () => {
    if (!submittedOrder?.trackingCode) return;
    try {
      await navigator.clipboard.writeText(submittedOrder.trackingCode);
      setCopiedTracking(true);
      window.setTimeout(() => setCopiedTracking(false), 1800);
    } catch {
      // Clipboard API may be unavailable on non-HTTPS origins
    }
  };

  const handleConfirm = async (event?: FormEvent) => {
    event?.preventDefault();

    if (submittingRef.current || loading) return;

    if (!isAuthenticated) {
      setError("برای ثبت سفارش لطفاً وارد حساب خود شوید");
      return;
    }

    if (!selectedTerm) {
      setError(
        termsLoading
          ? "در حال دریافت شرایط فروش؛ لطفاً کمی صبر کنید"
          : "در حال حاضر هیچ شرایط فروشی فعال نیست",
      );
      return;
    }

    if (!trimmedName) {
      setError("نام و نام خانوادگی گیرنده الزامی است");
      nameInputRef.current?.focus();
      return;
    }

    const phoneRegex = /^(\+98|0)?9\d{9}$/;
    if (!phoneRegex.test(normalizedPhone)) {
      setError("لطفاً شماره تماس را درست وارد کنید (مثال: 09123456789)");
      phoneInputRef.current?.focus();
      return;
    }

    if (!trimmedAddress) {
      setAddressTouched(true);
      setError("نشانی گیرنده الزامی است");
      addressInputRef.current?.focus();
      return;
    }

    if (cartItems.length === 0) {
      setError("سبد خرید شما خالی است");
      return;
    }

    setError("");
    setLoading(true);
    submittingRef.current = true;

    try {
      const orderData = {
        customerName: trimmedName,
        customerPhone: normalizedPhone,
        address: trimmedAddress,
        loyaltyCode: selectedCoupon?.code,
        paymentMethod: selectedTerm.method,
      };

      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(orderData),
      });

      const result = await res.json();

      if (!res.ok || !result.success) {
        throw new Error(result.error || "خطا در ثبت سفارش");
      }

      const orderId = Number(result.orderId ?? result.data?.orderId ?? 0);
      const trackingCode = String(
        result.trackingCode ?? result.data?.trackingCode ?? orderId,
      );
      const snapshotLabel = String(
        result.paymentTermLabel ??
          result.data?.paymentTermLabel ??
          selectedTerm.label,
      );
      const snapshotDesc = String(
        result.paymentTermSnapshot ??
          result.data?.paymentTermSnapshot ??
          selectedTerm.description,
      );
      const serverFinalTotal = Number(
        result.totalAmount ?? result.data?.totalAmount ?? finalTotal,
      );

      setSubmittedOrder({
        orderId,
        trackingCode,
        name: orderData.customerName,
        phone: orderData.customerPhone,
        address: orderData.address,
        finalTotal: Number.isFinite(serverFinalTotal)
          ? serverFinalTotal
          : finalTotal,
        discount: loyaltyDiscount,
        cartonSummaryLabel: cartonSummary.summaryLabel,
        paymentMethod: selectedTerm.method,
        paymentTermLabel: snapshotLabel,
        paymentTermSnapshot: snapshotDesc,
      });

      setName("");
      setPhone("");
      setAddress("");
      setLoyaltyCode("");

      onConfirm({
        name: orderData.customerName,
        phone: orderData.customerPhone,
        address: orderData.address,
        orderId,
        trackingCode,
      });
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "خطایی در ثبت سفارش رخ داد";
      console.error("❌ خطا در ثبت سفارش:", err);
      setError(message);
    } finally {
      submittingRef.current = false;
      setLoading(false);
    }
  };

  const submitDisabled =
    loading || cartItems.length === 0 || termsLoading || !selectedTerm;

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          dir="rtl"
          className="fixed inset-0 z-50 flex items-end justify-center overflow-x-hidden sm:items-center sm:p-4"
        >
          {/* Backdrop */}
          <motion.div
            aria-hidden="true"
            className="absolute inset-0 bg-[#110F13]/55 backdrop-blur-[3px]"
            initial={prefersReduced ? { opacity: 1 } : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={
              prefersReduced ? { duration: 0 } : { duration: 0.22, ease: "easeOut" }
            }
            onClick={() => {
              if (!loading) onClose();
            }}
          />

          {/* Slide-up sheet on mobile / centered refined modal on desktop */}
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            onClick={(e) => e.stopPropagation()}
            initial={
              prefersReduced
                ? { opacity: 1 }
                : { opacity: 0.9, y: 48, scale: 0.98 }
            }
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={
              prefersReduced
                ? { opacity: 0 }
                : { opacity: 0, y: 36, scale: 0.98 }
            }
            transition={
              prefersReduced
                ? { duration: 0 }
                : { duration: 0.3, ease: ARTMAN_EASE }
            }
            className="relative z-10 flex max-h-[92dvh] w-full max-w-lg min-w-0 flex-col overflow-hidden rounded-t-[24px] border border-[#E4E3DE] bg-[#FFFFFF] text-[#110F13] shadow-[0_24px_60px_rgba(17,15,19,0.28)] sm:max-h-[90dvh] sm:rounded-[20px]"
          >
            {/* Mobile grab handle */}
            <div
              aria-hidden="true"
              className="mx-auto mt-2.5 mb-0.5 h-1 w-10 shrink-0 rounded-full bg-[#D0CFC8] sm:hidden"
            />

            {/* Diagonal gold hairline accent */}
            <div
              aria-hidden="true"
              className="h-[3px] w-full shrink-0 bg-[linear-gradient(120deg,#110F13_0%,#110F13_58%,#C9AF0F_58%,#C9AF0F_84%,#E3D47E_84%,#110F13_86%,#110F13_100%)]"
            />

            <AnimatePresence mode="wait" initial={false}>
              {submittedOrder ? (
                <motion.div
                  key="order-success"
                  initial={
                    prefersReduced ? { opacity: 1 } : { opacity: 0, y: 12 }
                  }
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={
                    prefersReduced
                      ? { duration: 0 }
                      : { duration: 0.28, ease: ARTMAN_EASE }
                  }
                  className="flex min-h-0 flex-1 flex-col overflow-y-auto"
                >
                  {/* Success header close button */}
                  <div className="flex items-center justify-between px-5 pt-4">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E3D47E] bg-[#FBF7DF] px-3 py-1 text-xs font-bold text-[#725E00]">
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      ثبت نهایی انجام شد
                    </span>
                    <button
                      type="button"
                      onClick={onClose}
                      aria-label="بستن"
                      className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-[12px] border border-[#E4E3DE] bg-[#F5F5F3] text-[#110F13] transition-colors hover:bg-[#E4E3DE]/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#110F13]"
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>

                  {/* Signature Carton Closing Animation + Order Receipt */}
                  <div className="flex flex-1 flex-col items-center px-5 pt-3 pb-6 text-center">
                    <div className="relative flex w-full items-center justify-center rounded-[20px] bg-[radial-gradient(circle_at_center,#FBF7DF_0%,#F5F5F3_68%,transparent_100%)] py-5">
                      <CartonClosingSuccess
                        size={164}
                        replayKey={submittedOrder.orderId}
                        ariaLabel="سفارش با موفقیت بسته‌بندی و ثبت شد"
                      />
                    </div>

                    <h2
                      id={titleId}
                      className="mt-4 text-xl font-extrabold text-[#110F13] sm:text-2xl"
                    >
                      سفارش شما ثبت شد
                    </h2>
                    <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-[#4B494E] sm:text-sm">
                      سفارش عمده شما با موفقیت در صف بررسی قرار گرفت. همکاران ما
                      برای هماهنگی تسویه و ارسال با شما تماس می‌گیرند.
                    </p>

                    {/* Order ID & Tracking code */}
                    <div className="mt-5 grid w-full grid-cols-1 gap-2.5 sm:grid-cols-2">
                      <div className="rounded-[16px] border border-[#E4E3DE] bg-[#F5F5F3] p-3 text-center">
                        <span className="block text-[11px] font-medium text-[#4B494E]">
                          شماره سفارش
                        </span>
                        <span className="artman-tabular mt-1 block text-base font-extrabold text-[#110F13]">
                          #{formatFa(submittedOrder.orderId)}
                        </span>
                      </div>

                      <div className="rounded-[16px] border border-[#E3D47E] bg-[#FBF7DF]/80 p-3 text-center">
                        <span className="block text-[11px] font-medium text-[#725E00]">
                          کد پیگیری
                        </span>
                        <div className="mt-1 flex items-center justify-center gap-1.5">
                          <span
                            dir="ltr"
                            className="artman-ltr font-mono text-sm font-bold text-[#110F13]"
                          >
                            {submittedOrder.trackingCode}
                          </span>
                          <button
                            type="button"
                            onClick={handleCopyTracking}
                            aria-label="کپی کد پیگیری"
                            className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-[#E3D47E] bg-[#FFFFFF] text-[#110F13] transition hover:bg-[#C9AF0F]/20"
                          >
                            {copiedTracking ? (
                              <Check
                                className="h-3.5 w-3.5 text-[#725E00]"
                                aria-hidden="true"
                              />
                            ) : (
                              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                            )}
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Receipt details */}
                    <div className="mt-4 w-full space-y-2 rounded-[18px] border border-[#E4E3DE] bg-[#FFFFFF] p-4 text-right text-xs shadow-[0_4px_16px_rgba(17,15,19,0.04)]">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[#4B494E]">
                        <span>تعداد کارتن و جفت</span>
                        <span className="artman-tabular font-bold text-[#110F13]">
                          {submittedOrder.cartonSummaryLabel}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[#4B494E]">
                        <span>شرایط تسویه</span>
                        <span
                          className="inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-bold"
                          style={
                            submittedOrder.paymentMethod === "CASH"
                              ? { backgroundColor: "#110F13", color: "#FFFFFF" }
                              : { backgroundColor: "#C9AF0F", color: "#110F13" }
                          }
                        >
                          {submittedOrder.paymentTermLabel}
                        </span>
                      </div>
                      {submittedOrder.discount > 0 && (
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[#725E00]">
                          <span>تخفیف کد وفاداری</span>
                          <span className="artman-tabular font-bold">
                            −{formatToman(submittedOrder.discount)}
                          </span>
                        </div>
                      )}
                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E4E3DE] pt-2.5">
                        <span className="font-bold text-[#110F13]">
                          مبلغ نهایی سفارش
                        </span>
                        <span className="artman-tabular text-sm font-extrabold text-[#110F13]">
                          {formatToman(submittedOrder.finalTotal)}
                        </span>
                      </div>
                    </div>

                    <p className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-[12px] bg-[#F5F5F3] px-3 py-2 text-[11px] font-medium text-[#4B494E]">
                      <ShieldCheck
                        className="h-3.5 w-3.5 shrink-0 text-[#725E00]"
                        aria-hidden="true"
                      />
                      تسویه و هماهنگی چک خارج از سایت انجام می‌شود.
                    </p>

                    <div className="mt-5 grid w-full grid-cols-1 gap-2.5 sm:grid-cols-2">
                      <Link
                        ref={trackOrdersLinkRef}
                        href="/orders"
                        onClick={onClose}
                        className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-[14px] px-4 py-3 text-sm font-bold transition-colors hover:bg-[#A68E0C] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#110F13]"
                        style={{ backgroundColor: "#C9AF0F", color: "#110F13" }}
                      >
                        <Package className="h-4 w-4" aria-hidden="true" />
                        پیگیری سفارش‌ها
                      </Link>
                      <button
                        type="button"
                        onClick={onClose}
                        className="inline-flex min-h-[48px] cursor-pointer items-center justify-center gap-1.5 rounded-[14px] border border-[#E4E3DE] bg-[#FFFFFF] px-4 py-3 text-sm font-semibold text-[#110F13] transition-colors hover:bg-[#F5F5F3] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#110F13]"
                      >
                        بستن و ادامه خرید
                        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </motion.div>
              ) : (
                <motion.div
                  key="order-form"
                  initial={
                    prefersReduced ? { opacity: 1 } : { opacity: 0.9 }
                  }
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={
                    prefersReduced
                      ? { duration: 0 }
                      : { duration: 0.2, ease: ARTMAN_EASE }
                  }
                  className="flex min-h-0 flex-1 flex-col overflow-hidden"
                >
                  {/* Header */}
                  <div className="shrink-0 border-b border-[#E4E3DE] bg-[#FFFFFF] px-4 pt-3.5 pb-3.5 sm:px-6 sm:pt-4">
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <h2
                          id={titleId}
                          className="text-lg font-extrabold text-[#110F13]"
                        >
                          مرور و ثبت سفارش
                        </h2>
                        <p className="artman-tabular mt-0.5 text-xs font-medium text-[#4B494E]">
                          {cartonSummary.summaryLabel}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={onClose}
                        disabled={loading}
                        aria-label="بستن"
                        className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-[12px] border border-[#E4E3DE] bg-[#F5F5F3] text-[#110F13] transition-colors hover:bg-[#E4E3DE]/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#110F13] disabled:opacity-50"
                      >
                        <X className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>

                    {isAuthenticated && activeUser && (
                      <div className="mt-3 flex min-w-0 items-center gap-3 rounded-[14px] border border-[#E4E3DE] bg-[#F5F5F3] p-2.5">
                        {telegramUser?.photo_url ? (
                          <Image
                            src={telegramUser.photo_url}
                            alt="تصویر کاربر"
                            width={36}
                            height={36}
                            className="h-9 w-9 shrink-0 rounded-full border border-[#E3D47E] object-cover"
                          />
                        ) : (
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#E3D47E] bg-[#FBF7DF] text-sm font-bold text-[#110F13]">
                            {activeUser.first_name?.charAt(0) ||
                              activeUser.authPhone?.slice(-1) ||
                              activeUser.authEmail?.charAt(0)?.toUpperCase() ||
                              "آ"}
                          </div>
                        )}
                        <div className="min-w-0 flex-1 text-sm">
                          <p className="truncate font-bold text-[#110F13]">
                            {`${activeUser.first_name || ""} ${activeUser.last_name || ""}`.trim() ||
                              activeUser.authPhone ||
                              activeUser.authEmail ||
                              "مشتری آرتمن"}
                          </p>
                          <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-[#4B494E]">
                            {(activeUser.authPhone || user?.authPhone) && (
                              <span
                                dir="ltr"
                                className="artman-ltr inline-flex items-center gap-1.5 truncate"
                              >
                                {activeUser.authPhone || user?.authPhone}
                                {(activeUser.phoneVerified ||
                                  user?.phoneVerified) && (
                                  <span className="rounded-full bg-[#FBF7DF] px-2 py-0.5 text-[10px] font-bold text-[#725E00]">
                                    تأیید شده
                                  </span>
                                )}
                              </span>
                            )}
                            {!(activeUser.authPhone || user?.authPhone) &&
                              (activeUser.authEmail || user?.authEmail) && (
                                <span
                                  dir="ltr"
                                  className="artman-ltr inline-flex items-center gap-1.5 truncate"
                                >
                                  {activeUser.authEmail || user?.authEmail}
                                  {(activeUser.emailVerified ||
                                    user?.emailVerified) && (
                                    <span className="rounded-full bg-[#FBF7DF] px-2 py-0.5 text-[10px] font-bold text-[#725E00]">
                                      تأیید شده
                                    </span>
                                  )}
                                </span>
                              )}
                            {!(activeUser.authPhone || user?.authPhone) &&
                              !(activeUser.authEmail || user?.authEmail) &&
                              activeUser.username && (
                                <span className="artman-ltr truncate" dir="ltr">
                                  @{activeUser.username}
                                </span>
                              )}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Form */}
                  <form
                    onSubmit={handleConfirm}
                    noValidate
                    className="flex min-h-0 flex-1 flex-col overflow-hidden"
                  >
                    <div className="min-h-0 flex-1 space-y-5 overflow-x-hidden overflow-y-auto overscroll-contain bg-[#FFFFFF] px-4 py-4 sm:px-6 sm:py-5">
                      {/* Carton Summary */}
                      {cartItems.length > 0 && (
                        <section
                          aria-label="خلاصه کارتن‌های سفارش"
                          className="relative min-w-0 overflow-hidden rounded-[20px] border border-[#E4E3DE] bg-[#F5F5F3] p-4"
                        >
                          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                            <h3 className="flex items-center gap-1.5 text-sm font-bold text-[#110F13]">
                              <Package
                                className="h-4 w-4 text-[#725E00]"
                                aria-hidden="true"
                              />
                              اقلام کارتن
                            </h3>
                            <span className="artman-tabular inline-flex items-center gap-1 rounded-full border border-[#E3D47E] bg-[#FBF7DF] px-2.5 py-0.5 text-xs font-bold text-[#725E00]">
                              <AnimatedNumber
                                value={cartonSummary.totalCartons}
                                suffix=" کارتن"
                              />
                              {cartonSummary.totalPairs !== null && (
                                <>
                                  <span>،</span>
                                  <AnimatedNumber
                                    value={cartonSummary.totalPairs}
                                    suffix=" جفت"
                                  />
                                </>
                              )}
                            </span>
                          </div>

                          <ul className="space-y-2.5">
                            {cartItems.map((item, index) => {
                              const qty = Math.max(0, Number(item.quantity) || 0);
                              const unitPrice = Number(item.price) || 0;
                              const lineTotal = unitPrice * qty;
                              const pairsPerCarton = getPairsPerCarton(item);
                              const linePairs =
                                pairsPerCarton !== null
                                  ? pairsPerCarton * qty
                                  : null;
                              const sizeCounts =
                                Array.isArray(item.pairSizes) &&
                                item.pairSizes.length > 0
                                  ? getSizeCounts(item.pairSizes)
                                  : [];

                              return (
                                <li
                                  key={
                                    item.id ??
                                    `${item.productId ?? "item"}-${index}`
                                  }
                                  className="min-w-0 rounded-[16px] border border-[#E4E3DE] bg-[#FFFFFF] p-3"
                                >
                                  <div className="flex flex-wrap items-start justify-between gap-2">
                                    <p className="min-w-0 flex-1 text-sm leading-snug font-bold break-words text-[#110F13]">
                                      {item.name || "محصول"}
                                    </p>
                                    <span className="artman-tabular shrink-0 text-sm font-bold text-[#110F13]">
                                      {formatToman(lineTotal)}
                                    </span>
                                  </div>

                                  <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px]">
                                    <span className="rounded-full bg-[#F5F5F3] px-2 py-0.5 font-medium text-[#110F13]">
                                      رنگ: {item.color?.trim() || "نامشخص"}
                                    </span>
                                    <span className="artman-tabular rounded-full bg-[#FBF7DF] px-2 py-0.5 font-bold text-[#725E00]">
                                      {formatFa(qty)} کارتن
                                      {linePairs !== null
                                        ? ` (${formatFa(linePairs)} جفت)`
                                        : ""}
                                    </span>
                                  </div>

                                  {sizeCounts.length > 0 ? (
                                    <div className="mt-2 space-y-1">
                                      {item.size?.trim() && (
                                        <p className="text-[11px] leading-relaxed break-words text-[#4B494E]">
                                          ترکیب: {item.size.trim()}
                                        </p>
                                      )}
                                      <div className="artman-tabular flex flex-wrap gap-1">
                                        {sizeCounts.map(({ size, count }) => (
                                          <span
                                            key={`${index}-sz-${size}`}
                                            className="rounded-md border border-[#E4E3DE] bg-[#F5F5F3] px-1.5 py-0.5 text-[10px] font-semibold text-[#110F13]"
                                          >
                                            {formatFa(size)}: {formatFa(count)}
                                          </span>
                                        ))}
                                      </div>
                                    </div>
                                  ) : (
                                    <p className="mt-2 text-[11px] leading-relaxed break-words text-[#4B494E]">
                                      ترکیب: {item.size?.trim() || "ثبت نشده"}
                                    </p>
                                  )}
                                </li>
                              );
                            })}
                          </ul>

                          {/* Totals breakdown */}
                          <div className="artman-tabular mt-3.5 space-y-2 border-t border-[#E4E3DE] pt-3 text-xs">
                            <div className="flex flex-wrap items-center justify-between gap-2 text-[#4B494E]">
                              <span>جمع قبل از کد</span>
                              <span className="font-semibold text-[#110F13]">
                                <AnimatedNumber
                                  value={totalPrice}
                                  suffix=" تومان"
                                />
                              </span>
                            </div>

                            <div
                              className={`flex flex-wrap items-center justify-between gap-2 ${
                                loyaltyDiscount > 0
                                  ? "font-bold text-[#725E00]"
                                  : "text-[#4B494E]"
                              }`}
                            >
                              <span>
                                تخفیف کد وفاداری
                                {selectedCoupon
                                  ? selectedCoupon.rewardType === "FIXED_COUPON"
                                    ? " (ثابت)"
                                    : ` (${formatFa(selectedCoupon.percent)}٪)`
                                  : ""}
                              </span>
                              <span>
                                {loyaltyDiscount > 0 ? "−" : ""}
                                <AnimatedNumber
                                  value={loyaltyDiscount}
                                  suffix=" تومان"
                                />
                              </span>
                            </div>

                            {selectedTerm && (
                              <div className="flex flex-wrap items-center justify-between gap-2 text-[#4B494E]">
                                <span>شرایط تسویه</span>
                                <span className="rounded-full border border-[#E3D47E] bg-[#FFFFFF] px-2.5 py-0.5 font-bold text-[#110F13]">
                                  {selectedTerm.label}
                                </span>
                              </div>
                            )}

                            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E4E3DE] pt-2.5">
                              <span className="text-sm font-extrabold text-[#110F13]">
                                مبلغ نهایی سفارش
                              </span>
                              <div className="text-left">
                                <span className="block text-base font-extrabold text-[#110F13] sm:text-lg">
                                  <AnimatedNumber
                                    value={finalTotal}
                                    suffix=" تومان"
                                  />
                                </span>
                                <span className="block text-[11px] font-semibold text-[#725E00]">
                                  {formatMillionsLabel(finalTotal)}
                                </span>
                              </div>
                            </div>
                          </div>
                        </section>
                      )}

                      {/* Coupon selector */}
                      <section
                        aria-label="کد تخفیف شخصی"
                        className="min-w-0 rounded-[20px] border border-[#E4E3DE] bg-[#F5F5F3] p-4"
                      >
                        <label
                          htmlFor={loyaltySelectId}
                          className="mb-2 flex items-center gap-1.5 text-xs font-bold text-[#110F13]"
                        >
                          <Tag
                            className="h-3.5 w-3.5 text-[#725E00]"
                            aria-hidden="true"
                          />
                          کد تخفیف شخصی (جایزهٔ امتیاز و وفاداری)
                        </label>

                        {profileLoading ? (
                          <p className="text-xs text-[#4B494E]">
                            در حال بررسی کدهای تخفیف آمادهٔ مصرف...
                          </p>
                        ) : coupons.length === 0 ? (
                          <p className="text-xs leading-relaxed break-words text-[#4B494E]">
                            در حال حاضر کد تخفیف آمادهٔ مصرفی برای حساب شما
                            موجود نیست.
                          </p>
                        ) : (
                          <>
                            <select
                              id={loyaltySelectId}
                              name="loyaltyCode"
                              className="artman-select box-border min-h-11 w-full max-w-full min-w-0 rounded-[14px] border border-[#D0CFC8] bg-[#FFFFFF] px-3 py-2 text-xs font-medium text-[#110F13] outline-none focus:border-[#110F13] focus-visible:ring-2 focus-visible:ring-[#C9AF0F]/40 disabled:opacity-50"
                              value={loyaltyCode}
                              disabled={loading}
                              onChange={(event) =>
                                setLoyaltyCode(event.target.value)
                              }
                            >
                              <option value="">بدون کد تخفیف</option>
                              {coupons.map((c) => (
                                <option key={c.code} value={c.code}>
                                  {formatCouponOptionLabel(c)}
                                </option>
                              ))}
                            </select>
                            <AnimatePresence initial={false}>
                              {selectedCoupon && (
                                <motion.p
                                  key={selectedCoupon.code}
                                  initial={
                                    prefersReduced
                                      ? { opacity: 1 }
                                      : { opacity: 0, y: -4 }
                                  }
                                  animate={{ opacity: 1, y: 0 }}
                                  exit={{ opacity: 0, y: -4 }}
                                  transition={{
                                    duration: 0.2,
                                    ease: ARTMAN_EASE,
                                  }}
                                  className="mt-2.5 flex flex-wrap items-center gap-1 rounded-[12px] border border-[#E3D47E] bg-[#FBF7DF] px-3 py-2 text-xs leading-relaxed font-semibold break-words text-[#725E00]"
                                >
                                  <Check
                                    className="h-3.5 w-3.5 shrink-0"
                                    aria-hidden="true"
                                  />
                                  کد{" "}
                                  <span
                                    dir="ltr"
                                    className="font-mono font-bold text-[#110F13]"
                                  >
                                    {selectedCoupon.code}
                                  </span>{" "}
                                  اعمال شد: {formatToman(loyaltyDiscount)} تخفیف
                                </motion.p>
                              )}
                            </AnimatePresence>
                          </>
                        )}
                      </section>

                      {/* Offline Cash/Check terms cards */}
                      <section
                        aria-label="شرایط تسویه"
                        className="min-w-0 space-y-2.5"
                      >
                        <h3 className="flex items-center gap-1.5 text-sm font-bold text-[#110F13]">
                          <Wallet
                            className="h-4 w-4 text-[#725E00]"
                            aria-hidden="true"
                          />
                          شرایط تسویه
                        </h3>

                        {termsLoading ? (
                          <div className="rounded-[16px] border border-[#E4E3DE] bg-[#F5F5F3] p-3.5 text-xs text-[#4B494E]">
                            در حال دریافت شرایط تسویه...
                          </div>
                        ) : enabledTerms.length === 0 ? (
                          <p
                            role="alert"
                            className="rounded-[16px] border border-[var(--artman-status-danger-border)] bg-[var(--artman-status-danger-bg)] p-3.5 text-xs font-medium text-[var(--artman-status-danger-fg)]"
                          >
                            در حال حاضر هیچ روش تسویه‌ای فعال نیست. لطفاً با
                            پشتیبانی فروشگاه تماس بگیرید.
                          </p>
                        ) : (
                          <div
                            className={`grid gap-2.5 ${
                              enabledTerms.length === 1
                                ? "grid-cols-1"
                                : "grid-cols-1 sm:grid-cols-2"
                            }`}
                          >
                            {enabledTerms.map((term) => {
                              const active =
                                selectedTerm?.method === term.method;
                              const isCash = term.method === "CASH";
                              return (
                                <motion.button
                                  key={term.method}
                                  type="button"
                                  disabled={loading}
                                  whileTap={
                                    prefersReduced || loading
                                      ? undefined
                                      : { scale: 0.985 }
                                  }
                                  onClick={() => setPaymentMethod(term.method)}
                                  aria-pressed={active}
                                  className={`relative flex min-h-[44px] min-w-0 cursor-pointer flex-col items-start gap-1.5 rounded-[18px] border p-3.5 text-right transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#110F13] disabled:cursor-not-allowed disabled:opacity-45 ${
                                    active
                                      ? "border-[#C9AF0F] bg-[#FBF7DF] shadow-[0_6px_18px_rgba(201,175,15,0.16)]"
                                      : "border-[#E4E3DE] bg-[#FFFFFF] hover:border-[#110F13]/40"
                                  }`}
                                >
                                  <div className="flex w-full items-center justify-between gap-2">
                                    <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#110F13]">
                                      {isCash ? (
                                        <Wallet
                                          className="h-3.5 w-3.5 text-[#725E00]"
                                          aria-hidden="true"
                                        />
                                      ) : (
                                        <FileText
                                          className="h-3.5 w-3.5 text-[#725E00]"
                                          aria-hidden="true"
                                        />
                                      )}
                                      {term.label}
                                    </span>
                                    <span
                                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors ${
                                        active
                                          ? "border-[#110F13] bg-[#110F13] text-[#C9AF0F]"
                                          : "border-[#D0CFC8] bg-[#FFFFFF]"
                                      }`}
                                      aria-hidden="true"
                                    >
                                      {active && (
                                        <Check
                                          className="h-3 w-3"
                                          strokeWidth={3}
                                        />
                                      )}
                                    </span>
                                  </div>
                                  <p className="text-[11px] leading-relaxed break-words text-[#4B494E]">
                                    {term.description}
                                  </p>
                                </motion.button>
                              );
                            })}
                          </div>
                        )}

                        <p className="flex items-center gap-2 rounded-[14px] border border-[#E4E3DE] bg-[#F5F5F3] px-3.5 py-2.5 text-xs leading-relaxed font-semibold break-words text-[#110F13]">
                          <ShieldCheck
                            className="h-4 w-4 shrink-0 text-[#725E00]"
                            aria-hidden="true"
                          />
                          تسویه و هماهنگی چک خارج از سایت انجام می‌شود.
                        </p>
                      </section>

                      {/* Recipient details */}
                      <section
                        aria-label="اطلاعات گیرنده"
                        className="min-w-0 space-y-3.5"
                      >
                        <h3 className="flex items-center gap-1.5 text-sm font-bold text-[#110F13]">
                          <MapPin
                            className="h-4 w-4 text-[#725E00]"
                            aria-hidden="true"
                          />
                          اطلاعات تحویل و گیرنده
                        </h3>

                        <div>
                          <label
                            htmlFor={nameId}
                            className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-[#110F13]"
                          >
                            <User
                              className="h-3.5 w-3.5 text-[#4B494E]"
                              aria-hidden="true"
                            />
                            نام و نام خانوادگی گیرنده *
                          </label>
                          <input
                            ref={nameInputRef}
                            id={nameId}
                            type="text"
                            autoComplete="name"
                            required
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            placeholder="مثلاً علی رضایی"
                            disabled={loading}
                            className="box-border min-h-[46px] w-full max-w-full min-w-0 rounded-[14px] border border-[#E4E3DE] bg-[#F5F5F3] px-3.5 py-2.5 text-sm text-[#110F13] placeholder:text-[#4B494E]/65 transition outline-none focus:border-[#110F13] focus:bg-[#FFFFFF] focus-visible:ring-2 focus-visible:ring-[#C9AF0F]/45 disabled:opacity-50"
                          />
                        </div>

                        <div>
                          <label
                            htmlFor={phoneId}
                            className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-[#110F13]"
                          >
                            <Phone
                              className="h-3.5 w-3.5 text-[#4B494E]"
                              aria-hidden="true"
                            />
                            شماره تماس *
                          </label>
                          <input
                            ref={phoneInputRef}
                            id={phoneId}
                            type="tel"
                            inputMode="tel"
                            autoComplete="tel"
                            dir="ltr"
                            required
                            value={phone}
                            onChange={(e) => setPhone(e.target.value)}
                            placeholder="09123456789"
                            disabled={loading}
                            className="artman-ltr artman-tabular box-border min-h-[46px] w-full max-w-full min-w-0 rounded-[14px] border border-[#E4E3DE] bg-[#F5F5F3] px-3.5 py-2.5 text-sm text-[#110F13] placeholder:text-[#4B494E]/65 transition outline-none focus:border-[#110F13] focus:bg-[#FFFFFF] focus-visible:ring-2 focus-visible:ring-[#C9AF0F]/45 disabled:opacity-50"
                          />
                        </div>

                        <div>
                          <label
                            htmlFor={addressId}
                            className="mb-1.5 block text-xs font-bold text-[#110F13]"
                          >
                            نشانی گیرنده *
                          </label>
                          <textarea
                            ref={addressInputRef}
                            id={addressId}
                            name="address"
                            rows={3}
                            autoComplete="street-address"
                            required
                            aria-invalid={showEmptyAddressHint}
                            aria-describedby={
                              showEmptyAddressHint
                                ? `${addressErrorId}${error ? ` ${errorId}` : ""}`
                                : error
                                  ? errorId
                                  : undefined
                            }
                            value={address}
                            onBlur={() => setAddressTouched(true)}
                            onChange={(e) => {
                              setAddress(e.target.value);
                              if (
                                error === "نشانی گیرنده الزامی است" &&
                                e.target.value.trim()
                              ) {
                                setError("");
                              }
                            }}
                            placeholder="استان، شهر، خیابان، پلاک، واحد و کد پستی"
                            disabled={loading}
                            className={`box-border w-full max-w-full min-w-0 resize-y rounded-[14px] border px-3.5 py-2.5 text-sm leading-relaxed text-[#110F13] placeholder:text-[#4B494E]/65 transition outline-none focus:border-[#110F13] focus:bg-[#FFFFFF] focus-visible:ring-2 focus-visible:ring-[#C9AF0F]/45 disabled:opacity-50 ${
                              showEmptyAddressHint
                                ? "border-[var(--artman-status-danger-fg)] bg-[var(--artman-status-danger-bg)]/40"
                                : "border-[#E4E3DE] bg-[#F5F5F3]"
                            }`}
                          />
                          {showEmptyAddressHint && (
                            <p
                              id={addressErrorId}
                              className="mt-1.5 text-xs font-medium text-[var(--artman-status-danger-fg)]"
                            >
                              نشانی گیرنده برای ثبت سفارش الزامی است.
                            </p>
                          )}
                        </div>

                        {error && (
                          <div
                            id={errorId}
                            role="alert"
                            className="space-y-2 rounded-[14px] border border-[var(--artman-status-danger-border)] bg-[var(--artman-status-danger-bg)] p-3 text-xs font-medium break-words text-[var(--artman-status-danger-fg)]"
                          >
                            <p>⚠️ {error}</p>
                            {!isAuthenticated && (
                              <Link
                                href="/login?next=/cart?checkout=1"
                                onClick={onClose}
                                className="inline-flex min-h-10 items-center rounded-[12px] bg-[#110F13] px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-[#242129]"
                              >
                                ورود به حساب
                              </Link>
                            )}
                          </div>
                        )}
                      </section>
                    </div>

                    {/* Sticky Footer Actions */}
                    <div className="shrink-0 space-y-2 border-t border-[#E4E3DE] bg-[#FFFFFF] px-4 py-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] sm:px-6 sm:py-4">
                      <div className="flex items-center justify-between gap-2 pb-1 text-xs">
                        <span className="font-medium text-[#4B494E]">
                          مبلغ نهایی قابل تسویه
                        </span>
                        <span className="artman-tabular text-sm font-extrabold text-[#110F13]">
                          <AnimatedNumber value={finalTotal} suffix=" تومان" />
                        </span>
                      </div>

                      <div className="grid grid-cols-[1fr_auto] gap-2.5">
                        <motion.button
                          type="submit"
                          disabled={submitDisabled}
                          whileTap={
                            prefersReduced || submitDisabled
                              ? undefined
                              : { scale: 0.98 }
                          }
                          style={
                            !submitDisabled
                              ? {
                                  backgroundColor: "#C9AF0F",
                                  color: "#110F13",
                                }
                              : undefined
                          }
                          className="flex min-h-[50px] w-full cursor-pointer items-center justify-center gap-2 rounded-[14px] py-3 text-sm font-extrabold transition-colors hover:bg-[#A68E0C] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#110F13] disabled:cursor-not-allowed disabled:bg-[#E4E3DE] disabled:text-[#4B494E]"
                        >
                          {loading ? (
                            <>
                              <div className="h-4 w-4 animate-spin rounded-full border-2 border-[#110F13] border-t-transparent" />
                              در حال ثبت سفارش...
                            </>
                          ) : (
                            <>
                              <Check
                                className="h-4.5 w-4.5 shrink-0"
                                strokeWidth={2.75}
                                aria-hidden="true"
                              />
                              ثبت سفارش
                            </>
                          )}
                        </motion.button>

                        <button
                          type="button"
                          onClick={onClose}
                          disabled={loading}
                          className="min-h-[50px] cursor-pointer rounded-[14px] border border-[#E4E3DE] bg-[#F5F5F3] px-4 py-2.5 text-sm font-semibold text-[#110F13] transition-colors hover:bg-[#E4E3DE]/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#110F13] disabled:opacity-50"
                        >
                          انصراف
                        </button>
                      </div>
                    </div>
                  </form>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
