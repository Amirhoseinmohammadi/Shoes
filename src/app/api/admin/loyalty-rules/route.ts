import { NextRequest } from "next/server";
import { Prisma } from "@prisma/client";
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
  minOrders: number;
  percent: number;
  label: string | null;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  _count?: { coupons: number };
}) {
  return {
    id: rule.id,
    minOrders: rule.minOrders,
    percent: rule.percent,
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

    const rules = await prisma.loyaltyDiscountRule.findMany({
      orderBy: [{ minOrders: "asc" }, { id: "asc" }],
      include: { _count: { select: { coupons: true } } },
    });

    return successResponse({ rules: rules.map(serializeRule) });
  } catch (error) {
    console.error("GET /api/admin/loyalty-rules error:", error);
    return errorResponse("خطا در دریافت قواعد تخفیف خودکار", 500);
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

    const minOrders = Number(body.minOrders);
    const percent = Number(body.percent);
    const isActive =
      body.isActive === undefined ? true : Boolean(body.isActive);
    const label =
      typeof body.label === "string" && body.label.trim()
        ? body.label.trim().slice(0, 80)
        : null;

    if (
      !Number.isSafeInteger(minOrders) ||
      minOrders < 1 ||
      minOrders > MAX_INT32
    ) {
      return errorResponse(
        "تعداد سفارش موفق (آستانه) باید عدد صحیح مثبت باشد",
        400,
      );
    }

    if (!Number.isSafeInteger(percent) || percent < 1 || percent > 99) {
      return errorResponse("درصد تخفیف باید عدد صحیح بین ۱ تا ۹۹ باشد", 400);
    }

    if (body.isActive !== undefined && typeof body.isActive !== "boolean") {
      return errorResponse("وضعیت فعال‌بودن نامعتبر است", 400);
    }

    if (isActive) {
      const conflict = await prisma.loyaltyDiscountRule.findFirst({
        where: { isActive: true, minOrders },
        select: { id: true },
      });
      if (conflict) {
        return errorResponse(
          "برای این آستانه یک قاعدهٔ فعال دیگر وجود دارد",
          409,
        );
      }
    }

    const created = await prisma.loyaltyDiscountRule.create({
      data: { minOrders, percent, label, isActive },
      include: { _count: { select: { coupons: true } } },
    });

    return successResponse({ rule: serializeRule(created) }, 201);
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return errorResponse(
        "برای این آستانه یک قاعدهٔ فعال دیگر وجود دارد",
        409,
      );
    }
    console.error("POST /api/admin/loyalty-rules error:", error);
    return errorResponse("خطا در ثبت قاعده تخفیف خودکار", 500);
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

    const hasMinOrders = body.minOrders !== undefined;
    const hasPercent = body.percent !== undefined;
    const hasIsActive = body.isActive !== undefined;
    const hasLabel = body.label !== undefined;

    if (!hasMinOrders && !hasPercent && !hasIsActive && !hasLabel) {
      return errorResponse("هیچ تغییری برای ثبت ارسال نشده است", 400);
    }

    let nextMinOrders: number | undefined;
    if (hasMinOrders) {
      nextMinOrders = Number(body.minOrders);
      if (
        !Number.isSafeInteger(nextMinOrders) ||
        nextMinOrders < 1 ||
        nextMinOrders > MAX_INT32
      ) {
        return errorResponse(
          "تعداد سفارش موفق (آستانه) باید عدد صحیح مثبت باشد",
          400,
        );
      }
    }

    let nextPercent: number | undefined;
    if (hasPercent) {
      nextPercent = Number(body.percent);
      if (
        !Number.isSafeInteger(nextPercent) ||
        nextPercent < 1 ||
        nextPercent > 99
      ) {
        return errorResponse("درصد تخفیف باید عدد صحیح بین ۱ تا ۹۹ باشد", 400);
      }
    }

    if (hasIsActive && typeof body.isActive !== "boolean") {
      return errorResponse("وضعیت فعال‌بودن نامعتبر است", 400);
    }

    const nextLabel =
      hasLabel
        ? typeof body.label === "string" && body.label.trim()
          ? body.label.trim().slice(0, 80)
          : null
        : undefined;

    const existing = await prisma.loyaltyDiscountRule.findUnique({
      where: { id },
    });
    if (!existing) {
      return errorResponse("قاعده تخفیف یافت نشد", 404);
    }

    const effectiveMinOrders = nextMinOrders ?? existing.minOrders;
    const effectiveIsActive = hasIsActive
      ? (body.isActive as boolean)
      : existing.isActive;

    if (effectiveIsActive) {
      const conflict = await prisma.loyaltyDiscountRule.findFirst({
        where: {
          isActive: true,
          minOrders: effectiveMinOrders,
          id: { not: id },
        },
        select: { id: true },
      });
      if (conflict) {
        return errorResponse(
          "برای این آستانه یک قاعدهٔ فعال دیگر وجود دارد",
          409,
        );
      }
    }

    const updated = await prisma.loyaltyDiscountRule.update({
      where: { id },
      data: {
        ...(nextMinOrders !== undefined ? { minOrders: nextMinOrders } : {}),
        ...(nextPercent !== undefined ? { percent: nextPercent } : {}),
        ...(hasIsActive ? { isActive: body.isActive as boolean } : {}),
        ...(nextLabel !== undefined ? { label: nextLabel } : {}),
      },
      include: { _count: { select: { coupons: true } } },
    });

    return successResponse({ rule: serializeRule(updated) });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return errorResponse(
        "برای این آستانه یک قاعدهٔ فعال دیگر وجود دارد",
        409,
      );
    }
    console.error("PATCH /api/admin/loyalty-rules error:", error);
    return errorResponse("خطا در ویرایش قاعده تخفیف خودکار", 500);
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

    const existing = await prisma.loyaltyDiscountRule.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!existing) {
      return errorResponse("قاعده تخفیف یافت نشد", 404);
    }

    await prisma.loyaltyDiscountRule.delete({ where: { id } });
    return successResponse({ deleted: true });
  } catch (error) {
    console.error("DELETE /api/admin/loyalty-rules error:", error);
    return errorResponse("خطا در حذف قاعده تخفیف خودکار", 500);
  }
}
