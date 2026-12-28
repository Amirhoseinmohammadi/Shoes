// src/types/auth.ts
// ─── Auth & Session Types ────────────────────────────────────────────────────

export type UserRole = "CUSTOMER" | "ADMIN";
export type AuthChannel = "PHONE" | "EMAIL";
export type AuthMethod = AuthChannel | "TELEGRAM" | "PASSWORD";
export type OtpPurpose = "LOGIN" | "LINK" | "RESET_PASSWORD";
export type MigrationStatus = "MIGRATED" | "LEGACY_PENDING" | "WEB_ONLY";
export type RecoveryStatus = "PENDING" | "APPROVED" | "REJECTED" | "RESOLVED";

/** @deprecated صرفاً برای سازگاری مسیر اختیاری تلگرام */
export interface TelegramWebAppUser {
  id: number;
  first_name: string;
  last_name?: string;
  username?: string;
  language_code?: string;
  is_premium?: boolean;
  photo_url?: string;
}

/** کاربر تأیید‌شده در سیستم مستقل وب */
export interface AuthUser {
  id: number;
  first_name?: string | null;
  last_name?: string | null;
  username?: string | null;
  role?: UserRole;
  isAdmin: boolean;
  authPhone?: string | null;
  phoneVerified?: boolean;
  authEmail?: string | null;
  emailVerified?: boolean;
  hasTelegramLink?: boolean;
  isLegacyAccount?: boolean;
  legacyMigratedAt?: string | null;
  /** تأیید تجاری مشتری برای خرید اعتباری (مستقل از تأیید موبایل/ایمیل) */
  isVerified?: boolean;
  hasPassword?: boolean;
  authMethod?: AuthMethod;
}

/** Payload ذخیره‌شده در JWT session */
export interface SessionPayload {
  userId: number;
  role?: UserRole;
  isAdmin: boolean;
  sessionVersion?: number;
  authMethod?: AuthMethod;
  firstName?: string;
  lastName?: string;
  username?: string;
  iat?: number;
  exp?: number;
  [key: string]: unknown;
}

export interface ValidateInitResponse {
  success: boolean;
  user?: AuthUser;
  error?: string;
}

export interface RecoveryRequestItem {
  id: number;
  requesterUserId: number | null;
  targetUserId: number | null;
  channel: AuthChannel;
  identifier: string;
  identifierVerifiedAt: string | null;
  claimedName: string | null;
  claimedTelegram: string | null;
  lastOrderRef: string | null;
  note: string | null;
  status: RecoveryStatus;
  conflictType: string | null;
  resolutionNote: string | null;
  reviewedByLabel: string | null;
  reviewedAt: string | null;
  createdAt: string;
  updatedAt: string;
  requesterUser?: {
    id: number;
    firstName: string | null;
    lastName: string | null;
    authPhone: string | null;
    authEmail: string | null;
    telegramId: string | null;
    _count?: { orders: number };
  } | null;
  targetUser?: {
    id: number;
    firstName: string | null;
    lastName: string | null;
    authPhone: string | null;
    authEmail: string | null;
    telegramId: string | null;
    creditLimit: number;
    creditUsed: number;
    isVerified: boolean;
    _count?: { orders: number };
  } | null;
  conflictOwner?: {
    id: number;
    firstName: string | null;
    lastName: string | null;
    username: string | null;
    telegramId: string | null;
    authPhone: string | null;
    authEmail: string | null;
    _count?: { orders: number };
  } | null;
}
