"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import Link from "next/link";
import {
  Package,
  Truck,
  AlertTriangle,
  RotateCcw,
  Copy,
  Check,
  XCircle,
  Boxes,
  MapPin,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { ArtmanLogo } from "@/components/artman/ArtmanLogo";
import {
  CHECK_STATUS_LABEL,
  PAYMENT_METHOD_LABEL,
  PAYMENT_STATUS_LABEL,
  type Order,
  type OrderStatus,
} from "@/types/order";
import {
  ArtmanBadge,
  ArtmanButton,
  ArtmanCard,
  ArtmanEmptyState,
  ArtmanInput,
  COLOR_SWATCH_MAP,
  ORDER_STATUS_META,
  formatFaNumber,
  formatMillionsLabel,
  formatToman,
} from "@/components/artman/ui";

interface CheckDraft {
  checkNumber: string;
  checkDueDate: string;
  bankName: string;
}

const TIMELINE_STEPS: Array<{ status: OrderStatus; label: string }> = [
  { status: "PENDING", label: "ثبت" },
  { status: "CONFIRMED", label: "تأیید" },
  { status: "PROCESSING", label: "آماده‌سازی" },
  { status: "SHIPPED", label: "ارسال" },
  { status: "DELIVERED", label: "تحویل" },
];

const STATUS_STEP_INDEX: Record<OrderStatus, number> = {
  PENDING: 0,
  CONFIRMED: 1,
  PROCESSING: 2,
  SHIPPED: 3,
  DELIVERED: 4,
  CANCELLED: -1,
};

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

function OrderTrackingTimeline({ status }: { status: OrderStatus }) {
  const isCancelled = status === "CANCELLED";
  const activeIdx = STATUS_STEP_INDEX[status] ?? 0;

  return (
    <div
      className="rounded-[18px] border border-[var(--artman-border)] bg-[var(--artman-soft)] px-2.5 py-3.5 sm:px-4 sm:py-4"
      aria-label="مراحل پیگیری سفارش"
    >
      {isCancelled ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-[14px] border border-[var(--artman-status-danger-border)] bg-[var(--artman-status-danger-bg)] px-3 py-2.5 text-xs text-[var(--artman-status-danger-fg)]">
          <span className="flex items-center gap-1.5 font-bold">
            <XCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            این سفارش لغو شده است
          </span>
          <span className="text-[11px] opacity-90">
            ثبت ← تأیید ← آماده‌سازی ← ارسال ← تحویل (متوقف شده)
          </span>
        </div>
      ) : (
        <ol className="grid grid-cols-5 items-start">
          {TIMELINE_STEPS.map((step, idx) => {
            const isCompleted = idx < activeIdx;
            const isActive = idx === activeIdx;
            // In RTL, the first item (idx=0) sits on the far right.
            // Line connecting to the previous step sits on the right half; line to the next sits on the left half.
            const hasPrev = idx > 0;
            const hasNext = idx < TIMELINE_STEPS.length - 1;
            const prevDone = idx <= activeIdx;
            const nextDone = idx < activeIdx;

            return (
              <li
                key={step.status}
                aria-current={isActive ? "step" : undefined}
                className="relative flex min-w-0 flex-col items-center gap-1.5 px-0.5 text-center"
              >
                {/* Connector line segments (RTL right-to-left) */}
                {hasPrev && (
                  <span
                    aria-hidden="true"
                    className={`absolute top-[13px] right-0 h-[2.5px] w-1/2 transition-colors ${
                      prevDone
                        ? "bg-[var(--artman-charcoal)]"
                        : "bg-[var(--artman-sand-strong)]"
                    }`}
                  />
                )}
                {hasNext && (
                  <span
                    aria-hidden="true"
                    className={`absolute top-[13px] left-0 h-[2.5px] w-1/2 transition-colors ${
                      nextDone
                        ? "bg-[var(--artman-charcoal)]"
                        : "bg-[var(--artman-sand-strong)]"
                    }`}
                  />
                )}

                {/* Node */}
                <span
                  className={`relative z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 text-[11px] font-bold transition-all ${
                    isActive
                      ? "border-[var(--artman-charcoal)] bg-[var(--artman-btn-bg)] text-[var(--artman-btn-fg)] ring-4 ring-[var(--artman-gold)]/25"
                      : isCompleted
                        ? "border-[var(--artman-charcoal)] bg-[var(--artman-charcoal)] text-[var(--artman-primary-ink)]"
                        : "border-[var(--artman-sand-strong)] bg-[var(--artman-card)] text-[var(--artman-ink-muted)]"
                  }`}
                >
                  {isCompleted ? (
                    <Check className="h-3.5 w-3.5 stroke-[2.8]" aria-hidden="true" />
                  ) : (
                    <span className="artman-tabular">{formatFaNumber(idx + 1)}</span>
                  )}
                </span>

                {/* Step label */}
                <span
                  className={`w-full text-[10px] leading-tight sm:text-xs ${
                    isActive
                      ? "font-bold text-[var(--artman-ink)]"
                      : isCompleted
                        ? "font-semibold text-[var(--artman-ink)]"
                        : "font-medium text-[var(--artman-ink-muted)]"
                  }`}
                >
                  {step.label}
                </span>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}

const OrdersPage = () => {
  const { user, loading: authLoading } = useAuth();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [checkDrafts, setCheckDrafts] = useState<Record<number, CheckDraft>>(
    {},
  );
  const [submittingCheckId, setSubmittingCheckId] = useState<number | null>(
    null,
  );
  const [checkFeedback, setCheckFeedback] = useState<Record<number, string>>(
    {},
  );
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  const fetchOrders = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const res = await fetch("/api/orders", {
        method: "GET",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
      });

      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        throw new Error(
          errorData.error ||
            `HTTP ${res.status}: ${res.statusText || "خطا در درخواست"}`,
        );
      }

      const data = await res.json();
      const orderList = Array.isArray(data.orders)
        ? data.orders
        : Array.isArray(data.data?.orders)
          ? data.data.orders
          : [];

      setOrders(orderList);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "دریافت فهرست سفارش‌ها انجام نشد";
      setError(msg);
      setOrders([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (authLoading) return;
    if (!user?.id) {
      setLoading(false);
      setError(null);
      return;
    }
    fetchOrders();
  }, [user?.id, authLoading, fetchOrders]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const handleCopyCode = useCallback(async (key: string, value: string) => {
    let ok = false;
    try {
      if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(value);
        ok = true;
      } else {
        ok = legacyCopyText(value);
      }
    } catch {
      ok = legacyCopyText(value);
    }

    if (!ok) return;
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
    }
    setCopiedKey(key);
    copyTimerRef.current = window.setTimeout(() => {
      setCopiedKey(null);
      copyTimerRef.current = null;
    }, 2000);
  }, []);

  const handleResubmitCheck = async (order: Order) => {
    const draft = checkDrafts[order.id];
    if (!draft?.checkNumber?.trim() || !draft?.checkDueDate?.trim()) {
      setCheckFeedback((p) => ({
        ...p,
        [order.id]: "شماره چک و تاریخ سررسید الزامی است",
      }));
      return;
    }

    try {
      setSubmittingCheckId(order.id);
      setCheckFeedback((p) => ({ ...p, [order.id]: "" }));
      const res = await fetch(`/api/orders/${order.id}/check`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          checkNumber: draft.checkNumber.trim(),
          checkAmount: order.total,
          checkDueDate: draft.checkDueDate,
          bankName: draft.bankName?.trim() || undefined,
        }),
      });
      const data = await res.json();
      const updated: Order | undefined = data.order ?? data.data?.order;
      if (!res.ok || !data.success || !updated) {
        setCheckFeedback((p) => ({
          ...p,
          [order.id]: data.error || "خطا در ثبت مجدد چک",
        }));
        return;
      }
      setOrders((prev) => prev.map((o) => (o.id === order.id ? updated : o)));
      setCheckFeedback((p) => ({
        ...p,
        [order.id]: "اطلاعات اصلاح‌شدهٔ چک برای بررسی ثبت شد.",
      }));
    } catch {
      setCheckFeedback((p) => ({ ...p, [order.id]: "خطای ارتباط با سرور" }));
    } finally {
      setSubmittingCheckId(null);
    }
  };

  if (authLoading) {
    return (
      <div
        dir="rtl"
        className="artman-surface flex min-h-[70vh] items-center justify-center bg-[var(--artman-bg)] px-4"
      >
        <div className="text-center">
          <div className="mx-auto mb-4 h-9 w-9 animate-spin rounded-full border-4 border-[var(--artman-gold)] border-t-[var(--artman-charcoal)]" />
          <p className="text-sm font-medium text-[var(--artman-ink-muted)]">
            در حال بررسی دسترسی...
          </p>
        </div>
      </div>
    );
  }

  if (!user?.id) {
    return (
      <div
        dir="rtl"
        className="artman-surface flex min-h-[70vh] items-center justify-center bg-[var(--artman-bg)] px-4 py-10"
      >
        <div className="w-full max-w-[460px] overflow-hidden rounded-[28px] border border-[var(--artman-border)] bg-[var(--artman-card)] text-center shadow-[var(--artman-shadow-card)]">
          <div className="artman-gold-bar" aria-hidden="true" />
          <div className="p-6 sm:p-8">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full border border-[var(--artman-gold)]/50 bg-[var(--artman-inverse-bg)] text-[var(--artman-gold)]">
              <Package className="h-6 w-6" aria-hidden="true" />
            </div>
            <h1 className="mb-2 text-lg font-bold text-[var(--artman-ink)]">
              مشاهده و پیگیری سفارش‌ها
            </h1>
            <p className="mb-6 text-sm leading-relaxed text-[var(--artman-ink-muted)]">
              برای مشاهدهٔ تاریخچه سفارش‌ها و کد مرسوله، لطفاً وارد حساب خود شوید.
            </p>
            <div className="flex flex-col gap-2.5 sm:flex-row sm:justify-center">
              <Link
                href="/login?next=/orders"
                className="inline-flex min-h-[44px] flex-1 items-center justify-center rounded-full bg-[var(--artman-btn-bg)] px-6 py-2.5 text-sm font-bold text-[var(--artman-btn-fg)] transition-colors hover:bg-[var(--artman-btn-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--artman-focus-ring,var(--artman-gold))]"
              >
                ورود / ثبت‌نام
              </Link>
              <Link
                href="/"
                className="inline-flex min-h-[44px] flex-1 items-center justify-center rounded-full border border-[var(--artman-border)] bg-[var(--artman-ivory-elevated)] px-6 py-2.5 text-sm font-semibold text-[var(--artman-ink)] transition-colors hover:bg-[var(--artman-soft)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--artman-focus-ring,var(--artman-gold))]"
              >
                بازگشت به صفحه اصلی
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div
        dir="rtl"
        className="artman-surface flex min-h-[70vh] items-center justify-center bg-[var(--artman-bg)] px-4"
      >
        <div className="text-center">
          <div className="mx-auto mb-4 h-9 w-9 animate-spin rounded-full border-4 border-[var(--artman-gold)] border-t-[var(--artman-charcoal)]" />
          <p className="text-sm font-medium text-[var(--artman-ink-muted)]">
            در حال بارگذاری سفارش‌ها...
          </p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div
        dir="rtl"
        className="artman-surface flex min-h-[70vh] items-center justify-center bg-[var(--artman-bg)] px-4 py-10"
      >
        <ArtmanCard className="w-full max-w-[460px] rounded-[28px] bg-[var(--artman-card)] p-6 text-center shadow-[var(--artman-shadow-card)] sm:p-8">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full border border-[var(--artman-status-danger-border)] bg-[var(--artman-status-danger-bg)] text-[var(--artman-status-danger-fg)]">
            <AlertTriangle className="h-6 w-6" aria-hidden="true" />
          </div>
          <p className="mb-5 text-sm font-medium text-[var(--artman-status-danger-fg)]">
            {error}
          </p>
          <ArtmanButton
            fullWidth
            className="rounded-full"
            onClick={() => window.location.reload()}
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            تلاش مجدد
          </ArtmanButton>
        </ArtmanCard>
      </div>
    );
  }

  if (!orders.length) {
    return (
      <div
        dir="rtl"
        className="artman-surface flex min-h-[70vh] items-center justify-center bg-[var(--artman-bg)] px-4 py-10"
      >
        <ArtmanEmptyState
          className="w-full max-w-[460px] rounded-[28px] border-[var(--artman-border)] bg-[var(--artman-card)] shadow-[var(--artman-shadow-card)]"
          icon={<Package className="h-6 w-6" aria-hidden="true" />}
          title="هیچ سفارشی ثبت نشده است"
          description="می‌توانید از کاتالوگ عمده آرتمن شوز کارتن‌های مورد نیاز خود را انتخاب و ثبت کنید."
          action={
            <Link
              href="/products"
              className="inline-flex min-h-[44px] items-center justify-center rounded-full bg-[var(--artman-btn-bg)] px-6 py-2.5 text-sm font-bold text-[var(--artman-btn-fg)] transition-colors hover:bg-[var(--artman-btn-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--artman-focus-ring,var(--artman-gold))]"
            >
              مشاهده محصولات
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <div
      dir="rtl"
      className="artman-surface min-h-screen overflow-x-clip bg-[var(--artman-bg)] pb-16"
    >
      <div className="artman-gold-bar" aria-hidden="true" />

      <div className="mx-auto w-full max-w-[1200px] space-y-6 px-4 pt-6 sm:px-6 lg:px-8">
        <header className="flex flex-wrap items-center justify-between gap-3 rounded-[24px] border border-[var(--artman-border)] bg-[var(--artman-card)] p-4 shadow-[var(--artman-shadow-soft)] sm:p-5">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[var(--artman-border)] bg-[var(--artman-soft)]">
              <ArtmanLogo variant="mark" className="h-7 w-7" />
            </div>
            <div className="min-w-0">
              <h1 className="truncate text-lg font-bold text-[var(--artman-ink)] sm:text-2xl">
                سفارش‌های من ({formatFaNumber(orders.length)})
              </h1>
              <p className="text-xs text-[var(--artman-ink-muted)]">
                پیگیری وضعیت کارتن‌ها و کد مرسوله
              </p>
            </div>
          </div>
          <Link
            href="/products"
            className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-full bg-[var(--artman-btn-bg)] px-5 py-2.5 text-xs font-bold text-[var(--artman-btn-fg)] transition-colors hover:bg-[var(--artman-btn-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--artman-focus-ring,var(--artman-gold))] sm:text-sm"
          >
            ثبت سفارش جدید
          </Link>
        </header>

        <div className="space-y-5">
          {orders.map((order) => {
            const draft = checkDrafts[order.id] ?? {
              checkNumber: "",
              checkDueDate: "",
              bankName: "",
            };
            const hasShipment = Boolean(order.carrierName || order.shipmentCode);
            const isShipped = order.status === "SHIPPED";
            const totalCartons = order.items.reduce(
              (sum, item) => sum + (Number(item.quantity) || 0),
              0,
            );
            const trackingCopyId = `tracking-${order.id}`;
            const shipmentCopyId = `shipment-${order.id}`;

            return (
              <ArtmanCard
                key={order.id}
                className="relative min-w-0 space-y-5 overflow-hidden rounded-[24px] border border-[var(--artman-border)] bg-[var(--artman-card)] p-4 shadow-[var(--artman-shadow-soft)] sm:rounded-[28px] sm:p-6"
              >
                {/* Subtle studio gold top accent strip on shipped/active orders */}
                <div
                  aria-hidden="true"
                  className={`absolute inset-x-0 top-0 h-[3px] ${
                    order.status === "DELIVERED"
                      ? "bg-[var(--artman-charcoal)]"
                      : order.status === "CANCELLED"
                        ? "bg-[var(--artman-status-danger-fg)]/60"
                        : "bg-[linear-gradient(110deg,var(--artman-gold)_0%,var(--artman-gold)_42%,var(--artman-charcoal)_42%,var(--artman-charcoal)_100%)]"
                  }`}
                />

                {/* Order Header */}
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--artman-border)] pt-1 pb-4">
                  <div className="min-w-0 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="artman-tabular text-base font-bold text-[var(--artman-ink)] sm:text-lg">
                        شماره سفارش: #{formatFaNumber(order.id)}
                      </h2>
                      <span className="artman-tabular inline-flex items-center gap-1 rounded-full border border-[var(--artman-border)] bg-[var(--artman-soft)] px-3 py-1 text-[11px] font-semibold text-[var(--artman-ink)]">
                        <Boxes className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        {formatFaNumber(totalCartons)} کارتن
                      </span>
                    </div>

                    {order.trackingCode && (
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--artman-ink-muted)]">
                        <span>کد پیگیری:</span>
                        <span
                          dir="ltr"
                          className="artman-ltr rounded-[10px] border border-[var(--artman-border)] bg-[var(--artman-ivory-elevated)] px-2.5 py-1 font-mono text-[11px] font-bold text-[var(--artman-ink)]"
                        >
                          {order.trackingCode}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            handleCopyCode(trackingCopyId, order.trackingCode!)
                          }
                          aria-label="کپی کد پیگیری سفارش"
                          className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-full border border-[var(--artman-border)] bg-[var(--artman-ivory-elevated)] px-3 py-1 text-[11px] font-semibold text-[var(--artman-ink)] transition-colors hover:border-[var(--artman-gold-border)] hover:bg-[var(--artman-soft)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--artman-focus-ring,var(--artman-gold))]"
                        >
                          {copiedKey === trackingCopyId ? (
                            <>
                              <Check
                                className="h-3.5 w-3.5 text-[var(--artman-status-delivered-fg)]"
                                aria-hidden="true"
                              />
                              <span>کپی شد</span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>کپی</span>
                            </>
                          )}
                        </button>
                      </div>
                    )}

                    <p className="artman-tabular text-xs text-[var(--artman-ink-muted)]">
                      {new Date(order.createdAt).toLocaleDateString("fa-IR", {
                        year: "numeric",
                        month: "long",
                        day: "numeric",
                      })}{" "}
                      • ساعت{" "}
                      {new Date(order.createdAt).toLocaleTimeString("fa-IR", {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </p>
                  </div>

                  <ArtmanBadge status={order.status as OrderStatus} />
                </div>

                {/* Visual Order Tracking Timeline */}
                <OrderTrackingTimeline status={order.status as OrderStatus} />

                {/* Shipment & Settlement Cards */}
                <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                  {/* Shipment & Carrier Tracking Box */}
                  <div
                    className={`rounded-[18px] border p-4 ${
                      isShipped || hasShipment
                        ? "border-[var(--artman-gold-border)] bg-[var(--artman-gold-soft)]"
                        : "border-[var(--artman-border)] bg-[var(--artman-soft)]"
                    }`}
                  >
                    <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                      <h3 className="flex items-center gap-1.5 text-xs font-bold text-[var(--artman-ink)]">
                        <Truck
                          className="h-4 w-4 text-[var(--artman-gold-ink)]"
                          aria-hidden="true"
                        />
                        وضعیت و کد مرسوله
                      </h3>
                      {isShipped && (
                        <ArtmanBadge status="SHIPPED" label="ارسال‌شده" />
                      )}
                    </div>

                    {hasShipment ? (
                      <div className="space-y-2.5 text-xs text-[var(--artman-ink-muted)]">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span>باربری / روش ارسال:</span>
                          <span className="font-bold text-[var(--artman-ink)]">
                            {order.carrierName || "ثبت نشده"}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span>کد مرسوله:</span>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              dir="ltr"
                              className="artman-ltr artman-tabular rounded-[10px] border border-[var(--artman-gold-border)] bg-[var(--artman-ivory-elevated)] px-2.5 py-1 font-mono text-xs font-bold text-[var(--artman-ink)]"
                            >
                              {order.shipmentCode || "—"}
                            </span>
                            {order.shipmentCode && (
                              <button
                                type="button"
                                onClick={() =>
                                  handleCopyCode(
                                    shipmentCopyId,
                                    order.shipmentCode!,
                                  )
                                }
                                aria-label="کپی کد مرسوله"
                                className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-full border border-[var(--artman-border)] bg-[var(--artman-ivory-elevated)] px-3 py-1 text-[11px] font-semibold text-[var(--artman-ink)] transition-colors hover:border-[var(--artman-gold-border)] hover:bg-[var(--artman-soft)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--artman-focus-ring,var(--artman-gold))]"
                              >
                                {copiedKey === shipmentCopyId ? (
                                  <>
                                    <Check
                                      className="h-3.5 w-3.5 text-[var(--artman-status-delivered-fg)]"
                                      aria-hidden="true"
                                    />
                                    <span>کپی شد</span>
                                  </>
                                ) : (
                                  <>
                                    <Copy
                                      className="h-3.5 w-3.5"
                                      aria-hidden="true"
                                    />
                                    <span>کپی</span>
                                  </>
                                )}
                              </button>
                            )}
                          </div>
                        </div>
                        {order.shippedAt && (
                          <div className="artman-tabular flex flex-wrap items-center justify-between gap-2">
                            <span>زمان ارسال:</span>
                            <span className="font-medium text-[var(--artman-ink)]">
                              {new Date(order.shippedAt).toLocaleString("fa-IR")}
                            </span>
                          </div>
                        )}
                      </div>
                    ) : (
                      <p className="text-xs leading-relaxed text-[var(--artman-ink-muted)]">
                        هنوز باربری / روش ارسال و کد مرسوله برای این سفارش ثبت نشده است.
                      </p>
                    )}
                  </div>

                  {/* Settlement & Check Status */}
                  <div className="rounded-[18px] border border-[var(--artman-border)] bg-[var(--artman-soft)] p-4 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[var(--artman-ink-muted)]">
                        شرایط فروش:{" "}
                        <strong className="text-[var(--artman-ink)]">
                          {order.paymentTermLabel?.trim() ||
                            PAYMENT_METHOD_LABEL[order.paymentMethod] ||
                            order.paymentMethod}
                        </strong>
                      </span>
                      <ArtmanBadge
                        tone="sand"
                        label={
                          PAYMENT_STATUS_LABEL[order.paymentStatus] ??
                          order.paymentStatus
                        }
                        className="px-2.5 py-0.5 text-[11px]"
                      />
                    </div>
                    {order.paymentTermSnapshot?.trim() && (
                      <p className="mt-2.5 rounded-[12px] border border-[var(--artman-border)] bg-[var(--artman-ivory-elevated)] px-3 py-2 text-[11px] leading-relaxed break-words text-[var(--artman-ink-muted)]">
                        {order.paymentTermSnapshot.trim()}
                      </p>
                    )}

                    {order.checkSubmission && (
                      <div className="mt-3 space-y-2 border-t border-[var(--artman-border)] pt-3 text-[var(--artman-ink-muted)]">
                        <div className="flex flex-wrap justify-between gap-2">
                          <span>
                            شناسه چک:{" "}
                            <span
                              dir="ltr"
                              className="artman-ltr font-mono font-semibold text-[var(--artman-ink)]"
                            >
                              {order.checkSubmission.checkNumber}
                            </span>
                          </span>
                          <span>
                            وضعیت:{" "}
                            <strong className="text-[var(--artman-ink)]">
                              {CHECK_STATUS_LABEL[order.checkSubmission.status]}
                            </strong>
                          </span>
                        </div>
                        <div className="artman-tabular flex flex-wrap justify-between gap-2">
                          <span>
                            مبلغ: {formatToman(order.checkSubmission.amount)}
                          </span>
                          <span>
                            سررسید:{" "}
                            {new Date(
                              order.checkSubmission.dueDate,
                            ).toLocaleDateString("fa-IR")}
                          </span>
                        </div>
                        {order.checkSubmission.status === "REJECTED" && (
                          <div className="mt-2 space-y-2.5 rounded-[16px] border border-[var(--artman-status-danger-border)] bg-[var(--artman-status-danger-bg)] p-3.5 text-[var(--artman-status-danger-fg)]">
                            <p className="font-medium">
                              دلیل رد:{" "}
                              {order.checkSubmission.rejectionReason ||
                                "نیاز به اصلاح اطلاعات چک"}
                            </p>
                            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                              <ArtmanInput
                                type="text"
                                ltr
                                aria-label="شماره چک جدید"
                                placeholder="شماره چک جدید"
                                value={draft.checkNumber}
                                onChange={(e) =>
                                  setCheckDrafts((p) => ({
                                    ...p,
                                    [order.id]: {
                                      ...draft,
                                      checkNumber: e.target.value,
                                    },
                                  }))
                                }
                              />
                              <ArtmanInput
                                type="date"
                                ltr
                                aria-label="تاریخ سررسید جدید"
                                value={draft.checkDueDate}
                                onChange={(e) =>
                                  setCheckDrafts((p) => ({
                                    ...p,
                                    [order.id]: {
                                      ...draft,
                                      checkDueDate: e.target.value,
                                    },
                                  }))
                                }
                              />
                              <ArtmanInput
                                type="text"
                                aria-label="نام بانک"
                                placeholder="نام بانک (اختیاری)"
                                value={draft.bankName}
                                onChange={(e) =>
                                  setCheckDrafts((p) => ({
                                    ...p,
                                    [order.id]: {
                                      ...draft,
                                      bankName: e.target.value,
                                    },
                                  }))
                                }
                              />
                            </div>
                            <ArtmanButton
                              className="rounded-full"
                              disabled={submittingCheckId === order.id}
                              onClick={() => handleResubmitCheck(order)}
                            >
                              {submittingCheckId === order.id
                                ? "در حال ارسال..."
                                : "ارسال چک اصلاح‌شده"}
                            </ArtmanButton>
                            {checkFeedback[order.id] && (
                              <p className="text-xs font-medium">
                                {checkFeedback[order.id]}
                              </p>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {/* Address */}
                {order.address && (
                  <div className="flex items-start gap-2 rounded-[16px] border border-[var(--artman-border)] bg-[var(--artman-soft)] p-3.5 text-xs leading-relaxed break-words text-[var(--artman-ink-muted)]">
                    <MapPin
                      className="mt-0.5 h-4 w-4 shrink-0 text-[var(--artman-gold-ink)]"
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <span className="font-semibold text-[var(--artman-ink)]">
                        نشانی تحویل:{" "}
                      </span>
                      {order.address}
                    </div>
                  </div>
                )}

                {/* Items */}
                <div>
                  <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-[var(--artman-ink)]">
                      اقلام سفارش
                    </h3>
                    <span className="artman-tabular text-[11px] font-medium text-[var(--artman-ink-muted)]">
                      {formatFaNumber(order.items.length)} ردیف •{" "}
                      {formatFaNumber(totalCartons)} کارتن
                    </span>
                  </div>
                  <ul className="space-y-2">
                    {order.items.map((item) => {
                      const swatch = item.color
                        ? COLOR_SWATCH_MAP[item.color.trim()]
                        : undefined;
                      return (
                        <li
                          key={item.id}
                          className="flex items-start gap-3 rounded-[16px] border border-[var(--artman-border)] bg-[var(--artman-soft)] p-3"
                        >
                          <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-[12px] border border-[var(--artman-border)] bg-[var(--artman-ivory-elevated)]">
                            {item.product.image ? (
                              <img
                                src={item.product.image}
                                alt={item.product.name}
                                className="h-full w-full object-contain p-0.5"
                              />
                            ) : (
                              <Package
                                className="h-5 w-5 text-[var(--artman-ink-muted)]/70"
                                aria-hidden="true"
                              />
                            )}
                          </div>

                          <div className="flex min-w-0 flex-1 flex-wrap items-start justify-between gap-2">
                            <div className="min-w-0 flex-1 space-y-1.5">
                              <span className="block text-sm font-bold break-words text-[var(--artman-ink)]">
                                {item.product.name}
                              </span>
                              <div className="artman-tabular flex flex-wrap items-center gap-1.5 text-[11px]">
                                <span className="inline-flex items-center rounded-full border border-[var(--artman-gold-border)] bg-[var(--artman-gold-soft)] px-2.5 py-0.5 font-bold text-[var(--artman-ink)]">
                                  {formatFaNumber(item.quantity)} کارتن
                                </span>
                                {item.color && (
                                  <span className="inline-flex items-center gap-1 rounded-full border border-[var(--artman-border)] bg-[var(--artman-ivory-elevated)] px-2.5 py-0.5 font-medium text-[var(--artman-ink)]">
                                    {swatch && (
                                      <span
                                        aria-hidden="true"
                                        className="h-2.5 w-2.5 shrink-0 rounded-full border border-[var(--artman-border)]"
                                        style={{ backgroundColor: swatch }}
                                      />
                                    )}
                                    رنگ: {item.color}
                                  </span>
                                )}
                                {item.size && (
                                  <span className="inline-flex items-center rounded-full border border-[var(--artman-border)] bg-[var(--artman-ivory-elevated)] px-2.5 py-0.5 font-medium break-words text-[var(--artman-ink-muted)]">
                                    {item.size}
                                  </span>
                                )}
                              </div>
                            </div>
                            <span className="artman-tabular shrink-0 text-sm font-bold text-[var(--artman-ink)]">
                              {formatToman(item.price * item.quantity)}
                            </span>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </div>

                {/* Status History */}
                {order.statusHistory && order.statusHistory.length > 0 && (
                  <div className="rounded-[18px] border border-[var(--artman-border)] bg-[var(--artman-soft)] p-3.5 sm:p-4">
                    <h3 className="mb-2.5 text-xs font-bold text-[var(--artman-ink)]">
                      تاریخچهٔ وضعیت و ارسال
                    </h3>
                    <ol className="space-y-2">
                      {order.statusHistory.map((step) => {
                        const meta = ORDER_STATUS_META[
                          step.status as OrderStatus
                        ] ?? {
                          label: step.status,
                          dot: "var(--artman-ink-muted)",
                        };
                        return (
                          <li
                            key={step.id}
                            className="flex flex-wrap items-start justify-between gap-2 text-xs"
                          >
                            <div className="flex min-w-0 flex-1 items-start gap-2 break-words text-[var(--artman-ink-muted)]">
                              <span
                                className="mt-1.5 h-2 w-2 shrink-0 rounded-full"
                                style={{ backgroundColor: meta.dot }}
                                aria-hidden="true"
                              />
                              <span>
                                <span className="font-semibold text-[var(--artman-ink)]">
                                  {meta.label}
                                </span>
                                {step.note ? ` — ${step.note}` : ""}
                              </span>
                            </div>
                            <span className="artman-tabular shrink-0 text-[11px] text-[var(--artman-ink-muted)]">
                              {new Date(step.createdAt).toLocaleString("fa-IR")}
                            </span>
                          </li>
                        );
                      })}
                    </ol>
                  </div>
                )}

                {/* Order Total */}
                <div className="artman-tabular flex flex-wrap items-center justify-between gap-2 border-t border-[var(--artman-border)] pt-3">
                  <span className="text-sm font-bold text-[var(--artman-ink)]">
                    جمع کل:
                  </span>
                  <div className="text-left">
                    <span className="block text-base font-extrabold text-[var(--artman-ink)] sm:text-lg">
                      {formatToman(order.total)}
                    </span>
                    <span className="block text-xs text-[var(--artman-ink-muted)]">
                      {formatMillionsLabel(order.total)}
                    </span>
                    {!!order.loyaltyDiscount && (
                      <small className="mt-0.5 block text-xs font-semibold text-[var(--artman-gold-ink)]">
                        کد تخفیف شخصی
                        {order.loyaltyCoupon?.label?.trim()
                          ? ` (${order.loyaltyCoupon.label.trim()})`
                          : ""}
                        : {formatToman(order.loyaltyDiscount)}
                      </small>
                    )}
                  </div>
                </div>
              </ArtmanCard>
            );
          })}
        </div>

        {/* Accessible live region for clipboard copy announcements */}
        <span role="status" aria-live="polite" className="sr-only">
          {copiedKey ? "کد با موفقیت کپی شد" : ""}
        </span>
      </div>
    </div>
  );
};

export default OrdersPage;
