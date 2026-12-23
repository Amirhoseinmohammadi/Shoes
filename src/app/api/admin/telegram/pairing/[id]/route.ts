import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { getFreshSession } from "@/lib/auth-server";
import {
  successResponse,
  errorResponse,
  unauthorizedResponse,
} from "@/lib/apiResponse";

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const session = await getFreshSession();
    if (!session) return unauthorizedResponse();
    if (!session.isAdmin) {
      return errorResponse("دسترسی مدیر لازم است", 403);
    }

    const { id } = await params;
    const pairingId = Number(id);
    if (!Number.isSafeInteger(pairingId) || pairingId <= 0) {
      return errorResponse("شناسه کد اتصال نامعتبر است", 400);
    }

    const updated = await prisma.telegramPairingCode.updateMany({
      where: { id: pairingId, status: "PENDING" },
      data: { status: "CANCELLED" },
    });
    if (updated.count === 0) {
      return errorResponse("کد اتصال فعال یافت نشد", 404);
    }

    return successResponse({ cancelled: true });
  } catch (error) {
    console.error("DELETE /api/admin/telegram/pairing/[id] error:", error);
    return errorResponse("خطا در لغو کد اتصال", 500);
  }
}
