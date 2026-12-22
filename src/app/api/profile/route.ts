import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import {
  successResponse,
  errorResponse,
  unauthorizedResponse,
} from "@/lib/apiResponse";

export async function GET() {
  try {
    const session = await getSession();
    if (!session || typeof session.userId !== "number") {
      return unauthorizedResponse();
    }

    const [user, creditLedger, tierRules, activeLoyaltyRules] =
      await Promise.all([
        prisma.user.findUnique({
          where: { id: session.userId },
          select: {
            id: true,
            telegramId: true,
            username: true,
            firstName: true,
            lastName: true,
            phone: true,
            isVerified: true,
            creditLimit: true,
            creditUsed: true,
            successfulOrdersCount: true,
            createdAt: true,
            loyaltyCoupons: {
              orderBy: [{ percent: "desc" }, { createdAt: "desc" }],
              select: {
                id: true,
                code: true,
                minOrders: true,
                percent: true,
                source: true,
                ruleId: true,
                createdAt: true,
                order: {
                  select: {
                    id: true,
                    trackingCode: true,
                    total: true,
                    loyaltyDiscount: true,
                    createdAt: true,
                  },
                },
              },
            },
          },
        }),
        prisma.creditLedger.findMany({
          where: { userId: session.userId },
          orderBy: { createdAt: "desc" },
          take: 30,
        }),
        prisma.creditTierRule.findMany({
          orderBy: { minSuccessfulOrders: "asc" },
        }),
        prisma.loyaltyDiscountRule.findMany({
          where: { isActive: true },
          orderBy: { minOrders: "asc" },
          select: {
            id: true,
            minOrders: true,
            percent: true,
            label: true,
          },
        }),
      ]);

    if (!user) {
      return errorResponse("کاربر یافت نشد", 404);
    }

    const availableCredit = Math.max(0, user.creditLimit - user.creditUsed);

    const allCoupons = user.loyaltyCoupons.map((c) => ({
      id: c.id,
      code: c.code,
      minOrders: c.minOrders,
      percent: c.percent,
      source: c.source,
      ruleId: c.ruleId,
      createdAt: c.createdAt,
      isUsed: Boolean(c.order),
      usedOrder: c.order,
    }));

    const availableCoupons = allCoupons.filter((c) => !c.isUsed);

    const count = user.successfulOrdersCount;
    const hasActiveRules = activeLoyaltyRules.length > 0;
    const nextRule =
      activeLoyaltyRules.find((rule) => rule.minOrders > count) ?? null;
    const ordersRemaining = nextRule
      ? Math.max(0, nextRule.minOrders - count)
      : hasActiveRules
        ? 0
        : null;
    const reachedHighestTier =
      hasActiveRules &&
      nextRule === null &&
      count >= activeLoyaltyRules[activeLoyaltyRules.length - 1].minOrders;

    return successResponse({
      profile: {
        id: user.id,
        telegramId: user.telegramId,
        username: user.username,
        firstName: user.firstName,
        lastName: user.lastName,
        phone: user.phone,
        isVerified: user.isVerified,
        creditLimit: user.creditLimit,
        creditUsed: user.creditUsed,
        availableCredit,
        successfulOrdersCount: user.successfulOrdersCount,
        createdAt: user.createdAt,
        // Usable (unused) coupons kept on profile.loyaltyCoupons for checkout
        loyaltyCoupons: availableCoupons,
      },
      loyaltyCoupons: allCoupons,
      loyalty: {
        successfulOrdersCount: count,
        hasActiveRules,
        nextRule,
        ordersRemaining,
        reachedHighestTier,
        activeRules: activeLoyaltyRules,
      },
      creditLedger,
      tierRules,
    });
  } catch (error) {
    console.error("GET /api/profile error:", error);
    return errorResponse("خطا در دریافت اطلاعات حساب", 500);
  }
}
