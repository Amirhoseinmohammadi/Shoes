import { NextRequest } from "next/server";
import bcrypt from "bcrypt";
import { prisma } from "@/lib/prisma";
import {
  errorResponse,
  successResponse,
  unauthorizedResponse,
} from "@/lib/apiResponse";
import { hashResetToken, validatePasswordStrength } from "@/lib/identity";
import {
  AUTH_USER_SELECT,
  getFreshSession,
  getRequestIp,
  toPublicAuthUser,
} from "@/lib/auth-server";
import { checkRateLimit } from "@/lib/rate-limit";
import { setSessionCookie } from "@/lib/session";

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
    const session = await getFreshSession();
    if (!session) {
      return unauthorizedResponse("برای تغییر رمز عبور ابتدا وارد حساب خود شوید.");
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return errorResponse("درخواست نامعتبر است.", 400);
    }

    const ip = getRequestIp(req);
    const rate = await checkRateLimit([
      {
        scope: "pwd_change_user",
        identifier: String(session.userId),
        max: 10,
        windowMs: 15 * 60 * 1000,
      },
      {
        scope: "pwd_change_ip",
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
            "تعداد تلاش‌ها بیش از حد مجاز است. لطفاً کمی بعد دوباره امتحان کنید.",
        },
        {
          status: 429,
          headers: { "Retry-After": String(rate.retryAfterSeconds) },
        },
      );
    }

    const newPassword =
      typeof body.newPassword === "string" ? body.newPassword : "";
    const confirmPassword =
      typeof body.confirmPassword === "string" ? body.confirmPassword : "";
    const currentPassword =
      typeof body.currentPassword === "string" ? body.currentPassword : "";
    const resetToken =
      typeof body.resetToken === "string" ? body.resetToken.trim() : "";

    const fieldErrors: Record<string, string> = {};
    const pwdErr = validatePasswordStrength(newPassword);
    if (pwdErr) fieldErrors.newPassword = pwdErr;
    if (!confirmPassword) {
      fieldErrors.confirmPassword = "لطفاً تکرار رمز عبور جدید را وارد کنید.";
    } else if (confirmPassword !== newPassword) {
      fieldErrors.confirmPassword = "رمز عبور جدید و تکرار آن یکسان نیستند.";
    }

    const userWithSecret = await prisma.user.findUnique({
      where: { id: session.userId },
      select: {
        ...AUTH_USER_SELECT,
        passwordHash: true,
      },
    });

    if (!userWithSecret) {
      return unauthorizedResponse("حساب کاربری یافت نشد.");
    }

    const hasExistingPassword = Boolean(userWithSecret.passwordHash);
    const now = new Date();

    if (hasExistingPassword) {
      if (!currentPassword) {
        fieldErrors.currentPassword = "لطفاً رمز عبور فعلی را وارد کنید.";
      }
      if (Object.keys(fieldErrors).length > 0) {
        return fieldErrorResponse(Object.values(fieldErrors)[0], fieldErrors, 400);
      }

      const matchesCurrent = await bcrypt.compare(
        currentPassword,
        userWithSecret.passwordHash!,
      );
      if (!matchesCurrent) {
        return fieldErrorResponse(
          "رمز عبور فعلی نادرست است.",
          { currentPassword: "رمز عبور فعلی نادرست است." },
          400,
        );
      }

      const reusesCurrent = await bcrypt.compare(
        newPassword,
        userWithSecret.passwordHash!,
      );
      if (reusesCurrent) {
        return fieldErrorResponse(
          "رمز عبور جدید نباید با رمز عبور فعلی یکسان باشد.",
          { newPassword: "رمز عبور جدید نباید با رمز عبور فعلی یکسان باشد." },
          400,
        );
      }

      const nextHash = await bcrypt.hash(newPassword, 12);
      const updated = await prisma.$transaction(async (tx) => {
        await tx.passwordResetToken.updateMany({
          where: { userId: session.userId, consumedAt: null },
          data: { consumedAt: now },
        });
        await tx.authOtp.updateMany({
          where: {
            targetUserId: session.userId,
            purpose: "RESET_PASSWORD",
            consumedAt: null,
          },
          data: { consumedAt: now },
        });
        return tx.user.update({
          where: { id: session.userId },
          data: {
            passwordHash: nextHash,
            sessionVersion: { increment: 1 },
          },
          select: AUTH_USER_SELECT,
        });
      });

      await setSessionCookie({
        userId: updated.id,
        role: updated.role,
        isAdmin: updated.role === "ADMIN",
        sessionVersion: updated.sessionVersion,
        authMethod: session.authMethod ?? "PASSWORD",
        firstName: updated.firstName ?? undefined,
        lastName: updated.lastName ?? undefined,
        username: updated.username ?? undefined,
      });

      return successResponse({
        message: "رمز عبور شما با موفقیت تغییر کرد و نشست‌های قبلی باطل شدند.",
        user: {
          ...toPublicAuthUser(updated, session.authMethod ?? "PASSWORD"),
          hasPassword: true,
        },
      });
    }

    // Passwordless legacy user: MUST provide a valid one-time reset token issued after OTP re-auth.
    if (!resetToken) {
      return errorResponse(
        "برای تعیین رمز عبور اولیه، ابتدا هویت خود را با کد یک‌بارمصرف تأیید کنید.",
        403,
      );
    }

    if (Object.keys(fieldErrors).length > 0) {
      return fieldErrorResponse(Object.values(fieldErrors)[0], fieldErrors, 400);
    }

    const tokenHash = hashResetToken(resetToken);
    const nextHash = await bcrypt.hash(newPassword, 12);

    const txResult = await prisma.$transaction(
      async (tx) => {
        const consumed = await tx.passwordResetToken.updateMany({
          where: {
            tokenHash,
            userId: session.userId,
            consumedAt: null,
            expiresAt: { gt: now },
          },
          data: { consumedAt: now },
        });

        if (consumed.count !== 1) {
          return { status: "INVALID_TOKEN" as const };
        }

        await tx.passwordResetToken.updateMany({
          where: { userId: session.userId, consumedAt: null },
          data: { consumedAt: now },
        });
        await tx.authOtp.updateMany({
          where: {
            targetUserId: session.userId,
            purpose: "RESET_PASSWORD",
            consumedAt: null,
          },
          data: { consumedAt: now },
        });

        const updated = await tx.user.update({
          where: { id: session.userId },
          data: {
            passwordHash: nextHash,
            sessionVersion: { increment: 1 },
          },
          select: AUTH_USER_SELECT,
        });

        return { status: "OK" as const, user: updated };
      },
      { isolationLevel: "Serializable" },
    );

    if (txResult.status !== "OK") {
      return errorResponse(
        "توکن تأیید نامعتبر یا منقضی شده است. لطفاً دوباره کد تأیید دریافت کنید.",
        400,
      );
    }

    const updated = txResult.user;
    await setSessionCookie({
      userId: updated.id,
      role: updated.role,
      isAdmin: updated.role === "ADMIN",
      sessionVersion: updated.sessionVersion,
      authMethod: session.authMethod ?? "PASSWORD",
      firstName: updated.firstName ?? undefined,
      lastName: updated.lastName ?? undefined,
      username: updated.username ?? undefined,
    });

    return successResponse({
      message: "رمز عبور اولیه با موفقیت ثبت شد و نشست‌های قبلی باطل شدند.",
      user: {
        ...toPublicAuthUser(updated, session.authMethod ?? "PASSWORD"),
        hasPassword: true,
      },
    });
  } catch (error) {
    console.error(
      "POST /api/auth/password/change error:",
      error instanceof Error ? error.message : "unknown",
    );
    return errorResponse("خطا در تغییر رمز عبور. لطفاً دوباره تلاش کنید.", 500);
  }
}

export const dynamic = "force-dynamic";
