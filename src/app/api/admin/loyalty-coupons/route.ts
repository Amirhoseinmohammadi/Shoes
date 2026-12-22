import { randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import { getFreshSession } from "@/lib/auth-server";
import { prisma } from "@/lib/prisma";
import {
  errorResponse,
  successResponse,
  unauthorizedResponse,
} from "@/lib/apiResponse";

export async function POST(request: Request) {
  const session = await getFreshSession();
  if (!session) return unauthorizedResponse();
  if (!session.isAdmin) return errorResponse("دسترسی مدیر لازم است", 403);
  const body = await request.json().catch(() => null);
  const { userId, minOrders, percent } = body ?? {};
  if (
    ![userId, minOrders, percent].every(
      (n) => Number.isSafeInteger(n) && n > 0 && n <= 2147483647,
    ) ||
    percent > 99
  )
    return errorResponse("آستانه باید مثبت و درصد تخفیف بین ۱ تا ۹۹ باشد", 400);
  try {
    const customer = await prisma.user.findUnique({
      where: { id: userId },
      select: { successfulOrdersCount: true },
    });
    if (!customer) return errorResponse("مشتری یافت نشد", 404);
    if (customer.successfulOrdersCount < minOrders)
      return errorResponse("تعداد سفارش موفق به آستانه نرسیده است", 400);
    const coupon = await prisma.loyaltyCoupon.create({
      data: {
        userId,
        minOrders,
        percent,
        source: "MANUAL",
        code: "SH-" + randomUUID().slice(0, 8).toUpperCase(),
      },
      select: {
        id: true,
        code: true,
        minOrders: true,
        percent: true,
        source: true,
        createdAt: true,
      },
    });
    return successResponse({ coupon }, 201);
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    )
      return errorResponse("برای این آستانه قبلاً کد صادر شده است", 409);
    return errorResponse("صدور کد انجام نشد", 500);
  }
}
