// src/types/order.ts
// ─── Order Types ─────────────────────────────────────────────────────────────

export type OrderStatus =
  | "PENDING"
  | "CONFIRMED"
  | "PROCESSING"
  | "SHIPPED"
  | "DELIVERED"
  | "CANCELLED";

export type PaymentMethod = "CASH" | "CHECK" | "CREDIT";

export type PaymentStatus =
  | "PENDING"
  | "PAID"
  | "CHECK_PENDING"
  | "CHECK_APPROVED"
  | "CHECK_REJECTED"
  | "CREDIT_RESERVED"
  | "RELEASED";

export type CheckStatus = "PENDING" | "APPROVED" | "REJECTED";

export type CreditEventType =
  | "LIMIT_CHANGE"
  | "RESERVE"
  | "RELEASE"
  | "RULE_APPLY";

export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  PENDING: "در انتظار",
  CONFIRMED: "تأیید شده",
  PROCESSING: "در حال پردازش",
  SHIPPED: "ارسال شده",
  DELIVERED: "تحویل داده شده",
  CANCELLED: "لغو شده",
};

export const ORDER_STATUS_COLOR: Record<OrderStatus, string> = {
  PENDING: "text-yellow-600",
  CONFIRMED: "text-blue-600",
  PROCESSING: "text-indigo-600",
  SHIPPED: "text-purple-600",
  DELIVERED: "text-green-600",
  CANCELLED: "text-red-600",
};

export const PAYMENT_METHOD_LABEL: Record<PaymentMethod, string> = {
  CASH: "نقدی",
  CHECK: "چکی",
  CREDIT: "اعتباری",
};

export const PAYMENT_STATUS_LABEL: Record<PaymentStatus, string> = {
  PENDING: "در انتظار تسویه",
  PAID: "پرداخت تأیید شده",
  CHECK_PENDING: "چک در انتظار بررسی",
  CHECK_APPROVED: "چک تأیید شده (نیازمند وصول)",
  CHECK_REJECTED: "چک رد شده",
  CREDIT_RESERVED: "اعتبار رزرو شده",
  RELEASED: "آزاد شده",
};

export const CHECK_STATUS_LABEL: Record<CheckStatus, string> = {
  PENDING: "در انتظار بررسی",
  APPROVED: "تأیید شده",
  REJECTED: "رد شده",
};

export interface OrderItem {
  id: number;
  orderId: number;
  productId: number;
  sizeId?: number | null;
  quantity: number;
  price: number;
  color?: string | null;
  size?: string | null;
  product: {
    id: number;
    name: string;
    brand: string;
    price: number;
    image?: string | null;
  };
}

export interface OrderStatusHistoryEntry {
  id: number;
  orderId: number;
  status: OrderStatus;
  note?: string | null;
  actor?: string | null;
  createdAt: string;
}

export interface CheckReviewLogEntry {
  id: number;
  checkId: number;
  status: CheckStatus;
  reason?: string | null;
  actor: string;
  createdAt: string;
}

export interface CheckSubmissionInfo {
  id: number;
  orderId: number;
  userId: number;
  checkNumber: string;
  amount: number;
  dueDate: string;
  bankName?: string | null;
  status: CheckStatus;
  rejectionReason?: string | null;
  reviewedBy?: string | null;
  reviewedAt?: string | null;
  createdAt: string;
  updatedAt: string;
  reviews?: CheckReviewLogEntry[];
}

export interface CreditLedgerEntry {
  id: number;
  userId: number;
  orderId?: number | null;
  type: CreditEventType;
  amount: number;
  balanceAfter: number;
  reason: string;
  actor?: string | null;
  createdAt: string;
}

export interface CreditTierRuleItem {
  id: number;
  minSuccessfulOrders: number;
  creditLimit: number;
  label?: string | null;
}

export type LoyaltyCouponSource = "AUTO" | "MANUAL";

export interface LoyaltyDiscountRuleItem {
  id: number;
  minOrders: number;
  percent: number;
  label?: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  issuedCount?: number;
}

export interface LoyaltyCouponOrderRef {
  id: number;
  trackingCode?: string | null;
  total: number;
  loyaltyDiscount: number;
  createdAt: string;
}

export interface LoyaltyCouponItem {
  id: number;
  code: string;
  minOrders: number;
  percent: number;
  source: LoyaltyCouponSource;
  ruleId?: number | null;
  createdAt: string;
  isUsed: boolean;
  usedOrder?: LoyaltyCouponOrderRef | null;
}

export interface LoyaltyProgressSummary {
  successfulOrdersCount: number;
  hasActiveRules: boolean;
  nextRule: {
    id: number;
    minOrders: number;
    percent: number;
    label?: string | null;
  } | null;
  ordersRemaining: number | null;
  reachedHighestTier: boolean;
  activeRules: Array<{
    id: number;
    minOrders: number;
    percent: number;
    label?: string | null;
  }>;
}

export interface Order {
  id: number;
  userId: number;
  status: OrderStatus;
  total: number;
  loyaltyDiscount?: number;
  loyaltyCoupon?: {
    id: number;
    code: string;
    percent: number;
    minOrders: number;
  } | null;
  customerName: string;
  customerPhone: string;
  address?: string | null;
  notes?: string | null;
  trackingCode?: string | null;
  carrierName?: string | null;
  shipmentCode?: string | null;
  shippedAt?: string | null;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  loyaltyCouponId?: number | null;
  creditReserved: number;
  creditReleased: boolean;
  stockReleased: boolean;
  countedSuccess: boolean;
  createdAt: string;
  updatedAt: string;
  items: OrderItem[];
  statusHistory?: OrderStatusHistoryEntry[];
  checkSubmission?: CheckSubmissionInfo | null;
}

export interface CreateOrderInput {
  loyaltyCode?: string;
  customerName: string;
  customerPhone: string;
  address: string;
  notes?: string;
  paymentMethod?: PaymentMethod;
  checkNumber?: string;
  checkAmount?: number;
  checkDueDate?: string;
  bankName?: string;
}

export interface UpdateOrderStatusInput {
  orderId: number;
  status?: OrderStatus;
  paymentStatus?: PaymentStatus;
  carrierName?: string;
  shipmentCode?: string;
  note?: string;
}
