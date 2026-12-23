import { NextRequest } from "next/server";
import { createHash } from "node:crypto";
import { Prisma } from "@prisma/client";
import bcrypt from "bcrypt";
import { prisma } from "@/lib/prisma";
import { errorResponse, successResponse } from "@/lib/apiResponse";
import { normalizeIranPhone } from "@/lib/identity";
import {
  AUTH_USER_SELECT,
  getRequestIp,
  toPublicAuthUser,
} from "@/lib/auth-server";
import { setSessionCookie } from "@/lib/session";

const DUMMY_BCRYPT_HASH =
  "$2b$10$CwTycUXWue0Thq9StjUM0uJ8l4N0g2I3vQ7o/1y1qE3p9Y2b1R6pS";

// Atomic counters shared by all server instances, scoped to a 15-minute window.
async function allowAttempt(phone: string, ip: string) {
  const windowMs = 15 * 60 * 1000;
  const now = new Date();
  const window = Math.floor(now.getTime() / windowMs);
  const expiresAt = new Date((window + 1) * windowMs);
  const counters = [`phone:${phone}`, `ip:${ip}`].map((identifier) => {
    const key = createHash("sha256")
      .update(`${window}:${identifier}`)
      .digest("hex");
    return prisma.passwordAttempt.upsert({
      where: { key },
      create: { key, attempts: 1, expiresAt },
      update: { attempts: { increment: 1 } },
    });
  });
  await prisma.passwordAttempt.deleteMany({
    where: { expiresAt: { lte: now } },
  });
  const [byPhone, byIp] = await prisma.$transaction(counters);
  return byPhone.attempts <= 10 && byIp.attempts <= 60;
}

async function startSession(updated: Parameters<typeof toPublicAuthUser>[0]) {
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
}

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

    const registering = body.action === "register";
    if (
      registering &&
      (password.trim().length < 8 || Buffer.byteLength(password) > 72)
    ) {
      return errorResponse(
        "رمز عبور باید حداقل ۸ نویسه و حداکثر ۷۲ بایت باشد.",
        400,
      );
    }
    if (password.length < 6 || password.length > 128) {
      return errorResponse("شماره موبایل یا رمز عبور اشتباه است", 401);
    }
    if (!(await allowAttempt(phone, getRequestIp(req)))) {
      return errorResponse(
        "تعداد تلاش‌ها زیاد است. ۱۵ دقیقه دیگر دوباره امتحان کنید.",
        429,
      );
    }
    if (registering) {
      const created = await prisma.user.create({
        data: {
          role: "CUSTOMER",
          authPhone: phone,
          phone,
          phoneVerifiedAt: null,
          passwordHash: await bcrypt.hash(password, 12),
          lastLoginAt: new Date(),
        },
        select: AUTH_USER_SELECT,
      });
      return await startSession(created);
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
      where: {
        id: userWithSecret.id,
        authPhone: phone,
        sessionVersion: userWithSecret.sessionVersion,
      },
      data: { lastLoginAt: new Date() },
      select: AUTH_USER_SELECT,
    });

    return await startSession(updated);
  } catch (err) {
    if (
      err instanceof Prisma.PrismaClientKnownRequestError &&
      err.code === "P2002"
    ) {
      return errorResponse(
        "این شماره قبلاً ثبت شده است. وارد حساب خود شوید.",
        409,
      );
    }
    return errorResponse("درخواست انجام نشد. دوباره تلاش کنید.", 500);
  }
}
