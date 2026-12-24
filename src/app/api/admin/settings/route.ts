import { NextRequest } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getFreshSession } from "@/lib/auth-server";
import {
  successResponse,
  errorResponse,
  unauthorizedResponse,
} from "@/lib/apiResponse";
import {
  DEFAULT_THEME_CONFIG,
  sanitizeThemeConfig,
  themeConfigToStoredPalette,
} from "@/lib/theme-system";

async function ensureStoreSetting() {
  return prisma.storeSetting.upsert({
    where: { id: 1 },
    update: {},
    create: {
      id: 1,
      storeName: "Artman Shoes",
      publishedPalette: themeConfigToStoredPalette(
        DEFAULT_THEME_CONFIG,
      ) as unknown as Prisma.InputJsonValue,
    },
  });
}

function formatSettingsResponse(setting: Awaited<ReturnType<typeof ensureStoreSetting>>) {
  const themeConfig =
    sanitizeThemeConfig(setting.publishedPalette) ?? DEFAULT_THEME_CONFIG;
  const previewThemeConfig = sanitizeThemeConfig(setting.previewPalette);
  const previousThemeConfig = sanitizeThemeConfig(setting.previousPalette);

  return {
    ...setting,
    themeConfig,
    previewThemeConfig,
    previousThemeConfig,
    publishedPalette: themeConfigToStoredPalette(themeConfig),
    previewPalette: previewThemeConfig
      ? themeConfigToStoredPalette(previewThemeConfig)
      : null,
    previousPalette: previousThemeConfig
      ? themeConfigToStoredPalette(previousThemeConfig)
      : null,
  };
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
      settings: formatSettingsResponse(setting),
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
      const config = sanitizeThemeConfig(body.themeConfig ?? body.palette);
      if (!config) {
        return errorResponse("کد رنگ HEX نامعتبر است. فرمت صحیح: ‎#RRGGBB", 400);
      }
      const updated = await prisma.storeSetting.update({
        where: { id: 1 },
        data: {
          previewPalette: themeConfigToStoredPalette(
            config,
          ) as unknown as Prisma.InputJsonValue,
        },
      });
      return successResponse({ settings: formatSettingsResponse(updated) });
    }

    if (action === "PUBLISH_PALETTE") {
      const incoming = body.themeConfig ?? body.palette;
      let nextConfig = incoming !== undefined ? sanitizeThemeConfig(incoming) : null;
      if (incoming !== undefined && !nextConfig) {
        return errorResponse("کد رنگ HEX نامعتبر است. فرمت صحیح: ‎#RRGGBB", 400);
      }
      if (!nextConfig) {
        nextConfig =
          sanitizeThemeConfig(current.previewPalette) ?? DEFAULT_THEME_CONFIG;
      }
      const prevPublished =
        sanitizeThemeConfig(current.publishedPalette) ?? DEFAULT_THEME_CONFIG;

      const updated = await prisma.storeSetting.update({
        where: { id: 1 },
        data: {
          previousPalette: themeConfigToStoredPalette(
            prevPublished,
          ) as unknown as Prisma.InputJsonValue,
          publishedPalette: themeConfigToStoredPalette(
            nextConfig,
          ) as unknown as Prisma.InputJsonValue,
          previewPalette: Prisma.JsonNull,
        },
      });
      return successResponse({ settings: formatSettingsResponse(updated) });
    }

    if (action === "ROLLBACK_PALETTE") {
      const rollbackTarget = sanitizeThemeConfig(current.previousPalette);
      if (!rollbackTarget) {
        return errorResponse("پالت قبلی برای بازگردانی وجود ندارد", 400);
      }
      const currPublished =
        sanitizeThemeConfig(current.publishedPalette) ?? DEFAULT_THEME_CONFIG;
      const updated = await prisma.storeSetting.update({
        where: { id: 1 },
        data: {
          publishedPalette: themeConfigToStoredPalette(
            rollbackTarget,
          ) as unknown as Prisma.InputJsonValue,
          previousPalette: themeConfigToStoredPalette(
            currPublished,
          ) as unknown as Prisma.InputJsonValue,
          previewPalette: Prisma.JsonNull,
        },
      });
      return successResponse({ settings: formatSettingsResponse(updated) });
    }

    if (action === "RESET_PALETTE") {
      const currPublished =
        sanitizeThemeConfig(current.publishedPalette) ?? DEFAULT_THEME_CONFIG;
      const updated = await prisma.storeSetting.update({
        where: { id: 1 },
        data: {
          previousPalette: themeConfigToStoredPalette(
            currPublished,
          ) as unknown as Prisma.InputJsonValue,
          publishedPalette: themeConfigToStoredPalette(
            DEFAULT_THEME_CONFIG,
          ) as unknown as Prisma.InputJsonValue,
          previewPalette: Prisma.JsonNull,
        },
      });
      return successResponse({ settings: formatSettingsResponse(updated) });
    }

    const shippingFee =
      body.shippingFee !== undefined
        ? Number(body.shippingFee)
        : current.shippingFee;
    if (!Number.isFinite(shippingFee) || shippingFee < 0) {
      return errorResponse("هزینه ارسال نمی‌تواند منفی باشد", 400);
    }

    const cashTermsEnabled =
      typeof body.cashTermsEnabled === "boolean"
        ? body.cashTermsEnabled
        : current.cashTermsEnabled;
    const checkTermsEnabled =
      typeof body.checkTermsEnabled === "boolean"
        ? body.checkTermsEnabled
        : current.checkTermsEnabled;

    if (!cashTermsEnabled && !checkTermsEnabled) {
      return errorResponse(
        "حداقل یکی از شرایط تسویه نقدی یا چکی باید فعال بماند",
        400,
      );
    }

    let pointsPerDeliveredOrder = current.pointsPerDeliveredOrder;
    if (body.pointsPerDeliveredOrder !== undefined) {
      const parsedPoints = Number(body.pointsPerDeliveredOrder);
      if (
        !Number.isSafeInteger(parsedPoints) ||
        parsedPoints < 0 ||
        parsedPoints > 100000
      ) {
        return errorResponse(
          "امتیاز هر سفارش موفق باید عدد صحیح بین ۰ تا ۱۰۰٬۰۰۰ باشد",
          400,
        );
      }
      pointsPerDeliveredOrder = parsedPoints;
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
          typeof body.telegramBot === "string"
            ? body.telegramBot.trim().slice(0, 100)
            : current.telegramBot,
        orderNotifications:
          typeof body.orderNotifications === "boolean"
            ? body.orderNotifications
            : current.orderNotifications,
        cashTermsEnabled,
        cashTermsLabel:
          typeof body.cashTermsLabel === "string" && body.cashTermsLabel.trim()
            ? body.cashTermsLabel.trim().slice(0, 60)
            : current.cashTermsLabel,
        cashTermsDescription:
          typeof body.cashTermsDescription === "string"
            ? body.cashTermsDescription.trim().slice(0, 400)
            : current.cashTermsDescription,
        checkTermsEnabled,
        checkTermsLabel:
          typeof body.checkTermsLabel === "string" && body.checkTermsLabel.trim()
            ? body.checkTermsLabel.trim().slice(0, 60)
            : current.checkTermsLabel,
        checkTermsDescription:
          typeof body.checkTermsDescription === "string"
            ? body.checkTermsDescription.trim().slice(0, 400)
            : current.checkTermsDescription,
        pointsPerDeliveredOrder,
      },
    });

    return successResponse({ settings: formatSettingsResponse(updated) });
  } catch (error) {
    console.error("PATCH /api/admin/settings error:", error);
    return errorResponse("خطا در ذخیره تنظیمات", 500);
  }
}
