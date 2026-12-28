import fs from "node:fs";
import path from "node:path";
import type { AuthChannel, OtpPurpose } from "@prisma/client";
import { phoneToInternational98 } from "@/lib/identity";

export interface OtpSendPayload {
  channel: AuthChannel;
  identifier: string;
  code: string;
  purpose: OtpPurpose;
  expiresInSeconds: number;
}

export interface OtpSendResult {
  ok: boolean;
  provider: string;
  error?: string;
}

function getSmsProvider(): string {
  return (process.env.OTP_SMS_PROVIDER || "disabled").trim().toLowerCase();
}

function getEmailProvider(): string {
  return (process.env.OTP_EMAIL_PROVIDER || "disabled").trim().toLowerCase();
}

function isRealSendEnabled(): boolean {
  return process.env.OTP_REAL_SEND_ENABLED === "true";
}

function isMockAllowed(): boolean {
  if (process.env.VERCEL_ENV === "production") {
    return false;
  }
  return (
    process.env.NODE_ENV !== "production" ||
    process.env.OTP_ALLOW_TEST_OUTBOX === "1"
  );
}

function buildSmsText(payload: OtpSendPayload): string {
  const minutesFa = Math.ceil(payload.expiresInSeconds / 60).toLocaleString("fa-IR");
  if (payload.purpose === "RESET_PASSWORD") {
    return [
      "آرتمن شوز",
      `کد بازیابی رمز عبور شما: ${payload.code}`,
      `اعتبار: ${minutesFa} دقیقه`,
      "این کد را در اختیار دیگران قرار ندهید.",
    ].join("\n");
  }
  if (payload.purpose === "LINK") {
    return [
      "آرتمن شوز",
      `کد تأیید شماره موبایل شما: ${payload.code}`,
      `اعتبار: ${minutesFa} دقیقه`,
      "این کد را در اختیار دیگران قرار ندهید.",
    ].join("\n");
  }
  return [
    "آرتمن شوز",
    `کد ورود شما: ${payload.code}`,
    `اعتبار: ${minutesFa} دقیقه`,
    "این کد را در اختیار دیگران قرار ندهید.",
  ].join("\n");
}

export function getOtpChannelStatus() {
  const smsProvider = getSmsProvider();
  const emailProvider = getEmailProvider();
  const realEnabled = isRealSendEnabled();
  const mockAllowed = isMockAllowed() && Boolean(process.env.OTP_TEST_OUTBOX_FILE);

  const smsEnabled =
    (smsProvider === "mock" && mockAllowed) ||
    (realEnabled &&
      ((smsProvider === "kavenegar" && Boolean(process.env.KAVENEGAR_API_KEY && process.env.KAVENEGAR_OTP_TEMPLATE)) ||
        (smsProvider === "sms_ir" && Boolean(process.env.SMS_IR_API_KEY && process.env.SMS_IR_TEMPLATE_ID)) ||
        (smsProvider === "webhook" && Boolean(process.env.OTP_SMS_WEBHOOK_URL))));

  const emailEnabled =
    (emailProvider === "mock" && mockAllowed) ||
    (realEnabled &&
      ((emailProvider === "resend" && Boolean(process.env.RESEND_API_KEY && process.env.OTP_EMAIL_FROM)) ||
        (emailProvider === "webhook" && Boolean(process.env.OTP_EMAIL_WEBHOOK_URL))));

  return {
    smsEnabled,
    emailEnabled,
    smsProvider: smsProvider === "mock" && !mockAllowed ? "disabled" : smsProvider,
    emailProvider: emailProvider === "mock" && !mockAllowed ? "disabled" : emailProvider,
  };
}

/**
 * Test-only outbox writer.
 * NEVER logs OTP codes to stdout/stderr and NEVER returns them in HTTP responses.
 */
function writeMockOutbox(payload: OtpSendPayload): OtpSendResult {
  if (!isMockAllowed()) {
    return {
      ok: false,
      provider: "mock",
      error: "ارسال آزمایشی در محیط عملیاتی غیرفعال است",
    };
  }
  const outboxFile = process.env.OTP_TEST_OUTBOX_FILE?.trim();
  if (!outboxFile) {
    return {
      ok: false,
      provider: "mock",
      error: "مسیر صندوق آزمایشی کد (OTP_TEST_OUTBOX_FILE) تنظیم نشده است",
    };
  }

  fs.mkdirSync(path.dirname(outboxFile), { recursive: true });
  const record = {
    channel: payload.channel,
    identifier: payload.identifier,
    code: payload.code,
    purpose: payload.purpose,
    expiresInSeconds: payload.expiresInSeconds,
    createdAt: new Date().toISOString(),
  };
  fs.appendFileSync(outboxFile, `${JSON.stringify(record)}\n`, {
    encoding: "utf8",
    mode: 0o600,
  });
  return { ok: true, provider: "mock" };
}

async function sendViaKavenegar(payload: OtpSendPayload): Promise<OtpSendResult> {
  const apiKey = process.env.KAVENEGAR_API_KEY?.trim();
  const template =
    (payload.purpose === "RESET_PASSWORD"
      ? process.env.KAVENEGAR_RESET_TEMPLATE?.trim()
      : undefined) || process.env.KAVENEGAR_OTP_TEMPLATE?.trim();
  if (!apiKey || !template) {
    return {
      ok: false,
      provider: "kavenegar",
      error: "تنظیمات سرویس پیامک کاوه‌نگار کامل نیست",
    };
  }
  const params = new URLSearchParams({
    receptor: payload.identifier,
    token: payload.code,
    template,
  });
  const res = await fetch(
    `https://api.kavenegar.com/v1/${encodeURIComponent(apiKey)}/verify/lookup.json`,
    {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: params.toString(),
      signal: AbortSignal.timeout(10_000),
    },
  );
  if (!res.ok) {
    return {
      ok: false,
      provider: "kavenegar",
      error: "ارسال پیامک کد تأیید ناموفق بود",
    };
  }
  return { ok: true, provider: "kavenegar" };
}

async function sendViaSmsIr(payload: OtpSendPayload): Promise<OtpSendResult> {
  const apiKey = process.env.SMS_IR_API_KEY?.trim();
  const resetTemplateId = process.env.SMS_IR_RESET_TEMPLATE_ID
    ? Number(process.env.SMS_IR_RESET_TEMPLATE_ID)
    : 0;
  const templateId =
    payload.purpose === "RESET_PASSWORD" && Number.isInteger(resetTemplateId) && resetTemplateId > 0
      ? resetTemplateId
      : Number(process.env.SMS_IR_TEMPLATE_ID);
  const paramName = process.env.SMS_IR_PARAM_NAME?.trim() || "CODE";
  if (!apiKey || !Number.isInteger(templateId) || templateId <= 0) {
    return {
      ok: false,
      provider: "sms_ir",
      error: "تنظیمات سرویس پیامک sms.ir کامل نیست",
    };
  }
  const res = await fetch("https://api.sms.ir/v1/send/verify", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      "X-API-KEY": apiKey,
    },
    body: JSON.stringify({
      mobile: payload.identifier,
      templateId,
      parameters: [{ name: paramName, value: payload.code }],
    }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) {
    return {
      ok: false,
      provider: "sms_ir",
      error: "ارسال پیامک کد تأیید ناموفق بود",
    };
  }
  return { ok: true, provider: "sms_ir" };
}

async function sendViaResend(payload: OtpSendPayload): Promise<OtpSendResult> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.OTP_EMAIL_FROM?.trim();
  if (!apiKey || !from) {
    return {
      ok: false,
      provider: "resend",
      error: "تنظیمات سرویس ایمیل Resend کامل نیست",
    };
  }
  const minutes = Math.ceil(payload.expiresInSeconds / 60);
  const actionLabel =
    payload.purpose === "RESET_PASSWORD"
      ? "بازیابی رمز عبور"
      : payload.purpose === "LINK"
        ? "تأیید روش ورود"
        : "ورود به حساب کاربری";
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: [payload.identifier],
      subject: `آرتمن شوز — کد تأیید ${actionLabel}`,
      text: `آرتمن شوز\nکد یک‌بارمصرف ${actionLabel} شما: ${payload.code}\nاعتبار: ${minutes} دقیقه\nاین کد را در اختیار دیگران قرار ندهید.`,
    }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) {
    return {
      ok: false,
      provider: "resend",
      error: "ارسال ایمیل کد تأیید ناموفق بود",
    };
  }
  return { ok: true, provider: "resend" };
}

async function sendViaWebhook(
  url: string | undefined,
  secret: string | undefined,
  provider: string,
  payload: OtpSendPayload,
): Promise<OtpSendResult> {
  if (!url) {
    return {
      ok: false,
      provider,
      error: "نشانی سرویس ارسال کد تنظیم نشده است",
    };
  }
  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(secret ? { Authorization: `Bearer ${secret}` } : {}),
    },
    body: JSON.stringify({
      channel: payload.channel,
      identifier: payload.identifier,
      internationalPhone:
        payload.channel === "PHONE" ? phoneToInternational98(payload.identifier) : undefined,
      code: payload.code,
      purpose: payload.purpose,
      expiresInSeconds: payload.expiresInSeconds,
      ...(payload.channel === "PHONE" ? { message: buildSmsText(payload) } : {}),
    }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) {
    return {
      ok: false,
      provider,
      error: "ارسال کد تأیید ناموفق بود",
    };
  }
  return { ok: true, provider };
}

export async function sendOtpCode(payload: OtpSendPayload): Promise<OtpSendResult> {
  if (payload.channel === "PHONE") {
    const provider = getSmsProvider();
    if (provider === "mock") return writeMockOutbox(payload);
    if (provider === "disabled") {
      return {
        ok: false,
        provider: "disabled",
        error: "سرویس ارسال پیامک هنوز توسط مالک فروشگاه فعال نشده است",
      };
    }
    if (!isRealSendEnabled()) {
      return {
        ok: false,
        provider,
        error: "ارسال واقعی پیامک غیرفعال است (OTP_REAL_SEND_ENABLED=true لازم است)",
      };
    }
    if (provider === "kavenegar") return sendViaKavenegar(payload);
    if (provider === "sms_ir") return sendViaSmsIr(payload);
    if (provider === "webhook") {
      return sendViaWebhook(
        process.env.OTP_SMS_WEBHOOK_URL?.trim(),
        process.env.OTP_SMS_WEBHOOK_SECRET?.trim(),
        "webhook",
        payload,
      );
    }
    return {
      ok: false,
      provider,
      error: "ارائه‌دهنده پیامک ناشناخته است",
    };
  }

  const provider = getEmailProvider();
  if (provider === "mock") return writeMockOutbox(payload);
  if (provider === "disabled") {
    return {
      ok: false,
      provider: "disabled",
      error: "سرویس ارسال ایمیل هنوز توسط مالک فروشگاه فعال نشده است",
    };
  }
  if (!isRealSendEnabled()) {
    return {
      ok: false,
      provider,
      error: "ارسال واقعی ایمیل غیرفعال است (OTP_REAL_SEND_ENABLED=true لازم است)",
    };
  }
  if (provider === "resend") return sendViaResend(payload);
  if (provider === "webhook") {
    return sendViaWebhook(
      process.env.OTP_EMAIL_WEBHOOK_URL?.trim(),
      process.env.OTP_EMAIL_WEBHOOK_SECRET?.trim(),
      "webhook",
      payload,
    );
  }
  return {
    ok: false,
    provider,
    error: "ارائه‌دهنده ایمیل ناشناخته است",
  };
}
