import { NextRequest } from "next/server";
import { LoyaltyRewardType, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getFreshSession } from "@/lib/auth-server";
import {
  successResponse,
  errorResponse,
  unauthorizedResponse,
} from "@/lib/apiResponse";

const MAX_INT32 = 2147483647;

async function requireAdmin() {
  const session = await getFreshSession();
  if (!session) return { error: unauthorizedResponse() };
  if (!session.isAdmin) {
    return { error: errorResponse("دسترسی مدیر لازم است", 403) };
  }
  return { session };
}

function serializeRule(rule: {
  id: number;
  minPoints: number;
  rewardType: LoyaltyRewardType;
  discountPercent: number | null;
  discountAmount: number | null;
  label: string | null;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  _count?: { coupons: number };
}) {
  return {
    id: rule.id,
    minPoints: rule.minPoints,
    rewardType: rule.rewardType,
    discountPercent: rule.discountPercent,
    discountAmount: rule.discountAmount,
    label: rule.label,
    isActive: rule.isActive,
    createdAt: rule.createdAt,
    updatedAt: rule.updatedAt,
    issuedCount: rule._count?.coupons ?? 0,
  };
}

export async function GET() {
  try {
    const auth = await requireAdmin();
    if (auth.error) return auth.error;

    const [setting, rules] = await Promise.all([
      prisma.storeSetting.findUnique({
        where: { id: 1 },
        select: { pointsPerDeliveredOrder: true },
      }),
      prisma.loyaltyPointRewardRule.findMany({
        orderBy: [{ minPoints: "asc" }, { id: "asc" }],
        include: { _count: { select: { coupons: true } } },
      }),
    ]);

    return successResponse({
      pointsPerDeliveredOrder: setting?.pointsPerDeliveredOrder ?? 100,
      rules: rules.map(serializeRule),
    });
  } catch (error) {
    console.error("GET /api/admin/loyalty-point-rules error:", error);
    return errorResponse("خطا در دریافت قواعد امتیاز و جایزه", 500);
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await requireAdmin();
    if (auth.error) return auth.error;

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return errorResponse("داده نامعتبر است", 400);
    }

    // Optional shortcut to update points per delivered order
    if (body.action === "SET_POINTS_PER_ORDER") {
      const val = Number(body.pointsPerDeliveredOrder);
      if (!Number.isSafeInteger(val) || val < 0 || val > 100000) {
        return errorResponse("امتیاز هر سفارش تحویل‌شده باید عدد صحیح بین ۰ تا ۱۰۰٬۰۰۰ باشد", 400);
      }
      await prisma.storeSetting.upsert({
        where: { id: 1 },
        update: { pointsPerDeliveredOrder: val },
        create: { id: 1, pointsPerDeliveredOrder: val },
      });
      return successResponse({ pointsPerDeliveredOrder: val });
    }

    const minPoints = Number(body.minPoints);
    const rewardType: LoyaltyRewardType =
      body.rewardType === "FIXED_COUPON" ? "FIXED_COUPON" : "PERCENT_COUPON";
    const isActive = body.isActive === undefined ? true : Boolean(body.isActive);
    const label =
      typeof body.label === "string" && body.label.trim()
        ? body.label.trim().slice(0, 100)
        : null;

    if (!Number.isSafeInteger(minPoints) || minPoints < 1 || minPoints > MAX_INT32) {
      return errorResponse("آستانه امتیاز باید عدد صحیح مثبت باشد", 400);
    }

    let discountPercent: number | null = null;
    let discountAmount: number | null = null;

    if (rewardType === "PERCENT_COUPON") {
      const pct = Number(body.discountPercent ?? body.percent);
      if (!Number.isSafeInteger(pct) || pct < 1 || pct > 99) {
        return errorResponse("درصد تخفیف باید عدد صحیح بین ۱ تا ۹۹ باشد", 400);
      }
      discountPercent = pct;
    } else {
      const amt = Number(body.discountAmount);
      if (!Number.isFinite(amt) || amt <= 0) {
        return errorResponse("مبلغ تخفیف ثابت باید بزرگ‌تر از صفر باشد", 400);
      }
      discountAmount = Math.round(amt);
    }

    if (isActive) {
      const conflict = await prisma.loyaltyPointRewardRule.findFirst({
        where: { isActive: true, minPoints },
        select: { id: true },
      });
      if (conflict) {
        return errorResponse("برای این آستانه امتیاز یک قاعده فعال دیگر وجود دارد", 409);
      }
    }

    const created = await prisma.loyaltyPointRewardRule.create({
      data: {
        minPoints,
        rewardType,
        discountPercent,
        discountAmount,
        label,
        isActive,
      },
      include: { _count: { select: { coupons: true } } },
    });

    return successResponse({ rule: serializeRule(created) }, 201);
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return errorResponse("برای این آستانه امتیاز یک قاعده فعال دیگر وجود دارد", 409);
    }
    console.error("POST /api/admin/loyalty-point-rules error:", error);
    return errorResponse("خطا در ثبت قاعده امتیاز و جایزه", 500);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const auth = await requireAdmin();
    if (auth.error) return auth.error;

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return errorResponse("داده نامعتبر است", 400);
    }

    const id = Number(body.id);
    if (!Number.isSafeInteger(id) || id <= 0) {
      return errorResponse("شناسه قاعده نامعتبر است", 400);
    }

    const existing = await prisma.loyaltyPointRewardRule.findUnique({ where: { id } });
    if (!existing) {
      return errorResponse("قاعده امتیاز یافت نشد", 404);
    }

    const nextMinPoints =
      body.minPoints !== undefined ? Number(body.minPoints) : existing.minPoints;
    if (!Number.isSafeInteger(nextMinPoints) || nextMinPoints < 1 || nextMinPoints > MAX_INT32) {
      return errorResponse("آستانه امتیاز باید عدد صحیح مثبت باشد", 400);
    }

    const nextRewardType: LoyaltyRewardType =
      body.rewardType === "FIXED_COUPON" || body.rewardType === "PERCENT_COUPON"
        ? body.rewardType
        : existing.rewardType;

    const nextIsActive =
      typeof body.isActive === "boolean" ? body.isActive : existing.isActive;

    const nextLabel =
      body.label !== undefined
        ? typeof body.label === "string" && body.label.trim()
          ? body.label.trim().slice(0, 100)
          : null
        : existing.label;

    let nextDiscountPercent = existing.discountPercent;
    let nextDiscountAmount = existing.discountAmount;

    if (nextRewardType === "PERCENT_COUPON") {
      const rawPct =
        body.discountPercent !== undefined
          ? body.discountPercent
          : body.percent !== undefined
            ? body.percent
            : existing.discountPercent;
      const pct = Number(rawPct);
      if (!Number.isSafeInteger(pct) || pct < 1 || pct > 99) {
        return errorResponse("درصد تخفیف باید عدد صحیح بین ۱ تا ۹۹ باشد", 400);
      }
      nextDiscountPercent = pct;
      nextDiscountAmount = null;
    } else {
      const rawAmt =
        body.discountAmount !== undefined
          ? body.discountAmount
          : existing.discountAmount;
      const amt = Number(rawAmt);
      if (!Number.isFinite(amt) || amt <= 0) {
        return errorResponse("مبلغ تخفیف ثابت باید بزرگ‌تر از صفر باشد", 400);
      }
      nextDiscountAmount = Math.round(amt);
      nextDiscountPercent = null;
    }

    if (nextIsActive) {
      const conflict = await prisma.loyaltyPointRewardRule.findFirst({
        where: { isActive: true, minPoints: nextMinPoints, id: { not: id } },
        select: { id: true },
      });
      if (conflict) {
        return errorResponse("برای این آستانه امتیاز یک قاعده فعال دیگر وجود دارد", 409);
      }
    }

    const updated = await prisma.loyaltyPointRewardRule.update({
      where: { id },
      data: {
        minPoints: nextMinPoints,
        rewardType: nextRewardType,
        discountPercent: nextDiscountPercent,
        discountAmount: nextDiscountAmount,
        label: nextLabel,
        isActive: nextIsActive,
      },
      include: { _count: { select: { coupons: true } } },
    });

    return successResponse({ rule: serializeRule(updated) });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return errorResponse("برای این آستانه امتیاز یک قاعده فعال دیگر وجود دارد", 409);
    }
    console.error("PATCH /api/admin/loyalty-point-rules error:", error);
    return errorResponse("خطا در ویرایش قاعده امتیاز", 500);
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const auth = await requireAdmin();
    if (auth.error) return auth.error;

    const id = Number(new URL(req.url).searchParams.get("id"));
    if (!Number.isSafeInteger(id) || id <= 0) {
      return errorResponse("شناسه قاعده نامعتبر است", 400);
    }

    const existing = await prisma.loyaltyPointRewardRule.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!existing) {
      return errorResponse("قاعده امتیاز یافت نشد", 404);
    }

    await prisma.loyaltyPointRewardRule.delete({ where: { id } });
    return successResponse({ deleted: true });
  } catch (error) {
    console.error("DELETE /api/admin/loyalty-point-rules error:", error);
    return errorResponse("خطا در حذف قاعده امتیاز", 500);
  }
}
