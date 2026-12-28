import { NextRequest } from "next/server";
import type { OtpPurpose } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  successResponse,
  errorResponse,
  unauthorizedResponse,
} from "@/lib/apiResponse";
import {
  OTP_MAX_ATTEMPTS,
  OTP_MAX_PER_IDENTIFIER_WINDOW,
  OTP_MAX_PER_IP_WINDOW,
  OTP_RESEND_COOLDOWN_SECONDS,
  OTP_TTL_SECONDS,
  OTP_WINDOW_MINUTES,
  createOtpHash,
  generateOtpCode,
  maskIdentifier,
  normalizeIdentifier,
  parseAuthChannel,
} from "@/lib/identity";
import { getFreshSession, getRequestIp } from "@/lib/auth-server";
import { sendOtpCode } from "@/lib/otp-sender";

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
          ? "شماره موبایل ایران معتبر نیست (مثال: 09123456789)"
          : "نشانی ایمیل معتبر نیست",
        400,
      );
    }

    const purpose: OtpPurpose = body.purpose === "LINK" ? "LINK" : "LOGIN";
    let targetUserId: number | null = null;

    if (purpose === "LINK") {
      const session = await getFreshSession();
      if (!session) {
        return unauthorizedResponse("برای اتصال روش ورود جدید، ابتدا وارد حساب خود شوید");
      }
      targetUserId = session.userId;

      const existingOwner =
        channel === "PHONE"
          ? await prisma.user.findUnique({
              where: { authPhone: identifier },
              select: { id: true },
            })
          : await prisma.user.findUnique({
              where: { authEmail: identifier },
              select: { id: true },
            });

      if (existingOwner && existingOwner.id !== session.userId) {
        return Response.json(
          {
            success: false,
            code: "IDENTIFIER_CONFLICT",
            error:
              channel === "PHONE"
                ? "این شماره موبایل قبلاً به حساب دیگری متصل شده است. می‌توانید درخواست بررسی تعارض ثبت کنید."
                : "این ایمیل قبلاً به حساب دیگری متصل شده است. می‌توانید درخواست بررسی تعارض ثبت کنید.",
          },
          { status: 409 },
        );
      }

      const alreadyVerified =
        channel === "PHONE"
          ? session.user.phoneVerified
          : session.user.emailVerified;
      if (existingOwner && alreadyVerified) {
        return errorResponse(
          channel === "PHONE"
            ? "این شماره موبایل هم‌اکنون به حساب شما متصل و تأیید شده است"
            : "این ایمیل هم‌اکنون به حساب شما متصل و تأیید شده است",
          400,
        );
      }
    } else {
      // LOGIN OTP must never bypass mandatory registration or allow unverified identifiers.
      const existingUser =
        channel === "PHONE"
          ? await prisma.user.findUnique({
              where: { authPhone: identifier },
              select: { id: true, phoneVerifiedAt: true, emailVerifiedAt: true },
            })
          : await prisma.user.findUnique({
              where: { authEmail: identifier },
              select: { id: true, phoneVerifiedAt: true, emailVerifiedAt: true },
            });

      if (!existingUser) {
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

      const isVerified =
        channel === "PHONE"
          ? Boolean(existingUser.phoneVerifiedAt)
          : Boolean(existingUser.emailVerifiedAt);
      if (!isVerified) {
        return Response.json(
          {
            success: false,
            code: "PASSWORD_REQUIRED",
            error:
              channel === "PHONE"
                ? "این شماره موبایل هنوز تأیید نشده است. ابتدا با رمز عبور وارد شوید و آن را در حساب کاربری تأیید کنید."
                : "این ایمیل هنوز تأیید نشده است. ابتدا با رمز عبور وارد شوید و آن را در حساب کاربری تأیید کنید.",
          },
          { status: 403 },
        );
      }
    }

    const now = new Date();
    const requestIp = getRequestIp(req);
    const windowStart = new Date(now.getTime() - OTP_WINDOW_MINUTES * 60 * 1000);
    const cooldownStart = new Date(
      now.getTime() - OTP_RESEND_COOLDOWN_SECONDS * 1000,
    );

    const [recentForIdentifier, countForIdentifier, countForIp] =
      await Promise.all([
        prisma.authOtp.findFirst({
          where: {
            channel,
            identifier,
            createdAt: { gt: cooldownStart },
          },
          orderBy: { createdAt: "desc" },
          select: { createdAt: true },
        }),
        prisma.authOtp.count({
          where: {
            channel,
            identifier,
            createdAt: { gte: windowStart },
          },
        }),
        prisma.authOtp.count({
          where: {
            requestIp,
            createdAt: { gte: windowStart },
          },
        }),
      ]);

    if (recentForIdentifier) {
      const elapsedSec = Math.floor(
        (now.getTime() - recentForIdentifier.createdAt.getTime()) / 1000,
      );
      const retryAfterSeconds = Math.max(
        1,
        OTP_RESEND_COOLDOWN_SECONDS - elapsedSec,
      );
      return Response.json(
        {
          success: false,
          code: "RATE_LIMITED",
          retryAfterSeconds,
          error: `لطفاً ${retryAfterSeconds} ثانیه دیگر برای ارسال مجدد صبر کنید`,
        },
        {
          status: 429,
          headers: { "Retry-After": String(retryAfterSeconds) },
        },
      );
    }

    if (
      countForIdentifier >= OTP_MAX_PER_IDENTIFIER_WINDOW ||
      countForIp >= OTP_MAX_PER_IP_WINDOW
    ) {
      return Response.json(
        {
          success: false,
          code: "RATE_LIMITED",
          retryAfterSeconds: OTP_WINDOW_MINUTES * 60,
          error:
            "تعداد درخواست‌های کد تأیید بیش از حد مجاز است. لطفاً کمی بعد دوباره تلاش کنید.",
        },
        { status: 429 },
      );
    }

    const code = generateOtpCode();
    const { hash, salt } = createOtpHash(channel, identifier, code);
    const expiresAt = new Date(now.getTime() + OTP_TTL_SECONDS * 1000);
    const userAgent = req.headers.get("user-agent")?.slice(0, 255) || null;

    // Invalidate earlier active OTPs for the same flow so only the latest code works.
    const created = await prisma.$transaction(async (tx) => {
      await tx.authOtp.updateMany({
        where: {
          channel,
          identifier,
          purpose,
          targetUserId,
          consumedAt: null,
        },
        data: { consumedAt: now },
      });

      return tx.authOtp.create({
        data: {
          channel,
          identifier,
          purpose,
          targetUserId,
          codeHash: hash,
          salt,
          attempts: 0,
          maxAttempts: OTP_MAX_ATTEMPTS,
          expiresAt,
          requestIp,
          userAgent,
        },
        select: { id: true },
      });
    });

    const sendResult = await sendOtpCode({
      channel,
      identifier,
      code,
      purpose,
      expiresInSeconds: OTP_TTL_SECONDS,
    });

    if (!sendResult.ok) {
      // Remove failed OTP so user isn't unfairly penalized by provider downtime/disabled state.
      await prisma.authOtp.delete({ where: { id: created.id } }).catch(() => {});
      return errorResponse(
        sendResult.error || "ارسال کد تأیید در حال حاضر امکان‌پذیر نیست",
        503,
      );
    }

    return successResponse({
      channel,
      purpose,
      maskedIdentifier: maskIdentifier(channel, identifier),
      expiresInSeconds: OTP_TTL_SECONDS,
      resendAfterSeconds: OTP_RESEND_COOLDOWN_SECONDS,
      message:
        channel === "PHONE"
          ? "کد تأیید به شماره موبایل شما ارسال شد"
          : "کد تأیید به ایمیل شما ارسال شد",
    });
  } catch (error) {
    console.error("POST /api/auth/otp/request error:", error instanceof Error ? error.message : "unknown");
    return errorResponse("خطا در پردازش درخواست کد تأیید", 500);
  }
}

export const dynamic = "force-dynamic";
