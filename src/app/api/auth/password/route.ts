import { NextRequest } from "next/server";
import { createHash } from "node:crypto";
import { Prisma } from "@prisma/client";
import bcrypt from "bcrypt";
import { prisma } from "@/lib/prisma";
import { errorResponse, successResponse } from "@/lib/apiResponse";
import {
  normalizeEmail,
  normalizeIranPhone,
  validatePasswordStrength,
  validatePersonName,
} from "@/lib/identity";
import {
  AUTH_USER_SELECT,
  getRequestIp,
  toPublicAuthUser,
} from "@/lib/auth-server";
import { getOtpChannelStatus } from "@/lib/otp-sender";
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
  await prisma.passwordAttempt
    .deleteMany({ where: { expiresAt: { lte: now } } })
    .catch(() => {});
  const [byPhone, byIp] = await prisma.$transaction(counters);
  return byPhone.attempts <= 10 && byIp.attempts <= 60;
}

async function startSession(
  updated: Parameters<typeof toPublicAuthUser>[0],
  extra: Record<string, unknown> = {},
) {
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
    ...extra,
  });
}

function fieldErrorResponse(
  error: string,
  fieldErrors: Record<string, string>,
  status = 400,
) {
  return Response.json(
    {
      success: false,
      error,
      fieldErrors,
    },
    { status },
  );
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return errorResponse("درخواست نامعتبر است.", 400);
    }

    const registering = body.action === "register";
    const rawPhone =
      typeof body.phone === "string"
        ? body.phone
        : typeof body.identifier === "string"
          ? body.identifier
          : "";
    const password = typeof body.password === "string" ? body.password : "";
    const phone = normalizeIranPhone(rawPhone);

    if (registering) {
      const fieldErrors: Record<string, string> = {};

      const firstNameRes = validatePersonName(body.firstName, "نام");
      if (firstNameRes.error) fieldErrors.firstName = firstNameRes.error;

      const lastNameRes = validatePersonName(body.lastName, "نام خانوادگی");
      if (lastNameRes.error) fieldErrors.lastName = lastNameRes.error;

      if (!rawPhone.trim()) {
        fieldErrors.phone = "لطفاً شماره موبایل را وارد کنید.";
      } else if (!phone) {
        fieldErrors.phone = "شماره موبایل ایران معتبر نیست (مثال: 09123456789).";
      }

      const rawEmail = typeof body.email === "string" ? body.email.trim() : "";
      let normalizedEmail: string | null = null;
      if (rawEmail) {
        normalizedEmail = normalizeEmail(rawEmail);
        if (!normalizedEmail) {
          fieldErrors.email = "نشانی ایمیل معتبر نیست.";
        }
      }

      const passwordError = validatePasswordStrength(password);
      if (passwordError) fieldErrors.password = passwordError;

      const confirmPassword =
        typeof body.confirmPassword === "string" ? body.confirmPassword : "";
      if (!confirmPassword) {
        fieldErrors.confirmPassword = "لطفاً تکرار رمز عبور را وارد کنید.";
      } else if (confirmPassword !== password) {
        fieldErrors.confirmPassword = "رمز عبور و تکرار آن یکسان نیستند.";
      }

      if (Object.keys(fieldErrors).length > 0 || !phone) {
        const firstMsg = Object.values(fieldErrors)[0] || "اطلاعات ثبت‌نام کامل نیست.";
        return fieldErrorResponse(firstMsg, fieldErrors, 400);
      }

      if (!(await allowAttempt(phone, getRequestIp(req)))) {
        return errorResponse(
          "تعداد تلاش‌ها زیاد است. ۱۵ دقیقه دیگر دوباره امتحان کنید.",
          429,
        );
      }

      // Explicit uniqueness check to provide exact Persian field errors before hashing
      const [phoneOwner, emailOwner] = await Promise.all([
        prisma.user.findUnique({
          where: { authPhone: phone },
          select: { id: true },
        }),
        normalizedEmail
          ? prisma.user.findUnique({
              where: { authEmail: normalizedEmail },
              select: { id: true },
            })
          : Promise.resolve(null),
      ]);

      const conflictErrors: Record<string, string> = {};
      if (phoneOwner) {
        conflictErrors.phone = "این شماره موبایل قبلاً ثبت شده است. وارد حساب خود شوید.";
      }
      if (emailOwner) {
        conflictErrors.email = "این ایمیل قبلاً ثبت شده است.";
      }
      if (Object.keys(conflictErrors).length > 0) {
        return fieldErrorResponse(
          Object.values(conflictErrors)[0],
          conflictErrors,
          409,
        );
      }

      const created = await prisma.user.create({
        data: {
          role: "CUSTOMER",
          firstName: firstNameRes.value,
          lastName: lastNameRes.value,
          authPhone: phone,
          phone,
          phoneVerifiedAt: null,
          authEmail: normalizedEmail,
          emailVerifiedAt: null,
          passwordHash: await bcrypt.hash(password, 12),
          lastLoginAt: new Date(),
        },
        select: AUTH_USER_SELECT,
      });

      const smsEnabled = getOtpChannelStatus().smsEnabled;
      return await startSession(created, {
        smsEnabled,
        requiresPhoneVerification: smsEnabled,
      });
    }

    // Login flow
    if (!phone) {
      return fieldErrorResponse(
        "شماره موبایل ایران معتبر نیست.",
        { phone: "شماره موبایل ایران معتبر نیست (مثال: 09123456789)." },
        400,
      );
    }

    if (password.length < 6 || password.length > 128) {
      return errorResponse("شماره موبایل یا رمز عبور اشتباه است.", 401);
    }

    if (!(await allowAttempt(phone, getRequestIp(req)))) {
      return errorResponse(
        "تعداد تلاش‌ها زیاد است. ۱۵ دقیقه دیگر دوباره امتحان کنید.",
        429,
      );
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
      return errorResponse("شماره موبایل یا رمز عبور اشتباه است.", 401);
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
      const target = Array.isArray(err.meta?.target)
        ? err.meta.target.map(String)
        : [String(err.meta?.target || "")];
      if (target.some((t) => t.toLowerCase().includes("email"))) {
        return fieldErrorResponse(
          "این ایمیل قبلاً ثبت شده است.",
          { email: "این ایمیل قبلاً ثبت شده است." },
          409,
        );
      }
      return fieldErrorResponse(
        "این شماره موبایل قبلاً ثبت شده است. وارد حساب خود شوید.",
        { phone: "این شماره موبایل قبلاً ثبت شده است. وارد حساب خود شوید." },
        409,
      );
    }
    return errorResponse("درخواست انجام نشد. دوباره تلاش کنید.", 500);
  }
}
