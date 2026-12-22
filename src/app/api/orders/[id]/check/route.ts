import { NextRequest } from "next/server";
import { PaymentStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getFreshSession } from "@/lib/auth-server";
import {
  successResponse,
  errorResponse,
  unauthorizedResponse,
} from "@/lib/apiResponse";
import { maskCheckNumber, sanitizeCheckSubmission } from "@/lib/credit";

export async function POST(
  req: NextRequest,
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

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return errorResponse("داده نامعتبر است", 400);
    }

    const checkNumber =
      typeof body.checkNumber === "string" ? body.checkNumber.trim() : "";
    const checkAmount = Number(body.checkAmount);
    const checkDueDate =
      typeof body.checkDueDate === "string" && body.checkDueDate.trim()
        ? new Date(body.checkDueDate)
        : null;
    const bankName =
      typeof body.bankName === "string" && body.bankName.trim()
        ? body.bankName.trim()
        : null;

    if (checkNumber.length < 4 || checkNumber.length > 32) {
      return errorResponse("شناسه/شماره چک معتبر نیست", 400);
    }
    if (!Number.isFinite(checkAmount) || checkAmount <= 0) {
      return errorResponse("مبلغ چک معتبر نیست", 400);
    }
    if (!checkDueDate || Number.isNaN(checkDueDate.getTime())) {
      return errorResponse("تاریخ سررسید چک معتبر نیست", 400);
    }

    const updatedOrder = await prisma.$transaction(async (tx) => {
      const order = await tx.order.findUnique({
        where: { id: orderId },
        include: { checkSubmission: true },
      });
      if (!order) {
        return { error: errorResponse("سفارش یافت نشد", 404) };
      }
      if (order.userId !== session.userId) {
        return { error: errorResponse("دسترسی مجاز نیست", 403) };
      }
      if (order.paymentMethod !== "CHECK") {
        return { error: errorResponse("روش پرداخت این سفارش چکی نیست", 400) };
      }
      if (order.status === "CANCELLED") {
        return { error: errorResponse("سفارش لغو شده است", 400) };
      }
      if (order.checkSubmission && order.checkSubmission.status === "APPROVED") {
        return { error: errorResponse("چک این سفارش قبلاً تأیید شده است", 400) };
      }
      if (Math.abs(checkAmount - order.total) > 0.01) {
        return {
          error: errorResponse(
            "مبلغ چک باید با مبلغ نهایی سفارش برابر باشد",
            400,
          ),
        };
      }

      if (order.checkSubmission) {
        await tx.checkSubmission.update({
          where: { id: order.checkSubmission.id },
          data: {
            checkNumber,
            amount: order.total,
            dueDate: checkDueDate,
            bankName,
            status: "PENDING",
            rejectionReason: null,
            reviewedBy: null,
            reviewedAt: null,
          },
        });
      } else {
        await tx.checkSubmission.create({
          data: {
            orderId: order.id,
            userId: session.userId,
            checkNumber,
            amount: order.total,
            dueDate: checkDueDate,
            bankName,
            status: "PENDING",
          },
        });
      }

      const nextOrder = await tx.order.update({
        where: { id: order.id },
        data: {
          paymentStatus: PaymentStatus.CHECK_PENDING,
          statusHistory: {
            create: {
              status: order.status,
              actor: "مشتری",
              note: `اصلاح و ارسال مجدد چک (${maskCheckNumber(checkNumber)})`,
            },
          },
        },
        include: {
          items: { include: { product: true } },
          statusHistory: { orderBy: { createdAt: "asc" } },
          checkSubmission: {
            include: { reviews: { orderBy: { createdAt: "asc" } } },
          },
        },
      });

      return { order: nextOrder };
    });

    if ("error" in updatedOrder && updatedOrder.error) {
      return updatedOrder.error;
    }

    return successResponse({
      order: {
        ...updatedOrder.order,
        checkSubmission: sanitizeCheckSubmission(
          updatedOrder.order.checkSubmission,
          true,
        ),
      },
    });
  } catch (error) {
    console.error("POST /api/orders/[id]/check error:", error);
    return errorResponse("خطا در ثبت اطلاعات چک", 500);
  }
}
