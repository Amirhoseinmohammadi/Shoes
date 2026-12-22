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
  const claimed = await tx.order.updateMany({
    where: { id: orderId, countedSuccess: false },
    data: { countedSuccess: true },
  });
  if (claimed.count === 0) return;

  const order = await tx.order.findUnique({
    where: { id: orderId },
    select: { userId: true },
  });
  if (!order) return;

  const updatedUser = await tx.user.update({
    where: { id: order.userId },
    data: { successfulOrdersCount: { increment: 1 } },
  });

  // Auto-issue loyalty coupons for active rules reached by this customer (same tx)
  const activeLoyaltyRules = await tx.loyaltyDiscountRule.findMany({
    where: {
      isActive: true,
      minOrders: { lte: updatedUser.successfulOrdersCount },
    },
    orderBy: { minOrders: "asc" },
  });

  if (activeLoyaltyRules.length > 0) {
    const existingCoupons = await tx.loyaltyCoupon.findMany({
      where: {
        userId: updatedUser.id,
        minOrders: { in: activeLoyaltyRules.map((r) => r.minOrders) },
      },
      select: { minOrders: true },
    });
    const existingThresholds = new Set(existingCoupons.map((c) => c.minOrders));

    const toCreate = activeLoyaltyRules
      .filter((r) => !existingThresholds.has(r.minOrders))
      .map((r) => ({
        userId: updatedUser.id,
        ruleId: r.id,
        minOrders: r.minOrders,
        percent: r.percent,
        source: "AUTO" as const,
        code: `SH-${randomUUID().slice(0, 8).toUpperCase()}`,
      }));

    if (toCreate.length > 0) {
      await tx.loyaltyCoupon.createMany({
        data: toCreate,
        skipDuplicates: true,
      });
    }
  }

  if (!updatedUser.isVerified) return;

  const matchedRule = await resolveTierCreditLimit(
    tx,
    updatedUser.successfulOrdersCount,
  );
  if (matchedRule && matchedRule.creditLimit > updatedUser.creditLimit) {
    const delta = matchedRule.creditLimit - updatedUser.creditLimit;
    const afterUser = await tx.user.update({
      where: { id: updatedUser.id },
      data: { creditLimit: matchedRule.creditLimit },
    });
    await tx.creditLedger.create({
      data: {
        userId: updatedUser.id,
        orderId,
        type: "RULE_APPLY",
        amount: delta,
        balanceAfter: Math.max(0, afterUser.creditLimit - afterUser.creditUsed),
        reason:
          matchedRule.label ||
          `اعمال خودکار سقف اعتبار برای ${updatedUser.successfulOrdersCount} خرید موفق`,
        actor,
      },
    });
  }
}

export async function releaseOrderReservationsOnce(
  tx: Prisma.TransactionClient,
  orderId: number,
  actor = "ادمین",
): Promise<void> {
  const order = await tx.order.findUnique({
    where: { id: orderId },
    include: { items: true },
  });
  if (!order) return;

  // 1. Release stock at most once
  const claimedStock = await tx.order.updateMany({
    where: { id: orderId, stockReleased: false },
    data: { stockReleased: true },
  });
  if (claimedStock.count > 0) {
    for (const item of order.items) {
      if (item.sizeId) {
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
