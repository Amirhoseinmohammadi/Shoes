"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { useAuth } from "@/contexts/AuthContext";
import AccessDenied from "@/components/Common/AccessDenied";
import LoadingSkeleton from "@/components/Common/LoadingSkeleton";
import EmptyState from "@/components/Common/EmptyState";
import StatusBadge from "@/components/Common/StatusBadge";
import {
  Order,
  ORDER_STATUS_LABEL,
  OrderStatus,
  PAYMENT_METHOD_LABEL,
  PAYMENT_STATUS_LABEL,
  type PaymentStatus,
} from "@/types/order";
import {
  ArrowRightIcon,
  ClipboardDocumentListIcon,
  FunnelIcon,
  PhoneIcon,
  MapPinIcon,
  ChevronDownIcon,
  TruckIcon,
  ClockIcon,
} from "@heroicons/react/24/outline";
import toast from "react-hot-toast";

interface ShipmentDraft {
  carrierName: string;
  shipmentCode: string;
  note: string;
}

const statusOptions: { label: string; value: OrderStatus | "ALL" }[] = [
  { label: "همه سفارشات", value: "ALL" },
  { label: "در انتظار بررسی", value: "PENDING" },
  { label: "تأیید شده", value: "CONFIRMED" },
  { label: "در حال پردازش", value: "PROCESSING" },
  { label: "ارسال شده", value: "SHIPPED" },
  { label: "تحویل داده شده", value: "DELIVERED" },
  { label: "لغو شده", value: "CANCELLED" },
];

export default function AdminOrdersPage() {
  const { isAdmin, loading: authLoading } = useAuth();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedStatus, setSelectedStatus] = useState<OrderStatus | "ALL">(
    "ALL",
  );
  const [updatingId, setUpdatingId] = useState<number | null>(null);
  const [drafts, setDrafts] = useState<Record<number, ShipmentDraft>>({});

  const syncDrafts = useCallback((list: Order[]) => {
    setDrafts((prev) => {
      const next: Record<number, ShipmentDraft> = {};
      for (const ord of list) {
        next[ord.id] = {
          carrierName: ord.carrierName ?? prev[ord.id]?.carrierName ?? "",
          shipmentCode: ord.shipmentCode ?? prev[ord.id]?.shipmentCode ?? "",
          note: prev[ord.id]?.note ?? "",
        };
      }
      return next;
    });
  }, []);

  const fetchOrders = useCallback(async () => {
    try {
      setLoading(true);
      const url =
        selectedStatus === "ALL"
          ? "/api/admin/orders"
          : `/api/admin/orders?status=${selectedStatus}`;
      const res = await fetch(url, { credentials: "include" });
      const data = await res.json();
      const list: Order[] = Array.isArray(data?.orders)
        ? data.orders
        : Array.isArray(data?.data?.orders)
          ? data.data.orders
          : [];
      setOrders(list);
      syncDrafts(list);
    } catch (err) {
      console.error("Error fetching admin orders:", err);
      toast.error("خطا در بارگذاری سفارشات");
    } finally {
      setLoading(false);
    }
  }, [selectedStatus, syncDrafts]);

  useEffect(() => {
    if (isAdmin) {
      fetchOrders();
    }
  }, [isAdmin, fetchOrders]);

  const updateDraft = (orderId: number, patch: Partial<ShipmentDraft>) => {
    setDrafts((prev) => ({
      ...prev,
      [orderId]: {
        carrierName: prev[orderId]?.carrierName ?? "",
        shipmentCode: prev[orderId]?.shipmentCode ?? "",
        note: prev[orderId]?.note ?? "",
        ...patch,
      },
    }));
  };

  const applyOrderPatch = async (
    orderId: number,
    payload: {
      status?: OrderStatus;
      paymentStatus?: PaymentStatus;
      carrierName?: string;
      shipmentCode?: string;
      note?: string;
    },
    successMessage: string,
  ) => {
    try {
      setUpdatingId(orderId);
      const res = await fetch("/api/admin/orders", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ orderId, ...payload }),
      });
      const data = await res.json();
      const updated: Order | undefined = data?.order ?? data?.data?.order;
      if (res.ok && data?.success && updated) {
        toast.success(successMessage);
        setOrders((prev) =>
          prev.map((ord) => (ord.id === orderId ? updated : ord)),
        );
        updateDraft(orderId, {
          carrierName: updated.carrierName ?? "",
          shipmentCode: updated.shipmentCode ?? "",
          note: "",
        });
      } else {
        toast.error(data?.error || "خطا در به‌روزرسانی سفارش");
      }
    } catch (err) {
      console.error("Order update error:", err);
      toast.error("خطا در برقراری ارتباط");
    } finally {
      setUpdatingId(null);
    }
  };

  const handleStatusChange = async (order: Order, newStatus: OrderStatus) => {
    const draft = drafts[order.id] ?? {
      carrierName: order.carrierName ?? "",
      shipmentCode: order.shipmentCode ?? "",
      note: "",
    };
    const carrierName = draft.carrierName.trim();
    const shipmentCode = draft.shipmentCode.trim();

    if (newStatus === "SHIPPED" && (!carrierName || !shipmentCode)) {
      toast.error("برای وضعیت ارسال‌شده، نام حمل‌کننده و کد مرسوله الزامی است");
      return;
    }

    await applyOrderPatch(
      order.id,
      {
        status: newStatus,
        ...(carrierName ? { carrierName } : {}),
        ...(shipmentCode ? { shipmentCode } : {}),
        ...(draft.note.trim() ? { note: draft.note.trim() } : {}),
      },
      "وضعیت سفارش به‌روزرسانی شد",
    );
  };

  const handleSaveShipment = async (order: Order, markShipped: boolean) => {
    const draft = drafts[order.id] ?? {
      carrierName: order.carrierName ?? "",
      shipmentCode: order.shipmentCode ?? "",
      note: "",
    };
    const carrierName = draft.carrierName.trim();
    const shipmentCode = draft.shipmentCode.trim();

    if (!carrierName || !shipmentCode) {
      toast.error("نام حمل‌کننده و کد مرسوله را وارد کنید");
      return;
    }

    await applyOrderPatch(
      order.id,
      {
        carrierName,
        shipmentCode,
        ...(markShipped ? { status: "SHIPPED" as OrderStatus } : {}),
        ...(draft.note.trim() ? { note: draft.note.trim() } : {}),
      },
      markShipped
        ? "مرسوله ثبت شد و سفارش به وضعیت ارسال‌شده رفت"
        : "اطلاعات حمل ذخیره شد",
    );
  };

  if (authLoading) {
    return (
      <div className="container mx-auto px-4 py-12">
        <LoadingSkeleton type="card" count={4} />
      </div>
    );
  }

  if (!isAdmin) {
    return <AccessDenied />;
  }

  return (
    <div dir="rtl" className="min-h-screen bg-gray-50/50 py-8 dark:bg-gray-900/50">
      <div className="container mx-auto max-w-6xl px-3 sm:px-4">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3">
            <Link
              href="/admin"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-gray-700 shadow-sm transition hover:bg-gray-100 dark:bg-gray-800 dark:text-gray-200 dark:hover:bg-gray-700"
              title="بازگشت به داشبورد"
              aria-label="بازگشت به داشبورد"
            >
              <ArrowRightIcon className="h-5 w-5" />
            </Link>
            <div className="min-w-0">
              <h1 className="flex items-center gap-2 text-xl font-bold text-gray-900 sm:text-2xl dark:text-white">
                <ClipboardDocumentListIcon className="h-7 w-7 shrink-0 text-lime-500" />
                مدیریت سفارشات و ارسال
              </h1>
              <p className="mt-0.5 text-sm text-gray-500 dark:text-gray-400">
                ثبت حمل‌کننده، کد مرسوله و کنترل وضعیت سفارش‌های مشتریان
              </p>
            </div>
          </div>
        </div>

        <div className="mb-6 flex flex-wrap items-center gap-2 pb-2">
          <div className="ml-2 flex items-center gap-1.5 text-xs text-gray-500">
            <FunnelIcon className="h-4 w-4" />
            <span>فیلتر:</span>
          </div>
          {statusOptions.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => setSelectedStatus(opt.value)}
              className={`rounded-xl px-3.5 py-2 text-xs font-medium transition-all ${
                selectedStatus === opt.value
                  ? "bg-lime-300 font-bold text-black shadow-sm"
                  : "border border-gray-200/60 bg-white text-gray-600 hover:bg-gray-100 dark:border-gray-700/60 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-gray-700"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="space-y-4">
            <LoadingSkeleton type="card" count={4} />
          </div>
        ) : orders.length === 0 ? (
          <EmptyState
            title="سفارشی یافت نشد"
            description="در این دسته‌بندی فعلاً سفارشی ثبت نشده است."
            icon={<ClipboardDocumentListIcon className="h-8 w-8" />}
          />
        ) : (
          <div className="space-y-4">
            {orders.map((order) => {
              const draft = drafts[order.id] ?? {
                carrierName: order.carrierName ?? "",
                shipmentCode: order.shipmentCode ?? "",
                note: "",
              };

              return (
                <div
                  key={order.id}
                  className="min-w-0 overflow-hidden rounded-2xl border border-gray-200/80 bg-white p-4 shadow-sm transition-all sm:p-5 dark:border-gray-800 dark:bg-gray-800"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 pb-4 dark:border-gray-700">
                    <div className="flex min-w-0 flex-wrap items-center gap-2">
                      <span className="font-mono text-sm font-bold text-gray-900 dark:text-lime-300">
                        شناسه داخلی: #{order.id}
                      </span>
                      {order.trackingCode && (
                        <span className="rounded-lg bg-gray-100 px-2.5 py-1 font-mono text-xs text-gray-600 dark:bg-gray-700/60 dark:text-gray-300">
                          کد سفارش: {order.trackingCode}
                        </span>
                      )}
                      {order.shipmentCode && (
                        <span className="rounded-lg bg-lime-100 px-2.5 py-1 font-mono text-xs font-semibold text-lime-900 dark:bg-lime-900/30 dark:text-lime-300">
                          کد مرسوله: {order.shipmentCode}
                        </span>
                      )}
                      <span className="text-xs text-gray-400">
                        {new Date(order.createdAt).toLocaleDateString("fa-IR")}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-lg bg-gray-100 px-2.5 py-1 text-xs font-medium text-gray-700 dark:bg-gray-700/70 dark:text-gray-200">
                        {PAYMENT_METHOD_LABEL[order.paymentMethod] ??
                          order.paymentMethod}
                        {" · "}
                        {PAYMENT_STATUS_LABEL[order.paymentStatus] ??
                          order.paymentStatus}
                      </span>
                      {order.paymentMethod === "CASH" &&
                        order.paymentStatus === "PENDING" && (
                          <button
                            type="button"
                            disabled={updatingId === order.id}
                            onClick={() =>
                              applyOrderPatch(
                                order.id,
                                {
                                  paymentStatus: "PAID",
                                  status:
                                    order.status === "PENDING"
                                      ? "PROCESSING"
                                      : order.status,
                                  note: "تأیید دریافت وجه نقدی",
                                },
                                "پرداخت نقدی تأیید شد",
                              )
                            }
                            className="rounded-xl bg-emerald-600 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                          >
                            تأیید پرداخت نقدی
                          </button>
                        )}
                      <StatusBadge status={order.status} />

                      <div className="relative">
                        <select
                          aria-label={`وضعیت سفارش ${order.id}`}
                          value={order.status}
                          disabled={updatingId === order.id}
                          onChange={(e) =>
                            handleStatusChange(
                              order,
                              e.target.value as OrderStatus,
                            )
                          }
                          className="appearance-none rounded-xl border border-gray-200 bg-gray-50 py-1.5 pr-3 pl-8 text-xs font-medium text-gray-700 transition focus:border-lime-400 focus:outline-none disabled:opacity-50 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300"
                        >
                          {statusOptions
                            .filter((o) => o.value !== "ALL")
                            .map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {opt.label}
                              </option>
                            ))}
                        </select>
                        <ChevronDownIcon className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-gray-400" />
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-4 py-3 text-sm md:grid-cols-2">
                    <div className="min-w-0 space-y-1.5">
                      <div className="font-semibold text-gray-900 dark:text-white">
                        گیرنده: {order.customerName}
                      </div>
                      <div className="flex items-center gap-1.5 text-xs text-gray-500 dark:text-gray-400">
                        <PhoneIcon className="h-3.5 w-3.5 shrink-0" />
                        <span dir="ltr">{order.customerPhone}</span>
                      </div>
                      {order.address && (
                        <div className="flex items-start gap-1.5 text-xs break-words text-gray-500 dark:text-gray-400">
                          <MapPinIcon className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                          <span className="min-w-0 break-words">
                            {order.address}
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="min-w-0 space-y-2 rounded-xl bg-gray-50/70 p-3 dark:bg-gray-900/40">
                      <div className="text-xs font-semibold text-gray-500 dark:text-gray-400">
                        اقلام سفارش ({order.items.length.toLocaleString("fa-IR")}):
                      </div>
                      <div className="space-y-1.5">
                        {order.items.map((item) => (
                          <div
                            key={item.id}
                            className="flex flex-wrap items-center justify-between gap-2 text-xs text-gray-700 dark:text-gray-300"
                          >
                            <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                              <span className="font-medium">
                                • {item.product.name}
                              </span>
                              {item.color && (
                                <span className="text-gray-400">
                                  ({item.color})
                                </span>
                              )}
                              {item.size && (
                                <span className="break-words text-gray-400">
                                  {item.size}
                                </span>
                              )}
                              <span className="font-semibold text-lime-700 dark:text-lime-300">
                                ×{item.quantity.toLocaleString("fa-IR")} کارتن
                              </span>
                            </div>
                            <span className="font-mono">
                              {(item.price * item.quantity).toLocaleString(
                                "fa-IR",
                              )}{" "}
                              تومان
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Shipment & Carrier Form */}
                  <div className="mt-2 rounded-xl border border-gray-200/70 bg-gray-50/80 p-3.5 dark:border-gray-700 dark:bg-gray-900/50">
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-gray-800 dark:text-gray-100">
                        <TruckIcon className="h-4 w-4 text-lime-500" />
                        <span>اطلاعات ارسال و مرسوله</span>
                      </div>
                      {order.shippedAt && (
                        <span className="text-[11px] text-gray-500 dark:text-gray-400">
                          زمان ارسال:{" "}
                          {new Date(order.shippedAt).toLocaleString("fa-IR")}
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                      <div className="min-w-0">
                        <label
                          htmlFor={`carrier-${order.id}`}
                          className="mb-1 block text-[11px] font-medium text-gray-600 dark:text-gray-400"
                        >
                          نام حمل‌کننده
                        </label>
                        <input
                          id={`carrier-${order.id}`}
                          type="text"
                          value={draft.carrierName}
                          onChange={(e) =>
                            updateDraft(order.id, {
                              carrierName: e.target.value,
                            })
                          }
                          placeholder="مثلاً پست پیشتاز / تیپاکس"
                          disabled={updatingId === order.id}
                          className="box-border w-full min-w-0 rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs text-gray-900 outline-none focus:border-lime-400 dark:border-gray-700 dark:bg-gray-800 dark:text-white"
                        />
                      </div>

                      <div className="min-w-0">
                        <label
                          htmlFor={`shipment-${order.id}`}
                          className="mb-1 block text-[11px] font-medium text-gray-600 dark:text-gray-400"
                        >
                          کد مرسوله
                        </label>
                        <input
                          id={`shipment-${order.id}`}
                          type="text"
                          dir="ltr"
                          value={draft.shipmentCode}
                          onChange={(e) =>
                            updateDraft(order.id, {
                              shipmentCode: e.target.value,
                            })
                          }
                          placeholder="مثلاً 1234567890"
                          disabled={updatingId === order.id}
                          className="box-border w-full min-w-0 rounded-xl border border-gray-200 bg-white px-3 py-2 text-right font-mono text-xs text-gray-900 outline-none focus:border-lime-400 dark:border-gray-700 dark:bg-gray-800 dark:text-white"
                        />
                      </div>

                      <div className="min-w-0">
                        <label
                          htmlFor={`note-${order.id}`}
                          className="mb-1 block text-[11px] font-medium text-gray-600 dark:text-gray-400"
                        >
                          یادداشت تاریخچه (اختیاری)
                        </label>
                        <input
                          id={`note-${order.id}`}
                          type="text"
                          value={draft.note}
                          onChange={(e) =>
                            updateDraft(order.id, { note: e.target.value })
                          }
                          placeholder="توضیح تحویل به باربری"
                          disabled={updatingId === order.id}
                          className="box-border w-full min-w-0 rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs text-gray-900 outline-none focus:border-lime-400 dark:border-gray-700 dark:bg-gray-800 dark:text-white"
                        />
                      </div>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={updatingId === order.id}
                        onClick={() => handleSaveShipment(order, true)}
                        className="rounded-xl bg-lime-300 px-3.5 py-2 text-xs font-bold text-black transition hover:brightness-95 disabled:opacity-50"
                      >
                        ثبت ارسال و وضعیت ارسال‌شده
                      </button>
                      <button
                        type="button"
                        disabled={updatingId === order.id}
                        onClick={() => handleSaveShipment(order, false)}
                        className="rounded-xl border border-gray-300 bg-white px-3.5 py-2 text-xs font-semibold text-gray-700 transition hover:bg-gray-100 disabled:opacity-50 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-200 dark:hover:bg-gray-700"
                      >
                        ذخیره اطلاعات حمل
                      </button>
                    </div>
                  </div>

                  {/* Status History */}
                  {order.statusHistory && order.statusHistory.length > 0 && (
                    <div className="mt-3 rounded-xl border border-gray-100 bg-gray-50/50 p-3 dark:border-gray-700/70 dark:bg-gray-900/30">
                      <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-gray-600 dark:text-gray-300">
                        <ClockIcon className="h-3.5 w-3.5" />
                        <span>تاریخچهٔ وضعیت</span>
                      </div>
                      <ul className="space-y-1.5 text-xs text-gray-600 dark:text-gray-400">
                        {order.statusHistory.map((entry) => (
                          <li
                            key={entry.id}
                            className="flex flex-wrap items-center justify-between gap-2"
                          >
                            <span className="min-w-0 break-words">
                              <strong className="text-gray-800 dark:text-gray-200">
                                {ORDER_STATUS_LABEL[entry.status] ??
                                  entry.status}
                              </strong>
                              {entry.actor ? ` · ${entry.actor}` : ""}
                              {entry.note ? ` — ${entry.note}` : ""}
                            </span>
                            <span className="shrink-0 text-[11px] text-gray-400">
                              {new Date(entry.createdAt).toLocaleString(
                                "fa-IR",
                              )}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-gray-100 pt-3 text-sm dark:border-gray-700">
                    {order.notes ? (
                      <span className="text-xs text-amber-600 dark:text-amber-400">
                        یادداشت: {order.notes}
                      </span>
                    ) : (
                      <span />
                    )}
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-gray-500 dark:text-gray-400">
                        مبلغ کل:
                      </span>
                      <span className="text-base font-bold text-gray-900 dark:text-lime-300">
                        {order.total.toLocaleString("fa-IR")} تومان
                      {!!order.loyaltyDiscount && <small className="block">تخفیف وفاداری: {order.loyaltyDiscount.toLocaleString("fa-IR")} تومان</small>}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
