"use client";

import { useState, useEffect, useId, useMemo, useRef, type FormEvent } from "react";
import { useAuth } from "@/contexts/AuthContext";
import Image from "next/image";
import type { LoyaltyCouponItem, PaymentMethod } from "@/types/order";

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
    first_name?: string;
    last_name?: string;
    username?: string;
    photo_url?: string;
    id?: number;
  } | null;
}

interface AccountCreditInfo {
  isVerified: boolean;
  creditLimit: number;
  creditUsed: number;
  availableCredit: number;
  successfulOrdersCount: number;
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
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("CASH");
  const [checkNumber, setCheckNumber] = useState("");
  const [checkAmount, setCheckAmount] = useState("");
  const [checkDueDate, setCheckDueDate] = useState("");
  const [bankName, setBankName] = useState("");
  const [coupons, setCoupons] = useState<LoyaltyCouponItem[]>([]);
  const [loyaltyCode, setLoyaltyCode] = useState("");
  const [profileLoading, setProfileLoading] = useState(false);
  const [addressTouched, setAddressTouched] = useState(false);
  const selectedCoupon = coupons.find((coupon) => coupon.code === loyaltyCode);
  const loyaltyDiscount = selectedCoupon
    ? Math.floor((totalPrice * selectedCoupon.percent) / 100)
    : 0;
  const finalTotal = Math.max(0, totalPrice - loyaltyDiscount);
  const [accountInfo, setAccountInfo] = useState<AccountCreditInfo | null>(null);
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
  const checkNumberId = useId();
  const checkAmountId = useId();
  const checkDueDateId = useId();
  const bankNameId = useId();
  const errorId = useId();

  const { isTelegram, isAuthenticated } = useAuth();

  const cartonSummary = useMemo(() => summarizeCartons(cartItems), [cartItems]);

  useEffect(() => {
    if (!isOpen) return;
    const fullName = telegramUser
      ? `${telegramUser.first_name || ""} ${telegramUser.last_name || ""}`.trim()
      : "";
    if (fullName) {
      setName((prev) => prev || fullName);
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
  }, [telegramUser, isOpen, totalPrice]);

  useEffect(() => {
    if (isOpen) setCheckAmount(String(finalTotal));
  }, [finalTotal, isOpen]);

  useEffect(() => {
    setCoupons([]);
    setLoyaltyCode("");
    setAccountInfo(null);
    if (!isOpen || !isAuthenticated) {
      setProfileLoading(false);
      return;
    }
    let cancelled = false;
    setProfileLoading(true);
    fetch("/api/profile", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (cancelled || !data) return;
        const p = data.profile ?? data.data?.profile;
        if (p) {
          setCoupons(Array.isArray(p.loyaltyCoupons) ? p.loyaltyCoupons : []);
          setAccountInfo({
            isVerified: Boolean(p.isVerified),
            creditLimit: Number(p.creditLimit) || 0,
            creditUsed: Number(p.creditUsed) || 0,
            availableCredit: Number(p.availableCredit) || 0,
            successfulOrdersCount: Number(p.successfulOrdersCount) || 0,
          });
        }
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

  const creditDisabledReason = !accountInfo
    ? profileLoading
      ? "در حال بررسی وضعیت اعتبار..."
      : "اطلاعات اعتبار حساب در دسترس نیست"
    : !accountInfo.isVerified
      ? "خرید اعتباری پس از احراز هویت فعال می‌شود"
      : accountInfo.creditLimit <= 0
        ? "سقف اعتبار برای حساب شما تنظیم نشده است"
        : accountInfo.availableCredit < finalTotal
          ? `ماندهٔ اعتبار (${formatFa(accountInfo.availableCredit)} ت) کمتر از مبلغ نهایی سفارش است`
          : null;

  const trimmedName = name.trim();
  const normalizedPhone = normalizeDigits(phone).replace(/\s/g, "").trim();
  const trimmedAddress = address.trim();
  const normalizedCheckNumber = normalizeDigits(checkNumber).trim();
  const parsedCheckAmount = Number(normalizeDigits(checkAmount).replace(/[,،\s]/g, ""));
  const showEmptyAddressHint =
    !trimmedAddress && (addressTouched || error === "نشانی گیرنده الزامی است");

  const handleConfirm = async (event?: FormEvent) => {
    event?.preventDefault();

    if (submittingRef.current || loading) return;

    if (!isAuthenticated) {
      setError("برای ثبت سفارش لطفاً از طریق تلگرام وارد شوید");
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

    if (paymentMethod === "CHECK") {
      if (normalizedCheckNumber.length < 4) {
        setError("شماره/شناسه چک را به‌صورت کامل وارد کنید");
        return;
      }
      if (!Number.isFinite(parsedCheckAmount) || Math.abs(parsedCheckAmount - finalTotal) > 0.01) {
        setError("مبلغ چک باید با مبلغ نهایی سفارش برابر باشد");
        return;
      }
      if (!checkDueDate.trim()) {
        setError("تاریخ سررسید چک الزامی است");
        return;
      }
    }

    if (paymentMethod === "CREDIT" && creditDisabledReason) {
      setError(creditDisabledReason);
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
        paymentMethod,
        ...(paymentMethod === "CHECK"
          ? {
              checkNumber: normalizedCheckNumber,
              checkAmount: parsedCheckAmount,
              checkDueDate,
              bankName: bankName.trim() || undefined,
            }
          : {}),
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
      setCheckNumber("");
      setCheckDueDate("");
      setBankName("");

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
      className="fixed inset-0 z-50 flex items-end justify-center overflow-x-hidden bg-black/75 p-2 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={() => {
        if (!loading) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92dvh] w-full max-w-md min-w-0 flex-col overflow-hidden rounded-2xl border border-[#34363a] bg-[#1c1e21] text-[#fafafa] shadow-2xl"
      >
        <div className="shrink-0 border-b border-[#34363a] bg-[#141518] px-4 py-3.5 sm:px-5 sm:py-4">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <h2 id={titleId} className="text-lg font-bold text-[#fafafa]">
                مرور و ثبت سفارش
              </h2>
              <p className="mt-0.5 text-xs text-[#afb1b8]">
                {cartonSummary.summaryLabel}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              aria-label="بستن"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#34363a] bg-[#1c1e21] text-[#fafafa] transition hover:border-[#c4fa62] hover:text-[#c4fa62] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c4fa62] disabled:opacity-50"
            >
              ✕
            </button>
          </div>

          {telegramUser && isTelegram && (
            <div className="mt-3 flex min-w-0 items-center gap-3 rounded-xl border border-[#34363a] bg-[#1c1e21] p-2.5">
              {telegramUser.photo_url ? (
                <Image
                  src={telegramUser.photo_url}
                  alt="تصویر کاربر"
                  width={36}
                  height={36}
                  className="h-9 w-9 shrink-0 rounded-full border border-[#c4fa62]/60 object-cover"
                />
              ) : (
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#c4fa62]/60 bg-[#141518] text-sm font-bold text-[#c4fa62]">
                  {telegramUser.first_name?.charAt(0) || "👤"}
                </div>
              )}
              <div className="min-w-0 text-sm">
                <p className="truncate font-semibold text-[#fafafa]">
                  {telegramUser.first_name} {telegramUser.last_name}
                </p>
                {telegramUser.username && (
                  <p className="truncate text-xs text-[#afb1b8]" dir="ltr">
                    @{telegramUser.username}
                  </p>
                )}
              </div>
            </div>
          )}
        </div>

        <form
          onSubmit={handleConfirm}
          noValidate
          className="flex min-h-0 flex-1 flex-col overflow-hidden"
        >
          <div className="min-h-0 flex-1 space-y-4 overflow-x-hidden overflow-y-auto overscroll-contain px-4 py-4 sm:px-5">
            {cartItems.length > 0 && (
              <section
                aria-label="خلاصه کارتن‌های سفارش"
                className="min-w-0 rounded-2xl border border-[#34363a] bg-[#141518] p-3.5"
              >
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-[#fafafa]">
                    خلاصه سفارش
                  </h3>
                  <span className="rounded-lg bg-[#c4fa62]/15 px-2.5 py-1 text-xs font-bold text-[#c4fa62]">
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

                    return (
                      <li
                        key={item.id ?? `${item.productId ?? "item"}-${index}`}
                        className="min-w-0 rounded-xl border border-[#34363a] bg-[#1c1e21] p-3"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <p className="min-w-0 flex-1 text-sm font-bold break-words text-[#fafafa]">
                            {item.name || "محصول"}
                          </p>
                          <span className="shrink-0 text-sm font-bold text-[#c4fa62]">
                            {formatFa(lineTotal)} تومان
                          </span>
                        </div>

                        <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs">
                          <span className="rounded-md border border-[#34363a] bg-[#141518] px-2 py-0.5 text-[#fafafa]">
                            رنگ: {item.color?.trim() || "نامشخص"}
                          </span>
                          <span className="rounded-md border border-[#34363a] bg-[#141518] px-2 py-0.5 text-[#afb1b8]">
                            {formatFa(qty)} کارتن
                            {linePairs !== null
                              ? ` (${formatFa(linePairs)} جفت)`
                              : ""}
                          </span>
                        </div>

                        <p className="mt-2 text-xs leading-relaxed break-words text-[#afb1b8]">
                          ترکیب: {item.size?.trim() || "ثبت نشده"}
                        </p>
                      </li>
                    );
                  })}
                </ul>

                <div className="mt-3 space-y-2 border-t border-[#34363a] pt-3 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#afb1b8]">
                    <span>جمع کارتن و جفت</span>
                    <span className="font-semibold text-[#fafafa]">
                      {cartonSummary.summaryLabel}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#afb1b8]">
                    <span>جمع قبل از کد</span>
                    <span className="font-semibold text-[#fafafa]">
                      {formatFa(totalPrice)} تومان
                    </span>
                  </div>
                  <div
                    className={`flex flex-wrap items-center justify-between gap-2 text-xs ${
                      loyaltyDiscount > 0 ? "text-[#c4fa62]" : "text-[#afb1b8]"
                    }`}
                  >
                    <span>
                      تخفیف کد وفاداری
                      {selectedCoupon
                        ? ` (${formatFa(selectedCoupon.percent)}٪)`
                        : ""}
                    </span>
                    <span className="font-semibold">
                      {loyaltyDiscount > 0
                        ? `−${formatFa(loyaltyDiscount)} تومان`
                        : `${formatFa(0)} تومان`}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#34363a]/70 pt-2 font-bold">
                    <span className="text-[#fafafa]">مبلغ نهایی قابل پرداخت</span>
                    <span className="text-[#c4fa62]">
                      {formatFa(finalTotal)} تومان
                    </span>
                  </div>
                </div>
              </section>
            )}

            <section
              aria-label="کد تخفیف شخصی"
              className="min-w-0 rounded-2xl border border-[#34363a] bg-[#141518] p-3.5"
            >
              <label
                htmlFor={loyaltySelectId}
                className="mb-2 block text-xs font-bold text-[#fafafa]"
              >
                کد تخفیف شخصی (جایزهٔ وفاداری)
              </label>

              {profileLoading ? (
                <p className="text-xs text-[#afb1b8]">
                  در حال بررسی کدهای تخفیف آمادهٔ مصرف...
                </p>
              ) : coupons.length === 0 ? (
                <p className="text-xs leading-relaxed break-words text-[#afb1b8]">
                  در حال حاضر کد تخفیف آمادهٔ مصرفی برای حساب شما موجود نیست.
                </p>
              ) : (
                <>
                  <select
                    id={loyaltySelectId}
                    name="loyaltyCode"
                    className="box-border min-h-11 w-full max-w-full min-w-0 rounded-xl border border-[#34363a] bg-[#1c1e21] px-3 py-2 text-xs text-[#fafafa] outline-none focus:border-[#c4fa62] focus-visible:ring-2 focus-visible:ring-[#c4fa62]/30 disabled:opacity-50"
                    value={loyaltyCode}
                    disabled={loading}
                    onChange={(event) => setLoyaltyCode(event.target.value)}
                  >
                    <option value="">بدون کد تخفیف</option>
                    {coupons.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.code} — {formatFa(c.percent)}٪ تخفیف
                      </option>
                    ))}
                  </select>
                  {selectedCoupon && (
                    <p className="mt-2 text-xs leading-relaxed break-words text-[#c4fa62]">
                      کد <span dir="ltr" className="font-mono font-bold">{selectedCoupon.code}</span>{" "}
                      اعمال شد: {formatFa(loyaltyDiscount)} تومان تخفیف
                    </p>
                  )}
                </>
              )}
            </section>
            <section aria-label="روش تسویه" className="min-w-0 space-y-2.5">
              <h3 className="text-sm font-bold text-[#fafafa]">روش تسویه</h3>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: "CASH", label: "نقدی" },
                    { id: "CHECK", label: "چکی" },
                    { id: "CREDIT", label: "اعتباری" },
                  ] as const
                ).map((opt) => {
                  const isCreditDisabled =
                    opt.id === "CREDIT" && Boolean(creditDisabledReason);
                  const active = paymentMethod === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={loading || isCreditDisabled}
                      onClick={() => setPaymentMethod(opt.id)}
                      className={`min-w-0 rounded-xl border px-2 py-2.5 text-xs font-bold transition ${
                        active
                          ? "border-[#c4fa62] bg-[#c4fa62] text-[#111111]"
                          : "border-[#34363a] bg-[#141518] text-[#fafafa] hover:border-[#c4fa62]/60"
                      } disabled:cursor-not-allowed disabled:opacity-45`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>

              {creditDisabledReason && (
                <p className="text-[11px] leading-relaxed break-words text-[#afb1b8]">
                  وضعیت خرید اعتباری: {creditDisabledReason}
                </p>
              )}

              {paymentMethod === "CASH" && (
                <p className="rounded-xl border border-[#34363a] bg-[#141518] p-2.5 text-xs leading-relaxed break-words text-[#afb1b8]">
                  سفارش با روش نقدی ثبت می‌شود؛ روش نهایی دریافت وجه و کرایهٔ حمل پس از هماهنگی فروشگاه نهایی می‌گردد.
                </p>
              )}

              {paymentMethod === "CREDIT" && accountInfo && !creditDisabledReason && (
                <p className="rounded-xl border border-[#c4fa62]/40 bg-[#c4fa62]/10 p-2.5 text-xs leading-relaxed break-words text-[#c4fa62]">
                  ماندهٔ اعتبار قابل مصرف: {formatFa(accountInfo.availableCredit)} تومان — مبلغ نهایی سفارش ({formatFa(finalTotal)} تومان) به‌صورت خودکار رزرو می‌شود.
                </p>
              )}

              <p className="rounded-xl border border-[#34363a]/80 bg-[#141518]/70 px-3 py-2 text-[11px] leading-relaxed break-words text-[#afb1b8]">
                یادآوری: پرداخت و تسویهٔ وجه سفارش‌ها خارج از اپلیکیشن و پس از هماهنگی با فروشگاه انجام می‌شود.
              </p>

              {paymentMethod === "CHECK" && (
                <div className="space-y-2.5 rounded-xl border border-[#34363a] bg-[#141518] p-3">
                  <div>
                    <label
                      htmlFor={checkNumberId}
                      className="mb-1 block text-xs font-semibold text-[#fafafa]"
                    >
                      شناسه / شماره چک *
                    </label>
                    <input
                      id={checkNumberId}
                      type="text"
                      dir="ltr"
                      value={checkNumber}
                      onChange={(e) => setCheckNumber(e.target.value)}
                      placeholder="مثلاً 12345678"
                      disabled={loading}
                      className="box-border w-full max-w-full min-w-0 rounded-xl border border-[#34363a] bg-[#1c1e21] px-3 py-2 text-right font-mono text-xs text-[#fafafa] outline-none focus:border-[#c4fa62]"
                    />
                  </div>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor={checkAmountId}
                        className="mb-1 block text-xs font-semibold text-[#fafafa]"
                      >
                        مبلغ چک (تومان) *
                      </label>
                      <input
                        id={checkAmountId}
                        type="number"
                        dir="ltr"
                        value={checkAmount}
                        onChange={(e) => setCheckAmount(e.target.value)}
                        disabled={loading}
                        className="box-border w-full max-w-full min-w-0 rounded-xl border border-[#34363a] bg-[#1c1e21] px-3 py-2 text-right font-mono text-xs text-[#fafafa] outline-none focus:border-[#c4fa62]"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor={checkDueDateId}
                        className="mb-1 block text-xs font-semibold text-[#fafafa]"
                      >
                        تاریخ سررسید *
                      </label>
                      <input
                        id={checkDueDateId}
                        type="date"
                        dir="ltr"
                        value={checkDueDate}
                        onChange={(e) => setCheckDueDate(e.target.value)}
                        disabled={loading}
                        className="box-border w-full max-w-full min-w-0 rounded-xl border border-[#34363a] bg-[#1c1e21] px-3 py-2 text-xs text-[#fafafa] outline-none focus:border-[#c4fa62]"
                      />
                    </div>
                  </div>
                  <div>
                    <label
                      htmlFor={bankNameId}
                      className="mb-1 block text-xs font-semibold text-[#fafafa]"
                    >
                      نام بانک (اختیاری)
                    </label>
                    <input
                      id={bankNameId}
                      type="text"
                      value={bankName}
                      onChange={(e) => setBankName(e.target.value)}
                      placeholder="مثلاً بانک ملت"
                      disabled={loading}
                      className="box-border w-full max-w-full min-w-0 rounded-xl border border-[#34363a] bg-[#1c1e21] px-3 py-2 text-xs text-[#fafafa] outline-none focus:border-[#c4fa62]"
                    />
                  </div>
                </div>
              )}
            </section>

            <section aria-label="اطلاعات گیرنده" className="min-w-0 space-y-3">
              <div>
                <label
                  htmlFor={nameId}
                  className="mb-1.5 block text-sm font-semibold text-[#fafafa]"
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
                  className="box-border w-full max-w-full min-w-0 rounded-xl border border-[#34363a] bg-[#141518] px-3.5 py-2.5 text-sm text-[#fafafa] placeholder:text-[#7c7f87] transition outline-none focus:border-[#c4fa62] focus-visible:ring-2 focus-visible:ring-[#c4fa62]/30 disabled:opacity-50"
                />
              </div>

              <div>
                <label
                  htmlFor={phoneId}
                  className="mb-1.5 block text-sm font-semibold text-[#fafafa]"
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
                  className="box-border w-full max-w-full min-w-0 rounded-xl border border-[#34363a] bg-[#141518] px-3.5 py-2.5 text-right text-sm text-[#fafafa] placeholder:text-[#7c7f87] transition outline-none focus:border-[#c4fa62] focus-visible:ring-2 focus-visible:ring-[#c4fa62]/30 disabled:opacity-50"
                />
              </div>

              <div>
                <label
                  htmlFor={addressId}
                  className="mb-1.5 block text-sm font-semibold text-[#fafafa]"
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
                    if (error === "نشانی گیرنده الزامی است" && e.target.value.trim()) {
                      setError("");
                    }
                  }}
                  placeholder="استان، شهر، خیابان، پلاک، واحد و کد پستی"
                  disabled={loading}
                  className={`box-border w-full max-w-full min-w-0 resize-y rounded-xl border bg-[#141518] px-3.5 py-2.5 text-sm leading-relaxed text-[#fafafa] placeholder:text-[#7c7f87] transition outline-none focus:border-[#c4fa62] focus-visible:ring-2 focus-visible:ring-[#c4fa62]/30 disabled:opacity-50 ${
                    showEmptyAddressHint ? "border-red-500/70" : "border-[#34363a]"
                  }`}
                />
                {showEmptyAddressHint && (
                  <p
                    id={addressErrorId}
                    className="mt-1 text-xs text-red-300"
                  >
                    نشانی گیرنده برای ثبت سفارش الزامی است.
                  </p>
                )}
              </div>

              {error && (
                <div
                  id={errorId}
                  role="alert"
                  className="rounded-xl border border-red-500/40 bg-red-500/15 p-3 text-xs font-medium break-words text-red-200"
                >
                  ⚠️ {error}
                </div>
              )}
            </section>
          </div>

          <div className="shrink-0 space-y-2.5 border-t border-[#34363a] bg-[#141518] px-4 py-3.5 sm:px-5 sm:py-4">
            <button
              type="submit"
              disabled={loading || cartItems.length === 0}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#c4fa62] py-3 text-sm font-black text-[#111111] transition hover:brightness-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c4fa62] disabled:cursor-not-allowed disabled:opacity-45"
            >
              {loading ? (
                <>
                  <div className="h-4 w-4 animate-spin rounded-full border-2 border-[#111111] border-t-transparent" />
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
                  تأیید و ثبت سفارش
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="w-full rounded-xl border border-[#34363a] bg-[#1c1e21] py-2.5 text-sm font-semibold text-[#fafafa] transition hover:border-[#c4fa62] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c4fa62] disabled:opacity-50"
            >
              انصراف
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
