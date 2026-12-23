"use client";

import Link from "next/link";
import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/contexts/AuthContext";
import AccessDenied from "@/components/Common/AccessDenied";
import LoadingSkeleton from "@/components/Common/LoadingSkeleton";
import StatusBadge from "@/components/Common/StatusBadge";
import {
  ArtmanCard,
  formatFaNumber,
  formatToman,
} from "@/components/artman/ui";
import type { OrderStatus } from "@/types/order";
import {
  CubeIcon,
  ClipboardDocumentListIcon,
  UserGroupIcon,
  Cog6ToothIcon,
  BanknotesIcon,
  ShoppingBagIcon,
  ArrowTrendingUpIcon,
  ClockIcon,
  KeyIcon,
  ArrowLeftIcon,
  ArrowPathIcon,
  PaperAirplaneIcon,
} from "@heroicons/react/24/outline";

interface DashboardStats {
  totalProducts: number;
  activeProducts: number;
  totalOrders: number;
  todayOrders: number;
  totalUsers: number;
  totalRevenue: number;
}

interface RecentActivity {
  recentOrders: {
    id: number;
    customerName: string;
    total: number;
    status: OrderStatus;
    createdAt: string;
    user?: {
      firstName?: string | null;
      lastName?: string | null;
      username?: string | null;
    } | null;
  }[];
  recentUsers: {
    id: number;
    firstName?: string | null;
    lastName?: string | null;
    username?: string | null;
    authPhone?: string | null;
    authEmail?: string | null;
    telegramId?: string | null;
    role?: "CUSTOMER" | "ADMIN";
    createdAt: string;
  }[];
}

const adminNavCards = [
  {
    href: "/admin/orders",
    title: "مدیریت سفارشات و ارسال",
    description: "ثبت حمل‌کننده، کد مرسوله، وضعیت سفارش و پرداخت نقدی",
    icon: ClipboardDocumentListIcon,
    highlight: true,
  },
  {
    href: "/admin/checks",
    title: "صف بررسی چک‌ها",
    description: "بررسی مدارک چک مشتریان، تأیید یا رد با دلیل و تاریخچه",
    icon: BanknotesIcon,
    highlight: false,
  },
  {
    href: "/admin/products",
    title: "مدیریت محصولات",
    description: "افزودن، ویرایش، حذف و مدیریت موجودی کارتن کفش‌ها",
    icon: CubeIcon,
    highlight: false,
  },
  {
    href: "/admin/users",
    title: "مشتریان و اعتبار",
    description: "احراز هویت، سقف اعتبار، قواعد خرید موفق و گردش اعتبار",
    icon: UserGroupIcon,
    highlight: false,
  },
  {
    href: "/admin/recovery",
    title: "بازیابی و تعارض حساب‌ها",
    description: "بررسی درخواست‌های اتصال حساب‌های قدیمی و رفع تعارض موبایل/ایمیل",
    icon: KeyIcon,
    highlight: false,
  },
  {
    href: "/admin/notifications/telegram",
    title: "اعلان سفارش‌ها ← تلگرام",
    description: "اتصال اپراتور یا گروه، تأیید مقصد و پیگیری اعلان سفارش‌ها",
    icon: PaperAirplaneIcon,
    highlight: false,
  },
  {
    href: "/admin/settings",
    title: "تنظیمات فروشگاه",
    description: "شرایط تسویه نقدی/چکی، پیکربندی فروشگاه و پالت رنگ",
    icon: Cog6ToothIcon,
    highlight: false,
  },
];

export default function AdminPage() {
  const { user, isAdmin, loading: authLoading } = useAuth();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [activities, setActivities] = useState<RecentActivity | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchDashboardData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const [statsRes, activityRes] = await Promise.all([
        fetch("/api/admin/stats", { credentials: "include" }).then((r) =>
          r.json(),
        ),
        fetch("/api/admin/activity", { credentials: "include" }).then((r) =>
          r.json(),
        ),
      ]);

      if (statsRes?.success) setStats(statsRes.stats);
      if (activityRes?.success) setActivities(activityRes.activities);
      if (!statsRes?.success && !activityRes?.success) {
        setError("بارگذاری بخشی از اطلاعات پیشخوان با خطا مواجه شد.");
      }
    } catch (err) {
      console.error("Dashboard data load error:", err);
      setError("خطا در دریافت اطلاعات پیشخوان. لطفاً دوباره تلاش کنید.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isAdmin) {
      fetchDashboardData();
    }
  }, [isAdmin, fetchDashboardData]);

  if (authLoading) {
    return (
      <div className="min-h-[60vh] bg-[var(--artman-ivory)] px-4 py-12">
        <div className="mx-auto max-w-[1280px]">
          <LoadingSkeleton type="card" count={4} />
        </div>
      </div>
    );
  }

  if (!isAdmin) {
    return <AccessDenied />;
  }

  return (
    <div
      dir="rtl"
      className="min-h-screen bg-[var(--artman-ivory)] py-6 text-[var(--artman-ink)] sm:py-8"
    >
      <div className="mx-auto w-full max-w-[1280px] px-3 sm:px-5 lg:px-6">
        {/* Welcome Editorial Banner — Artman business-card charcoal/gold polish */}
        <section
          aria-label="خوش‌آمدگویی پنل مدیریت"
          className="artman-diagonal-cut mb-6 overflow-hidden rounded-[20px] border border-[var(--artman-charcoal)] bg-[var(--artman-charcoal)] p-5 text-white shadow-[var(--artman-shadow-card)] sm:mb-8 sm:p-7"
        >
          <div className="relative z-[2] flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
            <div className="min-w-0">
              <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-[var(--artman-gold)] px-3 py-1 text-xs font-bold text-[var(--artman-charcoal)]">
                <span
                  className="h-2 w-2 shrink-0 rounded-full bg-[var(--artman-charcoal)]"
                  aria-hidden="true"
                />
                پنل مدیریت عمده‌فروشی آرتمن
              </div>
              <h1 className="text-xl font-bold leading-snug text-white sm:text-2xl lg:text-3xl">
                سلام، {user?.first_name || "مدیر گرامی"}
              </h1>
              <p className="mt-1.5 max-w-2xl text-xs leading-6 text-white/80 sm:text-sm">
                مرور سریع سفارش‌های جاری، موجودی محصولات، صف بررسی چک‌ها و اعلان
                تلگرام فروشگاه کفش Artmanshoes.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <Link
                href="/admin/orders"
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-[14px] bg-[var(--artman-gold)] px-5 py-2.5 text-sm font-bold text-[var(--artman-charcoal)] transition-colors hover:bg-[var(--artman-gold-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--artman-gold)]"
              >
                <ClipboardDocumentListIcon
                  className="h-5 w-5 shrink-0"
                  aria-hidden="true"
                />
                <span>مدیریت سفارش‌ها و ارسال</span>
              </Link>
              <button
                type="button"
                onClick={fetchDashboardData}
                disabled={loading}
                aria-label="به‌روزرسانی آمار"
                className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-[14px] border border-white/25 bg-white/10 px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-white/20 disabled:opacity-60"
              >
                <ArrowPathIcon
                  className={`h-4 w-4 shrink-0 ${loading ? "animate-spin" : ""}`}
                  aria-hidden="true"
                />
                <span>به‌روزرسانی</span>
              </button>
            </div>
          </div>
        </section>

        {error && (
          <div
            role="alert"
            className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-[var(--artman-status-danger-border)] bg-[var(--artman-status-danger-bg)] px-4 py-3 text-xs font-medium text-[var(--artman-status-danger-fg)] sm:text-sm"
          >
            <span>{error}</span>
            <button
              type="button"
              onClick={fetchDashboardData}
              className="cursor-pointer underline underline-offset-4"
            >
              تلاش مجدد
            </button>
          </div>
        )}

        {/* Stats Strip */}
        <section
          aria-label="آمار کلیدی فروشگاه"
          className="mb-6 grid grid-cols-2 gap-3 sm:mb-8 sm:gap-4 lg:grid-cols-4"
        >
          <ArtmanCard tone="ivory" className="min-w-0 p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[var(--artman-ink-muted)]">
                کل محصولات
              </span>
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px] bg-[var(--artman-sand-soft)] text-[var(--artman-forest)]">
                <CubeIcon className="h-5 w-5" aria-hidden="true" />
              </span>
            </div>
            <div className="artman-tabular mt-3 text-xl font-bold text-[var(--artman-ink)] sm:text-2xl">
              {loading ? "—" : formatFaNumber(stats?.totalProducts ?? 0)}
            </div>
            <div className="artman-tabular mt-1 text-[11px] text-[var(--artman-ink-muted)]">
              {loading
                ? "در حال دریافت..."
                : `${formatFaNumber(stats?.activeProducts ?? 0)} محصول فعال`}
            </div>
          </ArtmanCard>

          <ArtmanCard tone="ivory" className="min-w-0 p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[var(--artman-ink-muted)]">
                کل سفارشات
              </span>
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px] bg-[var(--artman-forest-soft)] text-[var(--artman-forest)]">
                <ShoppingBagIcon className="h-5 w-5" aria-hidden="true" />
              </span>
            </div>
            <div className="artman-tabular mt-3 text-xl font-bold text-[var(--artman-ink)] sm:text-2xl">
              {loading ? "—" : formatFaNumber(stats?.totalOrders ?? 0)}
            </div>
            <div className="artman-tabular mt-1 text-[11px] font-medium text-[var(--artman-forest)]">
              {loading
                ? "در حال دریافت..."
                : `+${formatFaNumber(stats?.todayOrders ?? 0)} سفارش امروز`}
            </div>
          </ArtmanCard>

          <ArtmanCard tone="ivory" className="min-w-0 p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[var(--artman-ink-muted)]">
                مجموع درآمد
              </span>
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px] bg-[var(--artman-sand-soft)] text-[var(--artman-forest)]">
                <BanknotesIcon className="h-5 w-5" aria-hidden="true" />
              </span>
            </div>
            <div className="artman-tabular mt-3 break-words text-base font-bold leading-snug text-[var(--artman-ink)] sm:text-xl">
              {loading ? "—" : formatFaNumber(stats?.totalRevenue ?? 0)}
              {!loading && (
                <span className="mr-1 text-xs font-medium text-[var(--artman-ink-muted)]">
                  تومان
                </span>
              )}
            </div>
            <div className="mt-1 text-[11px] text-[var(--artman-ink-muted)]">
              فروش خالص تا اکنون
            </div>
          </ArtmanCard>

          <ArtmanCard tone="ivory" className="min-w-0 p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[var(--artman-ink-muted)]">
                کاربران ثبت‌نامی
              </span>
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px] bg-[var(--artman-sand-soft)] text-[var(--artman-forest)]">
                <UserGroupIcon className="h-5 w-5" aria-hidden="true" />
              </span>
            </div>
            <div className="artman-tabular mt-3 text-xl font-bold text-[var(--artman-ink)] sm:text-2xl">
              {loading ? "—" : formatFaNumber(stats?.totalUsers ?? 0)}
            </div>
            <div className="mt-1 text-[11px] text-[var(--artman-ink-muted)]">
              مشتریان ثبت شده
            </div>
          </ArtmanCard>
        </section>

        {/* Navigation Cards Grid */}
        <section aria-label="بخش‌های مدیریت" className="mb-8 sm:mb-10">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="text-base font-bold text-[var(--artman-ink)]">
              بخش‌های مدیریت
            </h2>
            <span className="text-xs text-[var(--artman-ink-muted)]">
              دسترسی سریع به عملیات روزانه
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
            {adminNavCards.map((card) => {
              const Icon = card.icon;
              return (
                <Link
                  key={card.href}
                  href={card.href}
                  className={`group flex min-h-[144px] min-w-0 flex-col justify-between rounded-[18px] border p-5 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[var(--artman-shadow-card)] ${
                    card.highlight
                      ? "border-[var(--artman-forest-border)] bg-[var(--artman-forest-soft)]/60 hover:border-[var(--artman-forest)]"
                      : "border-[var(--artman-sand-strong)]/80 bg-[var(--artman-ivory-elevated)] hover:border-[var(--artman-forest)]"
                  }`}
                >
                  <div className="min-w-0">
                    <div
                      className={`mb-3.5 inline-flex h-11 w-11 items-center justify-center rounded-[14px] border ${
                        card.highlight
                          ? "border-[var(--artman-forest-border)] bg-[var(--artman-ivory-elevated)] text-[var(--artman-forest)]"
                          : "border-[var(--artman-sand)] bg-[var(--artman-sand-soft)] text-[var(--artman-forest)]"
                      }`}
                    >
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <h3 className="text-base font-bold text-[var(--artman-ink)] transition-colors group-hover:text-[var(--artman-forest)]">
                      {card.title}
                    </h3>
                    <p className="mt-1.5 text-xs leading-6 text-[var(--artman-ink-muted)]">
                      {card.description}
                    </p>
                  </div>

                  <div className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--artman-forest)]">
                    <span>ورود به بخش</span>
                    <ArrowLeftIcon
                      className="h-3.5 w-3.5 transition-transform group-hover:-translate-x-1"
                      aria-hidden="true"
                    />
                  </div>
                </Link>
              );
            })}
          </div>
        </section>

        {/* Recent Activities */}
        <section
          aria-label="فعالیت‌های اخیر"
          className="grid grid-cols-1 gap-5 lg:grid-cols-2"
        >
          {/* Recent Orders */}
          <ArtmanCard tone="ivory" className="min-w-0">
            <div className="mb-4 flex items-center justify-between gap-2 border-b border-[var(--artman-sand)] pb-3">
              <div className="flex min-w-0 items-center gap-2">
                <ClockIcon
                  className="h-5 w-5 shrink-0 text-[var(--artman-forest)]"
                  aria-hidden="true"
                />
                <h2 className="truncate text-sm font-bold text-[var(--artman-ink)]">
                  آخرین سفارشات
                </h2>
              </div>
              <Link
                href="/admin/orders"
                className="inline-flex min-h-[36px] shrink-0 items-center text-xs font-semibold text-[var(--artman-forest)] hover:underline underline-offset-4"
              >
                مشاهده همه
              </Link>
            </div>

            {loading ? (
              <LoadingSkeleton type="line" count={4} />
            ) : activities?.recentOrders?.length ? (
              <div className="space-y-2.5">
                {activities.recentOrders.map((ord) => (
                  <Link
                    key={ord.id}
                    href={`/admin/orders?orderId=${ord.id}`}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-[14px] border border-[var(--artman-sand)] bg-[var(--artman-sand-soft)]/70 p-3 text-xs transition-colors hover:border-[var(--artman-forest-border)] hover:bg-[var(--artman-forest-soft)]/40"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="artman-tabular font-semibold text-[var(--artman-forest)]">
                          #{formatFaNumber(ord.id)}
                        </span>
                        <span className="truncate font-semibold text-[var(--artman-ink)]">
                          {ord.customerName}
                        </span>
                      </div>
                      <div className="artman-tabular mt-1 text-[var(--artman-ink-muted)]">
                        {new Date(ord.createdAt).toLocaleDateString("fa-IR")} ·{" "}
                        {formatToman(ord.total)}
                      </div>
                    </div>
                    <StatusBadge status={ord.status} size="sm" />
                  </Link>
                ))}
              </div>
            ) : (
              <p className="py-8 text-center text-xs text-[var(--artman-ink-muted)]">
                هنوز سفارشی ثبت نشده است.
              </p>
            )}
          </ArtmanCard>

          {/* Recent Registered Users */}
          <ArtmanCard tone="ivory" className="min-w-0">
            <div className="mb-4 flex items-center justify-between gap-2 border-b border-[var(--artman-sand)] pb-3">
              <div className="flex min-w-0 items-center gap-2">
                <ArrowTrendingUpIcon
                  className="h-5 w-5 shrink-0 text-[var(--artman-forest)]"
                  aria-hidden="true"
                />
                <h2 className="truncate text-sm font-bold text-[var(--artman-ink)]">
                  کاربران جدید
                </h2>
              </div>
              <Link
                href="/admin/users"
                className="inline-flex min-h-[36px] shrink-0 items-center text-xs font-semibold text-[var(--artman-forest)] hover:underline underline-offset-4"
              >
                مشاهده همه
              </Link>
            </div>

            {loading ? (
              <LoadingSkeleton type="line" count={4} />
            ) : activities?.recentUsers?.length ? (
              <div className="space-y-2.5">
                {activities.recentUsers.map((u) => {
                  const contact =
                    u.authPhone ||
                    u.authEmail ||
                    (u.username ? `@${u.username}` : null);
                  const displayName =
                    [u.firstName, u.lastName].filter(Boolean).join(" ") ||
                    "کاربر ناشناس";
                  return (
                    <div
                      key={u.id}
                      className="flex items-center justify-between gap-3 rounded-[14px] border border-[var(--artman-sand)] bg-[var(--artman-sand-soft)]/70 p-3 text-xs"
                    >
                      <div className="flex min-w-0 flex-1 items-center gap-2.5">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-[var(--artman-forest)] text-xs font-bold text-[#FCFAF4]">
                          {(u.firstName || "ک").slice(0, 1)}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="truncate font-semibold text-[var(--artman-ink)]">
                            {displayName}
                          </div>
                          <div
                            className={`mt-0.5 break-all text-[var(--artman-ink-muted)] ${
                              contact ? "artman-ltr artman-tabular" : ""
                            }`}
                            dir={contact ? "ltr" : undefined}
                          >
                            {contact || "کاربر قدیمی"}
                          </div>
                        </div>
                      </div>
                      <span className="artman-tabular shrink-0 text-[11px] text-[var(--artman-ink-muted)]">
                        {new Date(u.createdAt).toLocaleDateString("fa-IR")}
                      </span>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="py-8 text-center text-xs text-[var(--artman-ink-muted)]">
                هنوز کاربری ثبت نشده است.
              </p>
            )}
          </ArtmanCard>
        </section>
      </div>
    </div>
  );
}
