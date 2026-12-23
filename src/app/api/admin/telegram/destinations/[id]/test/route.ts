import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { getActorLabel, getFreshSession } from "@/lib/auth-server";
import {
  successResponse,
  errorResponse,
  unauthorizedResponse,
} from "@/lib/apiResponse";
import { sendTelegramMessage } from "@/lib/telegram-notifications";

export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const session = await getFreshSession();
    if (!session) return unauthorizedResponse();
    if (!session.isAdmin) {
      return errorResponse("دسترسی مدیر لازم است", 403);
    }

    const { id } = await params;
    const destId = Number(id);
    if (!Number.isSafeInteger(destId) || destId <= 0) {
      return errorResponse("شناسه مقصد نامعتبر است", 400);
    }

    const dest = await prisma.telegramDestination.findUnique({
      where: { id: destId },
    });
    if (!dest) {
      return errorResponse("مقصد تلگرام یافت نشد", 404);
    }
    if (dest.status !== "APPROVED") {
      return errorResponse(
        "پیام آزمایشی فقط پس از تأیید مقصد توسط مدیر قابل ارسال است",
        400,
      );
    }

    const timestamp = new Date().toLocaleString("fa-IR");
    const text = [
      "پیام آزمایشی آرتمان شوز",
      `مقصد: ${dest.displayName}`,
      `ارسال‌کننده: ${getActorLabel(session)}`,
      `زمان: ${timestamp}`,
      "اگر این پیام را دریافت کرده‌اید، اتصال تلگرام به‌درستی برقرار است.",
    ].join("\n");

    const result = await sendTelegramMessage(dest.chatId, text);
    const testedAt = new Date();

    await prisma.telegramDestination.update({
      where: { id: destId },
      data: {
        lastTestAt: testedAt,
        lastTestStatus: result.status,
        lastTestError: result.error,
      },
    });

    return successResponse({
      status: result.status,
      messageId: result.messageId,
      error: result.error,
      errorCode: result.errorCode,
      testedAt,
    });
  } catch (error) {
    console.error("POST /api/admin/telegram/destinations/[id]/test error:", error);
    return errorResponse("خطا در ارسال پیام آزمایشی", 500);
  }
}
