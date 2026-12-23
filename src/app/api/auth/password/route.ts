import { NextRequest } from "next/server";
import bcrypt from "bcrypt";
import { prisma } from "@/lib/prisma";
import { errorResponse, successResponse } from "@/lib/apiResponse";
import { normalizeIranPhone } from "@/lib/identity";
import { AUTH_USER_SELECT, toPublicAuthUser } from "@/lib/auth-server";
import { setSessionCookie } from "@/lib/session";

const DUMMY_BCRYPT_HASH =
  "$2b$10$CwTycUXWue0Thq9StjUM0uJ8l4N0g2I3vQ7o/1y1qE3p9Y2b1R6pS";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return errorResponse("درخواست نامعتبر است", 400);
    }

    const rawPhone =
      typeof body.phone === "string"
        ? body.phone
        : typeof body.identifier === "string"
          ? body.identifier
          : "";
    const password = typeof body.password === "string" ? body.password : "";

    const phone = normalizeIranPhone(rawPhone);
    if (!phone) {
      return errorResponse("شماره موبایل ایران معتبر نیست", 400);
    }

    if (password.length < 6 || password.length > 128) {
      return errorResponse("شماره موبایل یا رمز عبور اشتباه است", 401);
    }

    const userWithSecret = await prisma.user.findUnique({
      where: { authPhone: phone },
      select: {
        ...AUTH_USER_SELECT,
        passwordHash: true,
      },
    });

    const hashToCompare = userWithSecret?.passwordHash || DUMMY_BCRYPT_HASH;
    const isMatch = await bcrypt.compare(password, hashToCompare);

    if (!userWithSecret || !userWithSecret.passwordHash || !isMatch) {
      return errorResponse("شماره موبایل یا رمز عبور اشتباه است", 401);
    }

    const updated = await prisma.user.update({
      where: { id: userWithSecret.id },
      data: { lastLoginAt: new Date() },
      select: AUTH_USER_SELECT,
    });

    const isAdmin = updated.role === "ADMIN";
    await setSessionCookie({
      userId: updated.id,
      role: updated.role,
      isAdmin,
      sessionVersion: updated.sessionVersion,
      authMethod: "PASSWORD",
      firstName: updated.firstName ?? undefined,
      lastName: updated.lastName ?? undefined,
      username: updated.username ?? undefined,
    });

    return successResponse({
      user: toPublicAuthUser(updated, "PASSWORD"),
    });
  } catch (err) {
    console.error("[auth/password] error:", err);
    return errorResponse("خطا در ورود به حساب کاربری", 500);
  }
}
