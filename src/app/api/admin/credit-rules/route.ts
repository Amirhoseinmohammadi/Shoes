import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { getFreshSession } from "@/lib/auth-server";
import {
  successResponse,
  errorResponse,
  unauthorizedResponse,
} from "@/lib/apiResponse";

export async function GET() {
  try {
    const session = await getFreshSession();
    if (!session) {
      return unauthorizedResponse();
    }
    if (!session.isAdmin) {
      return errorResponse("دسترسی مدیر لازم است", 403);
    }

    const rules = await prisma.creditTierRule.findMany({
      orderBy: { minSuccessfulOrders: "asc" },
    });

    return successResponse({ rules });
  } catch (error) {
    console.error("GET /api/admin/credit-rules error:", error);
    return errorResponse("خطا در دریافت قواعد اعتبار", 500);
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getFreshSession();
    if (!session) {
      return unauthorizedResponse();
    }
    if (!session.isAdmin) {
      return errorResponse("دسترسی مدیر لازم است", 403);
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return errorResponse("داده نامعتبر است", 400);
    }

    const minSuccessfulOrders = Number(body.minSuccessfulOrders);
    const creditLimit = Number(body.creditLimit);
    const label = typeof body.label === "string" ? body.label.trim() : null;

    if (!Number.isInteger(minSuccessfulOrders) || minSuccessfulOrders < 0) {
      return errorResponse("حداقل تعداد سفارش موفق نامعتبر است", 400);
    }
    if (!Number.isFinite(creditLimit) || creditLimit < 0) {
      return errorResponse("سقف اعتبار نامعتبر است", 400);
    }

    const rule = await prisma.creditTierRule.upsert({
      where: { minSuccessfulOrders },
      update: { creditLimit, label },
      create: { minSuccessfulOrders, creditLimit, label },
    });

    return successResponse({ rule });
  } catch (error) {
    console.error("POST /api/admin/credit-rules error:", error);
    return errorResponse("خطا در ذخیره قاعده اعتبار", 500);
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const session = await getFreshSession();
    if (!session) {
      return unauthorizedResponse();
    }
    if (!session.isAdmin) {
      return errorResponse("دسترسی مدیر لازم است", 403);
    }

    const id = Number(new URL(req.url).searchParams.get("id"));
    if (!Number.isInteger(id) || id <= 0) {
      return errorResponse("شناسه نامعتبر است", 400);
    }

    await prisma.creditTierRule.delete({ where: { id } });
    return successResponse({ deleted: true });
  } catch (error) {
    console.error("DELETE /api/admin/credit-rules error:", error);
    return errorResponse("خطا در حذف قاعده اعتبار", 500);
  }
}
