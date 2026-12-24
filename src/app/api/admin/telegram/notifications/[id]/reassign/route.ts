import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { getActorLabel, getFreshSession } from "@/lib/auth-server";
import {
  successResponse,
  errorResponse,
  unauthorizedResponse,
} from "@/lib/apiResponse";
import { sanitizeOrderNotification } from "@/lib/telegram-notifications";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const session = await getFreshSession();
    if (!session) return unauthorizedResponse();
    if (!session.isAdmin) {
      return errorResponse("دسترسی مدیر لازم است", 403);
    }

    const { id } = await params;
    const notifId = Number(id);
    if (!Number.isSafeInteger(notifId) || notifId <= 0) {
      return errorResponse("شناسه اعلان نامعتبر است", 400);
    }

    const body = await req.json().catch(() => ({}));
    const targetDestId =
      body?.destinationId !== undefined ? Number(body.destinationId) : null;
    const confirmUnknownReassign = Boolean(body?.confirmUnknownReassign);

    const existing = await prisma.orderNotification.findUnique({
      where: { id: notifId },
    });
    if (!existing) {
      return errorResponse("اعلان سفارش یافت نشد", 404);
    }

    if (existing.status === "SENT" || existing.telegramMessageId) {
      return errorResponse(
        "اعلان ارسال‌شده و تأییدشده قابل انتقال به مقصد جدید نیست",
        409,
      );
    }

    if (existing.status === "SENDING") {
      return errorResponse(
        "اعلان هم‌اکنون در حال ارسال است؛ لطفاً چند لحظه صبر کنید",
        409,
      );
    }

    if (existing.status === "UNKNOWN" && !confirmUnknownReassign) {
      return errorResponse(
        "نتیجه ارسال قبلی نامعلوم است؛ انتقال به مقصد جدید نیازمند تأیید صریح مدیر است.",
        409,
      );
    }

    const destination = targetDestId
      ? await prisma.telegramDestination.findFirst({
          where: { id: targetDestId, status: "APPROVED" },
        })
      : await prisma.telegramDestination.findFirst({
          where: { status: "APPROVED", isActive: true },
        });

    if (!destination) {
      return errorResponse("مقصد تأییدشده/فعال برای انتقال یافت نشد", 400);
    }

    const previousName = existing.destinationNameSnapshot || "بدون مقصد";
    const updated = await prisma.orderNotification.update({
      where: { id: notifId },
      data: {
        destinationId: destination.id,
        destinationNameSnapshot: destination.displayName,
        destinationTypeSnapshot: destination.type,
        destinationChatIdSnapshot: destination.chatId,
        reassignedFromName: previousName,
        reassignedAt: new Date(),
        reassignedByLabel: getActorLabel(session),
        status: "DEFERRED",
        lastErrorCode: "REASSIGNED_READY",
        lastError: `با اقدام صریح مدیر از «${previousName}» به «${destination.displayName}» منتقل شد و آماده ارسال است.`,
      },
    });

    return successResponse({
      notification: sanitizeOrderNotification(updated),
    });
  } catch (error) {
    console.error("POST /api/admin/telegram/notifications/[id]/reassign error:", error);
    return errorResponse("خطا در انتقال اعلان به مقصد جدید", 500);
  }
}
