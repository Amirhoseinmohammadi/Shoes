"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  RotateCcw,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import {
  Order,
  formatFaNumber,
  formatToman,
} from "../mock-data";
import {
  ArtmanBadge,
  ArtmanButton,
  ArtmanInput,
  ArtmanSelect,
  CartonSummaryLine,
  EmptyState,
} from "../ui";
import {
  KPI_STATUS_ITEMS,
  SETTLEMENT_FILTER_ITEMS,
  SettlementFilter,
  StatusFilter,
  clearStoredOrders,
  clonePreviewOrders,
  countOrdersByStatus,
  formatPersianNow,
  getDefaultSelectedOrderId,
  loadStoredOrders,
  matchesOrderSearch,
  saveStoredOrders,
} from "./admin-utils";
import { DispatchPayload, OrderDetailPanel } from "./OrderDetailPanel";

interface DispatchNotice {
  orderId: string;
  carrierName: string;
  shipmentCode: string;
}

export default function AdminPreviewApp() {
  const [orders, setOrders] = useState<Order[]>(() => clonePreviewOrders());
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  const [settlementFilter, setSettlementFilter] =
    useState<SettlementFilter>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(() =>
    getDefaultSelectedOrderId(clonePreviewOrders()),
  );
  const [expandedMobileOrderId, setExpandedMobileOrderId] = useState<
    string | null
  >(null);
  const [dispatchNotice, setDispatchNotice] = useState<DispatchNotice | null>(
    null,
  );
  const [resetNotice, setResetNotice] = useState<string | null>(null);
  const [focusDispatchSignal, setFocusDispatchSignal] = useState(0);

  // Hydrate persisted sample orders after mount to keep SSR/CSR markup identical.
  useEffect(() => {
    const stored = loadStoredOrders();
    if (stored) {
      setOrders(stored);
      setSelectedOrderId(getDefaultSelectedOrderId(stored));
    }
  }, []);

  const statusCounts = useMemo(() => countOrdersByStatus(orders), [orders]);

  const filteredOrders = useMemo(() => {
    return orders.filter((order) => {
      if (statusFilter !== "ALL" && order.status !== statusFilter) {
        return false;
      }
      if (
        settlementFilter !== "ALL" &&
        order.settlementMethod !== settlementFilter
      ) {
        return false;
      }
      if (!matchesOrderSearch(order, searchQuery)) {
        return false;
      }
      return true;
    });
  }, [orders, statusFilter, settlementFilter, searchQuery]);

  const hasActiveFilters =
    statusFilter !== "ALL" ||
    settlementFilter !== "ALL" ||
    searchQuery.trim().length > 0;

  const selectedOrder = useMemo(() => {
    if (!selectedOrderId) return filteredOrders[0] ?? null;
    return (
      orders.find((order) => order.id === selectedOrderId) ??
      filteredOrders[0] ??
      null
    );
  }, [orders, filteredOrders, selectedOrderId]);

  function handleClearFilters() {
    setStatusFilter("ALL");
    setSettlementFilter("ALL");
    setSearchQuery("");
  }

  function handleResetSampleData() {
    const fresh = clonePreviewOrders();
    clearStoredOrders();
    setOrders(fresh);
    setStatusFilter("ALL");
    setSettlementFilter("ALL");
    setSearchQuery("");
    setSelectedOrderId(getDefaultSelectedOrderId(fresh));
    setExpandedMobileOrderId(null);
    setDispatchNotice(null);
    setResetNotice("دادهٔ نمونه با موفقیت بازنشانی شد.");
  }

  function handleSelectDesktopOrder(order: Order, focusForm = false) {
    setSelectedOrderId(order.id);
    setResetNotice(null);
    if (focusForm && order.status === "READY_TO_SHIP") {
      setFocusDispatchSignal((count) => count + 1);
    }
  }

  function handleToggleMobileOrder(orderId: string) {
    setResetNotice(null);
    setExpandedMobileOrderId((current) =>
      current === orderId ? null : orderId,
    );
    setSelectedOrderId(orderId);
  }

  function handleDispatchSubmit({
    orderId,
    carrierName,
    shipmentCode,
  }: DispatchPayload) {
    const shippedAt = formatPersianNow();
    const updatedOrders: Order[] = orders.map((order) =>
      order.id === orderId
        ? {
            ...order,
            status: "SHIPPED" as const,
            carrierName,
            shipmentCode,
            shippedAt,
          }
        : order,
    );

    setOrders(updatedOrders);
    saveStoredOrders(updatedOrders);
    setSelectedOrderId(orderId);
    setResetNotice(null);
    setDispatchNotice({ orderId, carrierName, shipmentCode });
  }

  function handleViewShippedOrder(orderId: string) {
    setStatusFilter("SHIPPED");
    setSettlementFilter("ALL");
    setSearchQuery("");
    setSelectedOrderId(orderId);
    setExpandedMobileOrderId(orderId);
  }

  return (
    <div className="mx-auto flex w-full max-w-[1400px] min-w-0 flex-col gap-5 px-4 py-5 sm:px-6 sm:py-6">
      {/* Page header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-xl font-bold tracking-tight text-[var(--artman-ink)] sm:text-2xl">
            صف سفارش‌ها و ثبت ارسال
          </h1>
          <p className="mt-1 text-sm text-[var(--artman-ink-muted)]">
            مدیریت سفارش‌های عمده، بررسی وضعیت کارتن‌ها و ثبت اطلاعات باربری و
            کد رهگیری.
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <ArtmanButton
            variant="outline"
            onClick={handleResetSampleData}
            className="text-xs sm:text-sm"
          >
            <RotateCcw className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>بازنشانی دادهٔ نمونه</span>
          </ArtmanButton>
        </div>
      </div>

      {/* Live reset feedback */}
      {resetNotice && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center justify-between gap-3 rounded-[14px] border border-[var(--artman-sand-strong)] bg-[var(--artman-sand-soft)] px-4 py-2.5 text-sm text-[var(--artman-ink)]"
        >
          <span>{resetNotice}</span>
          <button
            type="button"
            onClick={() => setResetNotice(null)}
            aria-label="بستن اعلان"
            className="flex min-h-[36px] min-w-[36px] cursor-pointer items-center justify-center rounded-[10px] text-[var(--artman-ink-muted)] hover:bg-[var(--artman-sand)] hover:text-[var(--artman-ink)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Dispatch confirmation banner (visible across mobile/desktop even when active filter hides the row) */}
      {dispatchNotice && (
        <div
          role="status"
          aria-live="polite"
          className="flex flex-col justify-between gap-3 rounded-[16px] border border-[var(--artman-status-ready-border)] bg-[var(--artman-status-ready-bg)] p-3.5 text-[var(--artman-status-ready-fg)] sm:flex-row sm:items-center sm:px-4"
        >
          <div className="flex min-w-0 items-start gap-2.5">
            <CheckCircle2
              className="mt-0.5 h-5 w-5 shrink-0"
              aria-hidden="true"
            />
            <div className="min-w-0 text-sm">
              <p className="font-bold">
                سفارش{" "}
                <span className="artman-ltr artman-tabular">
                  {dispatchNotice.orderId}
                </span>{" "}
                با موفقیت ارسال شد.
              </p>
              <p className="mt-0.5 text-xs leading-6">
                باربری:{" "}
                <span className="font-semibold">
                  {dispatchNotice.carrierName}
                </span>{" "}
                — کد رهگیری:{" "}
                <span className="artman-ltr artman-tabular font-bold">
                  {dispatchNotice.shipmentCode}
                </span>
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {statusFilter !== "SHIPPED" && statusFilter !== "ALL" && (
              <ArtmanButton
                variant="outline"
                onClick={() => handleViewShippedOrder(dispatchNotice.orderId)}
                className="border-[var(--artman-status-ready-border)] bg-[var(--artman-ivory-elevated)] text-xs text-[var(--artman-status-ready-fg)]"
              >
                مشاهده در «ارسال شده»
              </ArtmanButton>
            )}
            <button
              type="button"
              onClick={() => setDispatchNotice(null)}
              aria-label="بستن پیام تأیید ارسال"
              className="flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-[12px] text-[var(--artman-status-ready-fg)] hover:bg-[var(--artman-ivory-elevated)]/60"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {/* Top KPI Summary Strip (clickable filters) */}
      <section aria-label="خلاصه وضعیت سفارش‌ها">
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6 lg:gap-3">
          {KPI_STATUS_ITEMS.map(({ value, label }) => {
            const active = statusFilter === value;
            const count = statusCounts[value] ?? 0;
            return (
              <button
                key={value}
                type="button"
                aria-pressed={active}
                onClick={() => setStatusFilter(value)}
                className={
                  active
                    ? "flex min-h-[76px] w-full min-w-0 cursor-pointer flex-col items-start justify-between gap-2 rounded-[16px] border-2 border-[var(--artman-forest)] bg-[var(--artman-forest-soft)] p-3 text-right transition-colors"
                    : "flex min-h-[76px] w-full min-w-0 cursor-pointer flex-col items-start justify-between gap-2 rounded-[16px] border border-[var(--artman-sand-strong)]/80 bg-[var(--artman-ivory-elevated)] p-3 text-right shadow-[var(--artman-shadow-soft)] transition-colors hover:border-[var(--artman-forest-border)] hover:bg-[var(--artman-sand-soft)]"
                }
              >
                <span className="line-clamp-2 text-xs font-medium text-[var(--artman-ink-muted)]">
                  {label}
                </span>
                <span
                  className={
                    active
                      ? "artman-tabular text-2xl leading-none font-bold text-[var(--artman-forest)]"
                      : "artman-tabular text-2xl leading-none font-bold text-[var(--artman-ink)]"
                  }
                >
                  {formatFaNumber(count)}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Mobile Search & Filter Chips (below lg) */}
      <section
        aria-label="جستجو و فیلتر سفارش‌ها"
        className="flex min-w-0 flex-col gap-3 rounded-[18px] border border-[var(--artman-sand-strong)]/80 bg-[var(--artman-ivory-elevated)] p-3.5 shadow-[var(--artman-shadow-soft)] lg:hidden"
      >
        <div className="relative flex w-full min-w-0 flex-col gap-1.5">
          <label
            htmlFor="mobile-order-search"
            className="text-xs font-semibold text-[var(--artman-ink)]"
          >
            جستجو در سفارش‌ها
          </label>
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-[var(--artman-ink-muted)]"
              aria-hidden="true"
            />
            <input
              id="mobile-order-search"
              type="search"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="شماره سفارش، مشتری، شهر یا کد رهگیری"
              className="min-h-[44px] w-full min-w-0 rounded-[14px] border border-[var(--artman-sand-strong)] bg-[var(--artman-ivory)] pr-9 pl-3 text-sm text-[var(--artman-ink)] placeholder:text-[var(--artman-ink-muted)]/80"
            />
          </div>
        </div>

        <div
          className="flex flex-wrap gap-2"
          role="group"
          aria-label="فیلتر بر اساس وضعیت"
        >
          {KPI_STATUS_ITEMS.map(({ value, label }) => {
            const active = statusFilter === value;
            return (
              <button
                key={value}
                type="button"
                aria-pressed={active}
                onClick={() => setStatusFilter(value)}
                className={
                  active
                    ? "inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-full border border-[var(--artman-forest)] bg-[var(--artman-forest)] px-3 py-1.5 text-xs font-semibold text-[#FCFAF4] transition-colors"
                    : "inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-full border border-[var(--artman-sand-strong)] bg-[var(--artman-sand-soft)] px-3 py-1.5 text-xs font-medium text-[var(--artman-ink)] transition-colors hover:bg-[var(--artman-sand)]"
                }
              >
                <span>{label}</span>
                <span
                  className={
                    active
                      ? "artman-tabular rounded-full bg-[#FCFAF4]/20 px-1.5 py-0.5 text-[11px]"
                      : "artman-tabular rounded-full bg-[var(--artman-ivory-elevated)] px-1.5 py-0.5 text-[11px] text-[var(--artman-ink-muted)]"
                  }
                >
                  {formatFaNumber(statusCounts[value] ?? 0)}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-end gap-2">
          <div className="min-w-0 flex-1">
            <ArtmanSelect
              id="mobile-settlement-filter"
              label="روش تسویه"
              value={settlementFilter}
              onChange={(event) =>
                setSettlementFilter(event.target.value as SettlementFilter)
              }
            >
              {SETTLEMENT_FILTER_ITEMS.map(({ value, label }) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </ArtmanSelect>
          </div>
          {hasActiveFilters && (
            <ArtmanButton
              variant="secondary"
              onClick={handleClearFilters}
              className="text-xs"
            >
              پاک کردن
            </ArtmanButton>
          )}
        </div>
      </section>

      {/* Main workspace: Right Filter Rail (RTL start) + Full-width Table & Detail */}
      <div className="artman-admin-workspace">
        {/* Desktop RTL Filter Rail (Right side in RTL) */}
        <aside
          aria-label="فیلترهای صف سفارش‌ها"
          className="hidden min-w-0 flex-col gap-4 rounded-[18px] border border-[var(--artman-sand-strong)]/80 bg-[var(--artman-ivory-elevated)] p-4 shadow-[var(--artman-shadow-soft)] lg:sticky lg:top-[84px] lg:flex"
        >
          <div className="flex items-center justify-between gap-2 border-b border-[var(--artman-sand-strong)]/60 pb-2.5">
            <span className="inline-flex items-center gap-1.5 text-sm font-bold text-[var(--artman-ink)]">
              <SlidersHorizontal
                className="h-4 w-4 text-[var(--artman-forest)]"
                aria-hidden="true"
              />
              فیلترها
            </span>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleClearFilters}
                className="cursor-pointer rounded-[8px] px-2 py-1 text-xs font-medium text-[var(--artman-forest)] hover:bg-[var(--artman-forest-soft)]"
              >
                حذف فیلتر
              </button>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <ArtmanInput
              id="desktop-order-search"
              type="search"
              label="جستجو"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="شناسه، مشتری یا شهر"
              hint="مثال: مشهد، مرادی یا TPX-8841209"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-bold text-[var(--artman-ink-muted)]">
              وضعیت سفارش
            </span>
            <nav aria-label="فیلتر وضعیت" className="flex flex-col gap-1">
              {KPI_STATUS_ITEMS.map(({ value, label }) => {
                const active = statusFilter === value;
                return (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setStatusFilter(value)}
                    className={
                      active
                        ? "flex min-h-[44px] w-full cursor-pointer items-center justify-between gap-2 rounded-[12px] border border-[var(--artman-forest-border)] bg-[var(--artman-forest-soft)] px-3 py-2 text-right text-xs font-bold text-[var(--artman-forest)] transition-colors"
                        : "flex min-h-[44px] w-full cursor-pointer items-center justify-between gap-2 rounded-[12px] border border-transparent px-3 py-2 text-right text-xs font-medium text-[var(--artman-ink)] transition-colors hover:bg-[var(--artman-sand-soft)]"
                    }
                  >
                    <span className="min-w-0 truncate">{label}</span>
                    <span className="artman-tabular shrink-0 rounded-full bg-[var(--artman-ivory-elevated)] px-2 py-0.5 text-[11px] font-semibold text-[var(--artman-ink)]">
                      {formatFaNumber(statusCounts[value] ?? 0)}
                    </span>
                  </button>
                );
              })}
            </nav>
          </div>

          <ArtmanSelect
            id="desktop-settlement-filter"
            label="روش تسویه"
            value={settlementFilter}
            onChange={(event) =>
              setSettlementFilter(event.target.value as SettlementFilter)
            }
          >
            {SETTLEMENT_FILTER_ITEMS.map(({ value, label }) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </ArtmanSelect>
        </aside>

        {/* Main Column: Full-width Desktop Table + Detail Panel + Mobile Cards */}
        <section
          aria-label="فهرست سفارش‌ها"
          className="flex min-w-0 flex-col gap-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 px-0.5">
            <p className="text-xs font-medium text-[var(--artman-ink-muted)]">
              نمایش{" "}
              <span className="artman-tabular font-bold text-[var(--artman-ink)]">
                {formatFaNumber(filteredOrders.length)}
              </span>{" "}
              از{" "}
              <span className="artman-tabular font-bold text-[var(--artman-ink)]">
                {formatFaNumber(orders.length)}
              </span>{" "}
              سفارش
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleClearFilters}
                className="cursor-pointer rounded-[10px] px-2.5 py-1 text-xs font-semibold text-[var(--artman-forest)] hover:bg-[var(--artman-forest-soft)]"
              >
                پاک کردن فیلترها
              </button>
            )}
          </div>

          {filteredOrders.length === 0 ? (
            <EmptyState
              icon={<Search className="h-5 w-5" aria-hidden="true" />}
              title="سفارشی مطابق فیلترها پیدا نشد"
              description="عبارت جستجو یا وضعیت انتخاب‌شده را تغییر دهید تا سفارش‌های دیگر نمایش داده شوند."
              action={
                <ArtmanButton variant="outline" onClick={handleClearFilters}>
                  پاک کردن فیلترها
                </ArtmanButton>
              }
            />
          ) : (
            <>
              {/* Desktop scannable table (lg+) */}
              <div className="hidden min-w-0 overflow-hidden rounded-[18px] border border-[var(--artman-sand-strong)]/80 bg-[var(--artman-ivory-elevated)] shadow-[var(--artman-shadow-soft)] lg:block">
                <div className="artman-scroll-x">
                  <table className="w-full border-collapse text-right text-sm">
                    <thead className="border-b border-[var(--artman-sand-strong)] bg-[var(--artman-sand-soft)] text-xs text-[var(--artman-ink-muted)]">
                      <tr>
                        <th
                          scope="col"
                          className="whitespace-nowrap px-3 py-3 font-semibold"
                        >
                          شناسه سفارش
                        </th>
                        <th
                          scope="col"
                          className="whitespace-nowrap px-3 py-3 font-semibold"
                        >
                          مشتری و شهر
                        </th>
                        <th
                          scope="col"
                          className="whitespace-nowrap px-3 py-3 font-semibold"
                        >
                          کارتن و جفت
                        </th>
                        <th
                          scope="col"
                          className="whitespace-nowrap px-3 py-3 font-semibold"
                        >
                          مبلغ
                        </th>
                        <th
                          scope="col"
                          className="whitespace-nowrap px-3 py-3 font-semibold"
                        >
                          وضعیت
                        </th>
                        <th
                          scope="col"
                          className="whitespace-nowrap px-3 py-3 font-semibold"
                        >
                          اقدام بعدی
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--artman-sand-strong)]/60">
                      {filteredOrders.map((order) => {
                        const isSelected = selectedOrder?.id === order.id;
                        const isReady = order.status === "READY_TO_SHIP";
                        return (
                          <tr
                            key={order.id}
                            onClick={() => handleSelectDesktopOrder(order)}
                            className={
                              isSelected
                                ? "cursor-pointer bg-[var(--artman-forest-soft)] transition-colors"
                                : "cursor-pointer bg-[var(--artman-ivory-elevated)] transition-colors hover:bg-[var(--artman-sand-soft)]/70"
                            }
                          >
                            <td className="px-3 py-3 align-middle">
                              <div className="flex flex-col gap-0.5">
                                <button
                                  type="button"
                                  aria-current={isSelected ? "true" : undefined}
                                  onClick={(event) => {
                                    event.stopPropagation();
                                    handleSelectDesktopOrder(order);
                                  }}
                                  className="artman-ltr artman-tabular w-fit cursor-pointer rounded-[6px] text-xs font-bold text-[var(--artman-ink)] hover:text-[var(--artman-forest)]"
                                >
                                  {order.id}
                                </button>
                                <span className="artman-ltr artman-tabular text-[11px] text-[var(--artman-ink-muted)]">
                                  {order.trackingCode}
                                </span>
                              </div>
                            </td>
                            <td className="px-3 py-3 align-middle">
                              <div className="flex min-w-0 flex-col gap-0.5">
                                <span className="text-xs font-semibold text-[var(--artman-ink)]">
                                  {order.customerName}
                                </span>
                                <span className="text-[11px] text-[var(--artman-ink-muted)]">
                                  {order.shopName} · {order.city}
                                </span>
                              </div>
                            </td>
                            <td className="whitespace-nowrap px-3 py-3 align-middle">
                              <CartonSummaryLine
                                cartonCount={order.totalCartons}
                                totalPairs={order.totalPairs}
                                className="text-xs"
                              />
                            </td>
                            <td className="artman-tabular whitespace-nowrap px-3 py-3 align-middle text-xs font-bold text-[var(--artman-ink)]">
                              {formatToman(order.totalAmount)}
                            </td>
                            <td className="px-3 py-3 align-middle">
                              <ArtmanBadge
                                status={order.status}
                                className="px-2.5 py-0.5 text-[11px]"
                              />
                            </td>
                            <td className="whitespace-nowrap px-3 py-3 align-middle">
                              <ArtmanButton
                                variant={isReady ? "primary" : "outline"}
                                onClick={(event) => {
                                  event.stopPropagation();
                                  handleSelectDesktopOrder(order, isReady);
                                }}
                                className="px-3 py-2 text-xs"
                              >
                                {isReady ? "ثبت ارسال" : "مشاهده جزئیات"}
                              </ArtmanButton>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Mobile stacked expandable cards (below lg) */}
              <ul className="flex min-w-0 flex-col gap-3 lg:hidden">
                {filteredOrders.map((order) => {
                  const isExpanded = expandedMobileOrderId === order.id;
                  const isReady = order.status === "READY_TO_SHIP";
                  const detailsId = `mobile-order-details-${order.id}`;

                  return (
                    <li
                      key={order.id}
                      className={
                        isExpanded
                          ? "min-w-0 overflow-hidden rounded-[18px] border-2 border-[var(--artman-forest-border)] bg-[var(--artman-ivory-elevated)] shadow-[var(--artman-shadow-card)]"
                          : "min-w-0 overflow-hidden rounded-[18px] border border-[var(--artman-sand-strong)]/80 bg-[var(--artman-ivory-elevated)] shadow-[var(--artman-shadow-soft)]"
                      }
                    >
                      <div className="flex min-w-0 flex-col gap-3 p-3.5">
                        <div className="flex min-w-0 flex-wrap items-start justify-between gap-2">
                          <div className="flex min-w-0 flex-col gap-0.5">
                            <span className="artman-ltr artman-tabular text-sm font-bold text-[var(--artman-ink)]">
                              {order.id}
                            </span>
                            <span className="text-xs text-[var(--artman-ink-muted)]">
                              {order.customerName} · {order.city}
                            </span>
                          </div>
                          <ArtmanBadge status={order.status} />
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--artman-sand-strong)]/50 pt-2.5 text-xs">
                          <CartonSummaryLine
                            cartonCount={order.totalCartons}
                            totalPairs={order.totalPairs}
                            className="text-xs"
                          />
                          <span className="artman-tabular font-bold text-[var(--artman-ink)]">
                            {formatToman(order.totalAmount)}
                          </span>
                        </div>

                        <ArtmanButton
                          variant={
                            isReady && !isExpanded ? "primary" : "outline"
                          }
                          fullWidth
                          aria-expanded={isExpanded}
                          aria-controls={detailsId}
                          onClick={() => handleToggleMobileOrder(order.id)}
                          className="justify-between text-xs"
                        >
                          <span>
                            {isExpanded
                              ? "بستن جزئیات سفارش"
                              : isReady
                                ? "ثبت ارسال"
                                : "مشاهده جزئیات"}
                          </span>
                          {isExpanded ? (
                            <ChevronUp
                              className="h-4 w-4 shrink-0"
                              aria-hidden="true"
                            />
                          ) : (
                            <ChevronDown
                              className="h-4 w-4 shrink-0"
                              aria-hidden="true"
                            />
                          )}
                        </ArtmanButton>
                      </div>

                      {isExpanded && (
                        <div id={detailsId}>
                          <OrderDetailPanel
                            order={order}
                            variant="inline"
                            justDispatched={
                              dispatchNotice?.orderId === order.id
                            }
                            onDispatchSubmit={handleDispatchSubmit}
                          />
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </>
          )}

          {/* Desktop detail & dispatch panel below table so all 6 table columns fit without scrolling */}
          {selectedOrder && (
            <div className="hidden min-w-0 lg:block">
              <OrderDetailPanel
                order={selectedOrder}
                variant="stacked"
                focusDispatchSignal={focusDispatchSignal}
                justDispatched={dispatchNotice?.orderId === selectedOrder.id}
                onDispatchSubmit={handleDispatchSubmit}
              />
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
