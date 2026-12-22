import {
  CARRIER_OPTIONS,
  Order,
  OrderStatus,
  PREVIEW_ORDERS,
  SettlementMethod,
} from "../mock-data";

export const ADMIN_ORDERS_STORAGE_KEY = "artman_preview_orders_v1";
export const OTHER_CARRIER_VALUE = "__OTHER__";

export type StatusFilter = "ALL" | OrderStatus;
export type SettlementFilter = "ALL" | SettlementMethod;

export interface StatusFilterItem {
  value: StatusFilter;
  label: string;
}

export const KPI_STATUS_ITEMS: StatusFilterItem[] = [
  { value: "ALL", label: "همه سفارش‌ها" },
  { value: "READY_TO_SHIP", label: "آماده ارسال" },
  { value: "PENDING_CHECK", label: "در انتظار بررسی چک" },
  { value: "PREPARING", label: "در حال آماده‌سازی" },
  { value: "SHIPPED", label: "ارسال شده" },
  { value: "DELIVERED", label: "تحویل شده" },
];

export const SETTLEMENT_FILTER_ITEMS: Array<{
  value: SettlementFilter;
  label: string;
}> = [
  { value: "ALL", label: "همه روش‌های تسویه" },
  { value: "OFF_APP_CASH", label: "نقدی" },
  { value: "CHECK", label: "چکی" },
  { value: "CREDIT", label: "اعتباری" },
];

export function clonePreviewOrders(): Order[] {
  return PREVIEW_ORDERS.map((order) => ({
    ...order,
    lines: order.lines.map((line) => ({
      ...line,
      pairSizes: [...line.pairSizes],
    })),
  }));
}

export function getDefaultSelectedOrderId(orders: Order[]): string | null {
  const ready = orders.find((order) => order.status === "READY_TO_SHIP");
  return ready?.id ?? orders[0]?.id ?? null;
}

function isValidOrderRecord(value: unknown): value is Order {
  if (!value || typeof value !== "object") return false;
  const record = value as Record<string, unknown>;
  return (
    typeof record.id === "string" &&
    typeof record.trackingCode === "string" &&
    typeof record.customerName === "string" &&
    typeof record.status === "string" &&
    Array.isArray(record.lines) &&
    typeof record.totalAmount === "number"
  );
}

export function loadStoredOrders(): Order[] | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(ADMIN_ORDERS_STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return null;
    if (!parsed.every(isValidOrderRecord)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveStoredOrders(orders: Order[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(ADMIN_ORDERS_STORAGE_KEY, JSON.stringify(orders));
  } catch {
    // Ignore storage quota or privacy-mode errors in preview mode.
  }
}

export function clearStoredOrders(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(ADMIN_ORDERS_STORAGE_KEY);
  } catch {
    // Ignore storage errors in preview mode.
  }
}

export function formatPersianNow(): string {
  const now = new Date();
  try {
    const datePart = new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(now);
    const timePart = new Intl.DateTimeFormat("fa-IR", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(now);
    return `${datePart} — ${timePart}`;
  } catch {
    return now.toLocaleString("fa-IR");
  }
}

const PERSIAN_DIGITS = "۰۱۲۳۴۵۶۷۸۹";
const ARABIC_DIGITS = "٠١٢٣٤٥٦٧٨٩";

export function normalizeSearchText(value: string): string {
  let normalized = value
    .trim()
    .toLowerCase()
    .replace(/ي/g, "ی")
    .replace(/ك/g, "ک")
    .replace(/[\u200c\u200f\u202a-\u202e]/g, " ")
    .replace(/\s+/g, " ");

  let result = "";
  for (const ch of normalized) {
    const pIdx = PERSIAN_DIGITS.indexOf(ch);
    if (pIdx >= 0) {
      result += String(pIdx);
      continue;
    }
    const aIdx = ARABIC_DIGITS.indexOf(ch);
    if (aIdx >= 0) {
      result += String(aIdx);
      continue;
    }
    result += ch;
  }
  return result;
}

export function matchesOrderSearch(order: Order, rawQuery: string): boolean {
  const query = normalizeSearchText(rawQuery);
  if (!query) return true;

  const haystack = [
    order.id,
    order.trackingCode,
    order.customerName,
    order.shopName,
    order.city,
    order.shipmentCode ?? "",
  ]
    .map(normalizeSearchText)
    .join(" ");

  return haystack.includes(query);
}

export function countOrdersByStatus(orders: Order[]): Record<StatusFilter, number> {
  const counts: Record<StatusFilter, number> = {
    ALL: orders.length,
    PENDING_CHECK: 0,
    PREPARING: 0,
    READY_TO_SHIP: 0,
    SHIPPED: 0,
    DELIVERED: 0,
    CANCELLED: 0,
  };

  for (const order of orders) {
    counts[order.status] = (counts[order.status] ?? 0) + 1;
  }

  return counts;
}

export function isPresetCarrier(name: string): boolean {
  return (CARRIER_OPTIONS as readonly string[]).includes(name);
}
