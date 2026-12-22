import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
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
  loyaltyCoupons: {
    orderBy: [{ minOrders: "asc" as const }, { createdAt: "desc" as const }],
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
};

function mapUserForAdmin<
  T extends {
    loyaltyCoupons?: Array<{
      id: number;
      code: string;
      minOrders: number;
      percent: number;
      source: "AUTO" | "MANUAL";
      ruleId: number | null;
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
  return {
    ...user,
    loyaltyCoupons: (user.loyaltyCoupons ?? []).map((c) => ({
      id: c.id,
      code: c.code,
      minOrders: c.minOrders,
      percent: c.percent,
      source: c.source,
      ruleId: c.ruleId,
      createdAt: c.createdAt,
      isUsed: Boolean(c.order),
      usedOrder: c.order,
    })),
  };
}

export async function GET(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session) {
      return unauthorizedResponse();
    }
    if (!session.isAdmin) {
      return errorResponse("دسترسی مدیر لازم است", 403);
    }

    const { searchParams } = new URL(req.url);
    const search = searchParams.get("search")?.trim() || undefined;

    const users = await prisma.user.findMany({
      where: search
        ? {
            OR: [
              { firstName: { contains: search, mode: "insensitive" } },
              { lastName: { contains: search, mode: "insensitive" } },
              { username: { contains: search, mode: "insensitive" } },
              { phone: { contains: search, mode: "insensitive" } },
            ],
          }
        : undefined,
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
    const session = await getSession();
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

    const actor = session.username ? `ادمین (@${session.username})` : "ادمین";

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
