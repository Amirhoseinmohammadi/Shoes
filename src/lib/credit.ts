import { randomUUID } from "node:crypto";
import type { Prisma } from "@prisma/client";

export function maskCheckNumber(checkNumber: string): string {
  const clean = checkNumber.trim();
  if (clean.length <= 4) return "****";
  return `${"*".repeat(Math.max(4, clean.length - 4))}${clean.slice(-4)}`;
}

export function sanitizeCheckSubmission<
  T extends { checkNumber?: string | null },
>(check: T | null | undefined, mask = false): T | null | undefined {
  if (!check || !mask || !check.checkNumber) return check;
  return {
    ...check,
    checkNumber: maskCheckNumber(check.checkNumber),
  };
}

export async function resolveTierCreditLimit(
  tx: Prisma.TransactionClient,
  successfulOrdersCount: number,
): Promise<{ creditLimit: number; label: string | null } | null> {
  const rule = await tx.creditTierRule.findFirst({
    where: { minSuccessfulOrders: { lte: successfulOrdersCount } },
    orderBy: { minSuccessfulOrders: "desc" },
  });
  return rule
    ? { creditLimit: rule.creditLimit, label: rule.label }
    : null;
}

export async function markOrderDeliveredSuccess(
  tx: Prisma.TransactionClient,
  orderId: number,
  actor = "ادمین",
): Promise<void> {
  // 1. Count successful order at most once (historical stat)
  const claimedCount = await tx.order.updateMany({
    where: { id: orderId, countedSuccess: false },
    data: { countedSuccess: true },
  });

  // 2. Award loyalty points at most once (atomic claim + DB unique index guard)
  const claimedPoints = await tx.order.updateMany({
    where: { id: orderId, pointsAwarded: false },
    data: { pointsAwarded: true },
  });

  if (claimedCount.count === 0 && claimedPoints.count === 0) return;

  const order = await tx.order.findUnique({
    where: { id: orderId },
    select: { userId: true, trackingCode: true },
  });
  if (!order) return;

  if (claimedCount.count > 0) {
    await tx.user.update({
      where: { id: order.userId },
      data: { successfulOrdersCount: { increment: 1 } },
    });
  }

  // NOTE: Order-count-based loyaltyDiscountRule auto-issuance is intentionally
  // disabled so the old engine NEVER issues parallel rewards alongside points.
  // Credit limits are also NOT auto-converted to points.

  if (claimedPoints.count === 0) return;

  const setting = await tx.storeSetting.findUnique({
    where: { id: 1 },
    select: { pointsPerDeliveredOrder: true },
  });
  const pointsEarned = Math.max(0, Math.floor(setting?.pointsPerDeliveredOrder ?? 100));
  if (pointsEarned <= 0) return;

  // Insert immutable ledger row first; partial unique index on (orderId) WHERE type='ORDER_DELIVERED'
  // guarantees duplicate/concurrent delivery can NEVER create double points.
  const currentUser = await tx.user.findUnique({
    where: { id: order.userId },
    select: { id: true, loyaltyPoints: true },
  });
  if (!currentUser) return;

  const updatedUser = await tx.user.update({
    where: { id: order.userId },
    data: { loyaltyPoints: { increment: pointsEarned } },
    select: { id: true, loyaltyPoints: true },
  });

  const orderRef = order.trackingCode || `#${orderId}`;
  await tx.loyaltyPointLedger.create({
    data: {
      userId: order.userId,
      orderId,
      type: "ORDER_DELIVERED",
      points: pointsEarned,
      balanceAfter: updatedUser.loyaltyPoints,
      reason: `دریافت امتیاز بابت تحویل سفارش ${orderRef}`,
      actor,
    },
  });

  // Auto-issue personal reward coupons for active point thresholds reached (same tx, idempotent)
  const activePointRules = await tx.loyaltyPointRewardRule.findMany({
    where: {
      isActive: true,
      minPoints: { lte: updatedUser.loyaltyPoints },
    },
    orderBy: { minPoints: "asc" },
  });

  if (activePointRules.length > 0) {
    const existingCoupons = await tx.loyaltyCoupon.findMany({
      where: {
        userId: updatedUser.id,
        minPoints: { in: activePointRules.map((r) => r.minPoints) },
      },
      select: { minPoints: true },
    });
    const existingThresholds = new Set(
      existingCoupons
        .map((c) => c.minPoints)
        .filter((v): v is number => typeof v === "number"),
    );

    const toCreate = activePointRules
      .filter((r) => !existingThresholds.has(r.minPoints))
      .map((r) => ({
        userId: updatedUser.id,
        pointRuleId: r.id,
        minPoints: r.minPoints,
        minOrders: null,
        rewardType: r.rewardType,
        percent:
          r.rewardType === "PERCENT_COUPON"
            ? Math.min(99, Math.max(0, r.discountPercent ?? 0))
            : 0,
        discountAmount:
          r.rewardType === "FIXED_COUPON"
            ? Math.max(0, r.discountAmount ?? 0)
            : null,
        label: r.label,
        source: "POINTS_AUTO" as const,
        code: `PT-${randomUUID().slice(0, 8).toUpperCase()}`,
      }));

    if (toCreate.length > 0) {
      await tx.loyaltyCoupon.createMany({
        data: toCreate,
        skipDuplicates: true,
      });
    }
  }
}

export const PRESALE_META_ACTOR = "SYSTEM_PREORDER_META";
const PRESALE_SKIP_PREFIX = "PREORDER_SKIP_STOCK:";

export function formatPresaleSkipNote(sizeIds: number[]): string {
  const unique = [...new Set(sizeIds.filter((id) => Number.isInteger(id) && id > 0))];
  return `${PRESALE_SKIP_PREFIX}${JSON.stringify(unique)}`;
}

export function parsePresaleSkipSizeIds(
  history: Array<{ actor?: string | null; note?: string | null }> | null | undefined,
): Set<number> {
  const skipped = new Set<number>();
  if (!Array.isArray(history)) return skipped;
  for (const entry of history) {
    if (entry.actor !== PRESALE_META_ACTOR || !entry.note) continue;
    if (!entry.note.startsWith(PRESALE_SKIP_PREFIX)) continue;
    try {
      const parsed = JSON.parse(entry.note.slice(PRESALE_SKIP_PREFIX.length));
      if (Array.isArray(parsed)) {
        for (const id of parsed) {
          if (typeof id === "number" && Number.isInteger(id) && id > 0) {
            skipped.add(id);
          }
        }
      }
    } catch {
      // Ignore malformed legacy metadata note safely
    }
  }
  return skipped;
}

export async function releaseOrderReservationsOnce(
  tx: Prisma.TransactionClient,
  orderId: number,
  actor = "ادمین",
): Promise<void> {
  const order = await tx.order.findUnique({
    where: { id: orderId },
    include: {
      items: true,
      statusHistory: {
        select: { actor: true, note: true },
      },
    },
  });
  if (!order) return;

  const skippedPresaleSizeIds = parsePresaleSkipSizeIds(order.statusHistory);

  // 1. Release stock at most once (skip items that were presale and never deducted)
  const claimedStock = await tx.order.updateMany({
    where: { id: orderId, stockReleased: false },
    data: { stockReleased: true },
  });
  if (claimedStock.count > 0) {
    for (const item of order.items) {
      if (item.sizeId && !skippedPresaleSizeIds.has(item.sizeId)) {
        await tx.size.updateMany({
          where: { id: item.sizeId },
          data: { stock: { increment: item.quantity } },
        });
      }
    }
  }

  // 2. Release reserved credit at most once
  if (order.creditReserved > 0) {
    const claimedCredit = await tx.order.updateMany({
      where: { id: orderId, creditReleased: false },
      data: { creditReleased: true, paymentStatus: "RELEASED" },
    });
    if (claimedCredit.count > 0) {
      const updatedUser = await tx.user.update({
        where: { id: order.userId },
        data: { creditUsed: { decrement: order.creditReserved } },
      });
      if (updatedUser.creditUsed < 0) {
        await tx.user.update({
          where: { id: order.userId },
          data: { creditUsed: 0 },
        });
      }
      const finalUsed = Math.max(0, updatedUser.creditUsed);
      await tx.creditLedger.create({
        data: {
          userId: order.userId,
          orderId: order.id,
          type: "RELEASE",
          amount: order.creditReserved,
          balanceAfter: Math.max(0, updatedUser.creditLimit - finalUsed),
          reason: `آزادسازی اعتبار رزروشده بابت لغو سفارش #${order.id}`,
          actor,
        },
      });
    }
  }
}
