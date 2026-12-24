import { NextRequest, NextResponse } from "next/server";
import { errorResponse, successResponse } from "@/lib/apiResponse";
import { orderService } from "@/services/order.service";
import { getActorLabel, getFreshSession } from "@/lib/auth-server";
import { OrderStatus, PaymentStatus, Prisma } from "@prisma/client";

export async function GET(req: NextRequest) {
  try {
    const session = await getFreshSession();
    if (!session) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 },
      );
    }
    if (!session.isAdmin) {
      return errorResponse("دسترسی مدیر لازم است", 403);
    }

    const { searchParams } = new URL(req.url);
    const statusParam = searchParams.get("status") as OrderStatus | null;
    const limit = searchParams.get("limit")
      ? parseInt(searchParams.get("limit")!, 10)
      : 50;

    const orders = await orderService.getAllOrders({
      status:
        statusParam && Object.values(OrderStatus).includes(statusParam)
          ? statusParam
          : undefined,
      limit,
    });

    return successResponse({ orders });
  } catch (error) {
    console.error("GET /api/admin/orders error:", error);
    return NextResponse.json(
      { success: false, error: "خطا در دریافت فهرست سفارش‌ها" },
      { status: 500 },
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const session = await getFreshSession();
    if (!session) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 },
      );
    }
    if (!session.isAdmin) {
      return errorResponse("دسترسی مدیر لازم است", 403);
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return errorResponse("داده‌های ارسالی نامعتبر است", 400);
    }

    const orderId = Number(body.orderId);
    const status = body.status as OrderStatus | undefined;
    const paymentStatus = body.paymentStatus as PaymentStatus | undefined;
    const carrierName =
      typeof body.carrierName === "string"
        ? body.carrierName.trim()
        : undefined;
    const shipmentCode =
      typeof body.shipmentCode === "string"
        ? body.shipmentCode.trim()
        : undefined;
    const note = typeof body.note === "string" ? body.note.trim() : undefined;

    if (!Number.isInteger(orderId) || orderId <= 0) {
      return errorResponse("شناسه سفارش نامعتبر است", 400);
    }

    if (status !== undefined && !Object.values(OrderStatus).includes(status)) {
      return errorResponse("وضعیت سفارش نامعتبر است", 400);
    }

    if (
      paymentStatus !== undefined &&
      !Object.values(PaymentStatus).includes(paymentStatus)
    ) {
      return errorResponse("وضعیت پرداخت نامعتبر است", 400);
    }

    if (
      status === undefined &&
      paymentStatus === undefined &&
      carrierName === undefined &&
      shipmentCode === undefined &&
      note === undefined
    ) {
      return errorResponse("هیچ تغییری برای ثبت ارسال نشده است", 400);
    }

    const actor = getActorLabel(session);
    const updatedOrder = await orderService.updateOrderStatus(orderId, {
      status,
      paymentStatus,
      carrierName,
      shipmentCode,
      note,
      actor,
    });

    if (!updatedOrder) {
      return errorResponse("سفارش یافت نشد", 404);
    }

    return successResponse({ order: updatedOrder });
  } catch (error: unknown) {
    if (
      error instanceof Error &&
      error.message === "INVALID_STATUS_TRANSITION"
    ) {
      return errorResponse(
        "سفارش لغوشده قابل بازگشت به وضعیت دیگر نیست",
        400,
      );
    }
    if (
      error instanceof Error &&
      error.message === "SHIPMENT_DETAILS_REQUIRED"
    ) {
      return errorResponse(
        "برای ثبت وضعیت ارسال‌شده، نام حمل‌کننده و کد مرسوله الزامی است",
        400,
      );
    }
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2034"
    ) {
      return errorResponse(
        "تداخل هم‌زمان در به‌روزرسانی سفارش؛ لطفاً دوباره تلاش کنید",
        409,
      );
    }
    console.error("PATCH /api/admin/orders error:", error);
    return NextResponse.json(
      { success: false, error: "خطا در تغییر وضعیت سفارش" },
      { status: 500 },
    );
  }
}
