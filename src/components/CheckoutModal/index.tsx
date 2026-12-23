"use client";

import {
  useState,
  useEffect,
  useId,
  useMemo,
  useRef,
  type FormEvent,
} from "react";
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
  telegramUser,
}: CheckoutModalProps) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<"CASH" | "CHECK">("CASH");
  const [checkoutTerms, setCheckoutTerms] =
    useState<PublicCheckoutTerms | null>(null);
  const [termsLoading, setTermsLoading] = useState(false);
  const [coupons, setCoupons] = useState<LoyaltyCouponItem[]>([]);
  const [loyaltyCode, setLoyaltyCode] = useState("");
  const [profileLoading, setProfileLoading] = useState(false);
  const [addressTouched, setAddressTouched] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const submittingRef = useRef(false);
  const nameInputRef = useRef<HTMLInputElement>(null);
  const phoneInputRef = useRef<HTMLInputElement>(null);
  const addressInputRef = useRef<HTMLTextAreaElement>(null);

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

  useEffect(() => {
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

    setError("");
    setAddressTouched(false);

    const timer = window.setTimeout(() => {
      if (fullName) {
        addressInputRef.current?.focus();
      } else {
        nameInputRef.current?.focus();
      }
    }, 0);

    return () => window.clearTimeout(timer);
  }, [activeUser, user?.authPhone, telegramUser?.authPhone, isOpen, totalPrice]);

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
    setLoyaltyCode("");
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
        const list =
          p?.loyaltyCoupons ??
          (Array.isArray(data.loyaltyCoupons)
            ? data.loyaltyCoupons.filter((c: LoyaltyCouponItem) => !c.isUsed)
            : []);
        setCoupons(Array.isArray(list) ? list : []);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setProfileLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, isAuthenticated]);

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

  if (!isOpen) return null;

  const trimmedName = name.trim();
  const normalizedPhone = normalizeDigits(phone).replace(/\s/g, "").trim();
  const trimmedAddress = address.trim();
  const showEmptyAddressHint =
    !trimmedAddress && (addressTouched || error === "نشانی گیرنده الزامی است");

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
          ? "در حال دریافت شرایط پرداخت؛ لطفاً لحظه‌ای صبر کنید"
          : "در حال حاضر هیچ شرایط پرداختی فعال نیست",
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
      setError("شماره تماس معتبر نیست (مثال: 09123456789)");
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

      setName("");
      setPhone("");
      setAddress("");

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

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-50 flex items-end justify-center overflow-x-hidden bg-[#110F13]/60 p-2 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={() => {
        if (!loading) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92dvh] w-full max-w-md min-w-0 flex-col overflow-hidden rounded-[20px] border border-[var(--artman-sand-strong)] bg-[var(--artman-white)] text-[var(--artman-charcoal)] shadow-[var(--artman-shadow-card)]"
      >
        <div className="artman-gold-bar shrink-0" aria-hidden="true" />

        <div className="shrink-0 border-b border-[var(--artman-border)] bg-[var(--artman-sand-soft)] px-4 py-3.5 sm:px-5 sm:py-4">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <h2
                id={titleId}
                className="text-lg font-bold text-[var(--artman-charcoal)]"
              >
                مرور و ثبت سفارش
              </h2>
              <p className="artman-tabular mt-0.5 text-xs font-medium text-[var(--artman-ink-muted)]">
                {cartonSummary.summaryLabel}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              aria-label="بستن"
              className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-[12px] border border-[var(--artman-sand-strong)] bg-[var(--artman-white)] text-[var(--artman-charcoal)] transition hover:bg-[var(--artman-sand)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--artman-charcoal)] disabled:opacity-50"
            >
              ✕
            </button>
          </div>

          {isAuthenticated && activeUser && (
            <div className="mt-3 flex min-w-0 items-center gap-3 rounded-[14px] border border-[var(--artman-border)] bg-[var(--artman-white)] p-2.5">
              {telegramUser?.photo_url ? (
                <Image
                  src={telegramUser.photo_url}
                  alt="تصویر کاربر"
                  width={36}
                  height={36}
                  className="h-9 w-9 shrink-0 rounded-full border border-[var(--artman-gold-border)] object-cover"
                />
              ) : (
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--artman-gold-border)] bg-[var(--artman-gold-soft)] text-sm font-bold text-[var(--artman-charcoal)]">
                  {activeUser.first_name?.charAt(0) ||
                    activeUser.authPhone?.slice(-1) ||
                    activeUser.authEmail?.charAt(0)?.toUpperCase() ||
                    "👤"}
                </div>
              )}
              <div className="min-w-0 flex-1 text-sm">
                <p className="truncate font-semibold text-[var(--artman-charcoal)]">
                  {`${activeUser.first_name || ""} ${activeUser.last_name || ""}`.trim() ||
                    activeUser.authPhone ||
                    activeUser.authEmail ||
                    "مشتری"}
                </p>
                <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-[var(--artman-ink-muted)]">
                  {(activeUser.authPhone || user?.authPhone) && (
                    <span
                      dir="ltr"
                      className="artman-ltr inline-flex items-center gap-1 truncate"
                    >
                      {activeUser.authPhone || user?.authPhone}
                      {(activeUser.phoneVerified || user?.phoneVerified) && (
                        <span className="rounded bg-[var(--artman-gold-soft)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--artman-gold-ink)]">
                          تأیید شده
                        </span>
                      )}
                    </span>
                  )}
                  {!(activeUser.authPhone || user?.authPhone) &&
                    (activeUser.authEmail || user?.authEmail) && (
                      <span
                        dir="ltr"
                        className="artman-ltr inline-flex items-center gap-1 truncate"
                      >
                        {activeUser.authEmail || user?.authEmail}
                        {(activeUser.emailVerified || user?.emailVerified) && (
                          <span className="rounded bg-[var(--artman-gold-soft)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--artman-gold-ink)]">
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

        <form
          onSubmit={handleConfirm}
          noValidate
          className="flex min-h-0 flex-1 flex-col overflow-hidden"
        >
          <div className="min-h-0 flex-1 space-y-4 overflow-x-hidden overflow-y-auto overscroll-contain bg-[var(--artman-white)] px-4 py-4 sm:px-5">
            {cartItems.length > 0 && (
              <section
                aria-label="خلاصه کارتن‌های سفارش"
                className="min-w-0 rounded-[16px] border border-[var(--artman-gold-border)] bg-[var(--artman-gold-soft)]/55 p-3.5"
              >
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-[var(--artman-charcoal)]">
                    خلاصه سفارش
                  </h3>
                  <span className="artman-tabular rounded-full border border-[var(--artman-gold-border)] bg-[var(--artman-white)] px-2.5 py-1 text-xs font-bold text-[var(--artman-gold-ink)]">
                    {cartonSummary.summaryLabel}
                  </span>
                </div>

                <ul className="space-y-2.5">
                  {cartItems.map((item, index) => {
                    const qty = Math.max(0, Number(item.quantity) || 0);
                    const unitPrice = Number(item.price) || 0;
                    const lineTotal = unitPrice * qty;
                    const pairsPerCarton = getPairsPerCarton(item);
                    const linePairs =
                      pairsPerCarton !== null ? pairsPerCarton * qty : null;
                    const sizeCounts =
                      Array.isArray(item.pairSizes) && item.pairSizes.length > 0
                        ? getSizeCounts(item.pairSizes)
                        : [];

                    return (
                      <li
                        key={item.id ?? `${item.productId ?? "item"}-${index}`}
                        className="min-w-0 rounded-[14px] border border-[var(--artman-border)] bg-[var(--artman-white)] p-3"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <p className="min-w-0 flex-1 text-sm font-bold break-words text-[var(--artman-charcoal)]">
                            {item.name || "محصول"}
                          </p>
                          <span className="artman-tabular shrink-0 text-sm font-bold text-[var(--artman-charcoal)]">
                            {formatToman(lineTotal)}
                          </span>
                        </div>

                        <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs">
                          <span className="rounded-full border border-[var(--artman-border)] bg-[var(--artman-sand-soft)] px-2 py-0.5 text-[var(--artman-charcoal)]">
                            رنگ: {item.color?.trim() || "نامشخص"}
                          </span>
                          <span className="artman-tabular rounded-full border border-[var(--artman-border)] bg-[var(--artman-sand-soft)] px-2 py-0.5 text-[var(--artman-ink-muted)]">
                            {formatFa(qty)} کارتن
                            {linePairs !== null
                              ? ` (${formatFa(linePairs)} جفت)`
                              : ""}
                          </span>
                        </div>

                        {sizeCounts.length > 0 ? (
                          <div className="mt-2 space-y-1">
                            {item.size?.trim() && (
                              <p className="text-xs leading-relaxed break-words text-[var(--artman-ink-muted)]">
                                ترکیب: {item.size.trim()}
                              </p>
                            )}
                            <div className="artman-tabular flex flex-wrap gap-1">
                              {sizeCounts.map(({ size, count }) => (
                                <span
                                  key={`${index}-sz-${size}`}
                                  className="rounded-md border border-[var(--artman-border)] bg-[var(--artman-sand-soft)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--artman-charcoal)]"
                                >
                                  سایز {formatFa(size)}: {formatFa(count)} جفت
                                </span>
                              ))}
                            </div>
                          </div>
                        ) : (
                          <p className="mt-2 text-xs leading-relaxed break-words text-[var(--artman-ink-muted)]">
                            ترکیب: {item.size?.trim() || "ثبت نشده"}
                          </p>
                        )}
                      </li>
                    );
                  })}
                </ul>

                <div className="artman-tabular mt-3 space-y-2 border-t border-[var(--artman-gold-border)] pt-3 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--artman-ink-muted)]">
                    <span>جمع کارتن و جفت</span>
                    <span className="font-bold text-[var(--artman-charcoal)]">
                      {cartonSummary.summaryLabel}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--artman-ink-muted)]">
                    <span>جمع قبل از کد</span>
                    <span className="font-semibold text-[var(--artman-charcoal)]">
                      {formatToman(totalPrice)}
                    </span>
                  </div>
                  <div
                    className={`flex flex-wrap items-center justify-between gap-2 text-xs ${
                      loyaltyDiscount > 0
                        ? "font-semibold text-[var(--artman-gold-ink)]"
                        : "text-[var(--artman-ink-muted)]"
                    }`}
                  >
                    <span>
                      تخفیف کد وفاداری
                      {selectedCoupon
                        ? selectedCoupon.rewardType === "FIXED_COUPON"
                          ? " (مبلغ ثابت)"
                          : ` (${formatFa(selectedCoupon.percent)}٪)`
                        : ""}
                    </span>
                    <span className="font-semibold">
                      {loyaltyDiscount > 0
                        ? `−${formatToman(loyaltyDiscount)}`
                        : formatToman(0)}
                    </span>
                  </div>
                  {selectedTerm && (
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--artman-ink-muted)]">
                      <span>شرایط تسویه انتخاب‌شده</span>
                      <span className="rounded-full border border-[var(--artman-gold-border)] bg-[var(--artman-white)] px-2 py-0.5 font-bold text-[var(--artman-charcoal)]">
                        {selectedTerm.label}
                      </span>
                    </div>
                  )}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--artman-gold-border)]/80 pt-2 font-bold">
                    <span className="text-[var(--artman-charcoal)]">
                      مبلغ نهایی قابل پرداخت
                    </span>
                    <div className="text-left">
                      <span className="block text-base text-[var(--artman-charcoal)]">
                        {formatToman(finalTotal)}
                      </span>
                      <span className="block text-xs font-medium text-[var(--artman-ink-muted)]">
                        {formatMillionsLabel(finalTotal)}
                      </span>
                    </div>
                  </div>
                </div>
              </section>
            )}

            <section
              aria-label="کد تخفیف شخصی"
              className="min-w-0 rounded-[16px] border border-[var(--artman-border)] bg-[var(--artman-sand-soft)] p-3.5"
            >
              <label
                htmlFor={loyaltySelectId}
                className="mb-2 block text-xs font-bold text-[var(--artman-charcoal)]"
              >
                کد تخفیف شخصی (جایزهٔ امتیاز و وفاداری)
              </label>

              {profileLoading ? (
                <p className="text-xs text-[var(--artman-ink-muted)]">
                  در حال بررسی کدهای تخفیف آمادهٔ مصرف...
                </p>
              ) : coupons.length === 0 ? (
                <p className="text-xs leading-relaxed break-words text-[var(--artman-ink-muted)]">
                  در حال حاضر کد تخفیف آمادهٔ مصرفی برای حساب شما موجود نیست.
                </p>
              ) : (
                <>
                  <select
                    id={loyaltySelectId}
                    name="loyaltyCode"
                    className="box-border min-h-11 w-full max-w-full min-w-0 rounded-[12px] border border-[var(--artman-sand-strong)] bg-[var(--artman-white)] px-3 py-2 text-xs text-[var(--artman-charcoal)] outline-none focus:border-[var(--artman-charcoal)] focus-visible:ring-2 focus-visible:ring-[var(--artman-gold)]/50 disabled:opacity-50"
                    value={loyaltyCode}
                    disabled={loading}
                    onChange={(event) => setLoyaltyCode(event.target.value)}
                  >
                    <option value="">بدون کد تخفیف</option>
                    {coupons.map((c) => (
                      <option key={c.code} value={c.code}>
                        {formatCouponOptionLabel(c)}
                      </option>
                    ))}
                  </select>
                  {selectedCoupon && (
                    <p className="mt-2 text-xs leading-relaxed font-medium break-words text-[var(--artman-gold-ink)]">
                      کد{" "}
                      <span dir="ltr" className="font-mono font-bold">
                        {selectedCoupon.code}
                      </span>{" "}
                      {selectedCoupon.label?.trim()
                        ? `(${selectedCoupon.label.trim()}) `
                        : ""}
                      اعمال شد: {formatToman(loyaltyDiscount)} تخفیف
                    </p>
                  )}
                </>
              )}
            </section>

            <section aria-label="شرایط تسویه" className="min-w-0 space-y-2.5">
              <h3 className="text-sm font-bold text-[var(--artman-charcoal)]">
                شرایط تسویه
              </h3>

              {termsLoading ? (
                <p className="rounded-[12px] border border-[var(--artman-border)] bg-[var(--artman-sand-soft)] p-3 text-xs text-[var(--artman-ink-muted)]">
                  در حال دریافت شرایط تسویه...
                </p>
              ) : enabledTerms.length === 0 ? (
                <p
                  role="alert"
                  className="rounded-[12px] border border-[var(--artman-status-danger-border)] bg-[var(--artman-status-danger-bg)] p-3 text-xs font-medium text-[var(--artman-status-danger-fg)]"
                >
                  در حال حاضر هیچ روش تسویه‌ای فعال نیست. لطفاً با پشتیبانی
                  فروشگاه تماس بگیرید.
                </p>
              ) : (
                <>
                  <div
                    className={`grid gap-2 ${
                      enabledTerms.length === 1 ? "grid-cols-1" : "grid-cols-2"
                    }`}
                  >
                    {enabledTerms.map((term) => {
                      const active = selectedTerm?.method === term.method;
                      return (
                        <button
                          key={term.method}
                          type="button"
                          disabled={loading}
                          onClick={() => setPaymentMethod(term.method)}
                          aria-pressed={active}
                          style={
                            active
                              ? {
                                  backgroundColor: "#C9AF0F",
                                  color: "#110F13",
                                  borderColor: "#A68E0C",
                                }
                              : undefined
                          }
                          className={`min-h-[44px] min-w-0 cursor-pointer rounded-[12px] border px-3 py-2.5 text-xs font-bold transition ${
                            active
                              ? "border-[var(--artman-gold-hover)] bg-[var(--artman-gold)] text-[var(--artman-charcoal)] shadow-sm"
                              : "border-[var(--artman-sand-strong)] bg-[var(--artman-white)] text-[var(--artman-charcoal)] hover:border-[var(--artman-charcoal)]"
                          } disabled:cursor-not-allowed disabled:opacity-45`}
                        >
                          <span className="block break-words">{term.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  {selectedTerm && (
                    <div className="rounded-[12px] border border-[var(--artman-gold-border)] bg-[var(--artman-gold-soft)]/70 p-3 text-xs leading-relaxed break-words text-[var(--artman-charcoal)]">
                      <p className="font-bold text-[var(--artman-charcoal)]">
                        {selectedTerm.label}
                      </p>
                      <p className="mt-1 text-[var(--artman-ink-muted)]">
                        {selectedTerm.description}
                      </p>
                    </div>
                  )}
                </>
              )}

              <p className="rounded-[12px] border border-[var(--artman-sand-strong)] bg-[var(--artman-sand-soft)] px-3 py-2.5 text-xs leading-relaxed font-semibold break-words text-[var(--artman-charcoal)]">
                تسویه و هماهنگی چک خارج از سایت انجام می‌شود.
              </p>
            </section>

            <section aria-label="اطلاعات گیرنده" className="min-w-0 space-y-3">
              <div>
                <label
                  htmlFor={nameId}
                  className="mb-1.5 block text-sm font-semibold text-[var(--artman-charcoal)]"
                >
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
                  className="box-border min-h-[44px] w-full max-w-full min-w-0 rounded-[12px] border border-[var(--artman-sand-strong)] bg-[var(--artman-white)] px-3.5 py-2.5 text-sm text-[var(--artman-charcoal)] placeholder:text-[var(--artman-ink-muted)]/70 transition outline-none focus:border-[var(--artman-charcoal)] focus-visible:ring-2 focus-visible:ring-[var(--artman-gold)]/50 disabled:opacity-50"
                />
              </div>

              <div>
                <label
                  htmlFor={phoneId}
                  className="mb-1.5 block text-sm font-semibold text-[var(--artman-charcoal)]"
                >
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
                  className="artman-ltr artman-tabular box-border min-h-[44px] w-full max-w-full min-w-0 rounded-[12px] border border-[var(--artman-sand-strong)] bg-[var(--artman-white)] px-3.5 py-2.5 text-sm text-[var(--artman-charcoal)] placeholder:text-[var(--artman-ink-muted)]/70 transition outline-none focus:border-[var(--artman-charcoal)] focus-visible:ring-2 focus-visible:ring-[var(--artman-gold)]/50 disabled:opacity-50"
                />
              </div>

              <div>
                <label
                  htmlFor={addressId}
                  className="mb-1.5 block text-sm font-semibold text-[var(--artman-charcoal)]"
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
                  className={`box-border w-full max-w-full min-w-0 resize-y rounded-[12px] border bg-[var(--artman-white)] px-3.5 py-2.5 text-sm leading-relaxed text-[var(--artman-charcoal)] placeholder:text-[var(--artman-ink-muted)]/70 transition outline-none focus:border-[var(--artman-charcoal)] focus-visible:ring-2 focus-visible:ring-[var(--artman-gold)]/50 disabled:opacity-50 ${
                    showEmptyAddressHint
                      ? "border-[var(--artman-status-danger-fg)]"
                      : "border-[var(--artman-sand-strong)]"
                  }`}
                />
                {showEmptyAddressHint && (
                  <p
                    id={addressErrorId}
                    className="mt-1 text-xs font-medium text-[var(--artman-status-danger-fg)]"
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
                      className="inline-flex min-h-10 items-center rounded-[10px] bg-[var(--artman-charcoal)] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[var(--artman-charcoal-soft)]"
                    >
                      ورود به حساب
                    </Link>
                  )}
                </div>
              )}
            </section>
          </div>

          <div className="shrink-0 space-y-2.5 border-t border-[var(--artman-border)] bg-[var(--artman-sand-soft)] px-4 py-3.5 sm:px-5 sm:py-4">
            {(() => {
              const submitDisabled =
                loading ||
                cartItems.length === 0 ||
                termsLoading ||
                !selectedTerm;
              return (
                <button
                  type="submit"
                  disabled={submitDisabled}
                  style={
                    !submitDisabled
                      ? { backgroundColor: "#C9AF0F", color: "#110F13" }
                      : undefined
                  }
                  className="flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-[14px] bg-[var(--artman-gold)] py-3 text-sm font-bold text-[var(--artman-charcoal)] transition hover:bg-[var(--artman-gold-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--artman-charcoal)] disabled:cursor-not-allowed disabled:bg-[var(--artman-sand-strong)] disabled:text-[var(--artman-ink-muted)]"
                >
                  {loading ? (
                    <>
                      <div className="h-4 w-4 animate-spin rounded-full border-2 border-[var(--artman-charcoal)] border-t-transparent" />
                      در حال ثبت سفارش...
                    </>
                  ) : (
                    <>
                      <svg
                        className="h-5 w-5 shrink-0"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                        aria-hidden="true"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2.5}
                          d="M5 13l4 4L19 7"
                        />
                      </svg>
                      ثبت سفارش
                    </>
                  )}
                </button>
              );
            })()}

            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="min-h-[44px] w-full cursor-pointer rounded-[14px] border border-[var(--artman-sand-strong)] bg-[var(--artman-white)] py-2.5 text-sm font-semibold text-[var(--artman-charcoal)] transition hover:bg-[var(--artman-sand)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--artman-charcoal)] disabled:opacity-50"
            >
              انصراف
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
