"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { useAuth } from "@/contexts/AuthContext";
import {
  CHECK_STATUS_LABEL,
  PAYMENT_METHOD_LABEL,
  PAYMENT_STATUS_LABEL,
  type Order,
} from "@/types/order";

const getStatusInfo = (status: string) => {
  const statusMap: Record<
    string,
    { label: string; color: string; icon: string }
  > = {
    DELIVERED: {
      label: "تحویل داده شده",
      color:
        "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300",
      icon: "✓",
    },
    SHIPPED: {
      label: "ارسال شده",
      color:
        "bg-lime-100 text-lime-900 dark:bg-lime-300/20 dark:text-lime-300",
      icon: "🚚",
    },
    PROCESSING: {
      label: "در حال پردازش",
      color: "bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300",
      icon: "⚙️",
    },
    CONFIRMED: {
      label: "تأیید شده",
      color:
        "bg-cyan-100 text-cyan-800 dark:bg-cyan-950/60 dark:text-cyan-300",
      icon: "✔️",
    },
    PENDING: {
      label: "در انتظار بررسی",
      color:
        "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300",
      icon: "⏳",
    },
    CANCELLED: {
      label: "لغو شده",
      color: "bg-red-100 text-red-800 dark:bg-red-950/60 dark:text-red-300",
      icon: "✕",
    },
  };
  return statusMap[status] || statusMap.PENDING;
};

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
  const [checkDrafts, setCheckDrafts] = useState<Record<number, CheckDraft>>({});
  const [submittingCheckId, setSubmittingCheckId] = useState<number | null>(null);
  const [checkFeedback, setCheckFeedback] = useState<Record<number, string>>({});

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
      <div className="flex min-h-screen items-center justify-center bg-gray-50 dark:bg-[#101113]">
        <div className="text-center">
          <div className="mx-auto mb-4 h-8 w-8 animate-spin rounded-full border-4 border-lime-400 border-t-transparent" />
          <p className="text-gray-600 dark:text-[#afb1b8]">
            در حال بررسی دسترسی...
          </p>
        </div>
      </div>
    );
  }

  if (!user?.id) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-50 px-4 dark:bg-[#101113]">
        <div className="text-center">
          <p className="mb-4 text-red-500">
            لطفاً از طریق تلگرام وارد سیستم شوید
          </p>
          <Link
            href="/"
            className="inline-block rounded-full bg-lime-300 px-6 py-2.5 font-bold text-black transition hover:brightness-95"
          >
            بازگشت به صفحه اصلی
          </Link>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-50 dark:bg-[#101113]">
        <div className="text-center">
          <div className="mx-auto mb-4 h-8 w-8 animate-spin rounded-full border-4 border-lime-400 border-t-transparent" />
          <p className="text-gray-600 dark:text-[#afb1b8]">
            در حال بارگذاری سفارشات...
          </p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-gray-50 px-4 dark:bg-[#101113]">
        <div className="text-center">
          <p className="mb-4 text-red-500">{error}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="rounded-full bg-lime-300 px-6 py-2.5 font-bold text-black transition hover:brightness-95"
          >
            تلاش مجدد
          </button>
        </div>
      </div>
    );
  }

  if (!orders.length) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-gray-50 px-4 dark:bg-[#101113]">
        <div className="text-center">
          <div className="mb-4 text-6xl">📦</div>
          <h2 className="mb-2 text-xl font-bold text-gray-900 dark:text-white">
            هیچ سفارشی ثبت نشده است
          </h2>
          <p className="mb-6 text-gray-600 dark:text-[#afb1b8]">
            می‌توانید از فروشگاه ما خرید کنید
          </p>
          <Link
            href="/products"
            className="inline-block rounded-full bg-lime-300 px-6 py-3 font-bold text-black transition hover:brightness-95"
          >
            مشاهده محصولات
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div
      dir="rtl"
      className="safe-area-bottom min-h-screen overflow-x-hidden bg-gray-50 px-3 py-5 dark:bg-[#101113]"
    >
      <div className="mx-auto max-w-2xl">
        <h1 className="mb-5 text-xl font-bold text-gray-900 sm:text-2xl dark:text-white">
          سفارشات من ({orders.length.toLocaleString("fa-IR")})
        </h1>

        <div className="space-y-4">
          {orders.map((order) => {
            const statusInfo = getStatusInfo(order.status);
            const draft = checkDrafts[order.id] ?? {
              checkNumber: "",
              checkDueDate: "",
              bankName: "",
            };

            return (
              <article
                key={order.id}
                className="min-w-0 rounded-2xl border border-gray-200 bg-white p-4 shadow-sm sm:p-5 dark:border-[#34363a] dark:bg-[#1c1e21]"
              >
                <div className="mb-3 flex flex-wrap items-start justify-between gap-2 border-b border-gray-100 pb-3 dark:border-[#34363a]">
                  <div className="min-w-0 space-y-1">
                    <h2 className="font-bold text-gray-900 dark:text-white">
                      شناسه سفارش: #{order.id.toLocaleString("fa-IR")}
                    </h2>
                    {order.trackingCode && (
                      <p className="font-mono text-xs text-gray-600 dark:text-[#afb1b8]">
                        شماره پیگیری داخلی: {order.trackingCode}
                      </p>
                    )}
                    <p className="text-xs text-gray-500 dark:text-[#afb1b8]">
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

                  <span
                    className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${statusInfo.color}`}
                  >
                    {statusInfo.icon} {statusInfo.label}
                  </span>
                </div>

                {/* Settlement & Check Status */}
                <div className="mb-4 rounded-xl border border-gray-200/80 bg-gray-50 p-3 text-xs dark:border-[#34363a] dark:bg-[#141518]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-gray-600 dark:text-[#afb1b8]">
                      روش تسویه:{" "}
                      <strong className="text-gray-900 dark:text-white">
                        {PAYMENT_METHOD_LABEL[order.paymentMethod] ??
                          order.paymentMethod}
                      </strong>
                    </span>
                    <span className="rounded-md bg-gray-200/70 px-2 py-0.5 font-medium text-gray-800 dark:bg-[#1c1e21] dark:text-[#c4fa62]">
                      {PAYMENT_STATUS_LABEL[order.paymentStatus] ??
                        order.paymentStatus}
                    </span>
                  </div>

                  {order.checkSubmission && (
                    <div className="mt-2.5 space-y-1.5 border-t border-gray-200/60 pt-2.5 text-gray-700 dark:border-[#34363a] dark:text-[#afb1b8]">
                      <div className="flex flex-wrap justify-between gap-2">
                        <span>شناسه چک: {order.checkSubmission.checkNumber}</span>
                        <span>
                          وضعیت:{" "}
                          <strong className="text-gray-900 dark:text-white">
                            {CHECK_STATUS_LABEL[order.checkSubmission.status]}
                          </strong>
                        </span>
                      </div>
                      <div className="flex flex-wrap justify-between gap-2">
                        <span>
                          مبلغ:{" "}
                          {order.checkSubmission.amount.toLocaleString("fa-IR")}{" "}
                          تومان
                        </span>
                        <span>
                          سررسید:{" "}
                          {new Date(
                            order.checkSubmission.dueDate,
                          ).toLocaleDateString("fa-IR")}
                        </span>
                      </div>
                      {order.checkSubmission.status === "REJECTED" && (
                        <div className="mt-2 space-y-2 rounded-lg border border-red-400/40 bg-red-500/10 p-2.5 text-red-700 dark:text-red-200">
                          <p>
                            دلیل رد:{" "}
                            {order.checkSubmission.rejectionReason ||
                              "نیاز به اصلاح اطلاعات چک"}
                          </p>
                          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                            <input
                              type="text"
                              dir="ltr"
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
                              className="rounded-lg border border-gray-300 bg-white px-2.5 py-1.5 text-right font-mono text-xs text-gray-900 dark:border-[#34363a] dark:bg-[#1c1e21] dark:text-white"
                            />
                            <input
                              type="date"
                              dir="ltr"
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
                              className="rounded-lg border border-gray-300 bg-white px-2.5 py-1.5 text-xs text-gray-900 dark:border-[#34363a] dark:bg-[#1c1e21] dark:text-white"
                            />
                            <input
                              type="text"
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
                              className="rounded-lg border border-gray-300 bg-white px-2.5 py-1.5 text-xs text-gray-900 dark:border-[#34363a] dark:bg-[#1c1e21] dark:text-white"
                            />
                          </div>
                          <button
                            type="button"
                            disabled={submittingCheckId === order.id}
                            onClick={() => handleResubmitCheck(order)}
                            className="rounded-lg bg-lime-300 px-3 py-1.5 text-xs font-bold text-black disabled:opacity-50"
                          >
                            {submittingCheckId === order.id
                              ? "در حال ارسال..."
                              : "ارسال چک اصلاح‌شده"}
                          </button>
                          {checkFeedback[order.id] && (
                            <p className="text-[11px]">{checkFeedback[order.id]}</p>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Shipment & Carrier Tracking */}
                <div className="mb-4 rounded-xl border border-gray-200/80 bg-gray-50 p-3 dark:border-[#34363a] dark:bg-[#141518]">
                  <h3 className="mb-2 text-xs font-bold text-gray-800 dark:text-[#fafafa]">
                    وضعیت و کد مرسوله
                  </h3>
                  {order.carrierName || order.shipmentCode ? (
                    <div className="space-y-1 text-xs text-gray-700 dark:text-[#afb1b8]">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span>حمل‌کننده:</span>
                        <span className="font-semibold text-gray-900 dark:text-white">
                          {order.carrierName || "ثبت نشده"}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span>کد مرسوله:</span>
                        <span
                          dir="ltr"
                          className="rounded bg-lime-100 px-2 py-0.5 font-mono font-bold text-lime-900 dark:bg-lime-300/15 dark:text-[#c4fa62]"
                        >
                          {order.shipmentCode || "—"}
                        </span>
                      </div>
                      {order.shippedAt && (
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span>زمان ارسال:</span>
                          <span>
                            {new Date(order.shippedAt).toLocaleString("fa-IR")}
                          </span>
                        </div>
                      )}
                    </div>
                  ) : (
                    <p className="text-xs text-gray-500 dark:text-[#afb1b8]">
                      هنوز حمل‌کننده و کد مرسوله برای این سفارش ثبت نشده است.
                    </p>
                  )}
                </div>

                {order.address && (
                  <div className="mb-4 rounded-xl border border-gray-100 bg-gray-50/70 p-3 text-xs break-words text-gray-700 dark:border-[#34363a] dark:bg-[#141518] dark:text-[#afb1b8]">
                    <span className="font-semibold text-gray-900 dark:text-white">
                      نشانی گیرنده:{" "}
                    </span>
                    {order.address}
                  </div>
                )}

                <div className="mb-4">
                  <h3 className="mb-2.5 text-sm font-semibold text-gray-900 dark:text-white">
                    اقلام سفارش:
                  </h3>
                  <ul className="space-y-2.5">
                    {order.items.map((item) => (
                      <li
                        key={item.id}
                        className="flex flex-wrap items-start justify-between gap-2 rounded-xl border border-gray-100 p-2.5 dark:border-[#34363a] dark:bg-[#141518]/60"
                      >
                        <div className="min-w-0 flex-1">
                          <span className="block text-sm font-medium break-words text-gray-900 dark:text-white">
                            {item.product.name}
                          </span>
                          <div className="mt-1 flex flex-wrap gap-1.5 text-xs text-gray-600 dark:text-[#afb1b8]">
                            <span>
                              {item.quantity.toLocaleString("fa-IR")} کارتن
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
                        <span className="shrink-0 text-sm font-bold text-gray-900 dark:text-[#c4fa62]">
                          {(item.price * item.quantity).toLocaleString("fa-IR")}{" "}
                          تومان
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>

                {order.statusHistory && order.statusHistory.length > 0 && (
                  <div className="mb-4 rounded-xl border border-gray-100 bg-gray-50/70 p-3 dark:border-[#34363a] dark:bg-[#141518]">
                    <h3 className="mb-2 text-xs font-bold text-gray-800 dark:text-white">
                      تاریخچهٔ وضعیت و ارسال
                    </h3>
                    <ol className="space-y-2">
                      {order.statusHistory.map((step) => {
                        const info = getStatusInfo(step.status);
                        return (
                          <li
                            key={step.id}
                            className="flex flex-wrap items-start justify-between gap-2 text-xs"
                          >
                            <div className="min-w-0 flex-1 break-words text-gray-700 dark:text-[#afb1b8]">
                              <span className="font-semibold text-gray-900 dark:text-white">
                                {info.icon} {info.label}
                              </span>
                              {step.note ? ` — ${step.note}` : ""}
                            </div>
                            <span className="shrink-0 text-[11px] text-gray-500 dark:text-[#afb1b8]">
                              {new Date(step.createdAt).toLocaleString("fa-IR")}
                            </span>
                          </li>
                        );
                      })}
                    </ol>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-gray-200 pt-3 dark:border-[#34363a]">
                  <span className="text-sm font-bold text-gray-900 dark:text-white">
                    جمع کل:
                  </span>
                  <span className="text-base font-bold text-gray-900 dark:text-[#c4fa62]">
                    {order.total.toLocaleString("fa-IR")} تومان
                      {!!order.loyaltyDiscount && <small className="block">تخفیف وفاداری: {order.loyaltyDiscount.toLocaleString("fa-IR")} تومان</small>}
                  </span>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default OrdersPage;
