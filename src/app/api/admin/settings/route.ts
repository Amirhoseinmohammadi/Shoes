import { NextRequest } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getFreshSession } from "@/lib/auth-server";
import {
  successResponse,
  errorResponse,
  unauthorizedResponse,
} from "@/lib/apiResponse";
import { DEFAULT_PALETTE, sanitizePalette } from "@/lib/pricing";

async function ensureStoreSetting() {
  return prisma.storeSetting.upsert({
    where: { id: 1 },
    update: {},
    create: {
      id: 1,
      publishedPalette: DEFAULT_PALETTE as unknown as Prisma.InputJsonValue,
    },
  });
}

export async function GET() {
  try {
    const session = await getFreshSession();
    if (!session) {
      return unauthorizedResponse();
    }
    if (!session.isAdmin) {
      return errorResponse("دسترسی مدیر لازم است", 403);
    }

    const setting = await ensureStoreSetting();
    return successResponse({
      settings: {
        ...setting,
        publishedPalette:
          sanitizePalette(setting.publishedPalette) ?? DEFAULT_PALETTE,
        previewPalette: sanitizePalette(setting.previewPalette),
        previousPalette: sanitizePalette(setting.previousPalette),
      },
    });
  } catch (error) {
    console.error("GET /api/admin/settings error:", error);
    return errorResponse("خطا در دریافت تنظیمات", 500);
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

    const current = await ensureStoreSetting();
    const action = typeof body.action === "string" ? body.action : "SAVE_GENERAL";

    if (action === "PREVIEW_PALETTE") {
      const palette = sanitizePalette(body.palette);
      if (!palette) {
        return errorResponse("کد رنگ هگز نامعتبر است", 400);
      }
      const updated = await prisma.storeSetting.update({
        where: { id: 1 },
        data: { previewPalette: palette as unknown as Prisma.InputJsonValue },
      });
      return successResponse({ settings: updated });
    }

    if (action === "PUBLISH_PALETTE") {
      const nextPalette =
        sanitizePalette(body.palette) ??
        sanitizePalette(current.previewPalette) ??
        DEFAULT_PALETTE;
      const prevPublished =
        sanitizePalette(current.publishedPalette) ?? DEFAULT_PALETTE;

      const updated = await prisma.storeSetting.update({
        where: { id: 1 },
        data: {
          previousPalette: prevPublished as unknown as Prisma.InputJsonValue,
          publishedPalette: nextPalette as unknown as Prisma.InputJsonValue,
          previewPalette: Prisma.JsonNull,
        },
      });
      return successResponse({ settings: updated });
    }

    if (action === "ROLLBACK_PALETTE") {
      const rollbackTarget = sanitizePalette(current.previousPalette);
      if (!rollbackTarget) {
        return errorResponse("پالت قبلی برای بازگردانی وجود ندارد", 400);
      }
      const currPublished =
        sanitizePalette(current.publishedPalette) ?? DEFAULT_PALETTE;
      const updated = await prisma.storeSetting.update({
        where: { id: 1 },
        data: {
          publishedPalette: rollbackTarget as unknown as Prisma.InputJsonValue,
          previousPalette: currPublished as unknown as Prisma.InputJsonValue,
          previewPalette: Prisma.JsonNull,
        },
      });
      return successResponse({ settings: updated });
    }

    if (action === "RESET_PALETTE") {
      const currPublished =
        sanitizePalette(current.publishedPalette) ?? DEFAULT_PALETTE;
      const updated = await prisma.storeSetting.update({
        where: { id: 1 },
        data: {
          previousPalette: currPublished as unknown as Prisma.InputJsonValue,
          publishedPalette: DEFAULT_PALETTE as unknown as Prisma.InputJsonValue,
          previewPalette: Prisma.JsonNull,
        },
      });
      return successResponse({ settings: updated });
    }

    const shippingFee =
      body.shippingFee !== undefined
        ? Number(body.shippingFee)
        : current.shippingFee;
    if (!Number.isFinite(shippingFee) || shippingFee < 0) {
      return errorResponse("هزینه ارسال نمی‌تواند منفی باشد", 400);
    }

    const updated = await prisma.storeSetting.update({
      where: { id: 1 },
      data: {
        storeName:
          typeof body.storeName === "string" && body.storeName.trim()
            ? body.storeName.trim()
            : current.storeName,
        supportPhone:
          typeof body.supportPhone === "string" && body.supportPhone.trim()
            ? body.supportPhone.trim()
            : current.supportPhone,
        shippingFee,
        telegramBot:
          typeof body.telegramBot === "string" && body.telegramBot.trim()
            ? body.telegramBot.trim()
            : current.telegramBot,
        orderNotifications:
          typeof body.orderNotifications === "boolean"
            ? body.orderNotifications
            : current.orderNotifications,
      },
    });

    return successResponse({ settings: updated });
  } catch (error) {
    console.error("PATCH /api/admin/settings error:", error);
    return errorResponse("خطا در ذخیره تنظیمات", 500);
  }
}
