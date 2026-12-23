import { NextRequest } from "next/server";
import { TelegramDestinationType } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getActorLabel, getFreshSession } from "@/lib/auth-server";
import {
  successResponse,
  errorResponse,
  unauthorizedResponse,
} from "@/lib/apiResponse";
import {
  buildPairingInstructions,
  generatePairingToken,
  getTelegramBotUsername,
} from "@/lib/telegram-notifications";

export async function POST(req: NextRequest) {
  try {
    const session = await getFreshSession();
    if (!session) return unauthorizedResponse();
    if (!session.isAdmin) {
      return errorResponse("دسترسی مدیر لازم است", 403);
    }

    const body = await req.json().catch(() => null);
    const type: TelegramDestinationType =
      body?.type === "GROUP" ? "GROUP" : body?.type === "PRIVATE" ? "PRIVATE" : "PRIVATE";

    if (body?.type !== undefined && body.type !== "PRIVATE" && body.type !== "GROUP") {
      return errorResponse("نوع مقصد نامعتبر است", 400);
    }

    const setting = await prisma.storeSetting.findUnique({
      where: { id: 1 },
      select: { telegramBot: true },
    });
    const botUsername =
      getTelegramBotUsername() ||
      (setting?.telegramBot ? setting.telegramBot.replace(/^@+/, "").trim() || null : null);

    const { rawCode, tokenHash, codePrefix, expiresAt } = generatePairingToken(type);
    const created = await prisma.telegramPairingCode.create({
      data: {
        type,
        tokenHash,
        codePrefix,
        status: "PENDING",
        expiresAt,
        createdByUserId: session.userId,
        createdByLabel: getActorLabel(session),
      },
      select: {
        id: true,
        type: true,
        codePrefix: true,
        status: true,
        expiresAt: true,
        createdAt: true,
      },
    });

    const instructions = buildPairingInstructions(type, rawCode, botUsername);

    return successResponse(
      {
        pairing: {
          ...created,
          ...instructions,
          botUsername,
        },
      },
      201,
    );
  } catch (error) {
    console.error("POST /api/admin/telegram/pairing error:", error);
    return errorResponse("خطا در تولید کد اتصال یک‌بارمصرف", 500);
  }
}
