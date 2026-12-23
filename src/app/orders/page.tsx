"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { Package, Truck, AlertTriangle, RotateCcw } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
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
      const msg = err instanceof Error ? err.message : "خطا در دریافت سفارشات";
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
        className="flex min-h-[70vh] items-center justify-center bg-[var(--artman-ivory)] px-4"
      >
        <div className="text-center">
          <div className="mx-auto mb-4 h-9 w-9 animate-spin rounded-full border-4 border-[var(--artman-forest)] border-t-transparent" />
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
        className="flex min-h-[70vh] items-center justify-center bg-[var(--artman-ivory)] px-4 py-10"
      >
        <ArtmanCard className="w-full max-w-md text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-[var(--artman-forest-soft)] text-[var(--artman-forest)]">
            <Package className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="mb-2 text-lg font-bold text-[var(--artman-ink)]">
            مشاهده و پیگیری سفارش‌ها
          </h1>
          <p className="mb-5 text-sm leading-relaxed text-[var(--artman-ink-muted)]">
            برای مشاهدهٔ تاریخچه سفارش‌ها و کد مرسوله، لطفاً وارد حساب خود شوید.
          </p>
          <div className="flex flex-col gap-2.5 sm:flex-row sm:justify-center">
            <Link
              href="/login?next=/orders"
              className="inline-flex min-h-[44px] items-center justify-center rounded-[14px] bg-[var(--artman-forest)] px-6 py-2.5 text-sm font-semibold text-[#FCFAF4] transition-colors hover:bg-[var(--artman-forest-hover)]"
            >
              ورود / ثبت‌نام
            </Link>
            <Link
              href="/"
              className="inline-flex min-h-[44px] items-center justify-center rounded-[14px] border border-[var(--artman-sand-strong)] bg-[var(--artman-ivory-elevated)] px-6 py-2.5 text-sm font-semibold text-[var(--artman-ink)] transition-colors hover:bg-[var(--artman-sand-soft)]"
            >
              بازگشت به صفحه اصلی
            </Link>
          </div>
        </ArtmanCard>
      </div>
    );
  }

  if (loading) {
    return (
      <div
        dir="rtl"
        className="flex min-h-[70vh] items-center justify-center bg-[var(--artman-ivory)] px-4"
      >
        <div className="text-center">
          <div className="mx-auto mb-4 h-9 w-9 animate-spin rounded-full border-4 border-[var(--artman-forest)] border-t-transparent" />
          <p className="text-sm font-medium text-[var(--artman-ink-muted)]">
            در حال بارگذاری سفارشات...
          </p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div
        dir="rtl"
        className="flex min-h-[70vh] items-center justify-center bg-[var(--artman-ivory)] px-4 py-10"
      >
        <ArtmanCard className="w-full max-w-md text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-[var(--artman-status-danger-bg)] text-[var(--artman-status-danger-fg)]">
            <AlertTriangle className="h-6 w-6" aria-hidden="true" />
          </div>
          <p className="mb-5 text-sm font-medium text-[var(--artman-status-danger-fg)]">
            {error}
          </p>
          <ArtmanButton fullWidth onClick={() => window.location.reload()}>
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
        className="flex min-h-[70vh] items-center justify-center bg-[var(--artman-ivory)] px-4 py-10"
      >
        <ArtmanEmptyState
          className="w-full max-w-md"
          icon={<Package className="h-6 w-6" aria-hidden="true" />}
          title="هیچ سفارشی ثبت نشده است"
          description="می‌توانید از کاتالوگ عمده آرتمن کارتن‌های مورد نیاز خود را انتخاب و ثبت کنید."
          action={
            <Link
              href="/products"
              className="inline-flex min-h-[44px] items-center justify-center rounded-[14px] bg-[var(--artman-forest)] px-6 py-2.5 text-sm font-semibold text-[#FCFAF4] transition-colors hover:bg-[var(--artman-forest-hover)]"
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
      className="min-h-screen overflow-x-clip bg-[var(--artman-ivory)] px-3 py-5 pb-12 sm:px-6 sm:py-6"
    >
      <div className="mx-auto max-w-2xl space-y-5">
        <header className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-xl font-bold text-[var(--artman-ink)] sm:text-2xl">
            سفارشات من ({formatFaNumber(orders.length)})
          </h1>
          <Link
            href="/products"
            className="inline-flex min-h-[40px] items-center justify-center rounded-[12px] border border-[var(--artman-sand-strong)] bg-[var(--artman-ivory-elevated)] px-3.5 py-1.5 text-xs font-semibold text-[var(--artman-ink)] transition-colors hover:bg-[var(--artman-sand-soft)]"
          >
            ثبت سفارش جدید
          </Link>
        </header>

        <div className="space-y-4">
          {orders.map((order) => {
            const draft = checkDrafts[order.id] ?? {
              checkNumber: "",
              checkDueDate: "",
              bankName: "",
            };
            const hasShipment = Boolean(order.carrierName || order.shipmentCode);
            const isShipped = order.status === "SHIPPED";

            return (
              <ArtmanCard key={order.id} className="min-w-0 space-y-4 p-4 sm:p-5">
                {/* Order Header */}
                <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[var(--artman-sand)] pb-3">
                  <div className="min-w-0 space-y-1">
                    <h2 className="artman-tabular text-base font-bold text-[var(--artman-ink)]">
                      شناسه سفارش: #{formatFaNumber(order.id)}
                    </h2>
                    {order.trackingCode && (
                      <p className="text-xs text-[var(--artman-ink-muted)]">
                        شماره پیگیری داخلی:{" "}
                        <span
                          dir="ltr"
                          className="artman-ltr font-mono font-semibold text-[var(--artman-ink)]"
                        >
                          {order.trackingCode}
                        </span>
                      </p>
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

                {/* Shipment & Carrier Tracking Box */}
                <div
                  className={`rounded-[16px] border p-3.5 ${
                    isShipped || hasShipment
                      ? "border-[var(--artman-forest-border)] bg-[var(--artman-forest-soft)]"
                      : "border-[var(--artman-sand-strong)]/80 bg-[var(--artman-sand-soft)]"
                  }`}
                >
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <h3 className="flex items-center gap-1.5 text-xs font-bold text-[var(--artman-ink)]">
                      <Truck
                        className="h-4 w-4 text-[var(--artman-forest)]"
                        aria-hidden="true"
                      />
                      وضعیت و کد مرسوله
                    </h3>
                    {isShipped && (
                      <ArtmanBadge status="SHIPPED" label="ارسال شده" />
                    )}
                  </div>

                  {hasShipment ? (
                    <div className="space-y-1.5 text-xs text-[var(--artman-ink-muted)]">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span>حمل‌کننده:</span>
                        <span className="font-semibold text-[var(--artman-ink)]">
                          {order.carrierName || "ثبت نشده"}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span>کد مرسوله:</span>
                        <span
                          dir="ltr"
                          className="artman-ltr artman-tabular rounded-[10px] border border-[var(--artman-forest-border)] bg-[var(--artman-ivory-elevated)] px-2.5 py-1 font-mono text-xs font-bold text-[var(--artman-forest)]"
                        >
                          {order.shipmentCode || "—"}
                        </span>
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
                    <p className="text-xs text-[var(--artman-ink-muted)]">
                      هنوز حمل‌کننده و کد مرسوله برای این سفارش ثبت نشده است.
                    </p>
                  )}
                </div>

                {/* Settlement & Check Status */}
                <div className="rounded-[14px] border border-[var(--artman-sand-strong)]/80 bg-[var(--artman-sand-soft)] p-3 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[var(--artman-ink-muted)]">
                      شرایط تسویه:{" "}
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
                    <p className="mt-2 rounded-[10px] border border-[var(--artman-border)] bg-[var(--artman-white)] px-2.5 py-2 text-[11px] leading-relaxed break-words text-[var(--artman-ink-muted)]">
                      {order.paymentTermSnapshot.trim()}
                    </p>
                  )}

                  {order.checkSubmission && (
                    <div className="mt-2.5 space-y-2 border-t border-[var(--artman-sand-strong)]/70 pt-2.5 text-[var(--artman-ink-muted)]">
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
                        <div className="mt-2 space-y-2.5 rounded-[14px] border border-[var(--artman-status-danger-border)] bg-[var(--artman-status-danger-bg)] p-3 text-[var(--artman-status-danger-fg)]">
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

                {/* Address */}
                {order.address && (
                  <div className="rounded-[14px] border border-[var(--artman-sand-strong)]/70 bg-[var(--artman-sand-soft)]/60 p-3 text-xs leading-relaxed break-words text-[var(--artman-ink-muted)]">
                    <span className="font-semibold text-[var(--artman-ink)]">
                      نشانی گیرنده:{" "}
                    </span>
                    {order.address}
                  </div>
                )}

                {/* Items */}
                <div>
                  <h3 className="mb-2.5 text-sm font-bold text-[var(--artman-ink)]">
                    اقلام سفارش:
                  </h3>
                  <ul className="space-y-2">
                    {order.items.map((item) => (
                      <li
                        key={item.id}
                        className="flex flex-wrap items-start justify-between gap-2 rounded-[14px] border border-[var(--artman-sand-strong)]/70 bg-[var(--artman-ivory)] p-3"
                      >
                        <div className="min-w-0 flex-1">
                          <span className="block text-sm font-semibold break-words text-[var(--artman-ink)]">
                            {item.product.name}
                          </span>
                          <div className="artman-tabular mt-1 flex flex-wrap gap-1.5 text-xs text-[var(--artman-ink-muted)]">
                            <span>
                              {formatFaNumber(item.quantity)} کارتن
                            </span>
                            {item.color && (
                              <>
                                <span>•</span>
                                <span>رنگ: {item.color}</span>
                              </>
                            )}
                            {item.size && (
                              <>
                                <span>•</span>
                                <span className="break-words">{item.size}</span>
                              </>
                            )}
                          </div>
                        </div>
                        <span className="artman-tabular shrink-0 text-sm font-bold text-[var(--artman-forest)]">
                          {formatToman(item.price * item.quantity)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Status History */}
                {order.statusHistory && order.statusHistory.length > 0 && (
                  <div className="rounded-[14px] border border-[var(--artman-sand-strong)]/70 bg-[var(--artman-sand-soft)]/70 p-3">
                    <h3 className="mb-2 text-xs font-bold text-[var(--artman-ink)]">
                      تاریخچهٔ وضعیت و ارسال
                    </h3>
                    <ol className="space-y-2">
                      {order.statusHistory.map((step) => {
                        const meta = ORDER_STATUS_META[
                          step.status as OrderStatus
                        ] ?? {
                          label: step.status,
                          dot: "#51584d",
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
                <div className="artman-tabular flex flex-wrap items-center justify-between gap-2 border-t border-[var(--artman-sand)] pt-3">
                  <span className="text-sm font-bold text-[var(--artman-ink)]">
                    جمع کل:
                  </span>
                  <div className="text-left">
                    <span className="block text-base font-bold text-[var(--artman-forest)] sm:text-lg">
                      {formatToman(order.total)}
                    </span>
                    <span className="block text-xs text-[var(--artman-ink-muted)]">
                      {formatMillionsLabel(order.total)}
                    </span>
                    {!!order.loyaltyDiscount && (
                      <small className="mt-0.5 block text-xs font-semibold text-[var(--artman-gold-ink)]">
                        تخفیف وفاداری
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
      </div>
    </div>
  );
};

export default OrdersPage;
