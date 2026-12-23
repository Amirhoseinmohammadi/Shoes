import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { getActorLabel, getFreshSession } from "@/lib/auth-server";
import {
  successResponse,
  errorResponse,
  unauthorizedResponse,
} from "@/lib/apiResponse";

async function requireAdmin() {
  const session = await getFreshSession();
  if (!session) return { error: unauthorizedResponse() };
  if (!session.isAdmin) {
    return { error: errorResponse("دسترسی مدیر لازم است", 403) };
  }
  return { session };
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const auth = await requireAdmin();
    if (auth.error) return auth.error;

    const { id } = await params;
    const destId = Number(id);
    if (!Number.isSafeInteger(destId) || destId <= 0) {
      return errorResponse("شناسه مقصد نامعتبر است", 400);
    }

    const body = await req.json().catch(() => null);
    const action = typeof body?.action === "string" ? body.action : "";
    if (!["APPROVE", "ACTIVATE", "DEACTIVATE", "REJECT", "DISCONNECT"].includes(action)) {
      return errorResponse("عملیات نامعتبر است", 400);
    }

    const existing = await prisma.telegramDestination.findUnique({
      where: { id: destId },
    });
    if (!existing) {
      return errorResponse("مقصد تلگرام یافت نشد", 404);
    }

    const actorLabel = getActorLabel(auth.session!);

    if (action === "APPROVE") {
      const activateNow = Boolean(body?.activate);
      const updated = await prisma.$transaction(async (tx) => {
        if (activateNow) {
          await tx.telegramDestination.updateMany({
            where: { isActive: true, id: { not: destId } },
            data: { isActive: false },
          });
        }
        return tx.telegramDestination.update({
          where: { id: destId },
          data: {
            status: "APPROVED",
            approvedAt: new Date(),
            approvedByLabel: actorLabel,
            ...(activateNow ? { isActive: true } : {}),
          },
          select: {
            id: true,
            type: true,
            displayName: true,
            username: true,
            status: true,
            isActive: true,
            approvedAt: true,
            approvedByLabel: true,
          },
        });
      });

      return successResponse({ destination: updated });
    }

    if (action === "ACTIVATE") {
      if (existing.status !== "APPROVED") {
        return errorResponse(
          "ابتدا باید مقصد توسط مدیر تأیید شود تا بتوان آن را فعال کرد",
          400,
        );
      }

      const updated = await prisma.$transaction(async (tx) => {
        await tx.telegramDestination.updateMany({
          where: { isActive: true, id: { not: destId } },
          data: { isActive: false },
        });
        return tx.telegramDestination.update({
          where: { id: destId },
          data: { isActive: true },
          select: {
            id: true,
            type: true,
            displayName: true,
            username: true,
            status: true,
            isActive: true,
          },
        });
      });

      // NOTE: Changing active destination ONLY affects FUTURE orders.
      // Existing OrderNotification rows are intentionally untouched!
      return successResponse({ destination: updated });
    }

    if (action === "DEACTIVATE") {
      const updated = await prisma.telegramDestination.update({
        where: { id: destId },
        data: { isActive: false },
        select: {
          id: true,
          type: true,
          displayName: true,
          username: true,
          status: true,
          isActive: true,
        },
      });
      return successResponse({ destination: updated });
    }

    const nextStatus = action === "REJECT" ? "REJECTED" : "DISCONNECTED";
    const updated = await prisma.telegramDestination.update({
      where: { id: destId },
      data: {
        status: nextStatus,
        isActive: false,
      },
      select: {
        id: true,
        type: true,
        displayName: true,
        username: true,
        status: true,
        isActive: true,
      },
    });
    return successResponse({ destination: updated });
  } catch (error) {
    console.error("PATCH /api/admin/telegram/destinations/[id] error:", error);
    return errorResponse("خطا در به‌روزرسانی مقصد تلگرام", 500);
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const auth = await requireAdmin();
    if (auth.error) return auth.error;

    const { id } = await params;
    const destId = Number(id);
    if (!Number.isSafeInteger(destId) || destId <= 0) {
      return errorResponse("شناسه مقصد نامعتبر است", 400);
    }

    const existing = await prisma.telegramDestination.findUnique({
      where: { id: destId },
      select: { id: true },
    });
    if (!existing) {
      return errorResponse("مقصد تلگرام یافت نشد", 404);
    }

    // OrderNotification snapshots remain intact via ON DELETE SET NULL
    await prisma.telegramDestination.delete({ where: { id: destId } });
    return successResponse({ deleted: true });
  } catch (error) {
    console.error("DELETE /api/admin/telegram/destinations/[id] error:", error);
    return errorResponse("خطا در حذف مقصد تلگرام", 500);
  }
}
