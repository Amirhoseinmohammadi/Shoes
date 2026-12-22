import { NextRequest } from "next/server";
import { CheckStatus, OrderStatus, PaymentStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getActorLabel, getFreshSession } from "@/lib/auth-server";
import {
  successResponse,
  errorResponse,
  unauthorizedResponse,
} from "@/lib/apiResponse";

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
    const statusParam = searchParams.get("status") as CheckStatus | null;

    const checks = await prisma.checkSubmission.findMany({
      where:
        statusParam && Object.values(CheckStatus).includes(statusParam)
          ? { status: statusParam }
          : undefined,
      include: {
        order: {
          select: {
            id: true,
            trackingCode: true,
            total: true,
            status: true,
            paymentStatus: true,
            customerName: true,
            customerPhone: true,
            createdAt: true,
          },
        },
        user: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            username: true,
            isVerified: true,
          },
        },
        reviews: {
          orderBy: { createdAt: "desc" },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    });

    return successResponse({ checks });
  } catch (error) {
    console.error("GET /api/admin/checks error:", error);
    return errorResponse("خطا در دریافت صف چک‌ها", 500);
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

    const checkId = Number(body.checkId);
    const action = body.action as "APPROVE" | "REJECT" | undefined;
    const reason = typeof body.reason === "string" ? body.reason.trim() : "";

    if (!Number.isInteger(checkId) || checkId <= 0) {
      return errorResponse("شناسه چک نامعتبر است", 400);
    }
    if (action !== "APPROVE" && action !== "REJECT") {
      return errorResponse("عملیات بررسی چک نامعتبر است", 400);
    }
    if (action === "REJECT" && !reason) {
      return errorResponse("ثبت دلیل رد چک الزامی است", 400);
    }

    const actor = getActorLabel(session);

    const result = await prisma.$transaction(
      async (tx) => {
        const existing = await tx.checkSubmission.findUnique({
          where: { id: checkId },
          include: {
            order: true,
            reviews: { orderBy: { createdAt: "desc" } },
          },
        });

        if (!existing) {
          return { notFound: true as const };
        }

        if (action === "APPROVE") {
          const claimed = await tx.checkSubmission.updateMany({
            where: {
              id: checkId,
              status: { not: CheckStatus.APPROVED },
            },
            data: {
              status: CheckStatus.APPROVED,
              rejectionReason: null,
              reviewedBy: actor,
              reviewedAt: new Date(),
            },
          });

          if (claimed.count === 0) {
            return { check: existing, idempotent: true as const };
          }

          await tx.checkReviewLog.create({
            data: {
              checkId,
              status: CheckStatus.APPROVED,
              reason: reason || "تأیید مدرک چک (وصول نهایی پس از سررسید)",
              actor,
            },
          });

          const nextOrderStatus =
            existing.order.status === OrderStatus.PENDING ||
            existing.order.status === OrderStatus.CONFIRMED
              ? OrderStatus.PROCESSING
              : existing.order.status;

          await tx.order.update({
            where: { id: existing.orderId },
            data: {
              paymentStatus: PaymentStatus.CHECK_APPROVED,
              status: nextOrderStatus,
              statusHistory: {
                create: {
                  status: nextOrderStatus,
                  actor,
                  note: "تأیید مدرک چک — ورود به آماده‌سازی (وصول به معنی پرداخت قطعی نیست)",
                },
              },
            },
          });
        } else {
          const claimed = await tx.checkSubmission.updateMany({
            where: {
              id: checkId,
              status: { not: CheckStatus.REJECTED },
            },
            data: {
              status: CheckStatus.REJECTED,
              rejectionReason: reason,
              reviewedBy: actor,
              reviewedAt: new Date(),
            },
          });

          if (claimed.count === 0 && existing.rejectionReason === reason) {
            return { check: existing, idempotent: true as const };
          }

          if (claimed.count === 0) {
            await tx.checkSubmission.update({
              where: { id: checkId },
              data: {
                rejectionReason: reason,
                reviewedBy: actor,
                reviewedAt: new Date(),
              },
            });
          }

          await tx.checkReviewLog.create({
            data: {
              checkId,
              status: CheckStatus.REJECTED,
              reason,
              actor,
            },
          });

          await tx.order.update({
            where: { id: existing.orderId },
            data: {
              paymentStatus: PaymentStatus.CHECK_REJECTED,
              statusHistory: {
                create: {
                  status: existing.order.status,
                  actor,
                  note: `رد چک: ${reason}`,
                },
              },
            },
          });
        }

        const refreshed = await tx.checkSubmission.findUnique({
          where: { id: checkId },
          include: {
            order: {
              select: {
                id: true,
                trackingCode: true,
                total: true,
                status: true,
                paymentStatus: true,
                customerName: true,
                customerPhone: true,
                createdAt: true,
              },
            },
            user: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                username: true,
                isVerified: true,
              },
            },
            reviews: {
              orderBy: { createdAt: "desc" },
            },
          },
        });

        return { check: refreshed, idempotent: false as const };
      },
      { isolationLevel: "Serializable" },
    );

    if ("notFound" in result) {
      return errorResponse("مدرک چک یافت نشد", 404);
    }

    return successResponse({
      check: result.check,
      idempotent: result.idempotent,
    });
  } catch (error) {
    console.error("PATCH /api/admin/checks error:", error);
    return errorResponse("خطا در ثبت نتیجه بررسی چک", 500);
  }
}
