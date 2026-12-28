import { NextRequest } from "next/server";
import { Prisma, type OtpPurpose } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  successResponse,
  errorResponse,
  unauthorizedResponse,
} from "@/lib/apiResponse";
import {
  normalizeIdentifier,
  normalizeOtpCode,
  parseAuthChannel,
  verifyOtpHash,
} from "@/lib/identity";
import {
  AUTH_USER_SELECT,
  getFreshSession,
  toPublicAuthUser,
} from "@/lib/auth-server";
import { setSessionCookie } from "@/lib/session";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return errorResponse("درخواست نامعتبر است", 400);
    }

    const channel = parseAuthChannel(body.channel);
    if (!channel) {
      return errorResponse("روش ورود باید شماره موبایل یا ایمیل باشد", 400);
    }

    const rawIdentifier =
      typeof body.identifier === "string" ? body.identifier : "";
    const identifier = normalizeIdentifier(channel, rawIdentifier);
    if (!identifier) {
      return errorResponse(
        channel === "PHONE"
          ? "شماره موبایل ایران معتبر نیست"
          : "نشانی ایمیل معتبر نیست",
        400,
      );
    }

    const rawCode = typeof body.code === "string" ? body.code : "";
    const code = normalizeOtpCode(rawCode);
    if (!code) {
      return errorResponse("کد تأیید باید ۶ رقم باشد", 400);
    }

    const purpose: OtpPurpose = body.purpose === "LINK" ? "LINK" : "LOGIN";
    let targetUserId: number | null = null;

    if (purpose === "LINK") {
      const session = await getFreshSession();
      if (!session) {
        return unauthorizedResponse("برای اتصال روش ورود جدید، ابتدا وارد حساب خود شوید");
      }
      targetUserId = session.userId;
    }

    const now = new Date();

    const activeOtp = await prisma.authOtp.findFirst({
      where: {
        channel,
        identifier,
        purpose,
        targetUserId,
        consumedAt: null,
      },
      orderBy: { createdAt: "desc" },
    });

    if (!activeOtp) {
      const latestOtp = await prisma.authOtp.findFirst({
        where: {
          channel,
          identifier,
          purpose,
          targetUserId,
        },
        orderBy: { createdAt: "desc" },
        select: { consumedAt: true, expiresAt: true },
      });

      if (latestOtp?.consumedAt) {
        return Response.json(
          {
            success: false,
            code: "OTP_USED",
            error: "این کد قبلاً استفاده یا منقضی شده است. لطفاً کد جدید دریافت کنید.",
          },
          { status: 400 },
        );
      }

      return Response.json(
        {
          success: false,
          code: "OTP_INVALID",
          error: "کد فعالی برای این شناسه وجود ندارد. لطفاً کد جدید دریافت کنید.",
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
      return Response.json(
        {
          success: false,
          code: "OTP_MAX_ATTEMPTS",
          error: "تعداد تلاش‌های اشتباه بیش از حد مجاز است. لطفاً کد جدید دریافت کنید.",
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
            error: "تعداد تلاش‌های اشتباه بیش از حد مجاز است. لطفاً کد جدید دریافت کنید.",
          },
          { status: 429 },
        );
      }

      return Response.json(
        {
          success: false,
          code: "OTP_WRONG",
          remainingAttempts: remaining,
          error: `کد تأیید نادرست است (${remaining} تلاش باقی مانده)`,
        },
        { status: 400 },
      );
    }

    // Atomically consume OTP and create/fetch/link account inside a Serializable transaction.
    const txResult = await prisma.$transaction(
      async (tx) => {
        const consumed = await tx.authOtp.updateMany({
          where: {
            id: activeOtp.id,
            consumedAt: null,
            expiresAt: { gt: now },
            attempts: { lt: activeOtp.maxAttempts },
          },
          data: { consumedAt: now },
        });

        if (consumed.count !== 1) {
          return { status: "OTP_USED" as const };
        }

        if (purpose === "LINK" && targetUserId) {
          const existingOwner =
            channel === "PHONE"
              ? await tx.user.findUnique({
                  where: { authPhone: identifier },
                  select: { id: true },
                })
              : await tx.user.findUnique({
                  where: { authEmail: identifier },
                  select: { id: true },
                });

          if (existingOwner && existingOwner.id !== targetUserId) {
            return { status: "IDENTIFIER_CONFLICT" as const };
          }

          const currentUser = await tx.user.findUnique({
            where: { id: targetUserId },
            select: AUTH_USER_SELECT,
          });
          if (!currentUser) {
            return { status: "USER_NOT_FOUND" as const };
          }

          const updateData: Prisma.UserUpdateInput =
            channel === "PHONE"
              ? {
                  authPhone: identifier,
                  phoneVerifiedAt: now,
                  ...(currentUser.phone ? {} : { phone: identifier }),
                  lastLoginAt: now,
                  ...(currentUser.telegramId && !currentUser.legacyMigratedAt
                    ? { legacyMigratedAt: now }
                    : {}),
                }
              : {
                  authEmail: identifier,
                  emailVerifiedAt: now,
                  lastLoginAt: now,
                  ...(currentUser.telegramId && !currentUser.legacyMigratedAt
                    ? { legacyMigratedAt: now }
                    : {}),
                };

          const updated = await tx.user.update({
            where: { id: targetUserId },
            data: updateData,
            select: AUTH_USER_SELECT,
          });

          return { status: "OK" as const, user: updated, isNewUser: false };
        }

        // LOGIN flow: match ONLY on verified unique authPhone or authEmail.
        // NEVER auto-match/merge based on User.phone, name, or Order.customerPhone!
        const existingUser =
          channel === "PHONE"
            ? await tx.user.findUnique({
                where: { authPhone: identifier },
                select: AUTH_USER_SELECT,
              })
            : await tx.user.findUnique({
                where: { authEmail: identifier },
                select: AUTH_USER_SELECT,
              });

        // An unverified phone or email is NEVER proof of ownership for OTP login.
        if (existingUser && channel === "PHONE" && !existingUser.phoneVerifiedAt) {
          return { status: "PASSWORD_REQUIRED" as const };
        }
        if (existingUser && channel === "EMAIL" && !existingUser.emailVerifiedAt) {
          return { status: "PASSWORD_REQUIRED" as const };
        }
        if (existingUser) {
          const updated = await tx.user.update({
            where: { id: existingUser.id },
            data: { lastLoginAt: now },
            select: AUTH_USER_SELECT,
          });
          return { status: "OK" as const, user: updated, isNewUser: false };
        }

        // OTP login MUST NOT create new accounts or bypass mandatory registration fields.
        return { status: "ACCOUNT_NOT_FOUND" as const };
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

    if (txResult.status === "IDENTIFIER_CONFLICT") {
      return Response.json(
        {
          success: false,
          code: "IDENTIFIER_CONFLICT",
          error:
            channel === "PHONE"
              ? "این شماره موبایل قبلاً به حساب دیگری متصل است."
              : "این ایمیل قبلاً به حساب دیگری متصل است.",
        },
        { status: 409 },
      );
    }

    if (txResult.status === "PASSWORD_REQUIRED") {
      return errorResponse(
        channel === "PHONE"
          ? "ابتدا با رمز عبور وارد شوید و شماره موبایل را در حساب کاربری تأیید کنید."
          : "ابتدا با رمز عبور وارد شوید و ایمیل را در حساب کاربری تأیید کنید.",
        403,
      );
    }

    if (txResult.status === "ACCOUNT_NOT_FOUND") {
      return Response.json(
        {
          success: false,
          code: "ACCOUNT_NOT_FOUND",
          error:
            "حساب کاربری با این مشخصات یافت نشد. لطفاً ابتدا از بخش ثبت‌نام حساب جدید بسازید.",
        },
        { status: 404 },
      );
    }

    if (txResult.status === "USER_NOT_FOUND") {
      return errorResponse("حساب کاربری یافت نشد", 404);
    }

    const dbUser = txResult.user;
    const isAdmin = dbUser.role === "ADMIN";
    const publicUser = toPublicAuthUser(dbUser, channel);

    await setSessionCookie({
      userId: dbUser.id,
      role: dbUser.role,
      isAdmin,
      sessionVersion: dbUser.sessionVersion,
      authMethod: channel,
      firstName: dbUser.firstName ?? undefined,
      lastName: dbUser.lastName ?? undefined,
      username: dbUser.username ?? undefined,
    });

    return successResponse({
      isNewUser: txResult.isNewUser,
      user: publicUser,
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      (error.code === "P2002" || error.code === "P2034")
    ) {
      return Response.json(
        {
          success: false,
          code: "IDENTIFIER_CONFLICT",
          error: "تداخل هم‌زمان در ثبت شناسه. لطفاً دوباره تلاش کنید.",
        },
        { status: 409 },
      );
    }
    console.error("POST /api/auth/otp/verify error:", error instanceof Error ? error.message : "unknown");
    return errorResponse("خطا در تأیید کد ورود", 500);
  }
}

export const dynamic = "force-dynamic";
