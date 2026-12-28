import { NextRequest } from "next/server";
import { createHash } from "node:crypto";
import { Prisma, type AuthChannel } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { errorResponse, successResponse } from "@/lib/apiResponse";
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
  normalizeEmail,
  normalizeIranPhone,
} from "@/lib/identity";
import { getFreshSession, getRequestIp } from "@/lib/auth-server";
import { getOtpChannelStatus, sendOtpCode } from "@/lib/otp-sender";
import { checkRateLimit } from "@/lib/rate-limit";

function cooldownKey(channel: AuthChannel, identifier: string): string {
  return createHash("sha256")
    .update(`reset_cd:${channel}:${identifier}`)
    .digest("hex");
}

/**
 * Acquires a sliding 60-second cooldown lock in `password_attempts`.
 * Behaves identically for registered, unregistered, and unverified numbers (no enumeration).
 */
async function acquireResetCooldown(channel: AuthChannel, identifier: string) {
  const key = cooldownKey(channel, identifier);
  const now = new Date();
  const expiresAt = new Date(
    now.getTime() + OTP_RESEND_COOLDOWN_SECONDS * 1000,
  );

  await prisma.passwordAttempt
    .deleteMany({ where: { key, expiresAt: { lte: now } } })
    .catch(() => {});

  try {
    await prisma.passwordAttempt.create({
      data: { key, attempts: 1, expiresAt },
    });
    return { allowed: true as const, retryAfterSeconds: 0, key };
  } catch (err) {
    if (
      err instanceof Prisma.PrismaClientKnownRequestError &&
      err.code === "P2002"
    ) {
      const existing = await prisma.passwordAttempt.findUnique({
        where: { key },
        select: { expiresAt: true },
      });
      const retryAfterSeconds = existing
        ? Math.max(
            1,
            Math.ceil((existing.expiresAt.getTime() - now.getTime()) / 1000),
          )
        : OTP_RESEND_COOLDOWN_SECONDS;
      return { allowed: false as const, retryAfterSeconds, key };
    }
    throw err;
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return errorResponse("درخواست نامعتبر است.", 400);
    }

    // Public forgot-password flow is strictly SMS OTP (`PHONE`).
    // Authenticated users setting an initial password in /profile may opt for verified EMAIL.
    const requestedChannel: AuthChannel =
      body.channel === "EMAIL" ? "EMAIL" : "PHONE";

    let authenticatedUserId: number | null = null;
    if (requestedChannel === "EMAIL") {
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
      requestedChannel === "PHONE"
        ? normalizeIranPhone(rawIdentifier)
        : normalizeEmail(rawIdentifier);

    if (!identifier) {
      return errorResponse(
        requestedChannel === "PHONE"
          ? "شماره موبایل ایران معتبر نیست (مثال: 09123456789)."
          : "نشانی ایمیل معتبر نیست.",
        400,
      );
    }

    // Refuse cleanly without bypassing auth when SMS/Email provider is not configured.
    const channelStatus = getOtpChannelStatus();
    if (requestedChannel === "PHONE" && !channelStatus.smsEnabled) {
      return errorResponse(
        "سرویس ارسال پیامک در حال حاضر فعال نیست. لطفاً با پشتیبانی آرتمن شوز تماس بگیرید.",
        503,
      );
    }
    if (requestedChannel === "EMAIL" && !channelStatus.emailEnabled) {
      return errorResponse(
        "سرویس ارسال ایمیل در حال حاضر فعال نیست.",
        503,
      );
    }

    const ip = getRequestIp(req);
    const windowMs = OTP_WINDOW_MINUTES * 60 * 1000;

    // Rate limit uniformly BEFORE checking account existence.
    const rate = await checkRateLimit([
      {
        scope: "pwd_reset_req_id",
        identifier: `${requestedChannel}:${identifier}`,
        max: OTP_MAX_PER_IDENTIFIER_WINDOW,
        windowMs,
      },
      {
        scope: "pwd_reset_req_ip",
        identifier: ip,
        max: OTP_MAX_PER_IP_WINDOW,
        windowMs,
      },
    ]);

    if (!rate.allowed) {
      return Response.json(
        {
          success: false,
          code: "RATE_LIMITED",
          retryAfterSeconds: rate.retryAfterSeconds,
          error:
            "تعداد درخواست‌های بازیابی رمز بیش از حد مجاز است. لطفاً کمی بعد دوباره تلاش کنید.",
        },
        {
          status: 429,
          headers: { "Retry-After": String(rate.retryAfterSeconds) },
        },
      );
    }

    const cooldown = await acquireResetCooldown(requestedChannel, identifier);
    if (!cooldown.allowed) {
      return Response.json(
        {
          success: false,
          code: "RATE_LIMITED",
          retryAfterSeconds: cooldown.retryAfterSeconds,
          error: `لطفاً ${cooldown.retryAfterSeconds} ثانیه دیگر برای ارسال مجدد صبر کنید.`,
        },
        {
          status: 429,
          headers: { "Retry-After": String(cooldown.retryAfterSeconds) },
        },
      );
    }

    // Match ONLY verified authPhone/authEmail on User; NEVER User.phone or Order.customerPhone!
    const targetUser =
      requestedChannel === "PHONE"
        ? await prisma.user.findUnique({
            where: { authPhone: identifier },
            select: { id: true, phoneVerifiedAt: true, emailVerifiedAt: true },
          })
        : await prisma.user.findUnique({
            where: { authEmail: identifier },
            select: { id: true, phoneVerifiedAt: true, emailVerifiedAt: true },
          });

    const isEligible =
      targetUser !== null &&
      (requestedChannel === "PHONE"
        ? Boolean(targetUser.phoneVerifiedAt)
        : Boolean(targetUser.emailVerifiedAt)) &&
      (authenticatedUserId === null || targetUser.id === authenticatedUserId);

    const genericResponse = () =>
      successResponse({
        channel: requestedChannel,
        maskedIdentifier: maskIdentifier(requestedChannel, identifier),
        expiresInSeconds: OTP_TTL_SECONDS,
        resendAfterSeconds: OTP_RESEND_COOLDOWN_SECONDS,
        message:
          requestedChannel === "PHONE"
            ? "اگر این شماره موبایل تأییدشده و به حساب کاربری متصل باشد، کد ۶ رقمی بازیابی پیامک خواهد شد."
            : "اگر این ایمیل تأییدشده و به حساب کاربری متصل باشد، کد ۶ رقمی بازیابی ارسال خواهد شد.",
      });

    // Perform matching work even when ineligible to avoid trivial timing leaks.
    const code = generateOtpCode();
    const { hash, salt } = createOtpHash(requestedChannel, identifier, code);

    if (!isEligible || !targetUser) {
      return genericResponse();
    }

    const now = new Date();
    const expiresAt = new Date(now.getTime() + OTP_TTL_SECONDS * 1000);
    const userAgent = req.headers.get("user-agent")?.slice(0, 255) || null;

    // Invalidate previous active RESET_PASSWORD OTPs and tokens for this user.
    const created = await prisma.$transaction(async (tx) => {
      await tx.authOtp.updateMany({
        where: {
          channel: requestedChannel,
          identifier,
          purpose: "RESET_PASSWORD",
          consumedAt: null,
        },
        data: { consumedAt: now },
      });

      await tx.passwordResetToken.updateMany({
        where: { userId: targetUser.id, consumedAt: null },
        data: { consumedAt: now },
      });

      return tx.authOtp.create({
        data: {
          channel: requestedChannel,
          identifier,
          purpose: "RESET_PASSWORD",
          targetUserId: targetUser.id,
          codeHash: hash,
          salt,
          attempts: 0,
          maxAttempts: OTP_MAX_ATTEMPTS,
          expiresAt,
          requestIp: ip,
          userAgent,
        },
        select: { id: true },
      });
    });

    const sendResult = await sendOtpCode({
      channel: requestedChannel,
      identifier,
      code,
      purpose: "RESET_PASSWORD",
      expiresInSeconds: OTP_TTL_SECONDS,
    });

    if (!sendResult.ok) {
      await Promise.all([
        prisma.authOtp.delete({ where: { id: created.id } }).catch(() => {}),
        prisma.passwordAttempt
          .delete({ where: { key: cooldown.key } })
          .catch(() => {}),
      ]);
      return errorResponse(
        sendResult.error || "ارسال کد بازیابی در حال حاضر امکان‌پذیر نیست.",
        503,
      );
    }

    return genericResponse();
  } catch (error) {
    console.error(
      "POST /api/auth/password/reset/request error:",
      error instanceof Error ? error.message : "unknown",
    );
    return errorResponse("خطا در پردازش درخواست بازیابی رمز عبور.", 500);
  }
}

export const dynamic = "force-dynamic";
