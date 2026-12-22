import type { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession, type SessionPayload } from "@/lib/session";
import type { AuthMethod, AuthUser, UserRole } from "@/types/auth";

export const AUTH_USER_SELECT = {
  id: true,
  telegramId: true,
  username: true,
  role: true,
  firstName: true,
  lastName: true,
  phone: true,
  authPhone: true,
  phoneVerifiedAt: true,
  authEmail: true,
  emailVerifiedAt: true,
  sessionVersion: true,
  legacyMigratedAt: true,
  isVerified: true,
} as const;

export type DbAuthUser = {
  id: number;
  telegramId: string | null;
  username: string | null;
  role: UserRole;
  firstName: string | null;
  lastName: string | null;
  phone: string | null;
  authPhone: string | null;
  phoneVerifiedAt: Date | null;
  authEmail: string | null;
  emailVerifiedAt: Date | null;
  sessionVersion: number;
  legacyMigratedAt: Date | null;
  isVerified: boolean;
};

export interface FreshSession extends SessionPayload {
  userId: number;
  role: UserRole;
  isAdmin: boolean;
  sessionVersion: number;
  user: AuthUser;
}

export function isLegacyTelegramAuthEnabled(): boolean {
  return process.env.LEGACY_TELEGRAM_AUTH_ENABLED === "true";
}

export function toPublicAuthUser(
  user: DbAuthUser,
  authMethod?: AuthMethod,
): AuthUser {
  const isAdmin = user.role === "ADMIN";
  return {
    id: user.id,
    first_name: user.firstName ?? null,
    last_name: user.lastName ?? null,
    username: user.username ?? null,
    role: user.role,
    isAdmin,
    authPhone: user.authPhone ?? null,
    phoneVerified: Boolean(user.authPhone && user.phoneVerifiedAt),
    authEmail: user.authEmail ?? null,
    emailVerified: Boolean(user.authEmail && user.emailVerifiedAt),
    hasTelegramLink: Boolean(user.telegramId),
    isLegacyAccount: Boolean(user.telegramId),
    legacyMigratedAt: user.legacyMigratedAt
      ? user.legacyMigratedAt.toISOString()
      : null,
    isVerified: user.isVerified,
    ...(authMethod ? { authMethod } : {}),
  };
}

/**
 * Verifies cookie JWT AND re-checks current DB role & sessionVersion.
 * Prevents stale admin privileges or revoked sessions from staying active.
 */
export async function getFreshSession(): Promise<FreshSession | null> {
  const payload = await getSession();
  if (!payload || typeof payload.userId !== "number") return null;

  const dbUser = await prisma.user.findUnique({
    where: { id: payload.userId },
    select: AUTH_USER_SELECT,
  });

  if (!dbUser) return null;

  const tokenVersion =
    typeof payload.sessionVersion === "number" ? payload.sessionVersion : 0;
  if (tokenVersion !== dbUser.sessionVersion) {
    return null;
  }

  const isAdmin = dbUser.role === "ADMIN";
  return {
    ...payload,
    userId: dbUser.id,
    role: dbUser.role,
    isAdmin,
    sessionVersion: dbUser.sessionVersion,
    firstName: dbUser.firstName ?? undefined,
    lastName: dbUser.lastName ?? undefined,
    username: dbUser.username ?? undefined,
    user: toPublicAuthUser(dbUser, payload.authMethod),
  };
}

export function getRequestIp(req: NextRequest): string {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) {
    const first = fwd.split(",")[0]?.trim();
    if (first) return first.slice(0, 64);
  }
  const realIp = req.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp.slice(0, 64);
  return "local";
}

export function getActorLabel(session: FreshSession): string {
  const contact =
    session.user.authPhone ||
    session.user.authEmail ||
    (session.username ? `@${session.username}` : `کاربر #${session.userId}`);
  return `ادمین (${contact})`;
}
