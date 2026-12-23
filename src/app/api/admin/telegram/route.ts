import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { getFreshSession } from "@/lib/auth-server";
import {
  successResponse,
  errorResponse,
  unauthorizedResponse,
} from "@/lib/apiResponse";
import { getTelegramBotConfigStatus } from "@/lib/telegram-notifications";

export const dynamic = "force-dynamic";

async function requireAdmin() {
  const session = await getFreshSession();
  if (!session) return { error: unauthorizedResponse() };
  if (!session.isAdmin) {
    return { error: errorResponse("دسترسی مدیر لازم است", 403) };
  }
  return { session };
}

export async function GET() {
  try {
    const auth = await requireAdmin();
    if (auth.error) return auth.error;

    // Lazily expire stale pending pairing codes for accurate display
    await prisma.telegramPairingCode.updateMany({
      where: { status: "PENDING", expiresAt: { lte: new Date() } },
      data: { status: "EXPIRED" },
    });

    const [setting, destinations, pairingCodes, notifications] =
      await Promise.all([
        prisma.storeSetting.findUnique({
          where: { id: 1 },
          select: { orderNotifications: true, telegramBot: true },
        }),
        prisma.telegramDestination.findMany({
          orderBy: [{ isActive: "desc" }, { status: "asc" }, { updatedAt: "desc" }],
          select: {
            id: true,
            type: true,
            displayName: true,
            username: true,
            status: true,
            isActive: true,
            approvedAt: true,
            approvedByLabel: true,
            lastTestAt: true,
            lastTestStatus: true,
            lastTestError: true,
            createdAt: true,
            updatedAt: true,
            // Numeric chatId is intentionally summarized (last 4 digits) in UI list
            chatId: true,
          },
        }),
        prisma.telegramPairingCode.findMany({
          orderBy: { createdAt: "desc" },
          take: 12,
          select: {
            id: true,
            type: true,
            codePrefix: true,
            status: true,
            expiresAt: true,
            consumedAt: true,
            createdByLabel: true,
            resultingDestinationId: true,
            createdAt: true,
          },
        }),
        prisma.orderNotification.findMany({
          orderBy: { createdAt: "desc" },
          take: 50,
          select: {
            id: true,
            orderId: true,
            status: true,
            destinationId: true,
            destinationNameSnapshot: true,
            destinationTypeSnapshot: true,
            reassignedFromName: true,
            reassignedAt: true,
            reassignedByLabel: true,
            totalCartons: true,
            totalPairs: true,
            telegramMessageId: true,
            attemptCount: true,
            lastAttemptAt: true,
            sentAt: true,
            lastErrorCode: true,
            lastError: true,
            createdAt: true,
            updatedAt: true,
            order: {
              select: {
                id: true,
                trackingCode: true,
                customerName: true,
                total: true,
                paymentMethod: true,
                paymentTermLabel: true,
                status: true,
              },
            },
          },
        }),
      ]);

    const safeDestinations = destinations.map((d) => ({
      id: d.id,
      type: d.type,
      displayName: d.displayName,
      username: d.username,
      chatIdMasked:
        d.chatId.length > 4
          ? `${"•".repeat(Math.min(6, d.chatId.length - 4))}${d.chatId.slice(-4)}`
          : "••••",
      status: d.status,
      isActive: d.isActive,
      approvedAt: d.approvedAt,
      approvedByLabel: d.approvedByLabel,
      lastTestAt: d.lastTestAt,
      lastTestStatus: d.lastTestStatus,
      lastTestError: d.lastTestError,
      createdAt: d.createdAt,
      updatedAt: d.updatedAt,
    }));

    return successResponse({
      orderNotifications: setting?.orderNotifications ?? true,
      config: getTelegramBotConfigStatus(setting?.telegramBot),
      destinations: safeDestinations,
      pairingCodes,
      notifications,
    });
  } catch (error) {
    console.error("GET /api/admin/telegram error:", error);
    return errorResponse("خطا در دریافت وضعیت اعلان‌های تلگرام", 500);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const auth = await requireAdmin();
    if (auth.error) return auth.error;

    const body = await req.json().catch(() => null);
    if (!body || typeof body.orderNotifications !== "boolean") {
      return errorResponse("مقدار وضعیت اعلان نامعتبر است", 400);
    }

    const updated = await prisma.storeSetting.upsert({
      where: { id: 1 },
      update: { orderNotifications: body.orderNotifications },
      create: { id: 1, orderNotifications: body.orderNotifications },
      select: { orderNotifications: true },
    });

    return successResponse({ orderNotifications: updated.orderNotifications });
  } catch (error) {
    console.error("PATCH /api/admin/telegram error:", error);
    return errorResponse("خطا در ذخیره تنظیمات تلگرام", 500);
  }
}
