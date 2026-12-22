"use client";

import React, { useEffect, useState } from "react";
import {
  CheckCircle2,
  ClipboardList,
  Clock,
  MapPin,
  Phone,
  ShieldAlert,
  Store,
  Truck,
  User,
} from "lucide-react";
import {
  CARRIER_OPTIONS,
  Order,
  SETTLEMENT_LABELS,
  formatFaNumber,
  formatToman,
} from "../mock-data";
import {
  ArtmanBadge,
  ArtmanButton,
  ArtmanInput,
  ArtmanSelect,
  CartonSummaryLine,
  ProductImage,
  SizeMixTable,
} from "../ui";
import { OTHER_CARRIER_VALUE } from "./admin-utils";

export interface DispatchPayload {
  orderId: string;
  carrierName: string;
  shipmentCode: string;
}

interface OrderDetailPanelProps {
  order: Order;
  onDispatchSubmit: (payload: DispatchPayload) => void;
  justDispatched?: boolean;
  focusDispatchSignal?: number;
  variant?: "panel" | "stacked" | "inline";
}

export function OrderDetailPanel({
  order,
  onDispatchSubmit,
  justDispatched = false,
  focusDispatchSignal = 0,
  variant = "panel",
}: OrderDetailPanelProps) {
  const [selectedCarrier, setSelectedCarrier] = useState<string>(
    CARRIER_OPTIONS[0],
  );
  const [customCarrier, setCustomCarrier] = useState<string>("");
  const [shipmentCode, setShipmentCode] = useState<string>("");
  const [errors, setErrors] = useState<{
    carrier?: string;
    customCarrier?: string;
    shipmentCode?: string;
  }>({});

  const carrierSelectId = `carrier-${variant}-${order.id}`;
  const customCarrierId = `custom-carrier-${variant}-${order.id}`;
  const shipmentInputId = `shipment-code-${variant}-${order.id}`;

  useEffect(() => {
    setSelectedCarrier(CARRIER_OPTIONS[0]);
    setCustomCarrier("");
    setShipmentCode("");
    setErrors({});
  }, [order.id]);

  useEffect(() => {
    if (!focusDispatchSignal || order.status !== "READY_TO_SHIP") return;
    const el = document.getElementById(carrierSelectId);
    if (el && el.offsetParent !== null) {
      el.focus({ preventScroll: false });
    }
  }, [focusDispatchSignal, order.status, carrierSelectId]);

  const isOtherCarrier = selectedCarrier === OTHER_CARRIER_VALUE;

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const nextErrors: {
      carrier?: string;
      customCarrier?: string;
      shipmentCode?: string;
    } = {};

    const resolvedCarrier = isOtherCarrier
      ? customCarrier.trim()
      : selectedCarrier.trim();

    if (!selectedCarrier.trim()) {
      nextErrors.carrier = "لطفاً نام باربری یا شرکت ارسال‌کننده را انتخاب کنید.";
    } else if (isOtherCarrier && !resolvedCarrier) {
      nextErrors.customCarrier = "لطفاً نام باربری یا روش ارسال دلخواه را وارد کنید.";
    }

    const cleanCode = shipmentCode.trim();
    if (!cleanCode) {
      nextErrors.shipmentCode = "لطفاً کد رهگیری مرسوله را وارد کنید.";
    }

    if (
      nextErrors.carrier ||
      nextErrors.customCarrier ||
      nextErrors.shipmentCode
    ) {
      setErrors(nextErrors);
      return;
    }

    setErrors({});
    onDispatchSubmit({
      orderId: order.id,
      carrierName: resolvedCarrier,
      shipmentCode: cleanCode,
    });
  }

  return (
    <div
      className={
        variant === "inline"
          ? "flex min-w-0 flex-col gap-4 border-t border-[var(--artman-sand-strong)]/70 bg-[var(--artman-sand-soft)]/50 px-3.5 pt-4 pb-4"
          : "flex min-w-0 flex-col gap-4 rounded-[18px] border border-[var(--artman-sand-strong)]/80 bg-[var(--artman-ivory-elevated)] p-4 shadow-[var(--artman-shadow-soft)] sm:p-5"
      }
    >
      {/* Header */}
      <div className="flex min-w-0 flex-wrap items-start justify-between gap-2.5 border-b border-[var(--artman-sand-strong)]/60 pb-3">
        <div className="flex min-w-0 flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="artman-ltr artman-tabular text-base font-bold text-[var(--artman-ink)]">
              {order.id}
            </h2>
            <ArtmanBadge status={order.status} />
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--artman-ink-muted)]">
            <span className="inline-flex items-center gap-1">
              <span>کد پیگیری:</span>
              <span className="artman-ltr artman-tabular font-semibold text-[var(--artman-ink)]">
                {order.trackingCode}
              </span>
            </span>
            <span className="artman-tabular">{order.createdAt}</span>
          </div>
        </div>
      </div>

      {/* Just-dispatched confirmation */}
      {justDispatched && order.status === "SHIPPED" && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-start gap-2.5 rounded-[14px] border border-[var(--artman-status-ready-border)] bg-[var(--artman-status-ready-bg)] p-3 text-sm text-[var(--artman-status-ready-fg)]"
        >
          <CheckCircle2
            className="mt-0.5 h-5 w-5 shrink-0"
            aria-hidden="true"
          />
          <div className="flex min-w-0 flex-col gap-1">
            <p className="font-semibold">
              ارسال این سفارش با موفقیت ثبت شد.
            </p>
            <p className="text-xs leading-6">
              ارسال از طریق{" "}
              <span className="font-semibold">{order.carrierName}</span> با کد
              رهگیری{" "}
              <span className="artman-ltr artman-tabular font-bold">
                {order.shipmentCode}
              </span>{" "}
              ثبت شد.
            </p>
          </div>
        </div>
      )}

      {/* Status-specific operational action section */}
      {order.status === "READY_TO_SHIP" && (
        <section
          aria-labelledby={`dispatch-heading-${variant}-${order.id}`}
          className="rounded-[16px] border border-[var(--artman-forest-border)] bg-[var(--artman-forest-soft)] p-3.5 sm:p-4"
        >
          <div className="mb-3 flex items-center gap-2">
            <Truck
              className="h-4 w-4 shrink-0 text-[var(--artman-forest)]"
              aria-hidden="true"
            />
            <h3
              id={`dispatch-heading-${variant}-${order.id}`}
              className="text-sm font-bold text-[var(--artman-ink)]"
            >
              ثبت اطلاعات ارسال
            </h3>
          </div>

          <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-3">
            <ArtmanSelect
              id={carrierSelectId}
              label="باربری / شرکت ارسال‌کننده"
              value={selectedCarrier}
              error={errors.carrier}
              onChange={(event) => {
                setSelectedCarrier(event.target.value);
                if (errors.carrier || errors.customCarrier) {
                  setErrors((prev) => ({
                    ...prev,
                    carrier: undefined,
                    customCarrier: undefined,
                  }));
                }
              }}
            >
              <option value="">انتخاب باربری...</option>
              {CARRIER_OPTIONS.map((carrier) => (
                <option key={carrier} value={carrier}>
                  {carrier}
                </option>
              ))}
              <option value={OTHER_CARRIER_VALUE}>سایر (نام دلخواه)</option>
            </ArtmanSelect>

            {isOtherCarrier && (
              <ArtmanInput
                id={customCarrierId}
                label="نام باربری یا روش ارسال"
                placeholder="مثلاً باربری سعادت یا پیک شهری"
                value={customCarrier}
                error={errors.customCarrier}
                onChange={(event) => {
                  setCustomCarrier(event.target.value);
                  if (errors.customCarrier) {
                    setErrors((prev) => ({ ...prev, customCarrier: undefined }));
                  }
                }}
              />
            )}

            <ArtmanInput
              id={shipmentInputId}
              label="کد رهگیری مرسوله"
              ltr
              placeholder="PST-102030 / TPX-904512"
              hint="کد رسید باربری یا رهگیری پستی را با حروف و اعداد لاتین وارد کنید."
              value={shipmentCode}
              error={errors.shipmentCode}
              onChange={(event) => {
                setShipmentCode(event.target.value);
                if (errors.shipmentCode) {
                  setErrors((prev) => ({ ...prev, shipmentCode: undefined }));
                }
              }}
            />

            <ArtmanButton type="submit" variant="primary" fullWidth>
              <Truck className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>ثبت ارسال</span>
            </ArtmanButton>
          </form>
        </section>
      )}

      {(order.status === "SHIPPED" || order.status === "DELIVERED") && (
        <section
          aria-label="اطلاعات ارسال ثبت‌شده"
          className="rounded-[16px] border border-[var(--artman-status-shipped-border)] bg-[var(--artman-status-shipped-bg)]/60 p-3.5"
        >
          <div className="mb-2.5 flex items-center gap-2 text-[var(--artman-status-shipped-fg)]">
            <Truck className="h-4 w-4 shrink-0" aria-hidden="true" />
            <h3 className="text-sm font-bold">خلاصه ارسال ثبت‌شده</h3>
          </div>
          <dl className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
            <div className="rounded-[12px] bg-[var(--artman-ivory-elevated)]/90 px-3 py-2">
              <dt className="text-[var(--artman-ink-muted)]">باربری</dt>
              <dd className="mt-0.5 font-semibold text-[var(--artman-ink)]">
                {order.carrierName || "ثبت نشده"}
              </dd>
            </div>
            <div className="rounded-[12px] bg-[var(--artman-ivory-elevated)]/90 px-3 py-2">
              <dt className="text-[var(--artman-ink-muted)]">کد رهگیری مرسوله</dt>
              <dd className="artman-ltr artman-tabular mt-0.5 font-bold text-[var(--artman-ink)]">
                {order.shipmentCode || "—"}
              </dd>
            </div>
            <div className="rounded-[12px] bg-[var(--artman-ivory-elevated)]/90 px-3 py-2 sm:col-span-2">
              <dt className="text-[var(--artman-ink-muted)]">زمان ثبت ارسال</dt>
              <dd className="artman-tabular mt-0.5 font-medium text-[var(--artman-ink)]">
                {order.shippedAt || "ثبت نشده"}
              </dd>
            </div>
          </dl>
        </section>
      )}

      {order.status === "PENDING_CHECK" && (
        <section
          aria-label="یادداشت بررسی چک"
          className="flex items-start gap-2.5 rounded-[16px] border border-[var(--artman-status-pending-border)] bg-[var(--artman-status-pending-bg)] p-3.5 text-[var(--artman-status-pending-fg)]"
        >
          <ShieldAlert
            className="mt-0.5 h-4 w-4 shrink-0"
            aria-hidden="true"
          />
          <div className="min-w-0 text-xs leading-6">
            <p className="font-bold">در انتظار تأیید در کارتابل بررسی چک</p>
            <p className="mt-0.5">
              تأیید یا رد چک صیادی در جریان جداگانهٔ بررسی چک انجام می‌شود. پس از
              تأیید مالی، این سفارش وارد مرحلهٔ آماده‌سازی و ارسال خواهد شد.
            </p>
          </div>
        </section>
      )}

      {order.status === "PREPARING" && (
        <section
          aria-label="وضعیت آماده‌سازی"
          className="flex items-start gap-2.5 rounded-[16px] border border-[var(--artman-status-preparing-border)] bg-[var(--artman-status-preparing-bg)] p-3.5 text-[var(--artman-status-preparing-fg)]"
        >
          <Clock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <div className="min-w-0 text-xs leading-6">
            <p className="font-bold">در حال آماده‌سازی در انبار</p>
            <p className="mt-0.5">
              پس از تکمیل بسته‌بندی کارتن‌ها و تغییر وضعیت به «آماده ارسال»، فرم
              ثبت ارسال فعال می‌شود.
            </p>
          </div>
        </section>
      )}

      {order.status === "CANCELLED" && (
        <section
          aria-label="وضعیت لغو شده"
          className="rounded-[16px] border border-[var(--artman-status-danger-border)] bg-[var(--artman-status-danger-bg)] p-3.5 text-xs text-[var(--artman-status-danger-fg)]"
        >
          این سفارش لغو شده است و امکان ثبت ارسال برای آن وجود ندارد.
        </section>
      )}

      {/* Recipient & settlement details */}
      <section aria-label="اطلاعات گیرنده و تسویه" className="flex flex-col gap-2.5">
        <h3 className="text-xs font-bold text-[var(--artman-ink-muted)]">
          گیرنده و نحوهٔ تسویه
        </h3>
        <div className="rounded-[14px] border border-[var(--artman-sand-strong)]/70 bg-[var(--artman-ivory)] p-3 text-xs">
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <div className="flex min-w-0 items-start gap-2">
              <User
                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--artman-ink-muted)]"
                aria-hidden="true"
              />
              <div className="min-w-0">
                <p className="text-[var(--artman-ink-muted)]">نام مشتری</p>
                <p className="font-semibold text-[var(--artman-ink)]">
                  {order.customerName}
                </p>
              </div>
            </div>

            <div className="flex min-w-0 items-start gap-2">
              <Store
                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--artman-ink-muted)]"
                aria-hidden="true"
              />
              <div className="min-w-0">
                <p className="text-[var(--artman-ink-muted)]">فروشگاه</p>
                <p className="font-semibold text-[var(--artman-ink)]">
                  {order.shopName}
                </p>
              </div>
            </div>

            <div className="flex min-w-0 items-start gap-2">
              <Phone
                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--artman-ink-muted)]"
                aria-hidden="true"
              />
              <div className="min-w-0">
                <p className="text-[var(--artman-ink-muted)]">تلفن تماس</p>
                <a
                  href={`tel:${order.phone}`}
                  className="artman-ltr artman-tabular inline-block font-semibold text-[var(--artman-forest)] hover:underline"
                >
                  {order.phone}
                </a>
              </div>
            </div>

            <div className="flex min-w-0 items-start gap-2">
              <ClipboardList
                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--artman-ink-muted)]"
                aria-hidden="true"
              />
              <div className="min-w-0">
                <p className="text-[var(--artman-ink-muted)]">روش تسویه</p>
                <p className="font-semibold text-[var(--artman-ink)]">
                  {SETTLEMENT_LABELS[order.settlementMethod]}
                </p>
              </div>
            </div>
          </div>

          <div className="mt-2.5 flex items-start gap-2 border-t border-[var(--artman-sand-strong)]/60 pt-2.5">
            <MapPin
              className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--artman-ink-muted)]"
              aria-hidden="true"
            />
            <div className="min-w-0 leading-5">
              <span className="font-semibold text-[var(--artman-ink)]">
                {order.city}:{" "}
              </span>
              <span className="text-[var(--artman-ink-muted)]">
                {order.address}
              </span>
            </div>
          </div>
        </div>

        {order.note && (
          <div className="rounded-[12px] border border-[var(--artman-sand-strong)]/70 bg-[var(--artman-sand-soft)] px-3 py-2 text-xs leading-5 text-[var(--artman-ink)]">
            <span className="font-semibold">یادداشت مشتری: </span>
            <span>{order.note}</span>
          </div>
        )}
      </section>

      {/* Order lines */}
      <section aria-label="اقلام سفارش" className="flex flex-col gap-2.5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-bold text-[var(--artman-ink-muted)]">
            اقلام سفارش ({formatFaNumber(order.lines.length)} ردیف)
          </h3>
        </div>

        <ul className="flex flex-col gap-3">
          {order.lines.map((line) => {
            const linePairs = line.cartonCount * line.capacity;
            return (
              <li
                key={line.id}
                className="flex min-w-0 flex-col gap-2.5 rounded-[14px] border border-[var(--artman-sand-strong)]/70 bg-[var(--artman-ivory)] p-3"
              >
                <div className="flex min-w-0 items-start gap-3">
                  <div className="w-20 shrink-0">
                    <ProductImage
                      src={line.image}
                      alt={`${line.productName} رنگ ${line.color}`}
                      aspectClass="aspect-[4/3]"
                      className="rounded-[12px]"
                    />
                  </div>
                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <p className="text-sm leading-snug font-semibold text-[var(--artman-ink)]">
                      {line.productName}
                    </p>
                    <p className="text-xs text-[var(--artman-ink-muted)]">
                      {line.brand} · رنگ {line.color}
                    </p>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                      <span className="artman-tabular font-semibold text-[var(--artman-forest)]">
                        {formatFaNumber(line.cartonCount)} کارتن{" "}
                        {formatFaNumber(line.capacity)} جفتی (
                        {formatFaNumber(linePairs)} جفت)
                      </span>
                    </div>
                  </div>
                </div>

                <SizeMixTable
                  pairSizes={line.pairSizes}
                  capacity={line.capacity}
                  compact
                />

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--artman-sand-strong)]/50 pt-2 text-xs artman-tabular">
                  <span className="text-[var(--artman-ink-muted)]">
                    قیمت هر جفت: {formatToman(line.pairPrice)}
                  </span>
                  <span className="font-bold text-[var(--artman-ink)]">
                    جمع ردیف: {formatToman(line.lineTotal)}
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      {/* Order totals */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-[14px] border border-[var(--artman-sand-strong)] bg-[var(--artman-sand)] px-3.5 py-3">
        <div className="flex flex-col gap-0.5">
          <span className="text-xs text-[var(--artman-ink-muted)]">
            جمع کل سفارش
          </span>
          <CartonSummaryLine
            cartonCount={order.totalCartons}
            totalPairs={order.totalPairs}
            className="text-xs sm:text-sm"
          />
        </div>
        <span className="artman-tabular text-base font-bold text-[var(--artman-ink)] sm:text-lg">
          {formatToman(order.totalAmount)}
        </span>
      </div>
    </div>
  );
}
