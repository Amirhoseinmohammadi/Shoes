"use client";

import { useEffect, useState, useCallback, useMemo, useRef } from "react";
import Link from "next/link";
import { useAuth } from "@/contexts/AuthContext";
import AccessDenied from "@/components/Common/AccessDenied";
import LoadingSkeleton from "@/components/Common/LoadingSkeleton";
import EmptyState from "@/components/Common/EmptyState";
import StatusBadge from "@/components/Common/StatusBadge";
import {
  ArtmanButton,
  ArtmanCard,
  ArtmanInput,
  ArtmanSelect,
  CARRIER_OPTIONS,
  SizeMixTable,
  formatFaNumber,
  formatToman,
} from "@/components/artman/ui";
import {
  Order,
  OrderItem,
  ORDER_STATUS_LABEL,
  OrderStatus,
  PAYMENT_METHOD_LABEL,
  PAYMENT_STATUS_LABEL,
  type PaymentStatus,
} from "@/types/order";
import {
  ArrowRightIcon,
  ArrowPathIcon,
  ClipboardDocumentListIcon,
  FunnelIcon,
  PhoneIcon,
  MapPinIcon,
  TruckIcon,
  ClockIcon,
  MagnifyingGlassIcon,
  XMarkIcon,
  CheckCircleIcon,
  PaperAirplaneIcon,
} from "@heroicons/react/24/outline";
import toast from "react-hot-toast";

interface ShipmentDraft {
  carrierName: string;
  shipmentCode: string;
  note: string;
}

interface OrderCounts {
  ALL: number;
  PENDING: number;
  CONFIRMED: number;
  PROCESSING: number;
  SHIPPED: number;
  DELIVERED: number;
  CANCELLED: number;
}

const EMPTY_COUNTS: OrderCounts = {
  ALL: 0,
  PENDING: 0,
  CONFIRMED: 0,
  PROCESSING: 0,
  SHIPPED: 0,
  DELIVERED: 0,
  CANCELLED: 0,
};

const statusOptions: { label: string; value: OrderStatus | "ALL" }[] = [
  { label: "همه سفارش‌ها", value: "ALL" },
  { label: "در انتظار بررسی", value: "PENDING" },
  { label: "تأییدشده", value: "CONFIRMED" },
  { label: "در حال آماده‌سازی", value: "PROCESSING" },
  { label: "ارسال‌شده", value: "SHIPPED" },
  { label: "تحویل‌شده", value: "DELIVERED" },
  { label: "لغوشده", value: "CANCELLED" },
];

const CARRIER_PRESETS = CARRIER_OPTIONS.slice(0, 3);

function normalizeDigits(value: string): string {
  return value
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 1776))
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 1632))
    .toLowerCase()
    .trim();
}

function computeCounts(list: Order[]): OrderCounts {
  const counts: OrderCounts = { ...EMPTY_COUNTS, ALL: list.length };
  for (const ord of list) {
    if (ord.status in counts) {
      counts[ord.status] += 1;
    }
  }
  return counts;
}

function getOrderCartonTotal(order: Order): number {
  return order.items.reduce((sum, item) => sum + item.quantity, 0);
}

function needsDispatchAction(status: OrderStatus): boolean {
  return (
    status === "PENDING" || status === "CONFIRMED" || status === "PROCESSING"
  );
}

function getItemPairSizes(item: OrderItem): number[] | null {
  const maybeSizes = (item as OrderItem & { pairSizes?: unknown }).pairSizes;
  if (
    Array.isArray(maybeSizes) &&
    maybeSizes.length > 0 &&
    maybeSizes.every((s) => typeof s === "number")
  ) {
    return maybeSizes as number[];
  }
  return null;
}

function useIsDesktop(): boolean {
  const [isDesktop, setIsDesktop] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const update = () => setIsDesktop(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  return isDesktop;
}

interface OrderDetailPanelProps {
  order: Order;
  draft: ShipmentDraft;
  updating: boolean;
  validationError?: string;
  onUpdateDraft: (orderId: number, patch: Partial<ShipmentDraft>) => void;
  onStatusChange: (order: Order, newStatus: OrderStatus) => void;
  onSaveShipment: (order: Order, markShipped: boolean) => void;
  onConfirmCashPayment: (order: Order) => void;
  onClose?: () => void;
}

function OrderDetailPanel({
  order,
  draft,
  updating,
  validationError,
  onUpdateDraft,
  onStatusChange,
  onSaveShipment,
  onConfirmCashPayment,
  onClose,
}: OrderDetailPanelProps) {
  const totalCartons = getOrderCartonTotal(order);

  return (
    <div className="min-w-0 space-y-4">
      {/* Detail Header & Quick Controls */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--artman-sand)] pb-4">
        <div className="min-w-0 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="artman-tabular text-base font-bold text-[var(--artman-ink)]">
              سفارش #{formatFaNumber(order.id)}
            </h3>
            <StatusBadge status={order.status} size="sm" />
            {order.trackingCode && (
              <span className="artman-ltr artman-tabular rounded-full border border-[var(--artman-sand-strong)] bg-[var(--artman-sand-soft)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--artman-ink)]">
                کد: {order.trackingCode}
              </span>
            )}
            {order.shipmentCode && (
              <span className="artman-ltr artman-tabular rounded-full border border-[var(--artman-forest-border)] bg-[var(--artman-forest-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--artman-forest)]">
                مرسوله: {order.shipmentCode}
              </span>
            )}
          </div>
          <div className="artman-tabular flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--artman-ink-muted)]">
            <span>
              ثبت:{" "}
              {new Date(order.createdAt).toLocaleDateString("fa-IR")}
            </span>
            <span>
              شرایط فروش:{" "}
              <strong className="font-semibold text-[var(--artman-ink)]">
                {PAYMENT_METHOD_LABEL[order.paymentMethod] ??
                  order.paymentMethod}
              </strong>
              {" · "}
              {PAYMENT_STATUS_LABEL[order.paymentStatus] ?? order.paymentStatus}
            </span>
            {order.checkSubmission && (
              <Link
                href="/admin/checks"
                className="font-semibold text-[var(--artman-forest)] underline underline-offset-4"
              >
                مشاهده چک #{formatFaNumber(order.checkSubmission.id)}
              </Link>
            )}
          </div>
          {(order.paymentTermLabel ||
            order.paymentTermSnapshot ||
            order.notification) && (
            <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px]">
              {(order.paymentTermLabel || order.paymentTermSnapshot) && (
                <span className="inline-flex max-w-full flex-wrap items-center gap-1 rounded-full border border-[var(--artman-gold-border)] bg-[var(--artman-gold-soft)] px-2.5 py-0.5 text-[var(--artman-charcoal)]">
                  <strong className="font-semibold">
                    شرایط فروش ثبت‌شده:
                  </strong>
                  <span>{order.paymentTermLabel || "ثبت‌شده"}</span>
                  {order.paymentTermSnapshot && (
                    <span className="text-[var(--artman-ink-muted)]">
                      — {order.paymentTermSnapshot}
                    </span>
                  )}
                </span>
              )}
              {order.notification && (
                <Link
                  href="/admin/notifications/telegram"
                  className="inline-flex items-center gap-1 rounded-full border border-[var(--artman-sand-strong)] bg-[var(--artman-white)] px-2.5 py-0.5 font-semibold text-[var(--artman-charcoal)] hover:border-[var(--artman-gold)] hover:bg-[var(--artman-gold-soft)]"
                >
                  <PaperAirplaneIcon
                    className="h-3.5 w-3.5 text-[var(--artman-gold-ink)]"
                    aria-hidden="true"
                  />
                  <span>
                    تلگرام:{" "}
                    {order.notification.status === "SENT"
                      ? "ارسال‌شده و تأییدشده"
                      : order.notification.status === "DEFERRED"
                        ? "معوق"
                        : order.notification.status === "FAILED"
                          ? "ناموفق"
                          : order.notification.status === "UNKNOWN"
                            ? "نامعلوم"
                            : order.notification.status === "SENDING"
                              ? "در حال ارسال"
                              : "در صف"}
                  </span>
                </Link>
              )}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-end gap-2.5">
          {order.paymentMethod === "CASH" &&
            order.paymentStatus === "PENDING" &&
            order.status !== "CANCELLED" && (
              <ArtmanButton
                variant="primary"
                disabled={updating}
                onClick={() => onConfirmCashPayment(order)}
                className="text-xs sm:text-sm"
              >
                <CheckCircleIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>تأیید تسویهٔ نقدی</span>
              </ArtmanButton>
            )}

          <div className="w-44 min-w-0">
            <ArtmanSelect
              aria-label={`وضعیت سفارش ${order.id}`}
              value={order.status}
              disabled={updating}
              onChange={(e) =>
                onStatusChange(order, e.target.value as OrderStatus)
              }
            >
              {statusOptions
                .filter((o) => o.value !== "ALL")
                .map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
            </ArtmanSelect>
          </div>

          {onClose && (
            <ArtmanButton
              variant="ghost"
              size="icon"
              onClick={onClose}
              aria-label="بستن جزئیات سفارش"
              title="بستن"
            >
              <XMarkIcon className="h-5 w-5" aria-hidden="true" />
            </ArtmanButton>
          )}
        </div>
      </div>

      {/* Customer Info + Order Items */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="min-w-0 space-y-2.5 rounded-[14px] border border-[var(--artman-sand)] bg-[var(--artman-sand-soft)]/60 p-3.5 text-sm">
          <div className="text-xs font-semibold text-[var(--artman-ink-muted)]">
            تحویل‌گیرنده
          </div>
          <div className="font-bold text-[var(--artman-ink)]">
            {order.customerName}
          </div>
          <div className="flex items-center gap-2 text-xs text-[var(--artman-ink)]">
            <PhoneIcon
              className="h-4 w-4 shrink-0 text-[var(--artman-forest)]"
              aria-hidden="true"
            />
            <span dir="ltr" className="artman-ltr artman-tabular font-medium">
              {order.customerPhone}
            </span>
          </div>
          {order.address && (
            <div className="flex items-start gap-2 text-xs leading-6 text-[var(--artman-ink-muted)]">
              <MapPinIcon
                className="mt-0.5 h-4 w-4 shrink-0 text-[var(--artman-forest)]"
                aria-hidden="true"
              />
              <span className="min-w-0 break-words">{order.address}</span>
            </div>
          )}
          {order.notes && (
            <div className="rounded-[10px] border border-[var(--artman-status-pending-border)] bg-[var(--artman-status-pending-bg)] px-3 py-2 text-xs leading-5 text-[var(--artman-status-pending-fg)]">
              یادداشت مشتری: {order.notes}
            </div>
          )}
        </div>

        <div className="min-w-0 space-y-2.5 rounded-[14px] border border-[var(--artman-sand)] bg-[var(--artman-sand-soft)]/60 p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-[var(--artman-ink-muted)]">
              اقلام سفارش ({formatFaNumber(order.items.length)} ردیف)
            </span>
            <span className="artman-tabular font-semibold text-[var(--artman-forest)]">
              جمع: {formatFaNumber(totalCartons)} کارتن
            </span>
          </div>

          <div className="space-y-2.5">
            {order.items.map((item) => {
              const pairSizes = getItemPairSizes(item);
              return (
                <div
                  key={item.id}
                  className="min-w-0 space-y-2 rounded-[12px] border border-[var(--artman-sand)] bg-[var(--artman-ivory-elevated)] p-2.5 text-xs"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="break-words font-semibold text-[var(--artman-ink)]">
                        {item.product.name}
                      </div>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[var(--artman-ink-muted)]">
                        {item.color && <span>رنگ: {item.color}</span>}
                        {item.size && (
                          <span className="break-words">سایز: {item.size}</span>
                        )}
                        <span className="artman-tabular font-semibold text-[var(--artman-forest)]">
                          ×{formatFaNumber(item.quantity)} کارتن
                        </span>
                      </div>
                    </div>
                    <div className="artman-tabular shrink-0 font-bold text-[var(--artman-ink)]">
                      {formatToman(item.price * item.quantity)}
                    </div>
                  </div>

                  {pairSizes && (
                    <SizeMixTable
                      pairSizes={pairSizes}
                      capacity={pairSizes.length}
                      compact
                    />
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Dispatch & Carrier Form */}
      <div className="rounded-[16px] border border-[var(--artman-forest-border)] bg-[var(--artman-forest-soft)]/50 p-3.5 sm:p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-bold text-[var(--artman-ink)] sm:text-sm">
            <TruckIcon
              className="h-4 w-4 shrink-0 text-[var(--artman-forest)]"
              aria-hidden="true"
            />
            <span>ثبت اطلاعات حمل و ارسال</span>
          </div>
          {order.shippedAt && (
            <span className="artman-tabular text-[11px] text-[var(--artman-ink-muted)]">
              زمان ارسال: {new Date(order.shippedAt).toLocaleString("fa-IR")}
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="min-w-0">
            <ArtmanInput
              id={`carrier-${order.id}`}
              label="باربری / روش ارسال"
              type="text"
              list="artman-carriers"
              value={draft.carrierName}
              onChange={(e) =>
                onUpdateDraft(order.id, { carrierName: e.target.value })
              }
              placeholder="مثلاً پست پیشتاز / تیپاکس"
              disabled={updating}
              aria-invalid={
                validationError && !draft.carrierName.trim() ? true : undefined
              }
            />
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              {CARRIER_PRESETS.map((preset) => {
                const active = draft.carrierName.trim() === preset;
                return (
                  <button
                    key={preset}
                    type="button"
                    disabled={updating}
                    onClick={() =>
                      onUpdateDraft(order.id, { carrierName: preset })
                    }
                    className={`min-h-[30px] cursor-pointer rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition-colors disabled:opacity-50 ${
                      active
                        ? "border-[var(--artman-forest)] bg-[var(--artman-forest)] text-[var(--artman-primary-ink)]"
                        : "border-[var(--artman-sand-strong)] bg-[var(--artman-ivory-elevated)] text-[var(--artman-ink-muted)] hover:border-[var(--artman-forest)] hover:text-[var(--artman-ink)]"
                    }`}
                  >
                    {preset}
                  </button>
                );
              })}
            </div>
          </div>

          <ArtmanInput
            id={`shipment-${order.id}`}
            label="کد مرسوله"
            type="text"
            ltr
            dir="ltr"
            value={draft.shipmentCode}
            onChange={(e) =>
              onUpdateDraft(order.id, { shipmentCode: e.target.value })
            }
            placeholder="1234567890"
            disabled={updating}
            aria-invalid={
              validationError && !draft.shipmentCode.trim() ? true : undefined
            }
          />

          <ArtmanInput
            id={`note-${order.id}`}
            label="یادداشت تاریخچه (اختیاری)"
            type="text"
            value={draft.note}
            onChange={(e) => onUpdateDraft(order.id, { note: e.target.value })}
            placeholder="توضیح تحویل به باربری"
            disabled={updating}
          />
        </div>

        {validationError && (
          <p
            role="alert"
            className="mt-3 rounded-[10px] border border-[var(--artman-status-danger-border)] bg-[var(--artman-status-danger-bg)] px-3 py-2 text-xs font-medium text-[var(--artman-status-danger-fg)]"
          >
            {validationError}
          </p>
        )}

        <div className="mt-3.5 flex flex-wrap items-center gap-2.5">
          <ArtmanButton
            variant="primary"
            disabled={updating}
            onClick={() => onSaveShipment(order, true)}
            className="text-xs sm:text-sm"
          >
            {updating ? "در حال ثبت..." : "ثبت ارسال و وضعیت ارسال‌شده"}
          </ArtmanButton>
          <ArtmanButton
            variant="outline"
            disabled={updating}
            onClick={() => onSaveShipment(order, false)}
            className="text-xs sm:text-sm"
          >
            ذخیره اطلاعات حمل
          </ArtmanButton>
        </div>
      </div>

      {/* Status History */}
      {order.statusHistory && order.statusHistory.length > 0 && (
        <div className="rounded-[14px] border border-[var(--artman-sand)] bg-[var(--artman-sand-soft)]/50 p-3.5">
          <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-[var(--artman-ink)]">
            <ClockIcon
              className="h-4 w-4 text-[var(--artman-forest)]"
              aria-hidden="true"
            />
            <span>تاریخچهٔ وضعیت</span>
          </div>
          <ul className="space-y-1.5 text-xs text-[var(--artman-ink-muted)]">
            {order.statusHistory.map((entry) => (
              <li
                key={entry.id}
                className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[var(--artman-sand)]/70 pb-1.5 last:border-b-0 last:pb-0"
              >
                <span className="min-w-0 break-words">
                  <strong className="font-semibold text-[var(--artman-ink)]">
                    {ORDER_STATUS_LABEL[entry.status] ?? entry.status}
                  </strong>
                  {entry.actor ? ` · ${entry.actor}` : ""}
                  {entry.note ? ` — ${entry.note}` : ""}
                </span>
                <span className="artman-tabular shrink-0 text-[11px] text-[var(--artman-ink-muted)]">
                  {new Date(entry.createdAt).toLocaleString("fa-IR")}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Totals Footer */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--artman-sand)] pt-3">
        <div className="text-xs text-[var(--artman-ink-muted)]">
          <span>
            تعداد کل:{" "}
            <strong className="artman-tabular text-[var(--artman-ink)]">
              {formatFaNumber(totalCartons)} کارتن
            </strong>{" "}
            ({formatFaNumber(order.items.length)} ردیف)
          </span>
        </div>

        <div className="artman-tabular text-left">
          <div className="flex flex-wrap items-baseline justify-end gap-2">
            <span className="text-xs text-[var(--artman-ink-muted)]">
              مبلغ کل:
            </span>
            <span className="text-base font-bold text-[var(--artman-ink)] sm:text-lg">
              {formatToman(order.total)}
            </span>
          </div>
          {!!order.loyaltyDiscount && (
            <small className="mt-0.5 block text-xs font-medium text-[var(--artman-forest)]">
              تخفیف وفاداری: {formatToman(order.loyaltyDiscount)}
              {order.loyaltyCoupon?.code ? (
                <span className="artman-ltr mr-1 inline-block rounded bg-[var(--artman-forest-soft)] px-1.5 py-0.5 text-[11px]">
                  {order.loyaltyCoupon.code}
                </span>
              ) : null}
            </small>
          )}
        </div>
      </div>
    </div>
  );
}

export default function AdminOrdersPage() {
  const { isAdmin, loading: authLoading } = useAuth();
  const isDesktop = useIsDesktop();
  const [orders, setOrders] = useState<Order[]>([]);
  const [allCounts, setAllCounts] = useState<OrderCounts | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedStatus, setSelectedStatus] = useState<OrderStatus | "ALL">(
    "ALL",
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [updatingId, setUpdatingId] = useState<number | null>(null);
  const [drafts, setDrafts] = useState<Record<number, ShipmentDraft>>({});
  const [validationErrors, setValidationErrors] = useState<
    Record<number, string>
  >({});
  const [selectedOrderId, setSelectedOrderId] = useState<number | null>(null);
  const [expandedOrderId, setExpandedOrderId] = useState<number | null>(null);
  const detailSectionRef = useRef<HTMLDivElement | null>(null);
  const pendingFocusOrderIdRef = useRef<number | null>(null);
  const deepLinkOrderIdRef = useRef<number | null>(null);
  const appliedDeepLinkRef = useRef(false);

  // Read ?orderId=<id> via window.location.search to avoid Next.js Suspense build errors
  useEffect(() => {
    if (typeof window === "undefined") return;
    const raw = new URLSearchParams(window.location.search).get("orderId");
    const parsed = raw ? Number(raw) : NaN;
    if (Number.isInteger(parsed) && parsed > 0) {
      deepLinkOrderIdRef.current = parsed;
      setSelectedOrderId(parsed);
      setExpandedOrderId(parsed);
    }
  }, []);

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
      if (selectedStatus === "ALL") {
        setAllCounts(computeCounts(list));
      }
      const deepLinkId =
        !appliedDeepLinkRef.current && deepLinkOrderIdRef.current
          ? deepLinkOrderIdRef.current
          : null;
      if (deepLinkId && list.some((o) => o.id === deepLinkId)) {
        appliedDeepLinkRef.current = true;
        setSelectedOrderId(deepLinkId);
        setExpandedOrderId(deepLinkId);
        window.requestAnimationFrame(() => {
          detailSectionRef.current?.scrollIntoView({
            behavior: "smooth",
            block: "nearest",
          });
        });
      } else {
        setSelectedOrderId((prev) =>
          prev && list.some((o) => o.id === prev) ? prev : (list[0]?.id ?? null),
        );
        setExpandedOrderId((prev) =>
          prev && list.some((o) => o.id === prev) ? prev : null,
        );
      }
    } catch (err) {
      console.error("Error fetching admin orders:", err);
      toast.error("بارگذاری سفارش‌ها انجام نشد");
    } finally {
      setLoading(false);
    }
  }, [selectedStatus, syncDrafts]);

  useEffect(() => {
    if (isAdmin) {
      fetchOrders();
    }
  }, [isAdmin, fetchOrders]);

  useEffect(() => {
    if (pendingFocusOrderIdRef.current === null) return;
    const targetId = pendingFocusOrderIdRef.current;
    const raf = window.requestAnimationFrame(() => {
      const el = document.getElementById(`carrier-${targetId}`);
      if (el) {
        el.focus();
        el.scrollIntoView({ behavior: "smooth", block: "center" });
        pendingFocusOrderIdRef.current = null;
      }
    });
    return () => window.cancelAnimationFrame(raf);
  }, [selectedOrderId, expandedOrderId, isDesktop]);

  const filteredOrders = useMemo(() => {
    const q = normalizeDigits(searchQuery);
    if (!q) return orders;
    return orders.filter((order) => {
      const haystack = [
        `#${order.id}`,
        String(order.id),
        order.trackingCode ?? "",
        order.customerName ?? "",
        order.customerPhone ?? "",
        order.address ?? "",
        order.shipmentCode ?? "",
      ]
        .map(normalizeDigits)
        .join(" ");
      return haystack.includes(q);
    });
  }, [orders, searchQuery]);

  const activeSelectedOrder = useMemo(() => {
    if (filteredOrders.length === 0) return null;
    if (selectedOrderId) {
      const found = filteredOrders.find((o) => o.id === selectedOrderId);
      if (found) return found;
    }
    return filteredOrders[0];
  }, [filteredOrders, selectedOrderId]);

  const liveCounts = useMemo<OrderCounts>(() => {
    if (selectedStatus === "ALL") {
      return computeCounts(orders);
    }
    if (allCounts) {
      return allCounts;
    }
    return computeCounts(orders);
  }, [selectedStatus, orders, allCounts]);

  const needsActionCount =
    liveCounts.PENDING + liveCounts.CONFIRMED + liveCounts.PROCESSING;

  const updateDraft = useCallback(
    (orderId: number, patch: Partial<ShipmentDraft>) => {
      setDrafts((prev) => ({
        ...prev,
        [orderId]: {
          carrierName: prev[orderId]?.carrierName ?? "",
          shipmentCode: prev[orderId]?.shipmentCode ?? "",
          note: prev[orderId]?.note ?? "",
          ...patch,
        },
      }));
      setValidationErrors((prev) => {
        if (!prev[orderId]) return prev;
        const next = { ...prev };
        delete next[orderId];
        return next;
      });
    },
    [],
  );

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
    const previousOrder = orders.find((o) => o.id === orderId);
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
        if (
          previousOrder &&
          previousOrder.status !== updated.status &&
          allCounts
        ) {
          setAllCounts((prev) => {
            if (!prev) return prev;
            return {
              ...prev,
              [previousOrder.status]: Math.max(
                0,
                prev[previousOrder.status] - 1,
              ),
              [updated.status]: prev[updated.status] + 1,
            };
          });
        }
        setDrafts((prev) => ({
          ...prev,
          [orderId]: {
            carrierName: updated.carrierName ?? "",
            shipmentCode: updated.shipmentCode ?? "",
            note: "",
          },
        }));
        setValidationErrors((prev) => {
          if (!prev[orderId]) return prev;
          const next = { ...prev };
          delete next[orderId];
          return next;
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
      const msg = "برای وضعیت ارسال‌شده، باربری / روش ارسال و کد مرسوله الزامی است.";
      setValidationErrors((prev) => ({ ...prev, [order.id]: msg }));
      toast.error(msg);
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
      const msg = markShipped
        ? "برای ثبت ارسال، باربری / روش ارسال و کد مرسوله الزامی است."
        : "باربری / روش ارسال و کد مرسوله را وارد کنید.";
      setValidationErrors((prev) => ({ ...prev, [order.id]: msg }));
      toast.error(msg);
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

  const handleConfirmCashPayment = (order: Order) => {
    applyOrderPatch(
      order.id,
      {
        paymentStatus: "PAID",
        status: order.status === "PENDING" ? "PROCESSING" : order.status,
        note: "تأیید دریافت وجه نقدی",
      },
      "پرداخت نقدی تأیید شد",
    );
  };

  const handleClearFilters = () => {
    setSearchQuery("");
    setSelectedStatus("ALL");
  };

  const handleSelectDesktopOrder = (order: Order, focusDispatch: boolean) => {
    const alreadySelected = activeSelectedOrder?.id === order.id;
    setSelectedOrderId(order.id);
    if (focusDispatch) {
      if (alreadySelected) {
        const el = document.getElementById(`carrier-${order.id}`);
        if (el) {
          el.focus();
          el.scrollIntoView({ behavior: "smooth", block: "center" });
          return;
        }
      }
      pendingFocusOrderIdRef.current = order.id;
    } else {
      window.requestAnimationFrame(() => {
        detailSectionRef.current?.scrollIntoView({
          behavior: "smooth",
          block: "nearest",
        });
      });
    }
  };

  const handleToggleMobileOrder = (order: Order, focusDispatch: boolean) => {
    const isOpening = expandedOrderId !== order.id;
    setExpandedOrderId(isOpening ? order.id : null);
    if (isOpening && focusDispatch) {
      pendingFocusOrderIdRef.current = order.id;
    }
  };

  if (authLoading) {
    return (
      <div className="min-h-[60vh] bg-[var(--artman-ivory)] px-4 py-12">
        <div className="mx-auto max-w-[1360px]">
          <LoadingSkeleton type="card" count={4} />
        </div>
      </div>
    );
  }

  if (!isAdmin) {
    return <AccessDenied />;
  }

  const hasActiveFilters =
    searchQuery.trim().length > 0 || selectedStatus !== "ALL";

  return (
    <div
      dir="rtl"
      className="min-h-screen bg-[var(--artman-ivory)] py-6 text-[var(--artman-ink)] sm:py-8"
    >
      <datalist id="artman-carriers">
        {CARRIER_OPTIONS.map((carrier) => (
          <option key={carrier} value={carrier} />
        ))}
      </datalist>

      <div className="mx-auto w-full max-w-[1360px] px-3 sm:px-5 lg:px-6">
        {/* Page Header */}
        <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <Link
              href="/admin"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] border border-[var(--artman-sand-strong)] bg-[var(--artman-ivory-elevated)] text-[var(--artman-ink)] shadow-[var(--artman-shadow-soft)] transition-colors hover:bg-[var(--artman-sand-soft)]"
              title="بازگشت به داشبورد"
              aria-label="بازگشت به داشبورد"
            >
              <ArrowRightIcon className="h-5 w-5" aria-hidden="true" />
            </Link>
            <div className="min-w-0">
              <h1 className="flex items-center gap-2 text-lg font-bold text-[var(--artman-ink)] sm:text-2xl">
                <ClipboardDocumentListIcon
                  className="h-6 w-6 shrink-0 text-[var(--artman-forest)] sm:h-7 sm:w-7"
                  aria-hidden="true"
                />
                <span className="truncate">مدیریت سفارش‌ها و ارسال</span>
              </h1>
              <p className="mt-0.5 text-xs text-[var(--artman-ink-muted)] sm:text-sm">
                ثبت روش ارسال، کد مرسوله و به‌روزرسانی وضعیت سفارش‌ها
              </p>
            </div>
          </div>

          <ArtmanButton
            variant="outline"
            onClick={fetchOrders}
            disabled={loading}
            className="text-xs sm:text-sm"
          >
            <ArrowPathIcon
              className={`h-4 w-4 shrink-0 ${loading ? "animate-spin" : ""}`}
              aria-hidden="true"
            />
            <span>به‌روزرسانی</span>
          </ArtmanButton>
        </header>

        {/* Top KPI Strip */}
        <section
          aria-label="خلاصه وضعیت سفارش‌ها"
          className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4"
        >
          <ArtmanCard tone="ivory" className="min-w-0 p-3.5 sm:p-4">
            <div className="text-xs font-medium text-[var(--artman-ink-muted)]">
              {selectedStatus === "ALL" ? "همه سفارش‌ها" : "کل سفارش‌ها"}
            </div>
            <div className="artman-tabular mt-1.5 text-xl font-bold text-[var(--artman-ink)] sm:text-2xl">
              {loading && !allCounts ? "—" : formatFaNumber(liveCounts.ALL)}
            </div>
            <div className="mt-1 text-[11px] text-[var(--artman-ink-muted)]">
              {selectedStatus === "ALL"
                ? "مجموع ثبت‌شده"
                : `فیلتر فعال: ${formatFaNumber(orders.length)}`}
            </div>
          </ArtmanCard>

          <ArtmanCard tone="forest" className="min-w-0 p-3.5 sm:p-4">
            <div className="text-xs font-medium text-[var(--artman-forest)]">
              نیازمند آماده‌سازی / ارسال
            </div>
            <div className="artman-tabular mt-1.5 text-xl font-bold text-[var(--artman-ink)] sm:text-2xl">
              {loading && !allCounts ? "—" : formatFaNumber(needsActionCount)}
            </div>
            <div className="mt-1 text-[11px] text-[var(--artman-ink-muted)]">
              در انتظار، تأیید یا پردازش
            </div>
          </ArtmanCard>

          <ArtmanCard tone="ivory" className="min-w-0 p-3.5 sm:p-4">
            <div className="text-xs font-medium text-[var(--artman-ink-muted)]">
              ارسال‌شده
            </div>
            <div className="artman-tabular mt-1.5 text-xl font-bold text-[var(--artman-ink)] sm:text-2xl">
              {loading && !allCounts ? "—" : formatFaNumber(liveCounts.SHIPPED)}
            </div>
            <div className="mt-1 text-[11px] text-[var(--artman-ink-muted)]">
              دارای کد مرسوله فعال
            </div>
          </ArtmanCard>

          <ArtmanCard tone="ivory" className="min-w-0 p-3.5 sm:p-4">
            <div className="text-xs font-medium text-[var(--artman-ink-muted)]">
              تحویل‌شده
            </div>
            <div className="artman-tabular mt-1.5 text-xl font-bold text-[var(--artman-ink)] sm:text-2xl">
              {loading && !allCounts
                ? "—"
                : formatFaNumber(liveCounts.DELIVERED)}
            </div>
            <div className="mt-1 text-[11px] text-[var(--artman-ink-muted)]">
              تکمیل‌شده و تحویل مشتری
            </div>
          </ArtmanCard>
        </section>

        {/* Mobile Filters (< lg) */}
        <div className="mb-5 space-y-3 lg:hidden">
          <div className="relative">
            <MagnifyingGlassIcon
              className="pointer-events-none absolute top-1/2 right-3.5 h-4 w-4 -translate-y-1/2 text-[var(--artman-ink-muted)]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="جستجو با شناسه، کد، نام، تلفن یا مرسوله..."
              aria-label="جستجوی سفارش"
              className="min-h-[44px] w-full min-w-0 rounded-[14px] border border-[var(--artman-sand-strong)] bg-[var(--artman-ivory-elevated)] py-2.5 pr-10 pl-3.5 text-sm text-[var(--artman-ink)] placeholder:text-[var(--artman-ink-muted)]/80"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {statusOptions.map((opt) => {
              const active = selectedStatus === opt.value;
              const count =
                opt.value === "ALL" ? liveCounts.ALL : liveCounts[opt.value];
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setSelectedStatus(opt.value)}
                  className={`inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                    active
                      ? "border-[var(--artman-forest)] bg-[var(--artman-forest)] text-[var(--artman-primary-ink)]"
                      : "border-[var(--artman-sand-strong)] bg-[var(--artman-ivory-elevated)] text-[var(--artman-ink)] hover:bg-[var(--artman-sand-soft)]"
                  }`}
                >
                  <span>{opt.label}</span>
                  <span
                    className={`artman-tabular rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                      active
                        ? "bg-black/15 text-[var(--artman-primary-ink)]"
                        : "bg-[var(--artman-sand-soft)] text-[var(--artman-ink-muted)]"
                    }`}
                  >
                    {formatFaNumber(count)}
                  </span>
                </button>
              );
            })}
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleClearFilters}
                className="inline-flex min-h-[40px] cursor-pointer items-center gap-1 rounded-full border border-[var(--artman-sand-strong)] bg-[var(--artman-sand-soft)] px-3 py-1.5 text-xs font-medium text-[var(--artman-ink)]"
              >
                <XMarkIcon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>پاک کردن فیلترها</span>
              </button>
            )}
          </div>
        </div>

        {/* Main Workspace Grid (RTL: 240px right rail on lg+, flexible content) */}
        <div className="artman-admin-workspace">
          {/* Desktop Right RTL Filter Rail */}
          <aside
            aria-label="فیلتر و جستجوی سفارش‌ها"
            className="hidden lg:sticky lg:top-20 lg:block"
          >
            <ArtmanCard tone="ivory" className="space-y-5 p-4">
              <div className="flex items-center justify-between gap-2 border-b border-[var(--artman-sand)] pb-3">
                <div className="flex items-center gap-2 text-sm font-bold text-[var(--artman-ink)]">
                  <FunnelIcon
                    className="h-4 w-4 text-[var(--artman-forest)]"
                    aria-hidden="true"
                  />
                  <span>فیلتر سفارش‌ها</span>
                </div>
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={handleClearFilters}
                    className="cursor-pointer text-[11px] font-semibold text-[var(--artman-forest)] hover:underline underline-offset-4"
                  >
                    پاک کردن
                  </button>
                )}
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="admin-orders-search"
                  className="text-xs font-medium text-[var(--artman-ink-muted)]"
                >
                  جستجو در سفارش‌ها
                </label>
                <div className="relative">
                  <MagnifyingGlassIcon
                    className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-[var(--artman-ink-muted)]"
                    aria-hidden="true"
                  />
                  <input
                    id="admin-orders-search"
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="#شناسه، نام، تلفن، کد..."
                    className="min-h-[42px] w-full min-w-0 rounded-[12px] border border-[var(--artman-sand-strong)] bg-[var(--artman-ivory)] py-2 pr-9 pl-3 text-xs text-[var(--artman-ink)] placeholder:text-[var(--artman-ink-muted)]/80"
                  />
                </div>
              </div>

              <nav aria-label="وضعیت سفارش‌ها" className="space-y-1">
                <div className="mb-2 text-xs font-medium text-[var(--artman-ink-muted)]">
                  وضعیت
                </div>
                {statusOptions.map((opt) => {
                  const active = selectedStatus === opt.value;
                  const count =
                    opt.value === "ALL"
                      ? liveCounts.ALL
                      : liveCounts[opt.value];
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setSelectedStatus(opt.value)}
                      aria-current={active ? "true" : undefined}
                      className={`flex min-h-[40px] w-full cursor-pointer items-center justify-between gap-2 rounded-[12px] px-3 py-2 text-right text-xs font-medium transition-colors ${
                        active
                          ? "bg-[var(--artman-forest)] font-semibold text-[var(--artman-primary-ink)]"
                          : "text-[var(--artman-ink)] hover:bg-[var(--artman-sand-soft)]"
                      }`}
                    >
                      <span className="truncate">{opt.label}</span>
                      <span
                        className={`artman-tabular shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                          active
                            ? "bg-black/15 text-[var(--artman-primary-ink)]"
                            : "bg-[var(--artman-sand-soft)] text-[var(--artman-ink-muted)]"
                        }`}
                      >
                        {formatFaNumber(count)}
                      </span>
                    </button>
                  );
                })}
              </nav>

              {hasActiveFilters && (
                <ArtmanButton
                  variant="outline"
                  fullWidth
                  onClick={handleClearFilters}
                  className="text-xs"
                >
                  <XMarkIcon className="h-4 w-4" aria-hidden="true" />
                  <span>پاک کردن فیلترها</span>
                </ArtmanButton>
              )}
            </ArtmanCard>
          </aside>

          {/* Main Content Area */}
          <div className="min-w-0 space-y-5">
            {loading ? (
              <LoadingSkeleton type="card" count={4} />
            ) : filteredOrders.length === 0 ? (
              <EmptyState
                title="سفارشی یافت نشد"
                description={
                  hasActiveFilters
                    ? "با فیلتر یا عبارت جستجوی فعلی سفارشی پیدا نشد."
                    : "در این دسته‌بندی فعلاً سفارشی ثبت نشده است."
                }
                icon={<ClipboardDocumentListIcon className="h-8 w-8" />}
                onAction={hasActiveFilters ? handleClearFilters : undefined}
                actionLabel={hasActiveFilters ? "پاک کردن فیلترها" : undefined}
              />
            ) : (
              <>
                {/* Desktop Scannable Table (lg+) */}
                <div className="hidden lg:block">
                  <ArtmanCard tone="ivory" className="overflow-hidden p-0">
                    <div className="flex items-center justify-between gap-2 border-b border-[var(--artman-sand)] bg-[var(--artman-sand-soft)]/50 px-4 py-3">
                      <span className="text-xs font-semibold text-[var(--artman-ink)]">
                        فهرست سفارش‌ها
                      </span>
                      <span className="artman-tabular text-xs text-[var(--artman-ink-muted)]">
                        نمایش {formatFaNumber(filteredOrders.length)} سفارش
                      </span>
                    </div>

                    <div className="w-full overflow-x-hidden">
                      <table className="w-full table-fixed border-collapse text-right text-xs">
                        <thead>
                          <tr className="border-b border-[var(--artman-sand)] bg-[var(--artman-sand-soft)]/35 text-[var(--artman-ink-muted)]">
                            <th className="w-[15%] px-3.5 py-3 font-semibold">
                              شناسه / کد
                            </th>
                            <th className="w-[21%] px-3.5 py-3 font-semibold">
                              مشتری و تماس
                            </th>
                            <th className="w-[14%] px-3.5 py-3 font-semibold">
                              خلاصه اقلام
                            </th>
                            <th className="w-[17%] px-3.5 py-3 font-semibold">
                              مبلغ و پرداخت
                            </th>
                            <th className="w-[15%] px-3.5 py-3 font-semibold">
                              وضعیت
                            </th>
                            <th className="w-[18%] px-3.5 py-3 text-left font-semibold">
                              اقدام بعدی
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--artman-sand)]/80">
                          {filteredOrders.map((order) => {
                            const isSelected =
                              activeSelectedOrder?.id === order.id;
                            const totalCartons = getOrderCartonTotal(order);
                            const actionIsDispatch = needsDispatchAction(
                              order.status,
                            );
                            return (
                              <tr
                                key={order.id}
                                onClick={() =>
                                  handleSelectDesktopOrder(order, false)
                                }
                                className={`cursor-pointer transition-colors ${
                                  isSelected
                                    ? "bg-[var(--artman-forest-soft)]/70"
                                    : "bg-[var(--artman-ivory-elevated)] hover:bg-[var(--artman-sand-soft)]/60"
                                }`}
                              >
                                <td className="px-3.5 py-3.5 align-middle">
                                  <div className="artman-tabular font-bold text-[var(--artman-ink)]">
                                    #{formatFaNumber(order.id)}
                                  </div>
                                  {order.trackingCode && (
                                    <div className="artman-ltr artman-tabular mt-0.5 truncate text-[11px] text-[var(--artman-ink-muted)]">
                                      {order.trackingCode}
                                    </div>
                                  )}
                                  <div className="artman-tabular mt-0.5 text-[10px] text-[var(--artman-ink-muted)]">
                                    {new Date(
                                      order.createdAt,
                                    ).toLocaleDateString("fa-IR")}
                                  </div>
                                </td>

                                <td className="px-3.5 py-3.5 align-middle">
                                  <div className="truncate font-semibold text-[var(--artman-ink)]">
                                    {order.customerName}
                                  </div>
                                  <div
                                    dir="ltr"
                                    className="artman-ltr artman-tabular mt-0.5 truncate text-[11px] text-[var(--artman-ink-muted)]"
                                  >
                                    {order.customerPhone}
                                  </div>
                                </td>

                                <td className="artman-tabular px-3.5 py-3.5 align-middle text-[var(--artman-ink)]">
                                  <div className="font-semibold">
                                    {formatFaNumber(totalCartons)} کارتن
                                  </div>
                                  <div className="mt-0.5 text-[11px] text-[var(--artman-ink-muted)]">
                                    {formatFaNumber(order.items.length)} ردیف
                                  </div>
                                </td>

                                <td className="artman-tabular px-3.5 py-3.5 align-middle">
                                  <div className="font-bold text-[var(--artman-ink)]">
                                    {formatToman(order.total)}
                                  </div>
                                  <div className="mt-0.5 truncate text-[11px] text-[var(--artman-ink-muted)]">
                                    {PAYMENT_METHOD_LABEL[
                                      order.paymentMethod
                                    ] ?? order.paymentMethod}
                                    {order.paymentMethod === "CASH" &&
                                    order.paymentStatus === "PENDING"
                                      ? " · تأیید نشده"
                                      : ""}
                                  </div>
                                </td>

                                <td className="px-3.5 py-3.5 align-middle">
                                  <StatusBadge
                                    status={order.status}
                                    size="sm"
                                  />
                                  {order.shipmentCode && (
                                    <div className="artman-ltr artman-tabular mt-1 truncate text-[10px] font-medium text-[var(--artman-forest)]">
                                      {order.shipmentCode}
                                    </div>
                                  )}
                                </td>

                                <td
                                  className="px-3.5 py-3.5 text-left align-middle"
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  <ArtmanButton
                                    variant={
                                      actionIsDispatch ? "primary" : "outline"
                                    }
                                    onClick={() =>
                                      handleSelectDesktopOrder(
                                        order,
                                        actionIsDispatch,
                                      )
                                    }
                                    className="min-h-[38px] px-3 py-1.5 text-xs"
                                  >
                                    {actionIsDispatch
                                      ? "ثبت ارسال"
                                      : "مشاهده جزئیات"}
                                  </ArtmanButton>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </ArtmanCard>

                  {/* Selected Order Detail & Dispatch Panel (Desktop only) */}
                  {isDesktop && activeSelectedOrder && (
                    <div ref={detailSectionRef} className="mt-5">
                      <ArtmanCard
                        tone="ivory"
                        className="border-[var(--artman-forest-border)] p-5 shadow-[var(--artman-shadow-card)]"
                      >
                        <OrderDetailPanel
                          order={activeSelectedOrder}
                          draft={
                            drafts[activeSelectedOrder.id] ?? {
                              carrierName:
                                activeSelectedOrder.carrierName ?? "",
                              shipmentCode:
                                activeSelectedOrder.shipmentCode ?? "",
                              note: "",
                            }
                          }
                          updating={updatingId === activeSelectedOrder.id}
                          validationError={
                            validationErrors[activeSelectedOrder.id]
                          }
                          onUpdateDraft={updateDraft}
                          onStatusChange={handleStatusChange}
                          onSaveShipment={handleSaveShipment}
                          onConfirmCashPayment={handleConfirmCashPayment}
                        />
                      </ArtmanCard>
                    </div>
                  )}
                </div>

                {/* Mobile Compact Cards (< lg) */}
                <div className="space-y-3 lg:hidden">
                  {filteredOrders.map((order) => {
                    const isExpanded = expandedOrderId === order.id;
                    const totalCartons = getOrderCartonTotal(order);
                    const actionIsDispatch = needsDispatchAction(order.status);

                    return (
                      <ArtmanCard
                        key={order.id}
                        tone="ivory"
                        className={`min-w-0 overflow-hidden p-4 ${
                          isExpanded
                            ? "border-[var(--artman-forest-border)] shadow-[var(--artman-shadow-card)]"
                            : ""
                        }`}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="artman-tabular text-sm font-bold text-[var(--artman-forest)]">
                                #{formatFaNumber(order.id)}
                              </span>
                              <span className="truncate text-sm font-bold text-[var(--artman-ink)]">
                                {order.customerName}
                              </span>
                            </div>
                            <div className="artman-tabular mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-[var(--artman-ink-muted)]">
                              <span>
                                {formatFaNumber(totalCartons)} کارتن (
                                {formatFaNumber(order.items.length)} ردیف)
                              </span>
                              <span>·</span>
                              <span className="font-bold text-[var(--artman-ink)]">
                                {formatToman(order.total)}
                              </span>
                            </div>
                          </div>
                          <StatusBadge status={order.status} size="sm" />
                        </div>

                        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--artman-sand)] pt-3">
                          <span className="artman-tabular text-[11px] text-[var(--artman-ink-muted)]">
                            {new Date(order.createdAt).toLocaleDateString(
                              "fa-IR",
                            )}
                            {" · "}
                            {PAYMENT_METHOD_LABEL[order.paymentMethod] ??
                              order.paymentMethod}
                          </span>
                          <ArtmanButton
                            variant={
                              isExpanded
                                ? "secondary"
                                : actionIsDispatch
                                  ? "primary"
                                  : "outline"
                            }
                            aria-expanded={isExpanded}
                            onClick={() =>
                              handleToggleMobileOrder(order, actionIsDispatch)
                            }
                            className="min-h-[44px] px-4 py-2 text-xs font-semibold"
                          >
                            {isExpanded
                              ? "بستن جزئیات"
                              : actionIsDispatch
                                ? "ثبت ارسال"
                                : "مشاهده جزئیات"}
                          </ArtmanButton>
                        </div>

                        {!isDesktop && isExpanded && (
                          <div className="mt-4 border-t border-[var(--artman-sand)] pt-4">
                            <OrderDetailPanel
                              order={order}
                              draft={
                                drafts[order.id] ?? {
                                  carrierName: order.carrierName ?? "",
                                  shipmentCode: order.shipmentCode ?? "",
                                  note: "",
                                }
                              }
                              updating={updatingId === order.id}
                              validationError={validationErrors[order.id]}
                              onUpdateDraft={updateDraft}
                              onStatusChange={handleStatusChange}
                              onSaveShipment={handleSaveShipment}
                              onConfirmCashPayment={handleConfirmCashPayment}
                            />
                          </div>
                        )}
                      </ArtmanCard>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
