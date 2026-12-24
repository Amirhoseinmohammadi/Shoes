"use client";

import Link from "next/link";
import { useState, useEffect, useCallback, useMemo } from "react";
import { useAuth } from "@/contexts/AuthContext";
import AccessDenied from "@/components/Common/AccessDenied";
import LoadingSkeleton from "@/components/Common/LoadingSkeleton";
import StatusBadge from "@/components/Common/StatusBadge";
import { ADMIN_REFRESH_EVENT } from "@/components/Admin/AdminShell";
import { SlideSheetMotion } from "@/components/artman/ArtmanMotion";
import {
  ArtmanCard,
  ORDER_STATUS_META,
  formatFaNumber,
  formatToman,
} from "@/components/artman/ui";
import type { OrderStatus } from "@/types/order";
import {
  Package,
  ClipboardList,
  Users,
  Settings,
  Banknote,
  ShoppingBag,
  TrendingUp,
  Clock,
  ArrowLeft,
  RefreshCw,
  Send,
  ReceiptText,
  Award,
  X,
  Phone,
  MapPin,
  BarChart3,
  Calendar,
  Truck,
  Boxes,
  Palette,
} from "lucide-react";

interface DashboardStats {
  totalProducts: number;
  activeProducts: number;
  totalOrders: number;
  todayOrders: number;
  totalUsers: number;
  totalRevenue: number;
}

interface RecentOrder {
  id: number;
  customerName: string;
  customerPhone?: string | null;
  address?: string | null;
  total: number;
  status: OrderStatus;
  paymentMethod?: string | null;
  paymentStatus?: string | null;
  carrierName?: string | null;
  shipmentCode?: string | null;
  notes?: string | null;
  createdAt: string;
  user?: {
    firstName?: string | null;
    lastName?: string | null;
    username?: string | null;
  } | null;
}

interface RecentUser {
  id: number;
  firstName?: string | null;
  lastName?: string | null;
  username?: string | null;
  authPhone?: string | null;
  authEmail?: string | null;
  telegramId?: string | null;
  role?: "CUSTOMER" | "ADMIN";
  createdAt: string;
}

interface RecentActivity {
  recentOrders: RecentOrder[];
  recentUsers: RecentUser[];
}

const STATUS_CHART_ORDER: { key: OrderStatus; shortLabel: string; color: string }[] = [
  { key: "PENDING", shortLabel: "در انتظار", color: "#C9AF0F" },
  { key: "CONFIRMED", shortLabel: "تأییدشده", color: "#3B82F6" },
  { key: "PROCESSING", shortLabel: "آماده‌سازی", color: "#6B7280" },
  { key: "SHIPPED", shortLabel: "ارسال‌شده", color: "#10B981" },
  { key: "DELIVERED", shortLabel: "تحویل‌شده", color: "#22C55E" },
  { key: "CANCELLED", shortLabel: "لغوشده", color: "#EF4444" },
];

const PAYMENT_METHOD_FA: Record<string, string> = {
  CASH: "نقدی",
  CHECK: "چکی",
  CREDIT: "اعتباری",
};

const QUICK_TILES = [
  {
    href: "/admin/products",
    title: "محصولات و موجودی",
    description: "مدیریت کارتن، رنگ‌بندی، قیمت و موجودی انبار",
    icon: Package,
  },
  {
    href: "/admin/users",
    title: "مشتریان و اعتبار",
    description: "سقف اعتبار خریداران، احراز هویت و گردش حساب",
    icon: Users,
  },
  {
    href: "/admin/settings#appearance",
    title: "تنظیمات ظاهری",
    description: "انتخاب پالت آماده، ویرایش رنگ روشن/تاریک و پیش‌نمایش زنده",
    icon: Palette,
  },
  {
    href: "/admin/settings",
    title: "شرایط فروش (نقدی و چکی)",
    description: "تنظیم درصد نقدی، مهلت چک و پیکربندی فروشگاه",
    icon: Settings,
  },
  {
    href: "/admin/notifications/telegram",
    title: "اعلان سفارش‌ها ← تلگرام",
    description: "اتصال گروه یا چت اپراتور و گزارش ارسال اعلان‌ها",
    icon: Send,
  },
  {
    href: "/admin/checks",
    title: "بررسی چک‌ها",
    description: "صف بررسی مدارک چک و تأیید یا رد با دلیل",
    icon: ReceiptText,
  },
  {
    href: "/admin/users",
    title: "امتیاز و جوایز",
    description: "قوانین امتیاز وفاداری و کوپن‌های جایزه مشتریان",
    icon: Award,
  },
];

function formatCompactToman(value: number): string {
  if (value >= 1_000_000) {
    const m = value / 1_000_000;
    return `${m.toLocaleString("fa-IR", { maximumFractionDigits: 1 })} م`;
  }
  if (value >= 1_000) {
    const k = Math.round(value / 1_000);
    return `${formatFaNumber(k)} ه`;
  }
  return formatFaNumber(value);
}

export default function AdminPage() {
  const { user, isAdmin, loading: authLoading } = useAuth();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [activities, setActivities] = useState<RecentActivity | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Interactive UI states
  const [chartTab, setChartTab] = useState<"status" | "values">("status");
  const [activeStatusKey, setActiveStatusKey] = useState<OrderStatus | null>(null);
  const [activeBarOrderId, setActiveBarOrderId] = useState<number | null>(null);
  const [selectedOrder, setSelectedOrder] = useState<RecentOrder | null>(null);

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

  // Listen to quick refresh button inside AdminShell header
  useEffect(() => {
    if (!isAdmin) return;
    const onShellRefresh = () => {
      fetchDashboardData();
    };
    window.addEventListener(ADMIN_REFRESH_EVENT, onShellRefresh);
    return () => window.removeEventListener(ADMIN_REFRESH_EVENT, onShellRefresh);
  }, [isAdmin, fetchDashboardData]);

  const recentOrders = useMemo(
    () => activities?.recentOrders ?? [],
    [activities],
  );
  const recentUsers = useMemo(
    () => activities?.recentUsers ?? [],
    [activities],
  );

  // Derived distribution for pure-SVG status chart
  const statusDistribution = useMemo(() => {
    const counts = new Map<OrderStatus, number>();
    for (const ord of recentOrders) {
      counts.set(ord.status, (counts.get(ord.status) ?? 0) + 1);
    }
    const total = recentOrders.length || 1;
    return STATUS_CHART_ORDER.map((s) => {
      const count = counts.get(s.key) ?? 0;
      return {
        ...s,
        label: ORDER_STATUS_META[s.key]?.label ?? s.shortLabel,
        count,
        percent: recentOrders.length > 0 ? Math.round((count / total) * 100) : 0,
      };
    });
  }, [recentOrders]);

  const maxStatusCount = useMemo(
    () => Math.max(1, ...statusDistribution.map((s) => s.count)),
    [statusDistribution],
  );

  const maxOrderTotal = useMemo(
    () => Math.max(1, ...recentOrders.map((o) => o.total)),
    [recentOrders],
  );

  const activeStatusDatum = useMemo(() => {
    if (activeStatusKey) {
      return statusDistribution.find((s) => s.key === activeStatusKey) ?? null;
    }
    return statusDistribution.find((s) => s.count > 0) ?? null;
  }, [activeStatusKey, statusDistribution]);

  const activeOrderBarDatum = useMemo(() => {
    if (activeBarOrderId !== null) {
      return recentOrders.find((o) => o.id === activeBarOrderId) ?? null;
    }
    return recentOrders[0] ?? null;
  }, [activeBarOrderId, recentOrders]);

  if (authLoading) {
    return (
      <div className="min-h-[60vh] bg-[var(--artman-soft)] px-4 py-10">
        <div className="mx-auto max-w-[1280px]">
          <LoadingSkeleton type="card" count={4} />
        </div>
      </div>
    );
  }

  if (!isAdmin) {
    return <AccessDenied />;
  }

  const kpiCards = [
    {
      label: "سفارش امروز",
      value: loading ? "—" : formatFaNumber(stats?.todayOrders ?? 0),
      hint: "ثبت‌شده از بامداد امروز",
      icon: ShoppingBag,
      accent: true,
    },
    {
      label: "کل سفارش‌ها",
      value: loading ? "—" : formatFaNumber(stats?.totalOrders ?? 0),
      hint: "مجموع تمام سفارش‌ها",
      icon: ClipboardList,
      accent: false,
    },
    {
      label: "درآمد کل",
      value: loading ? "—" : formatFaNumber(stats?.totalRevenue ?? 0),
      unit: !loading ? "تومان" : undefined,
      hint: "سفارش‌های غیرلغوشده",
      icon: Banknote,
      accent: false,
      wideText: true,
    },
    {
      label: "محصولات فعال",
      value: loading ? "—" : formatFaNumber(stats?.activeProducts ?? 0),
      hint: loading
        ? "در حال دریافت..."
        : `از مجموع ${formatFaNumber(stats?.totalProducts ?? 0)} مدل`,
      icon: Boxes,
      accent: false,
    },
    {
      label: "مشتریان",
      value: loading ? "—" : formatFaNumber(stats?.totalUsers ?? 0),
      hint: "حساب‌های ثبت‌شده",
      icon: Users,
      accent: false,
    },
  ];

  // SVG coordinates for vertical bar chart (recent order values)
  const svgWidth = 560;
  const svgHeight = 200;
  const padTop = 20;
  const padBottom = 34;
  const padLeft = 18;
  const padRight = 18;
  const plotW = svgWidth - padLeft - padRight;
  const plotH = svgHeight - padTop - padBottom;
  const barSlotW =
    recentOrders.length > 0 ? plotW / recentOrders.length : plotW;
  const barW = Math.min(46, Math.max(18, barSlotW * 0.56));

  return (
    <div
      dir="rtl"
      className="min-h-full w-full bg-[var(--artman-soft)] px-3 py-5 text-[var(--artman-ink)] sm:px-5 sm:py-7 lg:px-6"
    >
      <div className="mx-auto w-full max-w-[1280px] space-y-5 sm:space-y-6">
        {/* Executive Greeting Header Strip */}
        <section
          aria-label="خلاصه اجرایی پنل مدیریت"
          className="relative overflow-hidden rounded-[20px] border border-[var(--artman-border)] bg-[var(--artman-white)] p-4 shadow-[var(--artman-shadow-soft)] sm:p-6"
        >
          <div
            aria-hidden="true"
            className="absolute inset-y-0 right-0 w-1.5 bg-[var(--artman-gold)]"
          />
          <div className="flex flex-col gap-4 pr-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <div className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-[var(--artman-gold-border)] bg-[var(--artman-gold-soft)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--artman-gold-ink)]">
                <span
                  className="h-1.5 w-1.5 rounded-full bg-[var(--artman-gold)]"
                  aria-hidden="true"
                />
                پیشخوان اجرایی آرتمن شوز
              </div>
              <h1 className="text-lg font-bold leading-snug text-[var(--artman-ink)] sm:text-2xl">
                سلام، {user?.first_name || "مدیر گرامی"}
              </h1>
              <p className="mt-1 max-w-2xl text-xs leading-6 text-[var(--artman-ink-muted)] sm:text-sm">
                وضعیت لحظه‌ای سفارش‌ها، فروش کل، موجودی فعال و دسترسی سریع به
                عملیات روزانه فروشگاه.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Link
                href="/admin/orders"
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-[14px] bg-[var(--artman-btn-bg)] px-4 py-2.5 text-sm font-bold text-[var(--artman-btn-fg)] transition-colors hover:bg-[var(--artman-btn-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--artman-gold)]"
              >
                <ClipboardList className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>سفارش‌ها و ارسال</span>
              </Link>
              <Link
                href="/admin/settings#appearance"
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-[14px] border border-[var(--artman-gold-border)] bg-[var(--artman-gold-soft)] px-3.5 py-2 text-xs font-bold text-[var(--artman-gold-ink)] transition-colors hover:border-[var(--artman-gold)]"
              >
                <Palette className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>تنظیمات ظاهری</span>
              </Link>
              <button
                type="button"
                onClick={fetchDashboardData}
                disabled={loading}
                aria-label="به‌روزرسانی آمار پیشخوان"
                className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-[14px] border border-[var(--artman-border)] bg-[var(--artman-soft)] px-3.5 py-2 text-xs font-semibold text-[var(--artman-ink)] transition-colors hover:border-[var(--artman-gold-border)] hover:bg-[var(--artman-gold-soft)] disabled:opacity-60"
              >
                <RefreshCw
                  className={`h-4 w-4 shrink-0 ${loading ? "animate-spin" : ""}`}
                  aria-hidden="true"
                />
                <span>به‌روزرسانی</span>
              </button>
            </div>
          </div>
        </section>

        {/* Error Alert */}
        {error && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-[var(--artman-status-danger-border)] bg-[var(--artman-status-danger-bg)] px-4 py-3 text-xs font-medium text-[var(--artman-status-danger-fg)] sm:text-sm"
          >
            <span>{error}</span>
            <button
              type="button"
              onClick={fetchDashboardData}
              className="cursor-pointer font-bold underline underline-offset-4"
            >
              تلاش مجدد
            </button>
          </div>
        )}

        {/* 5 Crisp KPI Summary Cards */}
        <section
          aria-label="شاخص‌های کلیدی عملکرد"
          className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 xl:grid-cols-5"
        >
          {kpiCards.map((card, idx) => {
            const Icon = card.icon;
            return (
              <ArtmanCard
                key={card.label}
                tone="ivory"
                className={`min-w-0 p-4 transition-[border-color,box-shadow] duration-200 hover:border-[var(--artman-gold-border)] hover:shadow-[var(--artman-shadow-card)] sm:p-5 ${
                  idx === 2 ? "col-span-2 sm:col-span-1" : ""
                } ${card.accent ? "border-[var(--artman-gold-border)]" : ""}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-xs font-medium text-[var(--artman-ink-muted)]">
                    {card.label}
                  </span>
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px] border ${
                      card.accent
                        ? "border-[var(--artman-gold-border)] bg-[var(--artman-gold-soft)] text-[var(--artman-gold-ink)]"
                        : "border-[var(--artman-border)] bg-[var(--artman-soft)] text-[var(--artman-ink)]"
                    }`}
                  >
                    <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
                  </span>
                </div>

                <div
                  className={`artman-tabular mt-3 font-bold leading-snug text-[var(--artman-ink)] ${
                    card.wideText
                      ? "break-words text-lg sm:text-xl"
                      : "text-2xl sm:text-[26px]"
                  }`}
                >
                  {card.value}
                  {card.unit && (
                    <span className="mr-1.5 text-xs font-medium text-[var(--artman-ink-muted)]">
                      {card.unit}
                    </span>
                  )}
                </div>

                <div className="artman-tabular mt-1.5 truncate text-[11px] text-[var(--artman-ink-muted)]">
                  {card.hint}
                </div>
              </ArtmanCard>
            );
          })}
        </section>

        {/* Lightweight Pure-SVG Interactive Analytics Card */}
        <section aria-label="نمودار وضعیت و ارزش سفارش‌ها">
          <ArtmanCard tone="ivory" className="min-w-0 p-4 sm:p-6">
            <div className="mb-4 flex flex-col gap-3 border-b border-[var(--artman-border)] pb-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <BarChart3
                    className="h-5 w-5 shrink-0 text-[var(--artman-gold-ink)]"
                    aria-hidden="true"
                  />
                  <h2 className="truncate text-sm font-bold text-[var(--artman-ink)] sm:text-base">
                    تحلیل سفارش‌های اخیر
                  </h2>
                </div>
                <p className="artman-tabular mt-1 text-[11px] text-[var(--artman-ink-muted)]">
                  بر اساس {formatFaNumber(recentOrders.length)} سفارش اخیر
                  دریافت‌شده از سرور
                </p>
              </div>

              {/* Accessible View Toggle Tabs */}
              <div
                role="tablist"
                aria-label="نوع نمودار"
                className="inline-flex w-full rounded-[12px] border border-[var(--artman-border)] bg-[var(--artman-soft)] p-1 sm:w-auto"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={chartTab === "status"}
                  onClick={() => setChartTab("status")}
                  className={`flex-1 cursor-pointer whitespace-nowrap rounded-[9px] px-3 py-2 text-xs font-semibold transition-colors sm:flex-none ${
                    chartTab === "status"
                      ? "bg-[var(--artman-white)] text-[var(--artman-ink)] shadow-[var(--artman-shadow-soft)]"
                      : "text-[var(--artman-ink-muted)] hover:text-[var(--artman-ink)]"
                  }`}
                >
                  توزیع وضعیت
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={chartTab === "values"}
                  onClick={() => setChartTab("values")}
                  className={`flex-1 cursor-pointer whitespace-nowrap rounded-[9px] px-3 py-2 text-xs font-semibold transition-colors sm:flex-none ${
                    chartTab === "values"
                      ? "bg-[var(--artman-white)] text-[var(--artman-ink)] shadow-[var(--artman-shadow-soft)]"
                      : "text-[var(--artman-ink-muted)] hover:text-[var(--artman-ink)]"
                  }`}
                >
                  ارزش سفارش‌ها
                </button>
              </div>
            </div>

            {loading ? (
              <LoadingSkeleton type="line" count={4} />
            ) : recentOrders.length === 0 ? (
              <div className="rounded-[14px] border border-dashed border-[var(--artman-border)] bg-[var(--artman-soft)] px-4 py-10 text-center text-xs text-[var(--artman-ink-muted)]">
                هنوز سفارشی برای نمایش در نمودار ثبت نشده است.
              </div>
            ) : chartTab === "status" ? (
              <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-center">
                {/* Pure-SVG Horizontal Status Distribution Bars */}
                <div className="min-w-0 lg:col-span-8">
                  <svg
                    viewBox="0 0 560 228"
                    role="img"
                    aria-label="نمودار توزیع وضعیت سفارش‌های اخیر"
                    className="block h-auto w-full"
                    style={{ direction: "ltr" }}
                  >
                    {statusDistribution.map((item, i) => {
                      const rowY = 14 + i * 35;
                      const trackX = 112;
                      const trackW = 356;
                      const barLen =
                        item.count > 0
                          ? Math.max(14, (item.count / maxStatusCount) * trackW)
                          : 0;
                      const isActive = activeStatusDatum?.key === item.key;

                      return (
                        <g
                          key={item.key}
                          className="cursor-pointer outline-none"
                          tabIndex={0}
                          role="button"
                          aria-label={`${item.label}: ${formatFaNumber(item.count)} سفارش (${formatFaNumber(item.percent)} درصد)`}
                          onMouseEnter={() => setActiveStatusKey(item.key)}
                          onFocus={() => setActiveStatusKey(item.key)}
                          onClick={() => setActiveStatusKey(item.key)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              setActiveStatusKey(item.key);
                            }
                          }}
                        >
                          {/* Hover Row Highlight */}
                          <rect
                            x={0}
                            y={rowY - 4}
                            width={560}
                            height={30}
                            rx={8}
                            fill={
                              isActive ? "var(--artman-gold-soft)" : "transparent"
                            }
                            style={{ transition: "fill 160ms ease" }}
                          />

                          {/* Status Label */}
                          <text
                            x={102}
                            y={rowY + 15}
                            textAnchor="end"
                            fontSize={12.5}
                            fontWeight={isActive ? 700 : 500}
                            fill={
                              isActive
                                ? "var(--artman-ink)"
                                : "var(--artman-ink-muted)"
                            }
                          >
                            {item.shortLabel}
                          </text>

                          {/* Bar Track */}
                          <rect
                            x={trackX}
                            y={rowY + 4}
                            width={trackW}
                            height={14}
                            rx={7}
                            fill="var(--artman-soft)"
                            stroke="var(--artman-border)"
                            strokeWidth={1}
                          />

                          {/* Filled Bar */}
                          {barLen > 0 && (
                            <rect
                              x={trackX}
                              y={rowY + 4}
                              width={barLen}
                              height={14}
                              rx={7}
                              fill={item.color}
                              opacity={isActive ? 1 : 0.85}
                              style={{ transition: "width 280ms ease, opacity 160ms ease" }}
                            />
                          )}

                          {/* Count & Percentage Readout */}
                          <text
                            x={480}
                            y={rowY + 15}
                            textAnchor="start"
                            fontSize={12}
                            fontWeight={700}
                            fill="var(--artman-ink)"
                            className="artman-tabular"
                          >
                            {formatFaNumber(item.count)} ({formatFaNumber(item.percent)}٪)
                          </text>
                        </g>
                      );
                    })}
                  </svg>
                </div>

                {/* Live Selection Readout Box */}
                <div className="min-w-0 rounded-[16px] border border-[var(--artman-border)] bg-[var(--artman-soft)] p-4 lg:col-span-4">
                  <div className="text-[11px] font-medium text-[var(--artman-ink-muted)]">
                    وضعیت انتخاب‌شده
                  </div>
                  {activeStatusDatum ? (
                    <div className="mt-2 space-y-3">
                      <div className="flex items-center gap-2">
                        <span
                          className="h-3 w-3 shrink-0 rounded-full"
                          style={{ backgroundColor: activeStatusDatum.color }}
                          aria-hidden="true"
                        />
                        <span className="text-sm font-bold text-[var(--artman-ink)]">
                          {activeStatusDatum.label}
                        </span>
                      </div>
                      <div className="artman-tabular flex items-baseline gap-2">
                        <span className="text-3xl font-bold text-[var(--artman-ink)]">
                          {formatFaNumber(activeStatusDatum.count)}
                        </span>
                        <span className="text-xs text-[var(--artman-ink-muted)]">
                          سفارش ({formatFaNumber(activeStatusDatum.percent)}٪ از
                          نمونه اخیر)
                        </span>
                      </div>
                      <Link
                        href="/admin/orders"
                        className="inline-flex min-h-[38px] items-center gap-1.5 text-xs font-bold text-[var(--artman-gold-ink)] hover:underline underline-offset-4"
                      >
                        <span>مشاهده در مدیریت سفارش‌ها</span>
                        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    </div>
                  ) : (
                    <p className="mt-2 text-xs text-[var(--artman-ink-muted)]">
                      روی هر ردیف اشاره کنید.
                    </p>
                  )}
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-center">
                {/* Pure-SVG Vertical Bar Chart of Recent Order Totals */}
                <div className="min-w-0 lg:col-span-8">
                  <svg
                    viewBox={`0 0 ${svgWidth} ${svgHeight}`}
                    role="img"
                    aria-label="نمودار ارزش سفارش‌های اخیر"
                    className="block h-auto w-full"
                    style={{ direction: "ltr" }}
                  >
                    {/* Subtle Horizontal Gridlines */}
                    {[0, 0.25, 0.5, 0.75, 1].map((t) => {
                      const y = padTop + plotH * (1 - t);
                      return (
                        <line
                          key={t}
                          x1={padLeft}
                          y1={y}
                          x2={svgWidth - padRight}
                          y2={y}
                          stroke="var(--artman-border)"
                          strokeWidth={t === 0 ? 1.2 : 0.8}
                          strokeDasharray={t === 0 ? undefined : "4 4"}
                        />
                      );
                    })}

                    {/* Bars */}
                    {recentOrders.map((ord, idx) => {
                      const ratio = ord.total / maxOrderTotal;
                      const h = Math.max(8, ratio * plotH);
                      const cx = padLeft + barSlotW * idx + barSlotW / 2;
                      const x = cx - barW / 2;
                      const y = padTop + plotH - h;
                      const isActive = activeOrderBarDatum?.id === ord.id;

                      return (
                        <g
                          key={ord.id}
                          className="cursor-pointer outline-none"
                          tabIndex={0}
                          role="button"
                          aria-label={`سفارش شماره ${formatFaNumber(ord.id)}: ${formatToman(ord.total)}`}
                          onMouseEnter={() => setActiveBarOrderId(ord.id)}
                          onFocus={() => setActiveBarOrderId(ord.id)}
                          onClick={() => {
                            setActiveBarOrderId(ord.id);
                            setSelectedOrder(ord);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              setActiveBarOrderId(ord.id);
                              setSelectedOrder(ord);
                            }
                          }}
                        >
                          <rect
                            x={x}
                            y={y}
                            width={barW}
                            height={h}
                            rx={8}
                            fill={
                              isActive
                                ? "var(--artman-gold)"
                                : "var(--artman-ink-muted)"
                            }
                            opacity={isActive ? 1 : 0.42}
                            style={{ transition: "fill 180ms ease, opacity 180ms ease" }}
                          />

                          {/* Value Top Label */}
                          <text
                            x={cx}
                            y={Math.max(12, y - 5)}
                            textAnchor="middle"
                            fontSize={10.5}
                            fontWeight={isActive ? 700 : 500}
                            fill={
                              isActive
                                ? "var(--artman-ink)"
                                : "var(--artman-ink-muted)"
                            }
                            className="artman-tabular"
                          >
                            {formatCompactToman(ord.total)}
                          </text>

                          {/* X Axis Order ID */}
                          <text
                            x={cx}
                            y={svgHeight - 10}
                            textAnchor="middle"
                            fontSize={11}
                            fontWeight={isActive ? 700 : 500}
                            fill={
                              isActive
                                ? "var(--artman-ink)"
                                : "var(--artman-ink-muted)"
                            }
                            className="artman-tabular"
                          >
                            #{formatFaNumber(ord.id)}
                          </text>
                        </g>
                      );
                    })}
                  </svg>
                </div>

                {/* Selected Bar Detail Readout */}
                <div className="min-w-0 rounded-[16px] border border-[var(--artman-border)] bg-[var(--artman-soft)] p-4 lg:col-span-4">
                  <div className="text-[11px] font-medium text-[var(--artman-ink-muted)]">
                    جزئیات میله انتخاب‌شده
                  </div>
                  {activeOrderBarDatum ? (
                    <div className="mt-2 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="artman-tabular text-sm font-bold text-[var(--artman-gold-ink)]">
                          سفارش #{formatFaNumber(activeOrderBarDatum.id)}
                        </span>
                        <StatusBadge
                          status={activeOrderBarDatum.status}
                          size="sm"
                        />
                      </div>
                      <div className="truncate text-sm font-semibold text-[var(--artman-ink)]">
                        {activeOrderBarDatum.customerName}
                      </div>
                      <div className="artman-tabular text-lg font-bold text-[var(--artman-ink)]">
                        {formatToman(activeOrderBarDatum.total)}
                      </div>
                      <div className="artman-tabular text-[11px] text-[var(--artman-ink-muted)]">
                        {new Date(
                          activeOrderBarDatum.createdAt,
                        ).toLocaleDateString("fa-IR")}
                      </div>
                      <button
                        type="button"
                        onClick={() => setSelectedOrder(activeOrderBarDatum)}
                        className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 text-xs font-bold text-[var(--artman-gold-ink)] hover:underline underline-offset-4"
                      >
                        <span>باز کردن جزئیات سفارش</span>
                        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  ) : null}
                </div>
              </div>
            )}
          </ArtmanCard>
        </section>

        {/* Recent Orders & Recent Customers */}
        <section
          aria-label="فعالیت‌های اخیر"
          className="grid grid-cols-1 gap-5 lg:grid-cols-2"
        >
          {/* Recent Orders (Click opens Slide-Over Detail Drawer) */}
          <ArtmanCard tone="ivory" className="min-w-0">
            <div className="mb-4 flex items-center justify-between gap-2 border-b border-[var(--artman-border)] pb-3">
              <div className="flex min-w-0 items-center gap-2">
                <Clock
                  className="h-5 w-5 shrink-0 text-[var(--artman-gold-ink)]"
                  aria-hidden="true"
                />
                <h2 className="truncate text-sm font-bold text-[var(--artman-ink)]">
                  آخرین سفارش‌ها
                </h2>
              </div>
              <Link
                href="/admin/orders"
                className="inline-flex min-h-[36px] shrink-0 items-center text-xs font-semibold text-[var(--artman-gold-ink)] hover:underline underline-offset-4"
              >
                مشاهده همه
              </Link>
            </div>

            {loading ? (
              <LoadingSkeleton type="line" count={4} />
            ) : recentOrders.length > 0 ? (
              <div className="space-y-2.5">
                {recentOrders.map((ord) => (
                  <button
                    key={ord.id}
                    type="button"
                    onClick={() => setSelectedOrder(ord)}
                    className="group flex w-full cursor-pointer flex-wrap items-center justify-between gap-2 rounded-[14px] border border-[var(--artman-border)] bg-[var(--artman-soft)] p-3 text-right text-xs transition-colors hover:border-[var(--artman-gold-border)] hover:bg-[var(--artman-gold-soft)]/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--artman-gold)]"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="artman-tabular font-bold text-[var(--artman-gold-ink)]">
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
                    <div className="flex items-center gap-2">
                      <StatusBadge status={ord.status} size="sm" />
                      <ArrowLeft
                        className="h-3.5 w-3.5 shrink-0 text-[var(--artman-ink-muted)] transition-transform group-hover:-translate-x-0.5 group-hover:text-[var(--artman-ink)]"
                        aria-hidden="true"
                      />
                    </div>
                  </button>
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
            <div className="mb-4 flex items-center justify-between gap-2 border-b border-[var(--artman-border)] pb-3">
              <div className="flex min-w-0 items-center gap-2">
                <TrendingUp
                  className="h-5 w-5 shrink-0 text-[var(--artman-gold-ink)]"
                  aria-hidden="true"
                />
                <h2 className="truncate text-sm font-bold text-[var(--artman-ink)]">
                  مشتریان جدید
                </h2>
              </div>
              <Link
                href="/admin/users"
                className="inline-flex min-h-[36px] shrink-0 items-center text-xs font-semibold text-[var(--artman-gold-ink)] hover:underline underline-offset-4"
              >
                مشاهده همه
              </Link>
            </div>

            {loading ? (
              <LoadingSkeleton type="line" count={4} />
            ) : recentUsers.length > 0 ? (
              <div className="space-y-2.5">
                {recentUsers.map((u) => {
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
                      className="flex items-center justify-between gap-3 rounded-[14px] border border-[var(--artman-border)] bg-[var(--artman-soft)] p-3 text-xs"
                    >
                      <div className="flex min-w-0 flex-1 items-center gap-2.5">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] bg-[var(--artman-btn-bg)] text-xs font-bold text-[var(--artman-btn-fg)]">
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

        {/* Quick Management Tiles */}
        <section aria-label="دسترسی سریع به بخش‌های مدیریت">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-[var(--artman-ink)] sm:text-base">
              دسترسی سریع مدیریت
            </h2>
            <span className="text-xs text-[var(--artman-ink-muted)]">
              عملیات اصلی فروشگاه
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
            {QUICK_TILES.map((tile) => {
              const Icon = tile.icon;
              return (
                <Link
                  key={tile.title}
                  href={tile.href}
                  className="group flex min-w-0 items-start gap-3.5 rounded-[18px] border border-[var(--artman-border)] bg-[var(--artman-white)] p-4 shadow-[var(--artman-shadow-soft)] transition-all duration-150 hover:-translate-y-0.5 hover:border-[var(--artman-gold-border)] hover:shadow-[var(--artman-shadow-card)] sm:p-5"
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] border border-[var(--artman-border)] bg-[var(--artman-soft)] text-[var(--artman-gold-ink)] transition-colors group-hover:border-[var(--artman-gold-border)] group-hover:bg-[var(--artman-gold-soft)]">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="truncate text-sm font-bold text-[var(--artman-ink)]">
                        {tile.title}
                      </h3>
                      <ArrowLeft
                        className="h-3.5 w-3.5 shrink-0 text-[var(--artman-ink-muted)] transition-transform group-hover:-translate-x-1 group-hover:text-[var(--artman-gold-ink)]"
                        aria-hidden="true"
                      />
                    </div>
                    <p className="mt-1 text-xs leading-5 text-[var(--artman-ink-muted)]">
                      {tile.description}
                    </p>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      </div>

      {/* Order Quick-Detail Slide-Over Drawer */}
      <SlideSheetMotion
        open={Boolean(selectedOrder)}
        onClose={() => setSelectedOrder(null)}
        side="left"
        ariaLabel={
          selectedOrder
            ? `جزئیات سفارش شماره ${formatFaNumber(selectedOrder.id)}`
            : "جزئیات سفارش"
        }
        panelClassName="bg-[var(--artman-white)] text-[var(--artman-ink)] border-r border-[var(--artman-border)]"
      >
        {selectedOrder && (
          <div dir="rtl" className="flex h-full flex-col">
            {/* Drawer Header */}
            <div className="flex shrink-0 items-center justify-between gap-3 border-b border-[var(--artman-border)] px-5 py-4">
              <div className="min-w-0">
                <div className="text-[11px] font-medium text-[var(--artman-ink-muted)]">
                  خلاصه سریع سفارش
                </div>
                <div className="mt-0.5 flex flex-wrap items-center gap-2">
                  <h2 className="artman-tabular text-lg font-bold text-[var(--artman-ink)]">
                    سفارش #{formatFaNumber(selectedOrder.id)}
                  </h2>
                  <StatusBadge status={selectedOrder.status} size="sm" />
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                aria-label="بستن جزئیات سفارش"
                className="inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-[12px] border border-[var(--artman-border)] bg-[var(--artman-soft)] text-[var(--artman-ink)] transition-colors hover:border-[var(--artman-gold-border)]"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            {/* Drawer Body */}
            <div className="flex-1 space-y-4 overflow-y-auto px-5 py-5">
              {/* Total Highlight */}
              <div className="rounded-[16px] border border-[var(--artman-gold-border)] bg-[var(--artman-gold-soft)] p-4">
                <div className="text-xs font-medium text-[var(--artman-ink-muted)]">
                  مبلغ کل سفارش
                </div>
                <div className="artman-tabular mt-1 text-2xl font-bold text-[var(--artman-ink)]">
                  {formatToman(selectedOrder.total)}
                </div>
                {selectedOrder.paymentMethod && (
                  <div className="mt-1.5 text-xs font-medium text-[var(--artman-gold-ink)]">
                    شرایط فروش:{" "}
                    {PAYMENT_METHOD_FA[selectedOrder.paymentMethod] ??
                      selectedOrder.paymentMethod}
                  </div>
                )}
              </div>

              {/* Customer Info */}
              <div className="space-y-3 rounded-[16px] border border-[var(--artman-border)] bg-[var(--artman-soft)] p-4 text-sm">
                <div className="text-xs font-bold text-[var(--artman-ink-muted)]">
                  مشخصات مشتری و ثبت
                </div>

                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-[var(--artman-white)] text-xs font-bold text-[var(--artman-ink)] border border-[var(--artman-border)]">
                    {(selectedOrder.customerName || "م").slice(0, 1)}
                  </div>
                  <div className="min-w-0">
                    <div className="truncate font-bold text-[var(--artman-ink)]">
                      {selectedOrder.customerName}
                    </div>
                    {selectedOrder.user?.username && (
                      <div
                        className="artman-ltr truncate text-xs text-[var(--artman-ink-muted)]"
                        dir="ltr"
                      >
                        @{selectedOrder.user.username}
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 text-xs text-[var(--artman-ink-muted)]">
                  <Calendar className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="artman-tabular">
                    {new Date(selectedOrder.createdAt).toLocaleDateString(
                      "fa-IR",
                      {
                        year: "numeric",
                        month: "long",
                        day: "numeric",
                      },
                    )}{" "}
                    ·{" "}
                    {new Date(selectedOrder.createdAt).toLocaleTimeString(
                      "fa-IR",
                      {
                        hour: "2-digit",
                        minute: "2-digit",
                      },
                    )}
                  </span>
                </div>

                {selectedOrder.customerPhone && (
                  <div className="flex items-center gap-2 text-xs text-[var(--artman-ink-muted)]">
                    <Phone className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span className="artman-ltr artman-tabular" dir="ltr">
                      {selectedOrder.customerPhone}
                    </span>
                  </div>
                )}

                {selectedOrder.address && (
                  <div className="flex items-start gap-2 text-xs leading-6 text-[var(--artman-ink-muted)]">
                    <MapPin
                      className="mt-1 h-4 w-4 shrink-0"
                      aria-hidden="true"
                    />
                    <span className="break-words">
                      {selectedOrder.address}
                    </span>
                  </div>
                )}
              </div>

              {/* Optional Dispatch Snapshot */}
              {(selectedOrder.carrierName || selectedOrder.shipmentCode) && (
                <div className="space-y-2 rounded-[16px] border border-[var(--artman-border)] bg-[var(--artman-soft)] p-4 text-xs">
                  <div className="flex items-center gap-2 font-bold text-[var(--artman-ink)]">
                    <Truck
                      className="h-4 w-4 shrink-0 text-[var(--artman-gold-ink)]"
                      aria-hidden="true"
                    />
                    <span>اطلاعات ارسال</span>
                  </div>
                  {selectedOrder.carrierName && (
                    <div className="text-[var(--artman-ink-muted)]">
                      باربری / روش ارسال:{" "}
                      <span className="font-semibold text-[var(--artman-ink)]">
                        {selectedOrder.carrierName}
                      </span>
                    </div>
                  )}
                  {selectedOrder.shipmentCode && (
                    <div className="text-[var(--artman-ink-muted)]">
                      کد مرسوله:{" "}
                      <span
                        className="artman-ltr artman-tabular font-semibold text-[var(--artman-ink)]"
                        dir="ltr"
                      >
                        {selectedOrder.shipmentCode}
                      </span>
                    </div>
                  )}
                </div>
              )}

              {selectedOrder.notes && (
                <div className="rounded-[16px] border border-[var(--artman-border)] bg-[var(--artman-soft)] p-4 text-xs leading-6 text-[var(--artman-ink-muted)]">
                  <div className="mb-1 font-bold text-[var(--artman-ink)]">
                    یادداشت سفارش
                  </div>
                  <p className="break-words">{selectedOrder.notes}</p>
                </div>
              )}
            </div>

            {/* Drawer Footer CTA */}
            <div className="shrink-0 space-y-2 border-t border-[var(--artman-border)] bg-[var(--artman-white)] p-4">
              <Link
                href={`/admin/orders?orderId=${selectedOrder.id}`}
                onClick={() => setSelectedOrder(null)}
                className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-[14px] bg-[var(--artman-btn-bg)] px-4 py-2.5 text-sm font-bold text-[var(--artman-btn-fg)] transition-colors hover:bg-[var(--artman-btn-hover)]"
              >
                <ClipboardList className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>مدیریت و ارسال در صفحه سفارش‌ها</span>
              </Link>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                className="flex min-h-[42px] w-full cursor-pointer items-center justify-center rounded-[14px] border border-[var(--artman-border)] bg-[var(--artman-soft)] text-xs font-semibold text-[var(--artman-ink)] transition-colors hover:bg-[var(--artman-sand)]"
              >
                بستن
              </button>
            </div>
          </div>
        )}
      </SlideSheetMotion>
    </div>
  );
}
