import crypto from "node:crypto";
import type { AuthChannel } from "@prisma/client";

const PERSIAN_DIGITS = "۰۱۲۳۴۵۶۷۸۹";
const ARABIC_DIGITS = "٠١٢٣٤٥٦٧٨٩";

export const OTP_LENGTH = 6;
export const OTP_TTL_SECONDS = 5 * 60; // 5 minutes
export const OTP_MAX_ATTEMPTS = 5;
export const OTP_RESEND_COOLDOWN_SECONDS = 60;
export const OTP_WINDOW_MINUTES = 15;
export const OTP_MAX_PER_IDENTIFIER_WINDOW = 5;
export const OTP_MAX_PER_IP_WINDOW = 20;
export const RESET_TOKEN_TTL_SECONDS = 5 * 60; // 5 minutes
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_BYTES = 72; // bcrypt limit

export function validatePasswordStrength(password: string): string | null {
  if (typeof password !== "string" || password.length === 0) {
    return "لطفاً رمز عبور را وارد کنید.";
  }
  if (password.length < PASSWORD_MIN_LENGTH || password.trim().length < PASSWORD_MIN_LENGTH) {
    return "رمز عبور باید حداقل ۸ کاراکتر باشد.";
  }
  if (Buffer.byteLength(password, "utf8") > PASSWORD_MAX_BYTES) {
    return "طول رمز عبور بیش از حد مجاز است (حداکثر ۷۲ بایت).";
  }
  return null;
}

export function validatePersonName(raw: unknown, label: string): { value: string | null; error: string | null } {
  if (typeof raw !== "string") {
    return { value: null, error: `لطفاً ${label} را وارد کنید.` };
  }
  const cleaned = raw.trim().replace(/\s+/g, " ");
  if (cleaned.length < 2) {
    return { value: null, error: `${label} باید حداقل ۲ کاراکتر باشد.` };
  }
  if (cleaned.length > 80) {
    return { value: null, error: `${label} نباید بیشتر از ۸۰ کاراکتر باشد.` };
  }
  return { value: cleaned, error: null };
}

export function generateResetToken(): string {
  return crypto.randomBytes(32).toString("base64url");
}

export function hashResetToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export function toAsciiDigits(value: string): string {
  return value.replace(/[۰-۹٠-٩]/g, (digit) => {
    const pIdx = PERSIAN_DIGITS.indexOf(digit);
    if (pIdx >= 0) return String(pIdx);
    const aIdx = ARABIC_DIGITS.indexOf(digit);
    return aIdx >= 0 ? String(aIdx) : digit;
  });
}

/**
 * Normalizes Iranian mobile numbers:
 * - Converts Persian/Arabic digits to ASCII
 * - Strips spaces, dashes, underscores, parentheses, dots
 * - Accepts 09xxxxxxxxx, +989xxxxxxxxx, 00989xxxxxxxxx, 989xxxxxxxxx, 9xxxxxxxxx
 * Returns canonical "09xxxxxxxxx" or null if invalid.
 */
export function normalizeIranPhone(raw: string): string | null {
  if (typeof raw !== "string") return null;
  const cleaned = toAsciiDigits(raw).trim().replace(/[\s\-_().]/g, "");
  if (!cleaned) return null;

  let digits = cleaned;
  if (digits.startsWith("+98")) {
    digits = "0" + digits.slice(3);
  } else if (digits.startsWith("0098")) {
    digits = "0" + digits.slice(4);
  } else if (digits.startsWith("98") && digits.length === 12) {
    digits = "0" + digits.slice(2);
  } else if (digits.startsWith("9") && digits.length === 10) {
    digits = "0" + digits;
  }

  return /^09\d{9}$/.test(digits) ? digits : null;
}

export function normalizeEmail(raw: string): string | null {
  if (typeof raw !== "string") return null;
  const normalized = toAsciiDigits(raw).trim().toLowerCase();
  if (!normalized || normalized.length > 254) return null;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(normalized)) return null;
  return normalized;
}

export function normalizeIdentifier(
  channel: AuthChannel,
  raw: string,
): string | null {
  if (channel === "PHONE") return normalizeIranPhone(raw);
  if (channel === "EMAIL") return normalizeEmail(raw);
  return null;
}

export function normalizeOtpCode(raw: string): string | null {
  if (typeof raw !== "string") return null;
  const cleaned = toAsciiDigits(raw).trim().replace(/[\s-]/g, "");
  return /^\d{6}$/.test(cleaned) ? cleaned : null;
}

export function parseAuthChannel(raw: unknown): AuthChannel | null {
  if (raw === "PHONE" || raw === "EMAIL") return raw;
  return null;
}

export function maskIdentifier(channel: AuthChannel, identifier: string): string {
  if (channel === "PHONE") {
    if (identifier.length === 11) {
      return `${identifier.slice(0, 4)}***${identifier.slice(7)}`;
    }
    return "****";
  }
  const [local, domain] = identifier.split("@");
  if (!local || !domain) return "***";
  const prefix = local.length <= 2 ? local.slice(0, 1) : local.slice(0, 2);
  return `${prefix}***@${domain}`;
}

export function generateOtpCode(): string {
  const value = crypto.randomInt(0, 1_000_000);
  return String(value).padStart(OTP_LENGTH, "0");
}

function getOtpPepper(): string {
  const configured =
    process.env.OTP_HASH_SECRET ||
    process.env.SESSION_SECRET ||
    "";
  if (configured.trim().length >= 16) return configured.trim();
  if (process.env.NODE_ENV === "production") {
    throw new Error("SESSION_SECRET or OTP_HASH_SECRET must be set (>= 16 chars)");
  }
  return "dev-only-insecure-otp-pepper-do-not-use-in-prod";
}

export function createOtpHash(
  channel: AuthChannel,
  identifier: string,
  code: string,
): { hash: string; salt: string } {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = computeOtpHash(channel, identifier, code, salt);
  return { hash, salt };
}

export function computeOtpHash(
  channel: AuthChannel,
  identifier: string,
  code: string,
  salt: string,
): string {
  return crypto
    .createHmac("sha256", getOtpPepper())
    .update(`${channel}:${identifier}:${salt}:${code}`)
    .digest("hex");
}

export function verifyOtpHash(
  channel: AuthChannel,
  identifier: string,
  code: string,
  salt: string,
  expectedHash: string,
): boolean {
  const actualHash = computeOtpHash(channel, identifier, code, salt);
  const a = Buffer.from(actualHash, "hex");
  const b = Buffer.from(expectedHash, "hex");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function phoneToInternational98(phone: string): string {
  const normalized = normalizeIranPhone(phone);
  if (!normalized) return phone;
  return `98${normalized.slice(1)}`;
}
