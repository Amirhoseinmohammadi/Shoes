"use client";

import { useRouter } from "next/navigation";
import Link from "next/link";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import {
  FiShoppingCart,
  FiLogOut,
  FiTool,
  FiCopy,
  FiCheck,
  FiGift,
  FiAlertCircle,
  FiShield,
  FiEdit2,
  FiAward,
} from "react-icons/fi";
import { useAuth } from "@/contexts/AuthContext";
import OtpAuthForm from "@/components/Auth/OtpAuthForm";
import RecoveryRequestForm from "@/components/Auth/RecoveryRequestForm";
import SecurityPasswordSection from "@/components/Auth/SecurityPasswordSection";
import { ArtmanLogo } from "@/components/artman/ArtmanLogo";
import {
  AnimatedNumber,
  RewardUnboxCard,
} from "@/components/artman/ArtmanFeedbackAnimations";
import { ARTMAN_EASE } from "@/components/artman/ArtmanMotion";
import type { AuthChannel, AuthUser, RecoveryStatus } from "@/types/auth";
import type {
  CreditLedgerEntry,
  LoyaltyCouponItem,
  LoyaltyPointLedgerEntry,
  LoyaltyPointsProgressSummary,
  LoyaltyRewardType,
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
  role?: string;
  telegramId?: string | null;
  username?: string | null;
  firstName?: string | null;
  lastName?: string | null;
  phone?: string | null;
  authPhone?: string | null;
  phoneVerified?: boolean;
  phoneVerifiedAt?: string | null;
  authEmail?: string | null;
  emailVerified?: boolean;
  emailVerifiedAt?: string | null;
  hasTelegramLink?: boolean;
  isLegacyAccount?: boolean;
  legacyMigratedAt?: string | null;
  hasPassword?: boolean;
  isVerified: boolean;
  creditLimit: number;
  creditUsed: number;
  availableCredit: number;
  loyaltyPoints?: number;
  successfulOrdersCount: number;
}

interface ProfileRecoveryRequest {
  id: number;
  channel: AuthChannel;
  identifier: string;
  status: RecoveryStatus;
  conflictType?: string | null;
  claimedTelegram?: string | null;
  lastOrderRef?: string | null;
  resolutionNote?: string | null;
  createdAt: string;
  reviewedAt?: string | null;
}

const RECOVERY_STATUS_META: Record<
  RecoveryStatus,
  { label: string; className: string }
> = {
  PENDING: {
    label: "در انتظار بررسی",
    className:
      "border border-[var(--artman-gold-border)] bg-[var(--artman-gold-soft)] text-[var(--artman-gold-ink)]",
  },
  APPROVED: {
    label: "تأییدشده",
    className:
      "border border-[var(--artman-status-delivered-border)] bg-[var(--artman-status-delivered-bg)] text-[var(--artman-status-delivered-fg)]",
  },
  REJECTED: {
    label: "ردشده",
    className:
      "border border-[var(--artman-status-danger-border)] bg-[var(--artman-status-danger-bg)] text-[var(--artman-status-danger-fg)]",
  },
  RESOLVED: {
    label: "بررسی‌شده",
    className:
      "border border-[var(--artman-status-confirmed-border)] bg-[var(--artman-status-confirmed-bg)] text-[var(--artman-status-confirmed-fg)]",
  },
};

type CopyFeedbackState = {
  couponId: number;
  ok: boolean;
  message: string;
};

function formatFa(value: number): string {
  return value.toLocaleString("fa-IR");
}

function formatRewardValue(
  rewardType: LoyaltyRewardType | undefined,
  percent?: number | null,
  discountAmount?: number | null,
): string {
  if (rewardType === "FIXED_COUPON") {
    const amount = Math.max(0, Math.floor(Number(discountAmount) || 0));
    return `${formatFa(amount)} تومان`;
  }
  return `${formatFa(Number(percent) || 0)}٪`;
}

function formatCouponSourceLabel(source: LoyaltyCouponItem["source"]): string {
  if (source === "POINTS_AUTO") return "جایزه امتیازی خودکار";
  if (source === "AUTO") return "جایزهٔ دورهٔ قبل";
  return "دستی";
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
  const { user, loading, isAdmin, logout, refreshSession, setAuthenticatedUser } =
    useAuth();
  const router = useRouter();
  const prefersReduced = useReducedMotion();
  const [account, setAccount] = useState<ProfileCreditData | null>(null);
  const [ledger, setLedger] = useState<CreditLedgerEntry[]>([]);
  const [coupons, setCoupons] = useState<LoyaltyCouponItem[]>([]);
  const [loyaltyPoints, setLoyaltyPoints] =
    useState<LoyaltyPointsProgressSummary | null>(null);
  const [pointLedger, setPointLedger] = useState<LoyaltyPointLedgerEntry[]>([]);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState(false);
  const [copyFeedback, setCopyFeedback] = useState<CopyFeedbackState | null>(
    null,
  );
  const [authConfig, setAuthConfig] = useState({
    smsEnabled: true,
    emailEnabled: true,
  });
  const [showLinkForm, setShowLinkForm] = useState(false);
  const [linkChannel, setLinkChannel] = useState<AuthChannel>("PHONE");
  const [linkSuccess, setLinkSuccess] = useState("");
  const [recoveryRequests, setRecoveryRequests] = useState<
    ProfileRecoveryRequest[]
  >([]);
  const [showRecoveryForm, setShowRecoveryForm] = useState(false);
  const [recoverySeed, setRecoverySeed] = useState<{
    channel: AuthChannel;
    identifier: string;
    key: number;
  }>({ channel: "PHONE", identifier: "", key: 0 });
  const [editingName, setEditingName] = useState(false);
  const [firstNameDraft, setFirstNameDraft] = useState("");
  const [lastNameDraft, setLastNameDraft] = useState("");
  const [savingName, setSavingName] = useState(false);
  const [nameFeedback, setNameFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const copyTimerRef = useRef<number | null>(null);
  const lastAnnouncementRef = useRef("");

  const fetchProfileData = useCallback(async () => {
    setProfileLoading(true);
    setProfileError(false);

    try {
      const r = await fetch("/api/profile", {
        credentials: "include",
        cache: "no-store",
      });
      if (!r.ok) {
        setProfileError(true);
        return;
      }
      const data = await r.json();
      const p = data.profile ?? data.data?.profile;
      const l = data.creditLedger ?? data.data?.creditLedger;
      const allCoupons =
        data.loyaltyCoupons ?? data.data?.loyaltyCoupons ?? p?.loyaltyCoupons;
      const pointsSummary =
        data.loyaltyPoints ?? data.data?.loyaltyPoints ?? null;
      const pLedger = data.pointLedger ?? data.data?.pointLedger;

      if (p) {
        setAccount(p);
        setFirstNameDraft(p.firstName || "");
        setLastNameDraft(p.lastName || "");
      }
      if (Array.isArray(l)) setLedger(l);
      if (Array.isArray(allCoupons)) setCoupons(allCoupons);
      if (pointsSummary) setLoyaltyPoints(pointsSummary);
      if (Array.isArray(pLedger)) setPointLedger(pLedger);
    } catch {
      setProfileError(true);
    } finally {
      setProfileLoading(false);
    }
  }, []);

  const fetchRecoveryRequests = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/recovery", {
        credentials: "include",
        cache: "no-store",
      });
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data?.requests)) {
        setRecoveryRequests(data.requests);
      }
    } catch {
      // Ignore silently on profile load
    }
  }, []);

  useEffect(() => {
    if (!user?.id) return;
    void fetchProfileData();
    void fetchRecoveryRequests();

    let cancelled = false;
    fetch("/api/auth/config", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled || !data) return;
        setAuthConfig({
          smsEnabled: Boolean(data.smsEnabled),
          emailEnabled: Boolean(data.emailEnabled),
        });
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [user?.id, fetchProfileData, fetchRecoveryRequests]);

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

  const handleLogout = async () => {
    await logout();
  };

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingName) return;

    setNameFeedback(null);
    setSavingName(true);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          firstName: firstNameDraft.trim(),
          lastName: lastNameDraft.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) {
        setNameFeedback({
          ok: false,
          message: data?.error || "خطا در ذخیره نام",
        });
        return;
      }
      const updatedProfile = data.profile ?? data.data?.profile;
      if (updatedProfile) {
        setAccount((prev) =>
          prev ? { ...prev, ...updatedProfile } : updatedProfile,
        );
      }
      await refreshSession();
      setEditingName(false);
      setNameFeedback({ ok: true, message: "نام و نام خانوادگی ذخیره شد." });
    } catch {
      setNameFeedback({ ok: false, message: "خطای ارتباط با سرور" });
    } finally {
      setSavingName(false);
    }
  };

  const handleLinkSuccess = async (updatedUser: AuthUser) => {
    setAuthenticatedUser(updatedUser);
    setShowLinkForm(false);
    setLinkSuccess("راه تماس ورود با موفقیت تأیید و به حساب شما متصل شد.");
    await fetchProfileData();
  };

  const handleLinkConflict = (channel: AuthChannel, identifier: string) => {
    setRecoverySeed({ channel, identifier, key: Date.now() });
    setShowLinkForm(false);
    setShowRecoveryForm(true);
  };

  if (loading) {
    return (
      <div className="artman-surface flex min-h-screen items-center justify-center bg-[var(--artman-bg)]">
        <div className="text-center">
          <div className="mx-auto mb-4 h-9 w-9 animate-spin rounded-full border-4 border-[var(--artman-gold)] border-t-[var(--artman-charcoal)]" />
          <p className="text-sm text-[var(--artman-ink-muted)]">
            در حال بارگذاری...
          </p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div
        dir="rtl"
        className="artman-surface flex min-h-screen items-center justify-center bg-[var(--artman-bg)] px-4 py-10"
      >
        <div className="w-full max-w-[460px] overflow-hidden rounded-[28px] border border-[var(--artman-border)] bg-[var(--artman-card)] text-center shadow-[var(--artman-shadow-card)]">
          <div className="artman-gold-bar" aria-hidden="true" />
          <div className="p-6 sm:p-8">
            <div className="mx-auto mb-4 flex w-fit items-center justify-center">
              <ArtmanLogo variant="full" animateDraw className="h-14 w-auto max-w-[220px]" />
            </div>
            <h2 className="mb-2 text-lg font-bold text-[var(--artman-ink)]">
              حساب کاربری
            </h2>
            <p className="mb-6 text-xs leading-relaxed text-[var(--artman-ink-muted)]">
              برای مشاهدهٔ اطلاعات حساب، امتیاز و جوایز و سابقهٔ سفارش‌ها، لطفاً
              وارد حساب خود شوید.
            </p>
            <div className="flex flex-col gap-2.5 sm:flex-row sm:justify-center">
              <Link
                href="/login?next=/profile"
                className="inline-flex min-h-[44px] flex-1 items-center justify-center rounded-full bg-[var(--artman-btn-bg)] px-6 py-2.5 text-sm font-bold text-[var(--artman-btn-fg)] transition hover:bg-[var(--artman-btn-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--artman-focus-ring,var(--artman-gold))]"
              >
                ورود / ثبت‌نام
              </Link>
              <Link
                href="/"
                className="inline-flex min-h-[44px] flex-1 items-center justify-center rounded-full border border-[var(--artman-border)] bg-[var(--artman-ivory-elevated)] px-6 py-2.5 text-sm font-semibold text-[var(--artman-ink)] transition hover:bg-[var(--artman-soft)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--artman-focus-ring,var(--artman-gold))]"
              >
                بازگشت به صفحهٔ اصلی
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const menuItems: MenuItem[] = [
    {
      id: "orders",
      icon: <FiShoppingCart size={20} />,
      label: "سفارش‌ها و پیگیری مرسوله",
      href: "/orders",
      color: "bg-[var(--artman-gold-soft)] text-[var(--artman-gold-ink)]",
    },
    {
      id: "admin",
      icon: <FiTool size={20} />,
      label: "پنل مدیریت",
      href: "/admin",
      color: "bg-[var(--artman-inverse-bg)] text-[var(--artman-gold)]",
      adminOnly: true,
    },
    {
      id: "logout",
      icon: <FiLogOut size={20} />,
      label: "خروج",
      action: handleLogout,
      color:
        "bg-[var(--artman-status-danger-bg)] text-[var(--artman-status-danger-fg)]",
    },
  ];

  const displayName =
    `${account?.firstName || user.first_name || ""} ${account?.lastName || user.last_name || ""}`.trim() ||
    "مشتری";
  const displayUsername = account?.username || user.username;
  const displayPhone = account?.authPhone || user.authPhone;
  const displayEmail = account?.authEmail || user.authEmail;
  const successfulOrders = account?.successfulOrdersCount ?? 0;
  const currentPoints = loyaltyPoints?.points ?? account?.loyaltyPoints ?? 0;
  const pointsPerOrder = loyaltyPoints?.pointsPerDeliveredOrder ?? 100;
  const usableCoupons = coupons.filter((c) => !c.isUsed);
  const usedCoupons = coupons.filter((c) => c.isUsed);

  const nextRule = loyaltyPoints?.nextRule ?? null;
  const pointsRemaining = nextRule
    ? loyaltyPoints?.pointsRemaining ?? Math.max(0, nextRule.minPoints - currentPoints)
    : 0;
  const progressPercent = nextRule
    ? Math.min(100, Math.round((currentPoints / Math.max(1, nextRule.minPoints)) * 100))
    : loyaltyPoints?.reachedHighestTier
      ? 100
      : 0;

  const renderCouponInner = (coupon: LoyaltyCouponItem, inUnbox = false) => {
    const feedback = copyFeedback?.couponId === coupon.id ? copyFeedback : null;
    const rewardValue = formatRewardValue(
      coupon.rewardType,
      coupon.percent,
      coupon.discountAmount,
    );
    const thresholdText =
      coupon.minPoints != null && coupon.minPoints > 0
        ? `آستانه: ${formatFa(coupon.minPoints)} امتیاز`
        : coupon.minOrders != null
          ? `آستانه: ${formatFa(coupon.minOrders)} سفارش`
          : null;

    return (
      <div className="min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <code
              dir="ltr"
              className="artman-ltr rounded-[12px] border border-[var(--artman-border)] bg-[var(--artman-ivory-elevated)] px-3 py-1.5 font-mono text-sm font-bold tracking-wider break-all text-[var(--artman-ink)]"
            >
              {coupon.code}
            </code>
            <button
              type="button"
              onClick={() => handleCopyCoupon(coupon.id, coupon.code)}
              className={`inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--artman-focus-ring,var(--artman-gold))] ${
                inUnbox && !feedback?.ok
                  ? "border border-[var(--artman-gold-border)] bg-[var(--artman-btn-bg)] text-[var(--artman-btn-fg)] hover:bg-[var(--artman-btn-hover)]"
                  : "border border-[var(--artman-border)] bg-[var(--artman-ivory-elevated)] text-[var(--artman-ink)] hover:border-[var(--artman-gold-border)] hover:bg-[var(--artman-soft)]"
              }`}
            >
              {feedback?.ok ? (
                <>
                  <FiCheck
                    size={14}
                    aria-hidden="true"
                    className="text-[var(--artman-status-delivered-fg)]"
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
            <span role="status" aria-live="polite" className="sr-only">
              {feedback ? feedback.message : ""}
            </span>
            {feedback && !feedback.ok && (
              <span className="text-[11px] font-medium text-[var(--artman-status-danger-fg)]">
                {feedback.message}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            <span className="artman-tabular rounded-full border border-[var(--artman-gold-border)] bg-[var(--artman-btn-bg)] px-2.5 py-0.5 font-bold text-[var(--artman-btn-fg)]">
              {rewardValue} تخفیف
            </span>
            <span
              className={`rounded-full border px-2.5 py-0.5 font-semibold ${
                coupon.isUsed
                  ? "border-[var(--artman-border)] bg-[var(--artman-soft)] text-[var(--artman-ink-muted)]"
                  : "border-[var(--artman-status-delivered-border)] bg-[var(--artman-status-delivered-bg)] text-[var(--artman-status-delivered-fg)]"
              }`}
            >
              {coupon.isUsed ? "استفاده‌شده" : "آمادهٔ استفاده"}
            </span>
          </div>
        </div>

        {coupon.label?.trim() && (
          <p className="mt-2 text-xs font-semibold break-words text-[var(--artman-ink)]">
            {coupon.label.trim()}
          </p>
        )}

        <div className="artman-tabular mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-[var(--artman-ink-muted)]">
          {thresholdText && (
            <>
              <span>{thresholdText}</span>
              <span>•</span>
            </>
          )}
          <span>نوع: {formatCouponSourceLabel(coupon.source)}</span>
          <span>•</span>
          <span>{new Date(coupon.createdAt).toLocaleDateString("fa-IR")}</span>
        </div>

        {coupon.isUsed && coupon.usedOrder && (
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-[12px] border border-[var(--artman-border)] bg-[var(--artman-ivory-elevated)] px-3 py-2 text-[11px] text-[var(--artman-ink-muted)]">
            <span className="min-w-0 break-words">
              کد پیگیری سفارش:{" "}
              <strong
                dir="ltr"
                className="artman-ltr font-mono text-[var(--artman-ink)]"
              >
                {coupon.usedOrder.trackingCode || `#${coupon.usedOrder.id}`}
              </strong>
            </span>
            {coupon.usedOrder.loyaltyDiscount > 0 && (
              <span className="artman-tabular shrink-0 font-semibold text-[var(--artman-gold-ink)]">
                تخفیف: {formatFa(coupon.usedOrder.loyaltyDiscount)} تومان
              </span>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <div
      dir="rtl"
      className="artman-surface safe-area-bottom min-h-screen overflow-x-hidden bg-[var(--artman-bg)] pb-28"
    >
      <div className="artman-gold-bar" aria-hidden="true" />

      <div className="mx-auto w-full max-w-[1200px] px-4 pt-5 sm:px-6 lg:px-8">
        <div className="mb-5 flex items-center justify-between gap-3">
          <Link
            href="/"
            aria-label="بازگشت به خانه"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[var(--artman-border)] bg-[var(--artman-card)] text-[var(--artman-ink)] shadow-[var(--artman-shadow-soft)] transition hover:border-[var(--artman-gold-border)] hover:bg-[var(--artman-soft)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--artman-focus-ring,var(--artman-gold))]"
          >
            <svg
              className="h-5 w-5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M15 19l-7-7 7-7"
              />
            </svg>
          </Link>
          <h1 className="min-w-0 truncate text-lg font-bold text-[var(--artman-ink)] sm:text-2xl">
            حساب کاربری، امتیاز و جوایز
          </h1>
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[var(--artman-border)] bg-[var(--artman-card)] shadow-[var(--artman-shadow-soft)]">
            <ArtmanLogo variant="mark" className="h-7 w-7" />
          </div>
        </div>

        {/* Flagship Dark-and-Gold Artman Shoes Membership Card */}
        <motion.section
          aria-label="کارت عضویت باشگاه آرتمن شوز"
          initial={prefersReduced ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.36, ease: ARTMAN_EASE }}
          className="relative overflow-hidden rounded-[28px] border border-[var(--artman-border)] bg-[var(--artman-inverse-bg)] text-[var(--artman-inverse-fg)] shadow-[var(--artman-shadow-elevated)]"
        >
          {/* Business-card diagonal gold hairline top strip */}
          <div
            aria-hidden="true"
            className="h-1.5 w-full bg-[linear-gradient(110deg,var(--artman-inverse-bg)_0%,var(--artman-inverse-bg)_50%,var(--artman-gold)_50%,var(--artman-gold)_76%,color-mix(in_srgb,var(--artman-inverse-fg)_15%,var(--artman-inverse-bg))_76%,color-mix(in_srgb,var(--artman-inverse-fg)_15%,var(--artman-inverse-bg))_100%)]"
          />

          {/* Subtle diagonal brand cut & soft ambient gold sheen — clipped cleanly inside */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 -left-24 h-64 w-64 rotate-12 bg-[radial-gradient(circle,color-mix(in_srgb,var(--artman-gold)_24%,transparent)_0%,transparent_68%)]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0 w-36 -skew-x-12 -translate-x-16 bg-gradient-to-l from-[var(--artman-gold)]/14 via-[var(--artman-gold)]/5 to-transparent"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-10 left-8 h-24 w-48 -rotate-12 border-t border-[var(--artman-gold)]/25"
          />

          <div className="relative z-10 space-y-5 p-5 sm:p-6">
            {/* Card top row: inverted logo + membership tier pill */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <ArtmanLogo
                variant="full"
                inverted
                className="h-10 w-auto max-w-[155px] sm:h-11 sm:max-w-[180px]"
              />
              <div className="flex flex-wrap items-center gap-1.5">
                {isAdmin && (
                  <span className="rounded-full border border-[var(--artman-gold)]/55 bg-[var(--artman-btn-bg)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--artman-btn-fg)]">
                    مدیر فروشگاه
                  </span>
                )}
                <span className="inline-flex items-center gap-1 rounded-full border border-[var(--artman-gold)]/40 bg-[var(--artman-inverse-fg)]/10 px-2.5 py-0.5 text-[11px] font-semibold text-[var(--artman-inverse-fg)]">
                  <FiAward size={12} aria-hidden="true" className="text-[var(--artman-gold)]" />
                  عضویت آرتمن شوز
                </span>
              </div>
            </div>

            {/* Card middle: member identity + AnimatedNumber points balance */}
            <div className="flex flex-wrap items-end justify-between gap-4 border-t border-[var(--artman-inverse-fg)]/10 pt-4">
              <div className="flex min-w-0 flex-1 items-center gap-3.5">
                <div className="flex h-13 w-13 shrink-0 items-center justify-center rounded-full border-2 border-[var(--artman-gold)] bg-[var(--artman-inverse-bg)] text-lg font-extrabold text-[var(--artman-gold)] shadow-[0_0_0_4px_color-mix(in_srgb,var(--artman-gold)_15%,transparent)]">
                  {displayName.charAt(0) || "م"}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="truncate text-lg font-bold text-[var(--artman-inverse-fg)]">
                      {displayName}
                    </h2>
                    <button
                      type="button"
                      onClick={() => {
                        setFirstNameDraft(
                          account?.firstName || user.first_name || "",
                        );
                        setLastNameDraft(
                          account?.lastName || user.last_name || "",
                        );
                        setNameFeedback(null);
                        setEditingName((prev) => !prev);
                      }}
                      className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-full border border-[var(--artman-inverse-fg)]/20 bg-[var(--artman-inverse-fg)]/10 px-3 py-1 text-[11px] font-semibold text-[var(--artman-inverse-fg)] transition hover:border-[var(--artman-gold)] hover:bg-[var(--artman-inverse-fg)]/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--artman-focus-ring,var(--artman-gold))]"
                    >
                      <FiEdit2 size={11} aria-hidden="true" className="text-[var(--artman-gold)]" />
                      ویرایش نام
                    </button>
                  </div>

                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-[var(--artman-inverse-fg)]/80">
                    {displayPhone && (
                      <span className="artman-ltr truncate font-mono" dir="ltr">
                        {displayPhone}
                      </span>
                    )}
                    {displayEmail && (
                      <span className="artman-ltr truncate" dir="ltr">
                        {displayEmail}
                      </span>
                    )}
                    {displayUsername && (
                      <span className="artman-ltr truncate" dir="ltr">
                        @{displayUsername}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="shrink-0 text-right sm:text-left">
                <div className="text-[11px] font-medium text-[var(--artman-inverse-fg)]/80">
                  امتیازهای شما
                </div>
                <div className="mt-0.5 flex items-baseline gap-1.5">
                  <AnimatedNumber
                    value={currentPoints}
                    className="text-3xl font-extrabold tracking-tight text-[var(--artman-gold)] sm:text-4xl"
                  />
                  <span className="text-xs font-bold text-[var(--artman-inverse-fg)]/90">امتیاز</span>
                </div>
              </div>
            </div>

            {/* Sleek animated reward progress bar directly on the membership card */}
            <div className="rounded-[14px] border border-[var(--artman-inverse-fg)]/10 bg-[var(--artman-inverse-fg)]/[0.06] p-3.5 backdrop-blur-xs">
              {profileLoading ? (
                <p className="text-xs text-[var(--artman-inverse-fg)]/80">
                  در حال محاسبهٔ پیشرفت جوایز...
                </p>
              ) : loyaltyPoints?.reachedHighestTier ? (
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-[var(--artman-gold)]">
                      بالاترین پلهٔ باشگاه آرتمن شوز فعال است
                    </span>
                    <span className="artman-tabular font-semibold text-[var(--artman-inverse-fg)]/85">
                      +{formatFa(pointsPerOrder)} امتیاز / تحویل
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--artman-inverse-fg)]/15">
                    <motion.div
                      initial={prefersReduced ? false : { scaleX: 0 }}
                      animate={{ scaleX: 1 }}
                      transition={{ duration: 0.65, ease: ARTMAN_EASE }}
                      className="h-full w-full origin-right rounded-full bg-[var(--artman-gold)]"
                    />
                  </div>
                </div>
              ) : nextRule ? (
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="min-w-0 font-bold text-[var(--artman-inverse-fg)]">
                      فاصله تا جایزهٔ بعدی:{" "}
                      <span className="text-[var(--artman-gold)]">
                        {formatFa(pointsRemaining)} امتیاز
                      </span>
                    </span>
                    <span className="artman-tabular shrink-0 text-[11px] font-medium text-[var(--artman-inverse-fg)]/85">
                      {formatFa(currentPoints)} از {formatFa(nextRule.minPoints)}
                    </span>
                  </div>
                  <div
                    className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--artman-inverse-fg)]/15"
                    role="progressbar"
                    aria-valuemin={0}
                    aria-valuemax={nextRule.minPoints}
                    aria-valuenow={Math.min(currentPoints, nextRule.minPoints)}
                    aria-label="فاصله تا جایزهٔ بعدی"
                  >
                    <motion.div
                      initial={prefersReduced ? false : { width: "0%" }}
                      animate={{ width: `${progressPercent}%` }}
                      transition={{ duration: 0.7, ease: ARTMAN_EASE }}
                      className="h-full rounded-full bg-[var(--artman-gold)]"
                    />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--artman-inverse-fg)]/90">
                    <span>
                      پاداش پیش‌رو:{" "}
                      <strong className="text-[var(--artman-gold)]">
                        {formatRewardValue(
                          nextRule.rewardType,
                          nextRule.discountPercent,
                          nextRule.discountAmount,
                        )}{" "}
                        تخفیف
                      </strong>
                      {nextRule.label?.trim() ? ` (${nextRule.label.trim()})` : ""}
                    </span>
                    <span className="artman-tabular">
                      {formatFa(successfulOrders)} سفارش موفق
                    </span>
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--artman-inverse-fg)]/85">
                  <span>بابت هر سفارش تحویل‌شده</span>
                  <span className="artman-tabular font-bold text-[var(--artman-gold)]">
                    +{formatFa(pointsPerOrder)} امتیاز •{" "}
                    {formatFa(successfulOrders)} سفارش موفق
                  </span>
                </div>
              )}
            </div>
          </div>
        </motion.section>

        {/* Inline Edit Name Panel */}
        {(editingName || nameFeedback) && (
          <div className="mt-4 rounded-[24px] border border-[var(--artman-border)] bg-[var(--artman-card)] p-4 shadow-[var(--artman-shadow-soft)] sm:p-5">
            {editingName && (
              <form onSubmit={handleSaveName} className="space-y-3">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="profile-first-name"
                      className="mb-1.5 block text-xs font-semibold text-[var(--artman-ink)]"
                    >
                      نام
                    </label>
                    <input
                      id="profile-first-name"
                      type="text"
                      value={firstNameDraft}
                      disabled={savingName}
                      onChange={(e) => setFirstNameDraft(e.target.value)}
                      placeholder="نام"
                      className="box-border min-h-[44px] w-full rounded-[14px] border border-[var(--artman-border)] bg-[var(--artman-ivory-elevated)] px-3.5 py-2 text-xs text-[var(--artman-ink)] outline-none focus:border-[var(--artman-charcoal)] focus-visible:ring-2 focus-visible:ring-[var(--artman-focus-ring,var(--artman-gold))]/50"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="profile-last-name"
                      className="mb-1.5 block text-xs font-semibold text-[var(--artman-ink)]"
                    >
                      نام خانوادگی
                    </label>
                    <input
                      id="profile-last-name"
                      type="text"
                      value={lastNameDraft}
                      disabled={savingName}
                      onChange={(e) => setLastNameDraft(e.target.value)}
                      placeholder="نام خانوادگی"
                      className="box-border min-h-[44px] w-full rounded-[14px] border border-[var(--artman-border)] bg-[var(--artman-ivory-elevated)] px-3.5 py-2 text-xs text-[var(--artman-ink)] outline-none focus:border-[var(--artman-charcoal)] focus-visible:ring-2 focus-visible:ring-[var(--artman-focus-ring,var(--artman-gold))]/50"
                    />
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="submit"
                    disabled={savingName}
                    className="inline-flex min-h-[44px] cursor-pointer items-center rounded-full bg-[var(--artman-btn-bg)] px-5 py-2 text-xs font-bold text-[var(--artman-btn-fg)] transition hover:bg-[var(--artman-btn-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--artman-focus-ring,var(--artman-gold))] disabled:opacity-50"
                  >
                    {savingName ? "در حال ذخیره..." : "ذخیره تغییرات"}
                  </button>
                  <button
                    type="button"
                    disabled={savingName}
                    onClick={() => setEditingName(false)}
                    className="inline-flex min-h-[44px] cursor-pointer items-center rounded-full border border-[var(--artman-border)] bg-[var(--artman-ivory-elevated)] px-4 py-2 text-xs font-semibold text-[var(--artman-ink)] transition hover:bg-[var(--artman-soft)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--artman-focus-ring,var(--artman-gold))]"
                  >
                    انصراف
                  </button>
                </div>
              </form>
            )}

            {nameFeedback && (
              <p
                role={nameFeedback.ok ? "status" : "alert"}
                className={`${editingName ? "mt-3" : ""} rounded-[14px] border px-3.5 py-2.5 text-xs font-medium ${
                  nameFeedback.ok
                    ? "border-[var(--artman-status-delivered-border)] bg-[var(--artman-status-delivered-bg)] text-[var(--artman-status-delivered-fg)]"
                    : "border-[var(--artman-status-danger-border)] bg-[var(--artman-status-danger-bg)] text-[var(--artman-status-danger-fg)]"
                }`}
              >
                {nameFeedback.message}
              </p>
            )}
          </div>
        )}

        <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
          {/* Primary Column: Loyalty Points & Rewards + Historical Credit Ledger */}
          <div className="min-w-0 space-y-5 lg:col-span-7">
            {/* Section 1: Loyalty Points & Rewards («امتیاز و جوایز») */}
            <section
              aria-labelledby="loyalty-section-title"
              className="min-w-0 rounded-[24px] border border-[var(--artman-gold-border)] bg-[var(--artman-card)] p-5 shadow-[var(--artman-shadow-soft)] sm:rounded-[28px] sm:p-6"
            >
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span
                    aria-hidden="true"
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--artman-btn-bg)] text-[var(--artman-btn-fg)]"
                  >
                    <FiGift size={20} />
                  </span>
                  <div className="min-w-0">
                    <h3
                      id="loyalty-section-title"
                      className="text-base font-bold break-words text-[var(--artman-ink)]"
                    >
                      امتیاز و جوایز
                    </h3>
                    <p className="text-[11px] text-[var(--artman-ink-muted)]">
                      پاداش سفارش‌های تحویل‌شده
                    </p>
                  </div>
                </div>
                {usableCoupons.length > 0 && (
                  <span className="artman-tabular shrink-0 rounded-full border border-[var(--artman-gold-border)] bg-[var(--artman-btn-bg)] px-3 py-1 text-xs font-bold text-[var(--artman-btn-fg)]">
                    {formatFa(usableCoupons.length)} جایزه آمادهٔ استفاده
                  </span>
                )}
              </div>

              {profileLoading ? (
                <p className="rounded-[14px] border border-[var(--artman-border)] bg-[var(--artman-soft)] p-3.5 text-xs text-[var(--artman-ink-muted)]">
                  در حال دریافت اطلاعات امتیاز و جوایز...
                </p>
              ) : profileError ? (
                <div className="flex items-start gap-2 rounded-[14px] border border-[var(--artman-status-danger-border)] bg-[var(--artman-status-danger-bg)] p-3.5 text-xs text-[var(--artman-status-danger-fg)]">
                  <FiAlertCircle className="mt-0.5 shrink-0" size={16} />
                  <span>دریافت اطلاعات امتیاز و جوایز با خطا مواجه شد.</span>
                </div>
              ) : (
                <div className="space-y-4">
                  {/* Quick Loyalty Summary (non-duplicate with membership card) */}
                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-[18px] border border-[var(--artman-gold-border)] bg-[var(--artman-gold-soft)] p-3.5">
                      <div className="text-xs font-medium text-[var(--artman-gold-ink)]">
                        جوایز قابل استفاده
                      </div>
                      <div className="artman-tabular mt-1 text-xl font-bold text-[var(--artman-ink)] sm:text-2xl">
                        {formatFa(usableCoupons.length)}{" "}
                        <span className="text-sm font-semibold">کد</span>
                      </div>
                    </div>

                    <div className="rounded-[18px] border border-[var(--artman-border)] bg-[var(--artman-soft)] p-3.5">
                      <div className="text-xs font-medium text-[var(--artman-ink-muted)]">
                        سفارش‌های تحویل‌شده
                      </div>
                      <div className="artman-tabular mt-1 text-xl font-bold text-[var(--artman-ink)] sm:text-2xl">
                        {formatFa(successfulOrders)}{" "}
                        <span className="text-sm font-semibold">سفارش</span>
                      </div>
                    </div>
                  </div>

                  <p className="rounded-[14px] border border-[var(--artman-border)] bg-[var(--artman-soft)] px-3.5 py-2.5 text-xs leading-relaxed break-words text-[var(--artman-ink-muted)]">
                    توجه: ثبت سفارش به‌تنهایی امتیازی ایجاد نمی‌کند؛ امتیاز هر سفارش
                    پس از تغییر وضعیت به «تحویل‌شده» به حساب شما اضافه می‌شود.
                  </p>

                  {/* Progress to Next Reward Threshold (Detailed) */}
                  {loyaltyPoints && !loyaltyPoints.hasActiveRules ? (
                    <div className="rounded-[16px] border border-[var(--artman-border)] bg-[var(--artman-soft)] p-3.5 text-xs leading-relaxed break-words text-[var(--artman-ink-muted)]">
                      {coupons.length === 0
                        ? "در حال حاضر پلهٔ جایزهٔ امتیازی فعالی در دسترس نیست."
                        : "در حال حاضر پلهٔ جایزهٔ جدیدی فعال نیست؛ کدهای قبلی شما در ادامه قابل مشاهده هستند."}
                    </div>
                  ) : loyaltyPoints?.reachedHighestTier ? (
                    <div className="rounded-[16px] border border-[var(--artman-gold-border)] bg-[var(--artman-gold-soft)] p-3.5">
                      <p className="text-sm font-bold break-words text-[var(--artman-ink)]">
                        تبریک! به بالاترین پلهٔ جوایز امتیازی رسیده‌اید.
                      </p>
                      {loyaltyPoints.activeRules.length > 0 && (
                        <p className="artman-tabular mt-1 text-xs leading-relaxed break-words text-[var(--artman-ink-muted)]">
                          بالاترین پله:{" "}
                          {formatRewardValue(
                            loyaltyPoints.activeRules[
                              loyaltyPoints.activeRules.length - 1
                            ].rewardType,
                            loyaltyPoints.activeRules[
                              loyaltyPoints.activeRules.length - 1
                            ].discountPercent,
                            loyaltyPoints.activeRules[
                              loyaltyPoints.activeRules.length - 1
                            ].discountAmount,
                          )}{" "}
                          تخفیف در{" "}
                          {formatFa(
                            loyaltyPoints.activeRules[
                              loyaltyPoints.activeRules.length - 1
                            ].minPoints,
                          )}{" "}
                          امتیاز
                        </p>
                      )}
                    </div>
                  ) : nextRule ? (
                    <div className="rounded-[16px] border border-[var(--artman-border)] bg-[var(--artman-soft)] p-3.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="min-w-0 text-sm font-bold break-words text-[var(--artman-ink)]">
                          فاصله تا جایزهٔ بعدی: {formatFa(pointsRemaining)} امتیاز
                        </p>
                        <span className="artman-tabular shrink-0 text-xs font-semibold text-[var(--artman-ink-muted)]">
                          {formatFa(currentPoints)} از {formatFa(nextRule.minPoints)}{" "}
                          امتیاز
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-[var(--artman-gold-ink)]">
                        جایزهٔ بعدی:{" "}
                        <strong>
                          {formatRewardValue(
                            nextRule.rewardType,
                            nextRule.discountPercent,
                            nextRule.discountAmount,
                          )}{" "}
                          تخفیف
                        </strong>
                        {nextRule.label?.trim() ? ` (${nextRule.label.trim()})` : ""}
                      </p>
                      <div
                        className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-[var(--artman-ivory-elevated)]"
                        role="progressbar"
                        aria-valuemin={0}
                        aria-valuemax={nextRule.minPoints}
                        aria-valuenow={Math.min(currentPoints, nextRule.minPoints)}
                        aria-label="پیشرفت تا جایزهٔ بعدی"
                      >
                        <motion.div
                          initial={prefersReduced ? false : { width: "0%" }}
                          animate={{ width: `${progressPercent}%` }}
                          transition={{ duration: 0.7, ease: ARTMAN_EASE }}
                          className="h-full rounded-full bg-[var(--artman-btn-bg)]"
                        />
                      </div>
                    </div>
                  ) : null}

                  {/* Active Reward Tier Pills */}
                  {loyaltyPoints?.hasActiveRules &&
                    loyaltyPoints.activeRules.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                        <span className="font-medium text-[var(--artman-ink-muted)]">
                          پله‌های فعال:
                        </span>
                        {loyaltyPoints.activeRules.map((rule) => {
                          const reached = currentPoints >= rule.minPoints;
                          return (
                            <span
                              key={rule.id}
                              className={`artman-tabular rounded-full border px-2.5 py-0.5 font-semibold ${
                                reached
                                  ? "border-[var(--artman-gold-border)] bg-[var(--artman-btn-bg)] text-[var(--artman-btn-fg)]"
                                  : "border-[var(--artman-border)] bg-[var(--artman-ivory-elevated)] text-[var(--artman-ink-muted)]"
                              }`}
                            >
                              {reached ? "✓ " : ""}
                              {formatFa(rule.minPoints)} امتیاز:{" "}
                              {formatRewardValue(
                                rule.rewardType,
                                rule.discountPercent,
                                rule.discountAmount,
                              )}
                            </span>
                          );
                        })}
                      </div>
                    )}

                  {/* Usable Personal Reward Codes — Upgraded with RewardUnboxCard */}
                  <div>
                    <h4 className="mb-2.5 text-xs font-bold text-[var(--artman-ink)]">
                      جوایز قابل استفاده ({formatFa(usableCoupons.length)})
                    </h4>

                    {usableCoupons.length === 0 ? (
                      <p className="rounded-[16px] border border-dashed border-[var(--artman-border)] bg-[var(--artman-soft)] p-3.5 text-xs leading-relaxed break-words text-[var(--artman-ink-muted)]">
                        در حال حاضر کد جایزهٔ آمادهٔ استفاده‌ای ندارید. پس از تحویل
                        سفارش‌ها و رسیدن به آستانهٔ امتیاز، کد تخفیف شخصی شما به‌صورت
                        خودکار اینجا نمایش داده می‌شود.
                      </p>
                    ) : (
                      <ul className="space-y-3">
                        {usableCoupons.map((coupon) => {
                          const rewardValue = formatRewardValue(
                            coupon.rewardType,
                            coupon.percent,
                            coupon.discountAmount,
                          );
                          return (
                            <li key={coupon.id} className="min-w-0">
                              <RewardUnboxCard
                                autoOpenOnMount
                                badgeText="پاداش آماده"
                                title={
                                  coupon.label?.trim() || `${rewardValue} تخفیف ویژه`
                                }
                                subtitle="برای مشاهده و کپی کد ضربه بزنید"
                              >
                                {renderCouponInner(coupon, true)}
                              </RewardUnboxCard>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>

                  {/* Used / Historical Reward Codes */}
                  {usedCoupons.length > 0 && (
                    <div className="border-t border-[var(--artman-border)] pt-3.5">
                      <h4 className="mb-2.5 text-xs font-bold text-[var(--artman-ink-muted)]">
                        کدهای استفاده‌شده ({formatFa(usedCoupons.length)})
                      </h4>
                      <ul className="space-y-2">
                        {usedCoupons.map((coupon) => (
                          <li
                            key={coupon.id}
                            className="min-w-0 rounded-[16px] border border-[var(--artman-border)] bg-[var(--artman-soft)] p-3.5"
                          >
                            {renderCouponInner(coupon, false)}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Points Ledger History */}
                  <div className="border-t border-[var(--artman-border)] pt-3.5">
                    <h4 className="mb-2.5 text-xs font-bold text-[var(--artman-ink)]">
                      سابقهٔ دریافت امتیاز ({formatFa(pointLedger.length)})
                    </h4>

                    {pointLedger.length === 0 ? (
                      <p className="rounded-[14px] border border-dashed border-[var(--artman-border)] bg-[var(--artman-soft)] p-3.5 text-xs text-[var(--artman-ink-muted)]">
                        هنوز تراکنش امتیازی ثبت نشده است.
                      </p>
                    ) : (
                      <ul className="space-y-2 text-xs">
                        {pointLedger.map((entry) => {
                          const isPositive = entry.points >= 0;
                          return (
                            <li
                              key={entry.id}
                              className="flex flex-wrap items-center justify-between gap-2 rounded-[14px] border border-[var(--artman-border)] bg-[var(--artman-soft)] p-3"
                            >
                              <div className="min-w-0 flex-1 break-words">
                                <p className="font-semibold text-[var(--artman-ink)]">
                                  {entry.reason}
                                </p>
                                <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-[var(--artman-ink-muted)]">
                                  <span className="rounded-full border border-[var(--artman-border)] bg-[var(--artman-ivory-elevated)] px-2.5 py-0.5 font-medium text-[var(--artman-ink)]">
                                    {entry.type === "ORDER_DELIVERED"
                                      ? "تحویل سفارش"
                                      : "تنظیم دستی"}
                                  </span>
                                  <span className="artman-tabular">
                                    {new Date(entry.createdAt).toLocaleString(
                                      "fa-IR",
                                    )}
                                  </span>
                                </div>
                              </div>
                              <div className="artman-tabular shrink-0 text-left">
                                <div
                                  className={`font-bold ${
                                    isPositive
                                      ? "text-[var(--artman-status-delivered-fg)]"
                                      : "text-[var(--artman-status-danger-fg)]"
                                  }`}
                                >
                                  {isPositive ? "+" : ""}
                                  {formatFa(entry.points)} امتیاز
                                </div>
                                <div className="text-[11px] text-[var(--artman-ink-muted)]">
                                  مانده: {formatFa(entry.balanceAfter)}
                                </div>
                              </div>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>
                </div>
              )}
            </section>

            {/* Preserved Historical Credit Ledger (only if account has prior entries) */}
            {ledger.length > 0 && (
              <div className="rounded-[24px] border border-[var(--artman-border)] bg-[var(--artman-card)] p-5 shadow-[var(--artman-shadow-soft)] sm:rounded-[28px]">
                <h3 className="mb-3 text-sm font-bold text-[var(--artman-ink)]">
                  سابقهٔ گردش اعتبار قبلی
                </h3>
                <ul className="space-y-2 text-xs">
                  {ledger.map((entry) => (
                    <li
                      key={entry.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-[14px] border border-[var(--artman-border)] bg-[var(--artman-soft)] p-3"
                    >
                      <div className="min-w-0 flex-1 break-words text-[var(--artman-ink-muted)]">
                        <p className="font-semibold text-[var(--artman-ink)]">
                          {entry.reason}
                        </p>
                        <p className="artman-tabular mt-0.5 text-[11px]">
                          {new Date(entry.createdAt).toLocaleString("fa-IR")}
                        </p>
                      </div>
                      <div className="artman-tabular shrink-0 text-left">
                        <div
                          className={`font-bold ${
                            entry.amount >= 0
                              ? "text-[var(--artman-status-delivered-fg)]"
                              : "text-[var(--artman-gold-ink)]"
                          }`}
                        >
                          {entry.amount >= 0 ? "+" : ""}
                          {entry.amount.toLocaleString("fa-IR")} ت
                        </div>
                        <div className="text-[11px] text-[var(--artman-ink-muted)]">
                          مانده: {entry.balanceAfter.toLocaleString("fa-IR")} ت
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* Secondary Column: Verification, Settlement Summary, Recovery & Quick Menu */}
          <div className="min-w-0 space-y-5 lg:col-span-5">
            {/* Section 2: Login Contact Verification (Phone / Email) */}
            <section
              aria-labelledby="login-contact-title"
              className="min-w-0 space-y-3 rounded-[24px] border border-[var(--artman-border)] bg-[var(--artman-card)] p-5 shadow-[var(--artman-shadow-soft)]"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span
                    aria-hidden="true"
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--artman-soft)] text-[var(--artman-ink)]"
                  >
                    <FiShield size={18} />
                  </span>
                  <div className="min-w-0">
                    <h3
                      id="login-contact-title"
                      className="text-sm font-bold text-[var(--artman-ink)]"
                    >
                      راه‌های تماس ورود (تأیید موبایل و ایمیل)
                    </h3>
                    <p className="text-[11px] text-[var(--artman-ink-muted)]">
                      برای ورود امن و بازیابی حساب کاربری.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setLinkSuccess("");
                    setLinkChannel(account?.phoneVerified ? "EMAIL" : "PHONE");
                    setShowLinkForm((prev) => !prev);
                  }}
                  className="min-h-[40px] shrink-0 cursor-pointer rounded-full border border-[var(--artman-border)] bg-[var(--artman-ivory-elevated)] px-3.5 py-1.5 text-xs font-bold text-[var(--artman-ink)] transition hover:border-[var(--artman-gold-border)] hover:bg-[var(--artman-soft)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--artman-focus-ring,var(--artman-gold))]"
                >
                  {showLinkForm ? "بستن" : "اتصال / تأیید جدید"}
                </button>
              </div>

              {account?.isLegacyAccount &&
                !account.phoneVerified &&
                !account.emailVerified && (
                  <div className="rounded-[14px] border border-[var(--artman-gold-border)] bg-[var(--artman-gold-soft)] p-3 text-xs leading-relaxed text-[var(--artman-ink)]">
                    حساب شما یک حساب قدیمی است و هنوز شماره موبایل یا ایمیل
                    تأیید‌شده‌ای به آن متصل نشده. لطفاً برای دسترسی دائمی یک شماره
                    موبایل یا ایمیل به حساب خود متصل کنید.
                  </div>
                )}

              {linkSuccess && (
                <div
                  role="status"
                  className="rounded-[14px] border border-[var(--artman-status-delivered-border)] bg-[var(--artman-status-delivered-bg)] p-3 text-xs font-medium text-[var(--artman-status-delivered-fg)]"
                >
                  {linkSuccess}
                </div>
              )}

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
                <div className="rounded-[16px] border border-[var(--artman-border)] bg-[var(--artman-soft)] p-3">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-[var(--artman-ink-muted)]">
                      شماره موبایل ورود
                    </span>
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                        account?.phoneVerified
                          ? "border-[var(--artman-status-delivered-border)] bg-[var(--artman-status-delivered-bg)] text-[var(--artman-status-delivered-fg)]"
                          : "border-[var(--artman-border)] bg-[var(--artman-ivory-elevated)] text-[var(--artman-ink-muted)]"
                      }`}
                    >
                      {account?.phoneVerified ? "تأییدشده" : account?.authPhone ? "تأییدنشده" : "ثبت‌نشده"}
                    </span>
                  </div>
                  <p
                    dir="ltr"
                    className="artman-ltr mt-1.5 truncate text-right font-mono text-xs font-bold text-[var(--artman-ink)]"
                  >
                    {account?.authPhone || "—"}
                  </p>
                </div>

                <div className="rounded-[16px] border border-[var(--artman-border)] bg-[var(--artman-soft)] p-3">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-[var(--artman-ink-muted)]">
                      ایمیل ورود
                    </span>
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                        account?.emailVerified
                          ? "border-[var(--artman-status-delivered-border)] bg-[var(--artman-status-delivered-bg)] text-[var(--artman-status-delivered-fg)]"
                          : "border-[var(--artman-border)] bg-[var(--artman-ivory-elevated)] text-[var(--artman-ink-muted)]"
                      }`}
                    >
                      {account?.emailVerified ? "تأییدشده" : "ثبت‌نشده"}
                    </span>
                  </div>
                  <p
                    dir="ltr"
                    className="artman-ltr mt-1.5 truncate text-right font-mono text-xs font-bold text-[var(--artman-ink)]"
                  >
                    {account?.authEmail || "—"}
                  </p>
                </div>
              </div>

              {showLinkForm && (
                <div className="rounded-[18px] border border-[var(--artman-border)] bg-[var(--artman-soft)] p-3.5">
                  <OtpAuthForm
                    purpose="LINK"
                    defaultChannel={linkChannel}
                    smsEnabled={authConfig.smsEnabled}
                    emailEnabled={authConfig.emailEnabled}
                    onSuccess={handleLinkSuccess}
                    onConflict={handleLinkConflict}
                  />
                </div>
              )}
            </section>

            {/* Section 2.5: Security & Password */}
            {account && (
              <SecurityPasswordSection
                hasPassword={Boolean(account.hasPassword)}
                authPhone={account.authPhone}
                phoneVerified={account.phoneVerified}
                authEmail={account.authEmail}
                emailVerified={account.emailVerified}
                smsEnabled={authConfig.smsEnabled}
                emailEnabled={authConfig.emailEnabled}
                onPasswordUpdated={async () => {
                  await fetchProfileData();
                  await refreshSession();
                }}
              />
            )}

            {/* Section 3: Order Summary & Offline Settlement Note */}
            <section
              aria-labelledby="account-summary-title"
              className="min-w-0 rounded-[24px] border border-[var(--artman-border)] bg-[var(--artman-card)] p-5 shadow-[var(--artman-shadow-soft)]"
            >
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h3
                  id="account-summary-title"
                  className="text-sm font-bold text-[var(--artman-ink)]"
                >
                  خلاصهٔ خرید و وضعیت تسویه
                </h3>
                <span className="artman-tabular rounded-full border border-[var(--artman-border)] bg-[var(--artman-soft)] px-3 py-0.5 text-[11px] font-bold text-[var(--artman-ink)]">
                  {formatFa(successfulOrders)} سفارش موفق
                </span>
              </div>
              <p className="rounded-[14px] border border-[var(--artman-gold-border)] bg-[var(--artman-gold-soft)] p-3 text-xs leading-relaxed break-words text-[var(--artman-ink)]">
                تسویه و هماهنگی چک خارج از سایت و پس از تأیید فروشگاه انجام می‌شود.
              </p>
            </section>

            {/* Section 4: Recovery Requests */}
            <section
              aria-labelledby="recovery-section-title"
              className="min-w-0 space-y-3 rounded-[24px] border border-[var(--artman-border)] bg-[var(--artman-card)] p-5 shadow-[var(--artman-shadow-soft)]"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <h3
                    id="recovery-section-title"
                    className="text-sm font-bold text-[var(--artman-ink)]"
                  >
                    درخواست‌های بازیابی و انتقال حساب
                  </h3>
                  <p className="text-[11px] text-[var(--artman-ink-muted)]">
                    در صورت تداخل شماره/ایمیل یا داشتن حساب قدیمی می‌توانید درخواست
                    بررسی دستی ثبت کنید.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowRecoveryForm((prev) => !prev)}
                  className="min-h-[40px] shrink-0 cursor-pointer rounded-full border border-[var(--artman-border)] bg-[var(--artman-ivory-elevated)] px-3.5 py-1.5 text-xs font-bold text-[var(--artman-ink)] transition hover:border-[var(--artman-gold-border)] hover:bg-[var(--artman-soft)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--artman-focus-ring,var(--artman-gold))]"
                >
                  {showRecoveryForm ? "بستن فرم" : "ثبت درخواست جدید"}
                </button>
              </div>

              {showRecoveryForm && (
                <div className="rounded-[18px] border border-[var(--artman-border)] bg-[var(--artman-soft)] p-3.5">
                  <RecoveryRequestForm
                    key={recoverySeed.key}
                    defaultChannel={recoverySeed.channel}
                    defaultIdentifier={recoverySeed.identifier}
                    onSubmitted={() => {
                      void fetchRecoveryRequests();
                    }}
                  />
                </div>
              )}

              {recoveryRequests.length > 0 ? (
                <ul className="space-y-2 text-xs">
                  {recoveryRequests.map((req) => {
                    const statusMeta =
                      RECOVERY_STATUS_META[req.status] ??
                      RECOVERY_STATUS_META.PENDING;
                    return (
                      <li
                        key={req.id}
                        className="space-y-1.5 rounded-[16px] border border-[var(--artman-border)] bg-[var(--artman-soft)] p-3.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span
                            dir="ltr"
                            className="artman-ltr font-mono font-bold text-[var(--artman-ink)]"
                          >
                            {req.identifier}
                          </span>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${statusMeta.className}`}
                          >
                            {statusMeta.label}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[var(--artman-ink-muted)]">
                          <span>
                            کانال: {req.channel === "PHONE" ? "موبایل" : "ایمیل"}
                          </span>
                          {req.conflictType && <span>نوع: {req.conflictType}</span>}
                          <span className="artman-tabular">
                            {new Date(req.createdAt).toLocaleDateString("fa-IR")}
                          </span>
                        </div>
                        {req.resolutionNote && (
                          <p className="rounded-[12px] border border-[var(--artman-border)] bg-[var(--artman-ivory-elevated)] px-3 py-2 text-[11px] text-[var(--artman-ink)]">
                            پاسخ مدیریت: {req.resolutionNote}
                          </p>
                        )}
                      </li>
                    );
                  })}
                </ul>
              ) : (
                !showRecoveryForm && (
                  <p className="rounded-[14px] border border-dashed border-[var(--artman-border)] bg-[var(--artman-soft)] p-3.5 text-xs text-[var(--artman-ink-muted)]">
                    هنوز درخواست بازیابی ثبت نشده است.
                  </p>
                )
              )}
            </section>

            {/* Menu Links */}
            <div className="space-y-2.5">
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
                    className="group flex min-h-[60px] w-full cursor-pointer items-center justify-between rounded-[20px] border border-[var(--artman-border)] bg-[var(--artman-card)] p-3.5 shadow-[var(--artman-shadow-soft)] transition hover:border-[var(--artman-gold-border)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--artman-focus-ring,var(--artman-gold))]"
                  >
                    <div className="flex min-w-0 items-center gap-3.5">
                      <div
                        className={`${item.color} flex h-11 w-11 shrink-0 items-center justify-center rounded-full`}
                      >
                        {item.icon}
                      </div>
                      <span className="min-w-0 truncate text-sm font-semibold text-[var(--artman-ink)]">
                        {item.label}
                      </span>
                    </div>
                    <span className="text-xl text-[var(--artman-ink-muted)] transition-transform group-hover:-translate-x-1">
                      ‹
                    </span>
                  </button>
                ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ProfilePage;
