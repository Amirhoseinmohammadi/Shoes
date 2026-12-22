import { NextRequest } from "next/server";
import { Prisma, RecoveryStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  successResponse,
  errorResponse,
  unauthorizedResponse,
} from "@/lib/apiResponse";
import { getActorLabel, getFreshSession } from "@/lib/auth-server";

export async function GET(req: NextRequest) {
  try {
    const session = await getFreshSession();
    if (!session) return unauthorizedResponse();
    if (!session.isAdmin) {
      return errorResponse("دسترسی مدیر لازم است", 403);
    }

    const { searchParams } = new URL(req.url);
    const statusParam = searchParams.get("status") as RecoveryStatus | null;

    const requests = await prisma.accountRecoveryRequest.findMany({
      where:
        statusParam && Object.values(RecoveryStatus).includes(statusParam)
          ? { status: statusParam }
          : undefined,
      include: {
        requesterUser: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            username: true,
            authPhone: true,
            authEmail: true,
            telegramId: true,
            _count: { select: { orders: true } },
          },
        },
        targetUser: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            username: true,
            authPhone: true,
            authEmail: true,
            telegramId: true,
            creditLimit: true,
            creditUsed: true,
            isVerified: true,
            _count: { select: { orders: true } },
          },
        },
      },
      orderBy: [{ status: "asc" }, { createdAt: "desc" }],
      take: 100,
    });

    const phones = requests
      .filter((r) => r.channel === "PHONE")
      .map((r) => r.identifier);
    const emails = requests
      .filter((r) => r.channel === "EMAIL")
      .map((r) => r.identifier);

    const [phoneOwners, emailOwners] = await Promise.all([
      phones.length
        ? prisma.user.findMany({
            where: { authPhone: { in: phones } },
            select: {
              id: true,
              firstName: true,
              lastName: true,
              username: true,
              telegramId: true,
              authPhone: true,
              authEmail: true,
              _count: { select: { orders: true } },
            },
          })
        : Promise.resolve([]),
      emails.length
        ? prisma.user.findMany({
            where: { authEmail: { in: emails } },
            select: {
              id: true,
              firstName: true,
              lastName: true,
              username: true,
              telegramId: true,
              authPhone: true,
              authEmail: true,
              _count: { select: { orders: true } },
            },
          })
        : Promise.resolve([]),
    ]);

    const phoneMap = new Map(phoneOwners.map((u) => [u.authPhone!, u]));
    const emailMap = new Map(emailOwners.map((u) => [u.authEmail!, u]));

    const enriched = requests.map((r) => ({
      ...r,
      conflictOwner:
        r.channel === "PHONE"
          ? phoneMap.get(r.identifier) ?? null
          : emailMap.get(r.identifier) ?? null,
    }));

    return successResponse({ requests: enriched });
  } catch (error) {
    console.error("GET /api/admin/recovery error:", error instanceof Error ? error.message : "unknown");
    return errorResponse("خطا در دریافت درخواست‌های بازیابی", 500);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const session = await getFreshSession();
    if (!session) return unauthorizedResponse();
    if (!session.isAdmin) {
      return errorResponse("دسترسی مدیر لازم است", 403);
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return errorResponse("داده نامعتبر است", 400);
    }

    const requestId = Number(body.requestId);
    const action = body.action as
      | "APPROVE_LINK"
      | "RESOLVE_CONFLICT"
      | "REJECT"
      | undefined;
    const targetUserId =
      body.targetUserId !== undefined && body.targetUserId !== null && body.targetUserId !== ""
        ? Number(body.targetUserId)
        : undefined;
    const releaseFromUserId =
      body.releaseFromUserId !== undefined && body.releaseFromUserId !== null && body.releaseFromUserId !== ""
        ? Number(body.releaseFromUserId)
        : undefined;
    const resolutionNote =
      typeof body.resolutionNote === "string" ? body.resolutionNote.trim() : "";

    if (!Number.isInteger(requestId) || requestId <= 0) {
      return errorResponse("شناسه درخواست نامعتبر است", 400);
    }
    if (
      action !== "APPROVE_LINK" &&
      action !== "RESOLVE_CONFLICT" &&
      action !== "REJECT"
    ) {
      return errorResponse("عملیات بررسی نامعتبر است", 400);
    }
    if (!resolutionNote) {
      return errorResponse("ثبت دلیل/یادداشت رسیدگی الزامی است", 400);
    }
    if (
      (action === "APPROVE_LINK" || action === "RESOLVE_CONFLICT") &&
      (!Number.isInteger(targetUserId) || (targetUserId ?? 0) <= 0)
    ) {
      return errorResponse("شناسه حساب مقصد معتبر الزامی است", 400);
    }

    const actorLabel = getActorLabel(session);
    const now = new Date();

    const result = await prisma.$transaction(
      async (tx) => {
        const reqRow = await tx.accountRecoveryRequest.findUnique({
          where: { id: requestId },
        });
        if (!reqRow) {
          return { error: "درخواست بازیابی یافت نشد", status: 404 as const };
        }
        if (reqRow.status !== "PENDING") {
          return {
            error: "این درخواست قبلاً رسیدگی شده است",
            status: 409 as const,
          };
        }

        if (action === "REJECT") {
          const updated = await tx.accountRecoveryRequest.update({
            where: { id: requestId },
            data: {
              status: "REJECTED",
              resolutionNote,
              reviewedByUserId: session.userId,
              reviewedByLabel: actorLabel,
              reviewedAt: now,
            },
          });
          return { request: updated };
        }

        const targetUser = await tx.user.findUnique({
          where: { id: targetUserId! },
          select: {
            id: true,
            telegramId: true,
            phone: true,
            legacyMigratedAt: true,
          },
        });
        if (!targetUser) {
          return { error: "حساب کاربری مقصد یافت نشد", status: 404 as const };
        }

        const currentOwner =
          reqRow.channel === "PHONE"
            ? await tx.user.findUnique({
                where: { authPhone: reqRow.identifier },
                select: { id: true },
              })
            : await tx.user.findUnique({
                where: { authEmail: reqRow.identifier },
                select: { id: true },
              });

        if (currentOwner && currentOwner.id !== targetUser.id) {
          if (action === "APPROVE_LINK") {
            return {
              error: `این شناسه هم‌اکنون به حساب #${currentOwner.id} متصل است. برای انتقال آن از گزینهٔ رفع تعارض استفاده کنید.`,
              status: 409 as const,
            };
          }
          if (releaseFromUserId !== currentOwner.id) {
            return {
              error: `برای رفع تعارض، تأیید جداسازی شناسه از حساب #${currentOwner.id} الزامی است`,
              status: 400 as const,
            };
          }

          // Detach identifier from conflicting account and invalidate its stale session.
          await tx.user.update({
            where: { id: currentOwner.id },
            data:
              reqRow.channel === "PHONE"
                ? {
                    authPhone: null,
                    phoneVerifiedAt: null,
                    sessionVersion: { increment: 1 },
                  }
                : {
                    authEmail: null,
                    emailVerifiedAt: null,
                    sessionVersion: { increment: 1 },
                  },
          });
        }

        await tx.user.update({
          where: { id: targetUser.id },
          data:
            reqRow.channel === "PHONE"
              ? {
                  authPhone: reqRow.identifier,
                  phoneVerifiedAt: reqRow.identifierVerifiedAt ?? now,
                  ...(targetUser.phone ? {} : { phone: reqRow.identifier }),
                  ...(targetUser.telegramId && !targetUser.legacyMigratedAt
                    ? { legacyMigratedAt: now }
                    : {}),
                }
              : {
                  authEmail: reqRow.identifier,
                  emailVerifiedAt: reqRow.identifierVerifiedAt ?? now,
                  ...(targetUser.telegramId && !targetUser.legacyMigratedAt
                    ? { legacyMigratedAt: now }
                    : {}),
                },
        });

        const updated = await tx.accountRecoveryRequest.update({
          where: { id: requestId },
          data: {
            status: action === "RESOLVE_CONFLICT" ? "RESOLVED" : "APPROVED",
            targetUserId: targetUser.id,
            resolutionNote,
            reviewedByUserId: session.userId,
            reviewedByLabel: actorLabel,
            reviewedAt: now,
          },
        });

        return { request: updated };
      },
      { isolationLevel: "Serializable" },
    );

    if ("error" in result) {
      return errorResponse(result.error, result.status);
    }

    return successResponse({ request: result.request });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      (error.code === "P2002" || error.code === "P2034")
    ) {
      return errorResponse(
        "تداخل هم‌زمان در به‌روزرسانی حساب؛ لطفاً دوباره تلاش کنید",
        409,
      );
    }
    console.error("PATCH /api/admin/recovery error:", error instanceof Error ? error.message : "unknown");
    return errorResponse("خطا در رسیدگی به درخواست بازیابی", 500);
  }
}

export const dynamic = "force-dynamic";
