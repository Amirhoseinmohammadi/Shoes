"use client";

import { useRouter } from "next/navigation";
import Link from "next/link";
import ThemeToggler from "@/components/Header/ThemeToggler";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  FiSettings,
  FiBell,
  FiShoppingCart,
  FiHeart,
  FiLogOut,
  FiTool,
  FiUser,
  FiCopy,
  FiCheck,
  FiGift,
  FiAlertCircle,
} from "react-icons/fi";
import { useAuth } from "@/contexts/AuthContext";
import type {
  CreditLedgerEntry,
  LoyaltyCouponItem,
  LoyaltyProgressSummary,
} from "@/types/order";

interface MenuItem {
  id: string;
  icon: React.ReactNode;
  label: string;
  href?: string;
  action?: () => void;
  color: string;
  adminOnly?: boolean;
}

interface ProfileCreditData {
  id: number;
  telegramId?: string | null;
  username?: string | null;
  firstName?: string | null;
  lastName?: string | null;
  phone?: string | null;
  isVerified: boolean;
  creditLimit: number;
  creditUsed: number;
  availableCredit: number;
  successfulOrdersCount: number;
}

type CopyFeedbackState = {
  couponId: number;
  ok: boolean;
  message: string;
};

function formatFa(value: number): string {
  return value.toLocaleString("fa-IR");
}

function legacyCopyText(text: string): boolean {
  if (typeof document === "undefined") return false;
  const previousFocus = document.activeElement as HTMLElement | null;
  const field = document.createElement("textarea");
  field.value = text;
  field.setAttribute("readonly", "");
  field.style.cssText = "position:fixed;inset-block-start:0;opacity:0";
  document.body.append(field);
  field.select();
  try {
    return document.execCommand("copy");
  } catch {
    return false;
  } finally {
    field.remove();
    previousFocus?.focus?.({ preventScroll: true });
  }
}

const ProfilePage = () => {
  const { user, loading, isAdmin } = useAuth();
  const router = useRouter();
  const [account, setAccount] = useState<ProfileCreditData | null>(null);
  const [ledger, setLedger] = useState<CreditLedgerEntry[]>([]);
  const [coupons, setCoupons] = useState<LoyaltyCouponItem[]>([]);
  const [loyalty, setLoyalty] = useState<LoyaltyProgressSummary | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState(false);
  const [copyFeedback, setCopyFeedback] = useState<CopyFeedbackState | null>(
    null,
  );
  const copyTimerRef = useRef<number | null>(null);
  const lastAnnouncementRef = useRef("");

  useEffect(() => {
    if (!user?.id) return;
    let cancelled = false;
    setProfileLoading(true);
    setProfileError(false);

    fetch("/api/profile", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (cancelled) return;
        if (!data) {
          setProfileError(true);
          return;
        }
        const p = data.profile ?? data.data?.profile;
        const l = data.creditLedger ?? data.data?.creditLedger;
        const allCoupons =
          data.loyaltyCoupons ?? data.data?.loyaltyCoupons ?? p?.loyaltyCoupons;
        const loyaltySummary = data.loyalty ?? data.data?.loyalty ?? null;

        if (p) setAccount(p);
        if (Array.isArray(l)) setLedger(l);
        if (Array.isArray(allCoupons)) setCoupons(allCoupons);
        if (loyaltySummary) setLoyalty(loyaltySummary);
      })
      .catch(() => {
        if (!cancelled) setProfileError(true);
      })
      .finally(() => {
        if (!cancelled) setProfileLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const handleCopyCoupon = useCallback(
    async (couponId: number, code: string) => {
      let ok = false;
      try {
        if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(code);
          ok = true;
        } else {
          ok = legacyCopyText(code);
        }
      } catch {
        ok = legacyCopyText(code);
      }

      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }

      let message = ok ? "کپی شد" : "خطا در کپی";
      if (message === lastAnnouncementRef.current) {
        message += "\u00A0";
      }
      lastAnnouncementRef.current = message;

      setCopyFeedback({ couponId, ok, message });
      copyTimerRef.current = window.setTimeout(() => {
        setCopyFeedback(null);
        copyTimerRef.current = null;
      }, 2000);
    },
    [],
  );

  const handleLogout = () => {
    router.push("/");
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-50 dark:bg-[#101113]">
        <div className="text-center">
          <div className="mx-auto mb-4 h-8 w-8 animate-spin rounded-full border-4 border-lime-400 border-t-transparent" />
          <p className="text-gray-700 dark:text-[#afb1b8]">در حال بارگذاری...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-50 px-4 dark:bg-[#101113]">
        <div className="rounded-2xl border border-gray-200 bg-white p-8 text-center shadow-xl dark:border-[#34363a] dark:bg-[#1c1e21]">
          <h2 className="mb-3 text-lg font-semibold text-gray-900 dark:text-white">
            ⚠️ لطفاً از طریق تلگرام وارد شوید
          </h2>
          <p className="text-gray-600 dark:text-[#afb1b8]">
            این صفحه فقط در حالت وب‌اپ تلگرام فعال است.
          </p>
          <Link
            href="/"
            className="mt-4 inline-block rounded-full bg-lime-300 px-6 py-2 font-bold text-black transition hover:brightness-95"
          >
            بازگشت به صفحه اصلی
          </Link>
        </div>
      </div>
    );
  }

  const menuItems: MenuItem[] = [
    {
      id: "profile",
      icon: <FiUser size={20} />,
      label: "اطلاعات حساب",
      href: "/profile/edit",
      color: "bg-blue-100 text-blue-600 dark:bg-blue-900/20 dark:text-blue-400",
    },
    {
      id: "orders",
      icon: <FiShoppingCart size={20} />,
      label: "سفارشات و پیگیری مرسوله",
      href: "/orders",
      color:
        "bg-lime-100 text-lime-800 dark:bg-lime-300/15 dark:text-[#c4fa62]",
    },
    {
      id: "wishlist",
      icon: <FiHeart size={20} />,
      label: "علاقه‌مندی‌ها",
      href: "/profile/wishlist",
      color: "bg-red-100 text-red-600 dark:bg-red-900/20 dark:text-red-400",
    },
    {
      id: "notifications",
      icon: <FiBell size={20} />,
      label: "اعلان‌ها",
      href: "/profile/notifications",
      color: "bg-cyan-100 text-cyan-600 dark:bg-cyan-900/20 dark:text-cyan-400",
    },
    {
      id: "settings",
      icon: <FiSettings size={20} />,
      label: "تنظیمات",
      href: "/profile/settings",
      color: "bg-gray-100 text-gray-600 dark:bg-gray-700/20 dark:text-gray-400",
    },
    {
      id: "admin",
      icon: <FiTool size={20} />,
      label: "پنل مدیریت",
      href: "/admin",
      color: "bg-red-100 text-red-600 dark:bg-red-900/20 dark:text-red-400",
      adminOnly: true,
    },
    {
      id: "logout",
      icon: <FiLogOut size={20} />,
      label: "خروج",
      action: handleLogout,
      color:
        "bg-orange-100 text-orange-600 dark:bg-orange-900/20 dark:text-orange-400",
    },
  ];

  const displayName =
    `${account?.firstName || user.first_name || ""} ${account?.lastName || user.last_name || ""}`.trim() ||
    "مشتری";
  const displayUsername = account?.username || user.username;
  const successfulOrders =
    account?.successfulOrdersCount ?? loyalty?.successfulOrdersCount ?? 0;
  const usableCouponsCount = coupons.filter((c) => !c.isUsed).length;

  return (
    <div
      dir="rtl"
      className="safe-area-bottom min-h-screen overflow-x-hidden bg-gray-50 pt-4 pb-32 dark:bg-[#101113]"
    >
      <div className="mx-auto max-w-2xl px-4">
        <div className="mb-6 flex items-center justify-between gap-2">
          <Link
            href="/"
            aria-label="بازگشت به خانه"
            className="rounded-full p-2 text-gray-800 hover:bg-gray-200 dark:text-white dark:hover:bg-gray-800"
          >
            <svg
              className="h-6 w-6"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M15 19l-7-7 7-7"
              />
            </svg>
          </Link>
          <h1 className="min-w-0 truncate text-xl font-bold text-gray-900 dark:text-white">
            پروفایل و اعتبار من
          </h1>
          <ThemeToggler />
        </div>

        <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm dark:border-[#34363a] dark:bg-[#1c1e21]">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border-2 border-[#c4fa62] bg-[#141518] text-xl font-bold text-[#c4fa62]">
            {displayName.charAt(0) || "U"}
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-lg font-bold text-gray-900 dark:text-white">
              {displayName}
            </h2>
            <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-gray-500 dark:text-[#afb1b8]">
              {displayUsername && (
                <span className="truncate" dir="ltr">
                  @{displayUsername}
                </span>
              )}
              {account?.phone && (
                <span className="truncate" dir="ltr">
                  {account.phone}
                </span>
              )}
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5 text-xs">
              <span
                className={`rounded-full px-2.5 py-0.5 font-semibold ${
                  account?.isVerified
                    ? "bg-emerald-100 text-emerald-800 dark:bg-lime-300/15 dark:text-[#c4fa62]"
                    : "bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300"
                }`}
              >
                {account?.isVerified
                  ? "✓ هویت احراز شده"
                  : "⏳ در انتظار احراز هویت"}
              </span>
              {isAdmin && (
                <span className="rounded-full bg-yellow-400 px-2.5 py-0.5 font-bold text-black">
                  مدیر فروشگاه
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Credit & Order Stats (F06) */}
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="min-w-0 rounded-2xl border border-gray-200 bg-white p-4 dark:border-[#34363a] dark:bg-[#1c1e21]">
            <div className="text-xs text-gray-500 dark:text-[#afb1b8]">
              سفارش موفق
            </div>
            <div className="mt-1 text-lg font-bold text-gray-900 dark:text-white">
              {formatFa(successfulOrders)} سفارش
            </div>
          </div>
          <div className="min-w-0 rounded-2xl border border-gray-200 bg-white p-4 dark:border-[#34363a] dark:bg-[#1c1e21]">
            <div className="text-xs text-gray-500 dark:text-[#afb1b8]">
              سقف اعتبار
            </div>
            <div className="mt-1 text-lg font-bold break-words text-gray-900 dark:text-white">
              {formatFa(account?.creditLimit ?? 0)} تومان
            </div>
          </div>
          <div className="min-w-0 rounded-2xl border border-gray-200 bg-white p-4 dark:border-[#34363a] dark:bg-[#1c1e21]">
            <div className="text-xs text-gray-500 dark:text-[#afb1b8]">
              اعتبار قابل مصرف
            </div>
            <div className="mt-1 text-lg font-bold break-words text-emerald-700 dark:text-[#c4fa62]">
              {formatFa(account?.availableCredit ?? 0)} تومان
            </div>
          </div>
        </div>

        {!account?.isVerified && !profileLoading && (
          <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-relaxed break-words text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/30 dark:text-amber-200">
            خرید اعتباری تا پایان احراز هویت توسط مدیر غیرفعال است؛ خرید نقدی و
            ثبت چک در دسترس است.
          </p>
        )}

        <p className="mt-3 rounded-xl border border-gray-200 bg-white p-3 text-xs leading-relaxed break-words text-gray-600 dark:border-[#34363a] dark:bg-[#1c1e21] dark:text-[#afb1b8]">
          یادآوری: پرداخت و تسویهٔ وجه سفارش‌ها خارج از اپلیکیشن و پس از هماهنگی
          مستقیم با فروشگاه انجام می‌شود.
        </p>

        {/* Loyalty Discounts & Rewards Section */}
        <section
          aria-labelledby="loyalty-section-title"
          className="mt-5 min-w-0 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm dark:border-[#34363a] dark:bg-[#1c1e21]"
        >
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <span
                aria-hidden="true"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-lime-100 text-lime-800 dark:bg-lime-300/15 dark:text-[#c4fa62]"
              >
                <FiGift size={18} />
              </span>
              <h3
                id="loyalty-section-title"
                className="min-w-0 text-base font-bold break-words text-gray-900 dark:text-white"
              >
                تخفیف وفاداری و جایزه‌ها
              </h3>
            </div>
            {usableCouponsCount > 0 && (
              <span className="shrink-0 rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-bold text-emerald-800 dark:bg-lime-300/15 dark:text-[#c4fa62]">
                {formatFa(usableCouponsCount)} کد آمادهٔ مصرف
              </span>
            )}
          </div>

          {profileLoading ? (
            <p className="rounded-xl border border-gray-100 bg-gray-50 p-3 text-xs text-gray-600 dark:border-[#34363a] dark:bg-[#141518] dark:text-[#afb1b8]">
              در حال دریافت وضعیت تخفیف وفاداری...
            </p>
          ) : profileError ? (
            <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-200">
              <FiAlertCircle className="mt-0.5 shrink-0" size={16} />
              <span>دریافت اطلاعات برنامهٔ وفاداری با خطا مواجه شد.</span>
            </div>
          ) : loyalty ? (
            <div className="space-y-4">
              {!loyalty.hasActiveRules ? (
                <div className="rounded-xl border border-gray-200 bg-gray-50 p-3.5 text-xs leading-relaxed break-words text-gray-600 dark:border-[#34363a] dark:bg-[#141518] dark:text-[#afb1b8]">
                  {coupons.length === 0
                    ? "در حال حاضر برنامهٔ تخفیف خودکار فعالی تعریف نشده یا جایزه‌ای موجود نیست."
                    : "در حال حاضر برنامهٔ تخفیف خودکار جدیدی فعال نیست؛ کدهای ثبت‌شدهٔ حساب شما در ادامه قابل مشاهده هستند."}
                </div>
              ) : loyalty.reachedHighestTier ? (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 dark:border-[#c4fa62]/40 dark:bg-[#c4fa62]/10">
                  <p className="text-sm font-bold break-words text-emerald-900 dark:text-[#c4fa62]">
                    تبریک! به بالاترین پلهٔ تخفیف خودکار رسیدید.
                  </p>
                  {loyalty.activeRules.length > 0 && (
                    <p className="mt-1 text-xs leading-relaxed break-words text-emerald-800 dark:text-[#fafafa]/90">
                      بالاترین پلهٔ فعال:{" "}
                      {formatFa(
                        loyalty.activeRules[loyalty.activeRules.length - 1]
                          .percent,
                      )}
                      ٪ تخفیف پس از{" "}
                      {formatFa(
                        loyalty.activeRules[loyalty.activeRules.length - 1]
                          .minOrders,
                      )}{" "}
                      سفارش موفق (تعداد سفارش موفق شما:{" "}
                      {formatFa(loyalty.successfulOrdersCount)})
                    </p>
                  )}
                </div>
              ) : loyalty.nextRule ? (
                <div className="rounded-xl border border-gray-200 bg-gray-50 p-3.5 dark:border-[#34363a] dark:bg-[#141518]">
                  {loyalty.successfulOrdersCount === 0 && (
                    <p className="mb-1.5 text-xs font-medium leading-relaxed break-words text-gray-700 dark:text-[#afb1b8]">
                      با ثبت اولین خرید موفق، مسیر دریافت جایزهٔ وفاداری شما
                      آغاز می‌شود.
                    </p>
                  )}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="min-w-0 text-sm font-bold break-words text-gray-900 dark:text-white">
                      {formatFa(
                        loyalty.ordersRemaining ?? loyalty.nextRule.minOrders,
                      )}{" "}
                      سفارش تا جایزهٔ {formatFa(loyalty.nextRule.percent)}٪
                    </p>
                    <span className="shrink-0 text-xs font-semibold text-gray-600 dark:text-[#afb1b8]">
                      {formatFa(loyalty.successfulOrdersCount)} از{" "}
                      {formatFa(loyalty.nextRule.minOrders)} سفارش
                    </span>
                  </div>
                  <div
                    className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-gray-200 dark:bg-[#2a2c30]"
                    role="progressbar"
                    aria-valuemin={0}
                    aria-valuemax={loyalty.nextRule.minOrders}
                    aria-valuenow={Math.min(
                      loyalty.successfulOrdersCount,
                      loyalty.nextRule.minOrders,
                    )}
                    aria-label="پیشرفت تا جایزهٔ بعدی"
                  >
                    <div
                      className="h-full rounded-full bg-emerald-600 transition-all dark:bg-[#c4fa62]"
                      style={{
                        width: `${Math.min(
                          100,
                          Math.round(
                            (loyalty.successfulOrdersCount /
                              Math.max(1, loyalty.nextRule.minOrders)) *
                              100,
                          ),
                        )}%`,
                      }}
                    />
                  </div>
                  {loyalty.nextRule.label && (
                    <p className="mt-1.5 text-[11px] break-words text-gray-500 dark:text-[#afb1b8]">
                      پلهٔ بعدی: {loyalty.nextRule.label}
                    </p>
                  )}
                </div>
              ) : null}

              {loyalty.hasActiveRules && loyalty.activeRules.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                  <span className="text-gray-500 dark:text-[#afb1b8]">
                    پله‌های فعال:
                  </span>
                  {loyalty.activeRules.map((rule) => {
                    const reached =
                      loyalty.successfulOrdersCount >= rule.minOrders;
                    return (
                      <span
                        key={rule.id}
                        className={`rounded-full px-2.5 py-0.5 font-semibold ${
                          reached
                            ? "bg-emerald-100 text-emerald-800 dark:bg-[#c4fa62]/15 dark:text-[#c4fa62]"
                            : "border border-gray-200 bg-white text-gray-600 dark:border-[#34363a] dark:bg-[#141518] dark:text-[#afb1b8]"
                        }`}
                      >
                        {reached ? "✓ " : ""}
                        {formatFa(rule.minOrders)} سفارش: {formatFa(rule.percent)}
                        ٪
                      </span>
                    );
                  })}
                </div>
              )}

              <div>
                <h4 className="mb-2.5 text-xs font-bold text-gray-700 dark:text-[#afb1b8]">
                  کدهای تخفیف شما ({formatFa(coupons.length)})
                </h4>

                {coupons.length === 0 ? (
                  loyalty.hasActiveRules && (
                    <p className="rounded-xl border border-dashed border-gray-200 p-3 text-xs leading-relaxed break-words text-gray-500 dark:border-[#34363a] dark:text-[#afb1b8]">
                      هنوز کد تخفیفی برای حساب شما صادر نشده است. پس از تحویل
                      سفارش‌های موفق و رسیدن به پله‌ها، کد تخفیف خودکار در اینجا
                      ثبت می‌شود.
                    </p>
                  )
                ) : (
                  <ul className="space-y-2.5">
                    {coupons.map((coupon) => {
                      const feedback =
                        copyFeedback?.couponId === coupon.id
                          ? copyFeedback
                          : null;
                      return (
                        <li
                          key={coupon.id}
                          className={`min-w-0 rounded-xl border p-3.5 transition ${
                            coupon.isUsed
                              ? "border-gray-200 bg-gray-50/70 opacity-85 dark:border-[#34363a] dark:bg-[#141518]/70"
                              : "border-emerald-200 bg-emerald-50/40 dark:border-[#c4fa62]/35 dark:bg-[#141518]"
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex min-w-0 flex-wrap items-center gap-2">
                              <code
                                dir="ltr"
                                className="rounded-lg border border-gray-200 bg-white px-2.5 py-1 font-mono text-sm font-bold tracking-wider break-all text-gray-900 dark:border-[#34363a] dark:bg-[#1c1e21] dark:text-[#c4fa62]"
                              >
                                {coupon.code}
                              </code>
                              <button
                                type="button"
                                onClick={() =>
                                  handleCopyCoupon(coupon.id, coupon.code)
                                }
                                className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-gray-700 transition hover:border-gray-300 hover:bg-gray-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 dark:border-[#34363a] dark:bg-[#1c1e21] dark:text-[#fafafa] dark:hover:border-[#c4fa62] dark:focus-visible:outline-[#c4fa62]"
                              >
                                {feedback?.ok ? (
                                  <>
                                    <FiCheck
                                      size={14}
                                      aria-hidden="true"
                                      className="text-emerald-600 dark:text-[#c4fa62]"
                                    />
                                    <span>کپی شد</span>
                                  </>
                                ) : (
                                  <>
                                    <FiCopy size={14} aria-hidden="true" />
                                    <span>کپی</span>
                                  </>
                                )}
                              </button>
                              <span
                                role="status"
                                aria-live="polite"
                                className="sr-only"
                              >
                                {feedback ? feedback.message : ""}
                              </span>
                              {feedback && !feedback.ok && (
                                <span className="text-[11px] font-medium text-red-600 dark:text-red-300">
                                  {feedback.message}
                                </span>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                              <span className="rounded-full bg-gray-900 px-2.5 py-0.5 font-bold text-white dark:bg-[#c4fa62] dark:text-[#111111]">
                                {formatFa(coupon.percent)}٪ تخفیف
                              </span>
                              <span
                                className={`rounded-full px-2.5 py-0.5 font-semibold ${
                                  coupon.isUsed
                                    ? "bg-gray-200 text-gray-700 dark:bg-[#2a2c30] dark:text-[#afb1b8]"
                                    : "bg-emerald-100 text-emerald-800 dark:bg-lime-300/15 dark:text-[#c4fa62]"
                                }`}
                              >
                                {coupon.isUsed ? "مصرف‌شده" : "آمادهٔ مصرف"}
                              </span>
                            </div>
                          </div>

                          <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-gray-600 dark:text-[#afb1b8]">
                            <span>آستانه: {formatFa(coupon.minOrders)} سفارش</span>
                            <span>•</span>
                            <span>
                              نوع:{" "}
                              {coupon.source === "AUTO" ? "خودکار" : "دستی"}
                            </span>
                            <span>•</span>
                            <span>
                              {new Date(coupon.createdAt).toLocaleDateString(
                                "fa-IR",
                              )}
                            </span>
                          </div>

                          {coupon.isUsed && coupon.usedOrder && (
                            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-gray-200/80 bg-white/80 px-2.5 py-1.5 text-[11px] text-gray-700 dark:border-[#34363a] dark:bg-[#1c1e21] dark:text-[#afb1b8]">
                              <span className="min-w-0 break-words">
                                کد پیگیری سفارش:{" "}
                                <strong
                                  dir="ltr"
                                  className="font-mono text-gray-900 dark:text-white"
                                >
                                  {coupon.usedOrder.trackingCode ||
                                    `#${coupon.usedOrder.id}`}
                                </strong>
                              </span>
                              {coupon.usedOrder.loyaltyDiscount > 0 && (
                                <span className="shrink-0 font-semibold text-emerald-700 dark:text-[#c4fa62]">
                                  تخفیف:{" "}
                                  {formatFa(coupon.usedOrder.loyaltyDiscount)}{" "}
                                  تومان
                                </span>
                              )}
                            </div>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </div>
          ) : null}
        </section>

        <div className="mt-6 space-y-3">
          {menuItems
            .filter((item) => !item.adminOnly || isAdmin)
            .map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (item.action) item.action();
                  else if (item.href) router.push(item.href);
                }}
                className="group flex w-full items-center justify-between rounded-2xl border border-gray-200 bg-white p-4 shadow-sm transition-all hover:shadow-md dark:border-[#34363a] dark:bg-[#1c1e21]"
              >
                <div className="flex min-w-0 items-center gap-4">
                  <div className={`${item.color} shrink-0 rounded-full p-3`}>
                    {item.icon}
                  </div>
                  <span className="min-w-0 truncate font-semibold text-gray-900 dark:text-white">
                    {item.label}
                  </span>
                </div>
                <span className="text-xl text-gray-400 transition-transform group-hover:translate-x-1">
                  ›
                </span>
              </button>
            ))}
        </div>

        {ledger.length > 0 && (
          <div className="mt-6 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm dark:border-[#34363a] dark:bg-[#1c1e21]">
            <h3 className="mb-3 font-semibold text-gray-900 dark:text-white">
              گردش اعتبار
            </h3>
            <ul className="space-y-2.5 text-xs">
              {ledger.map((entry) => (
                <li
                  key={entry.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-gray-100 p-2.5 dark:border-[#34363a] dark:bg-[#141518]"
                >
                  <div className="min-w-0 flex-1 break-words text-gray-700 dark:text-[#afb1b8]">
                    <p className="font-semibold text-gray-900 dark:text-white">
                      {entry.reason}
                    </p>
                    <p className="mt-0.5 text-[11px]">
                      {new Date(entry.createdAt).toLocaleString("fa-IR")}
                    </p>
                  </div>
                  <div className="shrink-0 text-left">
                    <div
                      className={`font-bold ${
                        entry.amount >= 0
                          ? "text-emerald-600 dark:text-[#c4fa62]"
                          : "text-amber-600 dark:text-amber-300"
                      }`}
                    >
                      {entry.amount >= 0 ? "+" : ""}
                      {entry.amount.toLocaleString("fa-IR")} ت
                    </div>
                    <div className="text-[11px] text-gray-500 dark:text-[#afb1b8]">
                      مانده: {entry.balanceAfter.toLocaleString("fa-IR")} ت
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
};

export default ProfilePage;
