import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { getFreshSession } from "@/lib/auth-server";
import {
  successResponse,
  errorResponse,
  unauthorizedResponse,
} from "@/lib/apiResponse";

export async function GET() {
  try {
    const session = await getFreshSession();
    if (!session) {
      return unauthorizedResponse();
    }

    const [
      user,
      creditLedger,
      tierRules,
      pointLedger,
      activePointRules,
      setting,
    ] = await Promise.all([
      prisma.user.findUnique({
        where: { id: session.userId },
        select: {
          id: true,
          telegramId: true,
          username: true,
          role: true,
          firstName: true,
          lastName: true,
          phone: true,
          authPhone: true,
          phoneVerifiedAt: true,
          authEmail: true,
          emailVerifiedAt: true,
          passwordHash: true,
          legacyMigratedAt: true,
          lastLoginAt: true,
          isVerified: true,
          creditLimit: true,
          creditUsed: true,
          loyaltyPoints: true,
          successfulOrdersCount: true,
          createdAt: true,
          loyaltyCoupons: {
            orderBy: [{ createdAt: "desc" }, { id: "desc" }],
            select: {
              id: true,
              code: true,
              minOrders: true,
              minPoints: true,
              rewardType: true,
              percent: true,
              discountAmount: true,
              label: true,
              source: true,
              ruleId: true,
              pointRuleId: true,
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
      prisma.loyaltyPointLedger.findMany({
        where: { userId: session.userId },
        orderBy: { createdAt: "desc" },
        take: 40,
      }),
      prisma.loyaltyPointRewardRule.findMany({
        where: { isActive: true },
        orderBy: { minPoints: "asc" },
        select: {
          id: true,
          minPoints: true,
          rewardType: true,
          discountPercent: true,
          discountAmount: true,
          label: true,
        },
      }),
      prisma.storeSetting.findUnique({
        where: { id: 1 },
        select: { pointsPerDeliveredOrder: true },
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
      minPoints: c.minPoints,
      rewardType: c.rewardType,
      percent: c.percent,
      discountAmount: c.discountAmount,
      label: c.label,
      source: c.source,
      ruleId: c.ruleId,
      pointRuleId: c.pointRuleId,
      createdAt: c.createdAt,
      isUsed: Boolean(c.order),
      usedOrder: c.order,
    }));

    const availableCoupons = allCoupons.filter((c) => !c.isUsed);

    const points = user.loyaltyPoints;
    const pointsPerDeliveredOrder = setting?.pointsPerDeliveredOrder ?? 100;
    const hasActivePointRules = activePointRules.length > 0;
    const nextPointRule =
      activePointRules.find((rule) => rule.minPoints > points) ?? null;
    const pointsRemaining = nextPointRule
      ? Math.max(0, nextPointRule.minPoints - points)
      : hasActivePointRules
        ? 0
        : null;
    const reachedHighestPointTier =
      hasActivePointRules &&
      nextPointRule === null &&
      points >= activePointRules[activePointRules.length - 1].minPoints;

    return successResponse({
      profile: {
        id: user.id,
        telegramId: user.telegramId,
        hasTelegramLink: Boolean(user.telegramId),
        isLegacyAccount: Boolean(user.telegramId),
        legacyMigratedAt: user.legacyMigratedAt,
        lastLoginAt: user.lastLoginAt,
        username: user.username,
        role: user.role,
        firstName: user.firstName,
        lastName: user.lastName,
        phone: user.phone,
        authPhone: user.authPhone,
        phoneVerifiedAt: user.phoneVerifiedAt,
        phoneVerified: Boolean(user.authPhone && user.phoneVerifiedAt),
        authEmail: user.authEmail,
        emailVerifiedAt: user.emailVerifiedAt,
        emailVerified: Boolean(user.authEmail && user.emailVerifiedAt),
        hasPassword: Boolean(user.passwordHash),
        isVerified: user.isVerified,
        creditLimit: user.creditLimit,
        creditUsed: user.creditUsed,
        availableCredit,
        loyaltyPoints: points,
        successfulOrdersCount: user.successfulOrdersCount,
        createdAt: user.createdAt,
        loyaltyCoupons: availableCoupons,
      },
      loyaltyCoupons: allCoupons,
      loyaltyPoints: {
        points,
        pointsPerDeliveredOrder,
        hasActiveRules: hasActivePointRules,
        nextRule: nextPointRule,
        pointsRemaining,
        reachedHighestTier: reachedHighestPointTier,
        activeRules: activePointRules,
      },
      pointLedger,
      // Kept for backward compatibility of existing read-only displays
      loyalty: {
        successfulOrdersCount: user.successfulOrdersCount,
        hasActiveRules: hasActivePointRules,
        nextRule: nextPointRule
          ? {
              id: nextPointRule.id,
              minOrders: nextPointRule.minPoints,
              percent: nextPointRule.discountPercent ?? 0,
              label: nextPointRule.label,
            }
          : null,
        ordersRemaining: pointsRemaining,
        reachedHighestTier: reachedHighestPointTier,
        activeRules: [],
      },
      creditLedger,
      tierRules,
    });
  } catch (error) {
    console.error("GET /api/profile error:", error);
    return errorResponse("خطا در دریافت اطلاعات حساب", 500);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const session = await getFreshSession();
    if (!session) {
      return unauthorizedResponse();
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return errorResponse("داده نامعتبر است", 400);
    }

    const data: { firstName?: string | null; lastName?: string | null } = {};
    if ("firstName" in body) {
      data.firstName =
        typeof body.firstName === "string"
          ? body.firstName.trim().slice(0, 80) || null
          : null;
    }
    if ("lastName" in body) {
      data.lastName =
        typeof body.lastName === "string"
          ? body.lastName.trim().slice(0, 80) || null
          : null;
    }

    if (Object.keys(data).length === 0) {
      return errorResponse("فیلد معتبری برای بروزرسانی ارسال نشده است", 400);
    }

    const updated = await prisma.user.update({
      where: { id: session.userId },
      data,
      select: {
        id: true,
        firstName: true,
        lastName: true,
      },
    });

    return successResponse({ profile: updated });
  } catch (error) {
    console.error("PATCH /api/profile error:", error);
    return errorResponse("خطا در بروزرسانی مشخصات", 500);
  }
}
