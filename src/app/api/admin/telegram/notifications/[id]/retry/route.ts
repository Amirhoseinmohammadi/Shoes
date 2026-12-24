import { NextRequest } from "next/server";
import { getFreshSession } from "@/lib/auth-server";
import {
  successResponse,
  errorResponse,
  unauthorizedResponse,
} from "@/lib/apiResponse";
import {
  dispatchOrderNotification,
  sanitizeOrderNotification,
} from "@/lib/telegram-notifications";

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
    const confirmUnknownRetry = Boolean(body?.confirmUnknownRetry);

    const outcome = await dispatchOrderNotification(notifId, {
      confirmUnknownRetry,
      forceEvenIfDisabled: true,
    });

    if (!outcome.notification) {
      return errorResponse("اعلان سفارش یافت نشد", 404);
    }

    if (outcome.alreadySent) {
      return successResponse({
        alreadySent: true,
        attempted: false,
        message: "این پیام قبلاً توسط تلگرام تأیید شده و دوباره ارسال نشد.",
        notification: sanitizeOrderNotification(outcome.notification),
      });
    }

    if (outcome.blockedUnknown) {
      return errorResponse(
        "نتیجه ارسال قبلی نامعلوم است و ممکن است پیام تحویل شده باشد. ابتدا مقصد را بررسی کنید و در صورت اطمینان، ارسال مجدد را صراحتاً تأیید کنید.",
        409,
      );
    }

    return successResponse({
      alreadySent: false,
      attempted: outcome.attempted,
      status: outcome.status,
      notification: sanitizeOrderNotification(outcome.notification),
    });
  } catch (error) {
    console.error("POST /api/admin/telegram/notifications/[id]/retry error:", error);
    return errorResponse("خطا در تلاش مجدد ارسال اعلان", 500);
  }
}
