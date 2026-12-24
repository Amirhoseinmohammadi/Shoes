import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { getFreshSession } from "@/lib/auth-server";
import {
  successResponse,
  errorResponse,
  unauthorizedResponse,
} from "@/lib/apiResponse";
import {
  PRESALE_META_ACTOR,
  sanitizeCheckSubmission,
} from "@/lib/credit";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const session = await getFreshSession();
    if (!session || typeof session.userId !== "number") {
      return unauthorizedResponse();
    }

    const { id } = await params;
    const orderId = Number(id);
    if (!Number.isInteger(orderId) || orderId <= 0) {
      return errorResponse("شناسه سفارش نامعتبر است", 400);
    }

    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: {
        items: {
          include: {
            product: {
              select: {
                id: true,
                name: true,
                brand: true,
                price: true,
                image: true,
              },
            },
          },
        },
        statusHistory: {
          where: {
            NOT: { actor: PRESALE_META_ACTOR },
          },
          orderBy: { createdAt: "asc" },
        },
        checkSubmission: {
          include: {
            reviews: {
              orderBy: { createdAt: "asc" },
            },
          },
        },
      },
    });

    if (!order) {
      return errorResponse("سفارش یافت نشد", 404);
    }

    if (order.userId !== session.userId && !session.isAdmin) {
      return errorResponse("دسترسی به سفارش کاربر دیگر مجاز نیست", 403);
    }

    return successResponse({
      order: {
        ...order,
        checkSubmission: sanitizeCheckSubmission(
          order.checkSubmission,
          !session.isAdmin,
        ),
      },
    });
  } catch (error) {
    console.error("GET /api/orders/[id] error:", error);
    return errorResponse("خطا در دریافت جزئیات سفارش", 500);
  }
}
