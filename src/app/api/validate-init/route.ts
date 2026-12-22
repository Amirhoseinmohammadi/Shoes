import { NextRequest, NextResponse } from "next/server";
import { successResponse, errorResponse } from "@/lib/apiResponse";
import { validateInitData, isInitDataExpired } from "@/lib/telegram-validator";
import { setSessionCookie } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import {
  AUTH_USER_SELECT,
  isLegacyTelegramAuthEnabled,
  toPublicAuthUser,
} from "@/lib/auth-server";

export async function POST(req: NextRequest) {
  try {
    if (!isLegacyTelegramAuthEnabled()) {
      return errorResponse(
        "ورود قدیمی از طریق تلگرام غیرفعال شده است. لطفاً با شماره موبایل یا ایمیل وارد شوید.",
        410,
      );
    }

    const { initData } = await req.json();

    if (!initData) {
      return NextResponse.json(
        { success: false, error: "initData required" },
        { status: 400 },
      );
    }

    const botToken = process.env.TELEGRAM_BOT_TOKEN;
    if (!botToken) {
      console.error("❌ TELEGRAM_BOT_TOKEN missing");
      return NextResponse.json(
        { success: false, error: "Server misconfigured" },
        { status: 500 },
      );
    }

    if (!validateInitData(initData, botToken)) {
      return NextResponse.json(
        { success: false, error: "Invalid Telegram data" },
        { status: 401 },
      );
    }

    const params = new URLSearchParams(initData);
    const authDate = params.get("auth_date");

    if (isInitDataExpired(authDate)) {
      return NextResponse.json(
        { success: false, error: "Telegram data expired" },
        { status: 401 },
      );
    }

    const userRaw = params.get("user");
    if (!userRaw) {
      return NextResponse.json(
        { success: false, error: "No user data" },
        { status: 400 },
      );
    }

    const tgUser = JSON.parse(userRaw);
    const telegramId = String(tgUser.id);
    const now = new Date();

    const adminId = (
      process.env.ADMIN_TELEGRAM_ID ||
      process.env.NEXT_PUBLIC_ADMIN_USER_ID ||
      ""
    ).trim();
    const allowLegacyAdminSync =
      process.env.LEGACY_TELEGRAM_ADMIN_SYNC === "true";

    const existing = await prisma.user.findUnique({
      where: { telegramId },
      select: AUTH_USER_SELECT,
    });

    const dbUser = existing
      ? await prisma.user.update({
          where: { id: existing.id },
          data: {
            firstName: existing.firstName || tgUser.first_name || null,
            lastName: existing.lastName || tgUser.last_name || null,
            username: tgUser.username || existing.username || null,
            lastLoginAt: now,
            ...(allowLegacyAdminSync &&
            adminId &&
            telegramId === adminId &&
            existing.role !== "ADMIN"
              ? { role: "ADMIN" }
              : {}),
          },
          select: AUTH_USER_SELECT,
        })
      : await prisma.user.create({
          data: {
            telegramId,
            firstName: tgUser.first_name || null,
            lastName: tgUser.last_name || null,
            username: tgUser.username || null,
            role:
              allowLegacyAdminSync && adminId && telegramId === adminId
                ? "ADMIN"
                : "CUSTOMER",
            lastLoginAt: now,
          },
          select: AUTH_USER_SELECT,
        });

    const isAdmin = dbUser.role === "ADMIN";
    const publicUser = toPublicAuthUser(dbUser, "TELEGRAM");

    await setSessionCookie({
      userId: dbUser.id,
      role: dbUser.role,
      isAdmin,
      sessionVersion: dbUser.sessionVersion,
      authMethod: "TELEGRAM",
      firstName: dbUser.firstName ?? undefined,
      lastName: dbUser.lastName ?? undefined,
      username: dbUser.username ?? undefined,
    });

    return successResponse({
      user: {
        ...publicUser,
        telegramId: dbUser.telegramId,
      },
    });
  } catch (err) {
    console.error(
      "❌ validate-init error:",
      err instanceof Error ? err.message : "unknown",
    );
    return NextResponse.json(
      { success: false, error: "Server error" },
      { status: 500 },
    );
  }
}
