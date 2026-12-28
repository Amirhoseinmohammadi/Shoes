import { NextRequest } from "next/server";
import type { AuthChannel } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { errorResponse, successResponse } from "@/lib/apiResponse";
import {
  RESET_TOKEN_TTL_SECONDS,
  generateResetToken,
  hashResetToken,
  normalizeEmail,
  normalizeIranPhone,
  normalizeOtpCode,
  verifyOtpHash,
} from "@/lib/identity";
import { getFreshSession, getRequestIp } from "@/lib/auth-server";
import { checkRateLimit } from "@/lib/rate-limit";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return errorResponse("درخواست نامعتبر است.", 400);
    }

    const channel: AuthChannel = body.channel === "EMAIL" ? "EMAIL" : "PHONE";
    let authenticatedUserId: number | null = null;
    if (channel === "EMAIL") {
      const session = await getFreshSession();
      if (!session) {
        return errorResponse(
          "بازیابی رمز عبور عمومی فقط با شماره موبایل تأییدشده امکان‌پذیر است.",
          400,
        );
      }
      authenticatedUserId = session.userId;
    }

    const rawIdentifier =
      typeof body.phone === "string"
        ? body.phone
        : typeof body.identifier === "string"
          ? body.identifier
          : "";

    const identifier =
      channel === "PHONE"
        ? normalizeIranPhone(rawIdentifier)
        : normalizeEmail(rawIdentifier);

    if (!identifier) {
      return errorResponse(
        channel === "PHONE"
          ? "شماره موبایل ایران معتبر نیست."
          : "نشانی ایمیل معتبر نیست.",
        400,
      );
    }

    const rawCode = typeof body.code === "string" ? body.code : "";
    const code = normalizeOtpCode(rawCode);
    if (!code) {
      return errorResponse("کد تأیید باید دقیقاً ۶ رقم باشد.", 400);
    }

    const ip = getRequestIp(req);
    const rate = await checkRateLimit([
      {
        scope: "pwd_reset_verify_id",
        identifier: `${channel}:${identifier}`,
        max: 15,
        windowMs: 15 * 60 * 1000,
      },
      {
        scope: "pwd_reset_verify_ip",
        identifier: ip,
        max: 30,
        windowMs: 15 * 60 * 1000,
      },
    ]);

    if (!rate.allowed) {
      return Response.json(
        {
          success: false,
          code: "RATE_LIMITED",
          retryAfterSeconds: rate.retryAfterSeconds,
          error:
            "تعداد تلاش‌های بررسی کد بیش از حد مجاز است. لطفاً کمی بعد دوباره تلاش کنید.",
        },
        {
          status: 429,
          headers: { "Retry-After": String(rate.retryAfterSeconds) },
        },
      );
    }

    const now = new Date();

    // STRICTLY isolate to purpose = RESET_PASSWORD and a real targetUserId.
    const activeOtp = await prisma.authOtp.findFirst({
      where: {
        channel,
        identifier,
        purpose: "RESET_PASSWORD",
        targetUserId: authenticatedUserId ?? { not: null },
        consumedAt: null,
      },
      orderBy: { createdAt: "desc" },
    });

    if (!activeOtp) {
      const latestOtp = await prisma.authOtp.findFirst({
        where: {
          channel,
          identifier,
          purpose: "RESET_PASSWORD",
          ...(authenticatedUserId ? { targetUserId: authenticatedUserId } : {}),
        },
        orderBy: { createdAt: "desc" },
        select: { consumedAt: true },
      });

      if (latestOtp?.consumedAt) {
        return Response.json(
          {
            success: false,
            code: "OTP_USED",
            error: "این کد قبلاً استفاده یا باطل شده است. لطفاً کد جدید دریافت کنید.",
          },
          { status: 400 },
        );
      }

      return Response.json(
        {
          success: false,
          code: "OTP_INVALID",
          error: "کد بازیابی معتبر یا فعالی برای این شماره وجود ندارد.",
        },
        { status: 400 },
      );
    }

    if (activeOtp.expiresAt.getTime() <= now.getTime()) {
      await prisma.authOtp.updateMany({
        where: { id: activeOtp.id, consumedAt: null },
        data: { consumedAt: now },
      });
      return Response.json(
        {
          success: false,
          code: "OTP_EXPIRED",
          error: "مهلت استفاده از کد به پایان رسیده است. لطفاً کد جدید دریافت کنید.",
        },
        { status: 400 },
      );
    }

    if (activeOtp.attempts >= activeOtp.maxAttempts) {
      await prisma.authOtp.updateMany({
        where: { id: activeOtp.id, consumedAt: null },
        data: { consumedAt: now },
      });
      return Response.json(
        {
          success: false,
          code: "OTP_MAX_ATTEMPTS",
          error: "تعداد تلاش‌های اشتباه به حداکثر رسید. لطفاً کد جدید دریافت کنید.",
        },
        { status: 429 },
      );
    }

    const isMatch = verifyOtpHash(
      channel,
      identifier,
      code,
      activeOtp.salt,
      activeOtp.codeHash,
    );

    if (!isMatch) {
      const updatedAttempt = await prisma.authOtp.update({
        where: { id: activeOtp.id },
        data: { attempts: { increment: 1 } },
        select: { attempts: true, maxAttempts: true },
      });
      const remaining = Math.max(
        0,
        updatedAttempt.maxAttempts - updatedAttempt.attempts,
      );
      if (remaining === 0) {
        await prisma.authOtp.updateMany({
          where: { id: activeOtp.id, consumedAt: null },
          data: { consumedAt: now },
        });
        return Response.json(
          {
            success: false,
            code: "OTP_MAX_ATTEMPTS",
            remainingAttempts: 0,
            error: "تعداد تلاش‌های اشتباه به حداکثر رسید. لطفاً کد جدید دریافت کنید.",
          },
          { status: 429 },
        );
      }

      return Response.json(
        {
          success: false,
          code: "OTP_WRONG",
          remainingAttempts: remaining,
          error: `کد بازیابی نادرست است (${remaining.toLocaleString("fa-IR")} تلاش باقی مانده).`,
        },
        { status: 400 },
      );
    }

    const rawToken = generateResetToken();
    const tokenHash = hashResetToken(rawToken);
    const tokenExpiresAt = new Date(
      now.getTime() + RESET_TOKEN_TTL_SECONDS * 1000,
    );

    const txResult = await prisma.$transaction(
      async (tx) => {
        const consumed = await tx.authOtp.updateMany({
          where: {
            id: activeOtp.id,
            purpose: "RESET_PASSWORD",
            consumedAt: null,
            expiresAt: { gt: now },
            attempts: { lt: activeOtp.maxAttempts },
          },
          data: { consumedAt: now },
        });

        if (consumed.count !== 1 || !activeOtp.targetUserId) {
          return { status: "OTP_USED" as const };
        }

        const user = await tx.user.findUnique({
          where: { id: activeOtp.targetUserId },
          select: {
            id: true,
            authPhone: true,
            phoneVerifiedAt: true,
            authEmail: true,
            emailVerifiedAt: true,
          },
        });

        const stillValidOwner =
          user &&
          (channel === "PHONE"
            ? user.authPhone === identifier && Boolean(user.phoneVerifiedAt)
            : user.authEmail === identifier && Boolean(user.emailVerifiedAt));

        if (!stillValidOwner) {
          return { status: "INVALID_OWNER" as const };
        }

        // Revoke any earlier unused reset tokens for this user.
        await tx.passwordResetToken.updateMany({
          where: { userId: user.id, consumedAt: null },
          data: { consumedAt: now },
        });

        await tx.passwordResetToken.create({
          data: {
            userId: user.id,
            tokenHash,
            expiresAt: tokenExpiresAt,
            requestIp: ip,
          },
        });

        return { status: "OK" as const };
      },
      { isolationLevel: "Serializable" },
    );

    if (txResult.status === "OTP_USED") {
      return Response.json(
        {
          success: false,
          code: "OTP_USED",
          error: "این کد قبلاً مصرف شده است. لطفاً کد جدید دریافت کنید.",
        },
        { status: 400 },
      );
    }

    if (txResult.status === "INVALID_OWNER") {
      return errorResponse(
        "امکان بازیابی رمز برای این حساب وجود ندارد.",
        400,
      );
    }

    return successResponse({
      resetToken: rawToken,
      expiresInSeconds: RESET_TOKEN_TTL_SECONDS,
      message: "کد تأیید شد. اکنون رمز عبور جدید خود را وارد کنید.",
    });
  } catch (error) {
    console.error(
      "POST /api/auth/password/reset/verify error:",
      error instanceof Error ? error.message : "unknown",
    );
    return errorResponse("خطا در تأیید کد بازیابی.", 500);
  }
}

export const dynamic = "force-dynamic";
