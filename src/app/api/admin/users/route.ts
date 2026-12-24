import { NextRequest } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getActorLabel, getFreshSession } from "@/lib/auth-server";
import {
  successResponse,
  errorResponse,
  unauthorizedResponse,
} from "@/lib/apiResponse";
import { resolveTierCreditLimit } from "@/lib/credit";

const userAdminInclude = {
  _count: { select: { orders: true } },
  creditLedger: {
    orderBy: { createdAt: "desc" as const },
    take: 10,
  },
  loyaltyPointLedger: {
    orderBy: { createdAt: "desc" as const },
    take: 5,
  },
  loyaltyCoupons: {
    orderBy: [{ createdAt: "desc" as const }],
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
};

function mapUserForAdmin<
  T extends {
    telegramId: string | null;
    authPhone: string | null;
    phoneVerifiedAt: Date | null;
    authEmail: string | null;
    emailVerifiedAt: Date | null;
    loyaltyCoupons?: Array<{
      id: number;
      code: string;
      minOrders: number | null;
      minPoints: number | null;
      rewardType: "PERCENT_COUPON" | "FIXED_COUPON";
      percent: number;
      discountAmount: number | null;
      label: string | null;
      source: "AUTO" | "MANUAL" | "POINTS_AUTO";
      ruleId: number | null;
      pointRuleId: number | null;
      createdAt: Date;
      order: {
        id: number;
        trackingCode: string | null;
        total: number;
        loyaltyDiscount: number;
        createdAt: Date;
      } | null;
    }>;
  },
>(user: T) {
  const hasVerifiedContact = Boolean(
    (user.authPhone && user.phoneVerifiedAt) ||
      (user.authEmail && user.emailVerifiedAt),
  );
  const isLegacyAccount = Boolean(user.telegramId);
  const migrationStatus = isLegacyAccount
    ? hasVerifiedContact
      ? "MIGRATED"
      : "LEGACY_PENDING"
    : "WEB_ONLY";

  return {
    ...user,
    isLegacyAccount,
    hasVerifiedContact,
    migrationStatus,
    loyaltyCoupons: (user.loyaltyCoupons ?? []).map((c) => ({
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
    })),
  };
}

export async function GET(req: NextRequest) {
  try {
    const session = await getFreshSession();
    if (!session) {
      return unauthorizedResponse();
    }
    if (!session.isAdmin) {
      return errorResponse("دسترسی مدیر لازم است", 403);
    }

    const { searchParams } = new URL(req.url);
    const search = searchParams.get("search")?.trim() || undefined;
    const migrationFilter = searchParams.get("migrationStatus")?.trim() || "ALL";

    const conditions: Prisma.UserWhereInput[] = [];
    if (search) {
      conditions.push({
        OR: [
          { firstName: { contains: search, mode: "insensitive" } },
          { lastName: { contains: search, mode: "insensitive" } },
          { username: { contains: search, mode: "insensitive" } },
          { phone: { contains: search, mode: "insensitive" } },
          { authPhone: { contains: search, mode: "insensitive" } },
          { authEmail: { contains: search, mode: "insensitive" } },
          { telegramId: { contains: search, mode: "insensitive" } },
        ],
      });
    }

    if (migrationFilter === "LEGACY_PENDING") {
      conditions.push({
        telegramId: { not: null },
        AND: [
          { OR: [{ authPhone: null }, { phoneVerifiedAt: null }] },
          { OR: [{ authEmail: null }, { emailVerifiedAt: null }] },
        ],
      });
    } else if (migrationFilter === "MIGRATED") {
      conditions.push({
        telegramId: { not: null },
        OR: [
          { AND: [{ authPhone: { not: null } }, { phoneVerifiedAt: { not: null } }] },
          { AND: [{ authEmail: { not: null } }, { emailVerifiedAt: { not: null } }] },
        ],
      });
    } else if (migrationFilter === "WEB_ONLY") {
      conditions.push({ telegramId: null });
    }

    const users = await prisma.user.findMany({
      where: conditions.length ? { AND: conditions } : undefined,
      include: userAdminInclude,
      orderBy: { createdAt: "desc" },
      take: 100,
    });

    return successResponse({ users: users.map(mapUserForAdmin) });
  } catch (error) {
    console.error("GET /api/admin/users error:", error);
    return errorResponse("خطا در دریافت کاربران", 500);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const session = await getFreshSession();
    if (!session) {
      return unauthorizedResponse();
    }
    if (!session.isAdmin) {
      return errorResponse("دسترسی مدیر لازم است", 403);
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return errorResponse("داده نامعتبر است", 400);
    }

    const userId = Number(body.userId);
    const isVerified =
      typeof body.isVerified === "boolean" ? body.isVerified : undefined;
    const creditLimit =
      body.creditLimit !== undefined ? Number(body.creditLimit) : undefined;
    const applyTierRule = body.applyTierRule === true;
    const reason = typeof body.reason === "string" ? body.reason.trim() : "";

    if (!Number.isInteger(userId) || userId <= 0) {
      return errorResponse("شناسه کاربر نامعتبر است", 400);
    }

    if (
      creditLimit !== undefined &&
      (!Number.isFinite(creditLimit) || creditLimit < 0)
    ) {
      return errorResponse("سقف اعتبار نامعتبر است", 400);
    }

    if (creditLimit !== undefined && !reason) {
      return errorResponse("تغییر دستی سقف اعتبار نیازمند ثبت دلیل است", 400);
    }

    const actor = getActorLabel(session);

    const updated = await prisma.$transaction(async (tx) => {
      const existing = await tx.user.findUnique({ where: { id: userId } });
      if (!existing) return null;

      let nextLimit = existing.creditLimit;
      const nextVerified =
        isVerified !== undefined ? isVerified : existing.isVerified;

      if (creditLimit !== undefined) {
        nextLimit = creditLimit;
      } else if (applyTierRule && nextVerified) {
        const matched = await resolveTierCreditLimit(
          tx,
          existing.successfulOrdersCount,
        );
        if (matched) {
          nextLimit = matched.creditLimit;
        }
      }

      const saved = await tx.user.update({
        where: { id: userId },
        data: {
          isVerified: nextVerified,
          creditLimit: nextLimit,
        },
        include: {
          _count: { select: { orders: true } },
          creditLedger: {
            orderBy: { createdAt: "desc" },
            take: 10,
          },
        },
      });

      if (nextLimit !== existing.creditLimit) {
        const delta = nextLimit - existing.creditLimit;
        await tx.creditLedger.create({
          data: {
            userId,
            type: creditLimit !== undefined ? "LIMIT_CHANGE" : "RULE_APPLY",
            amount: delta,
            balanceAfter: Math.max(0, nextLimit - saved.creditUsed),
            reason:
              reason ||
              `تنظیم سقف اعتبار بر اساس ${saved.successfulOrdersCount} سفارش موفق`,
            actor,
          },
        });
      }

      return tx.user.findUnique({
        where: { id: userId },
        include: userAdminInclude,
      });
    });

    if (!updated) {
      return errorResponse("کاربر یافت نشد", 404);
    }

    return successResponse({ user: mapUserForAdmin(updated) });
  } catch (error) {
    console.error("PATCH /api/admin/users error:", error);
    return errorResponse("خطا در بروزرسانی اعتبار و وضعیت کاربر", 500);
  }
}
