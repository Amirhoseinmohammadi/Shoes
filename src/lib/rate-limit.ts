import { createHash } from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export interface RateLimitRule {
  scope: string;
  identifier: string;
  max: number;
  windowMs: number;
}

export interface RateLimitResult {
  allowed: boolean;
  retryAfterSeconds: number;
}

function hashRateLimitKey(scope: string, windowIndex: number, identifier: string): string {
  return createHash("sha256")
    .update(`rl:${scope}:${windowIndex}:${identifier}`)
    .digest("hex");
}

/**
 * Atomic, multi-instance rate limiter backed by the existing `password_attempts` table.
 * Requires no schema migration and keeps raw identifiers/IPs hashed.
 */
export async function checkRateLimit(
  rules: RateLimitRule[],
): Promise<RateLimitResult> {
  if (rules.length === 0) {
    return { allowed: true, retryAfterSeconds: 0 };
  }

  const now = new Date();
  const nowMs = now.getTime();

  // Opportunistic cleanup of expired buckets; failures must not block requests.
  await prisma.passwordAttempt
    .deleteMany({ where: { expiresAt: { lte: now } } })
    .catch(() => {});

  const prepared = rules.map((rule) => {
    const windowIndex = Math.floor(nowMs / rule.windowMs);
    const expiresAt = new Date((windowIndex + 1) * rule.windowMs);
    const key = hashRateLimitKey(rule.scope, windowIndex, rule.identifier);
    return { rule, key, expiresAt };
  });

  const rows = await prisma.$transaction(
    prepared.map(({ key, expiresAt }) =>
      prisma.passwordAttempt.upsert({
        where: { key },
        create: { key, attempts: 1, expiresAt },
        update: { attempts: { increment: 1 } },
      }),
    ),
  );

  let maxRetrySec = 0;
  let allowed = true;
  for (let i = 0; i < prepared.length; i++) {
    const { rule, expiresAt } = prepared[i];
    const row = rows[i];
    if (row.attempts > rule.max) {
      allowed = false;
      const waitSec = Math.max(1, Math.ceil((expiresAt.getTime() - nowMs) / 1000));
      if (waitSec > maxRetrySec) maxRetrySec = waitSec;
    }
  }

  return { allowed, retryAfterSeconds: maxRetrySec };
}

/**
 * Claims a short-lived atomic idempotency key in `password_attempts`.
 * Returns true when newly claimed, false when the key is already claimed and unexpired.
 */
export async function claimIdempotencyKey(
  scope: string,
  userId: number,
  rawKey: string,
  ttlMs = 5 * 60 * 1000,
): Promise<{ claimed: boolean; dbKey: string }> {
  const now = new Date();
  const expiresAt = new Date(now.getTime() + ttlMs);
  const dbKey = createHash("sha256")
    .update(`idem:${scope}:${userId}:${rawKey}`)
    .digest("hex");

  await prisma.passwordAttempt
    .deleteMany({ where: { key: dbKey, expiresAt: { lte: now } } })
    .catch(() => {});

  try {
    await prisma.passwordAttempt.create({
      data: { key: dbKey, attempts: 1, expiresAt },
    });
    return { claimed: true, dbKey };
  } catch (err) {
    if (
      err instanceof Prisma.PrismaClientKnownRequestError &&
      err.code === "P2002"
    ) {
      return { claimed: false, dbKey };
    }
    throw err;
  }
}

export async function releaseIdempotencyKey(dbKey: string): Promise<void> {
  await prisma.passwordAttempt
    .delete({ where: { key: dbKey } })
    .catch(() => {});
}
