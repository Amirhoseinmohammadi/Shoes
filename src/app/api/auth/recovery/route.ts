import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  successResponse,
  errorResponse,
  unauthorizedResponse,
} from "@/lib/apiResponse";
import { normalizeIdentifier, parseAuthChannel } from "@/lib/identity";
import { getFreshSession } from "@/lib/auth-server";

export async function GET() {
  try {
    const session = await getFreshSession();
    if (!session) return unauthorizedResponse();

    const requests = await prisma.accountRecoveryRequest.findMany({
      where: { requesterUserId: session.userId },
      orderBy: { createdAt: "desc" },
      take: 20,
      select: {
        id: true,
        channel: true,
        identifier: true,
        status: true,
        conflictType: true,
        claimedTelegram: true,
        lastOrderRef: true,
        resolutionNote: true,
        createdAt: true,
        reviewedAt: true,
      },
    });

    return successResponse({ requests });
  } catch (error) {
    console.error("GET /api/auth/recovery error:", error instanceof Error ? error.message : "unknown");
    return errorResponse("خطا در دریافت درخواست‌های بازیابی", 500);
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return errorResponse("درخواست نامعتبر است", 400);
    }

    const channel = parseAuthChannel(body.channel);
    if (!channel) {
      return errorResponse("روش تماس باید شماره موبایل یا ایمیل باشد", 400);
    }

    const identifier = normalizeIdentifier(
      channel,
      typeof body.identifier === "string" ? body.identifier : "",
    );
    if (!identifier) {
      return errorResponse(
        channel === "PHONE"
          ? "شماره موبایل ایران معتبر نیست"
          : "نشانی ایمیل معتبر نیست",
        400,
      );
    }

    const session = await getFreshSession();
    const claimedName =
      typeof body.claimedName === "string"
        ? body.claimedName.trim().slice(0, 120)
        : null;
    const claimedTelegram =
      typeof body.claimedTelegram === "string"
        ? body.claimedTelegram.trim().slice(0, 100)
        : null;
    const lastOrderRef =
      typeof body.lastOrderRef === "string"
        ? body.lastOrderRef.trim().slice(0, 120)
        : null;
    const note =
      typeof body.note === "string" ? body.note.trim().slice(0, 500) : null;

    if (!claimedName && !claimedTelegram && !lastOrderRef && !note) {
      return errorResponse(
        "لطفاً حداقل یکی از اطلاعات نام، نام کاربری قبلی تلگرام، شماره سفارش یا توضیح را وارد کنید",
        400,
      );
    }

    // Prevent flooding identical pending requests for the same identifier
    const existingPending = await prisma.accountRecoveryRequest.findFirst({
      where: {
        channel,
        identifier,
        status: "PENDING",
      },
      select: { id: true, status: true, createdAt: true },
    });
    if (existingPending) {
      return Response.json(
        {
          success: false,
          code: "DUPLICATE_PENDING",
          error: "یک درخواست بررسی باز برای این شماره/ایمیل ثبت شده است و در انتظار رسیدگی مدیر است.",
          request: existingPending,
        },
        { status: 409 },
      );
    }

    const conflictOwner =
      channel === "PHONE"
        ? await prisma.user.findUnique({
            where: { authPhone: identifier },
            select: { id: true },
          })
        : await prisma.user.findUnique({
            where: { authEmail: identifier },
            select: { id: true },
          });

    const isVerifiedByCurrentUser = Boolean(
      session &&
        ((channel === "PHONE" &&
          session.user.authPhone === identifier &&
          session.user.phoneVerified) ||
          (channel === "EMAIL" &&
            session.user.authEmail === identifier &&
            session.user.emailVerified)),
    );

    const conflictType =
      conflictOwner && conflictOwner.id !== session?.userId
        ? "IDENTIFIER_CONFLICT"
        : "LEGACY_ACCESS_LOST";

    const created = await prisma.accountRecoveryRequest.create({
      data: {
        requesterUserId: session?.userId ?? null,
        channel,
        identifier,
        identifierVerifiedAt: isVerifiedByCurrentUser ? new Date() : null,
        claimedName: claimedName || null,
        claimedTelegram: claimedTelegram || null,
        lastOrderRef: lastOrderRef || null,
        note: note || null,
        status: "PENDING",
        conflictType,
      },
      select: {
        id: true,
        channel: true,
        identifier: true,
        status: true,
        conflictType: true,
        createdAt: true,
      },
    });

    return successResponse(
      {
        message: "درخواست بازیابی حساب ثبت شد و پس از بررسی مدیر نتیجه اعلام می‌شود.",
        request: created,
      },
      201,
    );
  } catch (error) {
    console.error("POST /api/auth/recovery error:", error instanceof Error ? error.message : "unknown");
    return errorResponse("خطا در ثبت درخواست بازیابی", 500);
  }
}

export const dynamic = "force-dynamic";
