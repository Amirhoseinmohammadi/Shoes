import { NextRequest } from "next/server";
import bcrypt from "bcrypt";
import { prisma } from "@/lib/prisma";
import { errorResponse, successResponse } from "@/lib/apiResponse";
import { hashResetToken, validatePasswordStrength } from "@/lib/identity";
import { getRequestIp } from "@/lib/auth-server";
import { checkRateLimit } from "@/lib/rate-limit";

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

    const ip = getRequestIp(req);
    const rate = await checkRateLimit([
      {
        scope: "pwd_reset_confirm_ip",
        identifier: ip,
        max: 20,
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
            "تعداد تلاش‌ها بیش از حد مجاز است. لطفاً کمی بعد دوباره تلاش کنید.",
        },
        {
          status: 429,
          headers: { "Retry-After": String(rate.retryAfterSeconds) },
        },
      );
    }

    const resetToken =
      typeof body.resetToken === "string" ? body.resetToken.trim() : "";
    if (!resetToken || resetToken.length < 20) {
      return Response.json(
        {
          success: false,
          code: "TOKEN_INVALID",
          error:
            "توکن بازیابی نامعتبر است. لطفاً فرایند بازیابی رمز را از ابتدا آغاز کنید.",
        },
        { status: 400 },
      );
    }

    const newPassword =
      typeof body.newPassword === "string" ? body.newPassword : "";
    const confirmPassword =
      typeof body.confirmPassword === "string" ? body.confirmPassword : "";

    const fieldErrors: Record<string, string> = {};
    const pwdErr = validatePasswordStrength(newPassword);
    if (pwdErr) fieldErrors.newPassword = pwdErr;
    if (!confirmPassword) {
      fieldErrors.confirmPassword = "لطفاً تکرار رمز عبور جدید را وارد کنید.";
    } else if (confirmPassword !== newPassword) {
      fieldErrors.confirmPassword = "رمز عبور جدید و تکرار آن یکسان نیستند.";
    }
    if (Object.keys(fieldErrors).length > 0) {
      return fieldErrorResponse(Object.values(fieldErrors)[0], fieldErrors, 400);
    }

    const tokenHash = hashResetToken(resetToken);
    const now = new Date();
    const newHash = await bcrypt.hash(newPassword, 12);

    const txResult = await prisma.$transaction(
      async (tx) => {
        const tokenRecord = await tx.passwordResetToken.findUnique({
          where: { tokenHash },
          select: {
            id: true,
            userId: true,
            expiresAt: true,
            consumedAt: true,
          },
        });

        if (!tokenRecord) {
          return { status: "TOKEN_INVALID" as const };
        }
        if (tokenRecord.consumedAt) {
          return { status: "TOKEN_USED" as const };
        }
        if (tokenRecord.expiresAt.getTime() <= now.getTime()) {
          await tx.passwordResetToken.updateMany({
            where: { id: tokenRecord.id, consumedAt: null },
            data: { consumedAt: now },
          });
          return { status: "TOKEN_EXPIRED" as const };
        }

        // Atomic single-use consume
        const consumed = await tx.passwordResetToken.updateMany({
          where: {
            id: tokenRecord.id,
            consumedAt: null,
            expiresAt: { gt: now },
          },
          data: { consumedAt: now },
        });
        if (consumed.count !== 1) {
          return { status: "TOKEN_USED" as const };
        }

        // Invalidate ALL other reset tokens & RESET_PASSWORD OTPs for this account
        await tx.passwordResetToken.updateMany({
          where: { userId: tokenRecord.userId, consumedAt: null },
          data: { consumedAt: now },
        });
        await tx.authOtp.updateMany({
          where: {
            targetUserId: tokenRecord.userId,
            purpose: "RESET_PASSWORD",
            consumedAt: null,
          },
          data: { consumedAt: now },
        });

        // Update password and revoke ALL previous sessions via sessionVersion
        await tx.user.update({
          where: { id: tokenRecord.userId },
          data: {
            passwordHash: newHash,
            sessionVersion: { increment: 1 },
          },
          select: { id: true },
        });

        return { status: "OK" as const };
      },
      { isolationLevel: "Serializable" },
    );

    if (txResult.status === "TOKEN_EXPIRED") {
      return Response.json(
        {
          success: false,
          code: "TOKEN_EXPIRED",
          error:
            "مهلت تغییر رمز عبور به پایان رسیده است. لطفاً دوباره کد تأیید دریافت کنید.",
        },
        { status: 400 },
      );
    }

    if (txResult.status !== "OK") {
      return Response.json(
        {
          success: false,
          code: txResult.status,
          error:
            "توکن بازیابی نامعتبر یا قبلاً استفاده شده است. لطفاً دوباره درخواست دهید.",
        },
        { status: 400 },
      );
    }

    return successResponse({
      message: "رمز عبور شما با موفقیت تغییر کرد.",
    });
  } catch (error) {
    console.error(
      "POST /api/auth/password/reset/confirm error:",
      error instanceof Error ? error.message : "unknown",
    );
    return errorResponse("خطا در ذخیره رمز عبور جدید.", 500);
  }
}

export const dynamic = "force-dynamic";
