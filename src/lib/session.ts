import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import type { AuthMethod, UserRole } from "@/types/auth";

export const SESSION_COOKIE_NAME = "app_session";
export const LEGACY_SESSION_COOKIE_NAME = "telegram_session";
const SESSION_DURATION_SECONDS = 7 * 24 * 60 * 60; // 7d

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
  [propName: string]: unknown;
}

function getSigningSecret(): Uint8Array {
  const configured = process.env.SESSION_SECRET?.trim();
  if (configured && configured.length >= 16) {
    return new TextEncoder().encode(configured);
  }
  if (
    process.env.LEGACY_TELEGRAM_AUTH_ENABLED === "true" &&
    process.env.TELEGRAM_BOT_TOKEN?.trim()
  ) {
    return new TextEncoder().encode(process.env.TELEGRAM_BOT_TOKEN.trim());
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error("SESSION_SECRET is not set (minimum 16 characters required)");
  }
  return new TextEncoder().encode("dev-only-insecure-session-secret-change-me");
}

function getVerifySecrets(): Uint8Array[] {
  const secrets: Uint8Array[] = [getSigningSecret()];
  const legacyToken = process.env.TELEGRAM_BOT_TOKEN?.trim();
  const configured = process.env.SESSION_SECRET?.trim();
  if (
    process.env.LEGACY_TELEGRAM_AUTH_ENABLED === "true" &&
    legacyToken &&
    configured &&
    legacyToken !== configured
  ) {
    secrets.push(new TextEncoder().encode(legacyToken));
  }
  return secrets;
}

function shouldUseSecureCookie(): boolean {
  if (process.env.SESSION_COOKIE_SECURE === "false") return false;
  if (process.env.SESSION_COOKIE_SECURE === "true") return true;
  if (process.env.NODE_ENV !== "production") return false;
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "";
  if (appUrl.startsWith("http://127.0.0.1") || appUrl.startsWith("http://localhost")) {
    return false;
  }
  return true;
}

export async function createSession(payload: SessionPayload): Promise<string> {
  const normalizedRole: UserRole =
    payload.role ?? (payload.isAdmin ? "ADMIN" : "CUSTOMER");
  return await new SignJWT({
    ...payload,
    role: normalizedRole,
    isAdmin: normalizedRole === "ADMIN",
    sessionVersion: payload.sessionVersion ?? 0,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(getSigningSecret());
}

export async function verifySession(
  token: string,
): Promise<SessionPayload | null> {
  const secrets = getVerifySecrets();
  for (const secret of secrets) {
    try {
      const { payload } = await jwtVerify(token, secret);
      const userId = Number(payload.userId);
      if (!Number.isInteger(userId) || userId <= 0) return null;
      const role: UserRole =
        payload.role === "ADMIN" || payload.isAdmin === true
          ? "ADMIN"
          : "CUSTOMER";
      return {
        ...(payload as SessionPayload),
        userId,
        role,
        isAdmin: role === "ADMIN",
        sessionVersion:
          typeof payload.sessionVersion === "number"
            ? payload.sessionVersion
            : 0,
      };
    } catch {
      // Try next secret during staged secret rotation
    }
  }
  return null;
}

export async function setSessionCookie(payload: SessionPayload): Promise<void> {
  const token = await createSession(payload);
  const cookieStore = await cookies();

  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: shouldUseSecureCookie(),
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_DURATION_SECONDS,
  });
}

export async function getRawSessionToken(): Promise<string | null> {
  const cookieStore = await cookies();
  const primary = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (primary) return primary;
  if (process.env.LEGACY_TELEGRAM_AUTH_ENABLED === "true") {
    return cookieStore.get(LEGACY_SESSION_COOKIE_NAME)?.value ?? null;
  }
  return null;
}

export async function getSession(): Promise<SessionPayload | null> {
  const token = await getRawSessionToken();
  if (!token) return null;
  return await verifySession(token);
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
  cookieStore.delete(LEGACY_SESSION_COOKIE_NAME);
}
