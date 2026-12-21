import { validMix } from "@/lib/cartons";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { successResponse, errorResponse, unauthorizedResponse } from "@/lib/apiResponse";

const ADMIN_TELEGRAM_ID =
  process.env.ADMIN_TELEGRAM_ID || process.env.NEXT_PUBLIC_ADMIN_USER_ID;
const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;

class OrderValidationError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

async function requireSessionAuth(): Promise<number> {
  const session = await getSession();

  if (!session || typeof session.userId !== "number") {
    throw new Error("UNAUTHORIZED");
  }

  return session.userId;
}

export async function GET() {
  try {
    const userId = await requireSessionAuth();

    const orders = await prisma.order.findMany({
      where: { userId },
      include: {
        items: {
          include: {
            product: {
              select: {
                id: true,
                name: true,
                brand: true,
                price: true,
                image: true,
              },
            },
          },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 50,
    });

    return successResponse({ orders });
  } catch (error: any) {
    if (error.message === "UNAUTHORIZED") {
      return unauthorizedResponse();
    }

    console.error("❌ GET /api/orders error:", error);
    return errorResponse("خطا در دریافت سفارشات", 500);
  }
}

export async function POST(req: NextRequest) {
  try {
    const userId = await requireSessionAuth();

    const body = await req.json();
    const { customerName, customerPhone } = body;

    /* ---------- basic validation ---------- */

    if (!customerName?.trim() || customerName.trim().length < 2) {
      return errorResponse("نام مشتری نامعتبر است", 400);
    }

    if (!customerPhone?.trim()) {
      return errorResponse("شماره تماس الزامی است", 400);
    }

    const phoneRegex = /^(\+98|0)?9\d{9}$/;
    if (!phoneRegex.test(customerPhone.trim())) {
      return errorResponse("شماره تماس نامعتبر است", 400);
    }

    const order = await prisma.$transaction(async (tx) => {
      const cartItems = await tx.cartItem.findMany({
        where: { userId },
        include: {
          product: {
            select: {
              id: true,
              name: true,
              brand: true,
              price: true,
              isActive: true,
            },
          },
          size: true,
        },
      });

      if (cartItems.length === 0) {
        throw new OrderValidationError("سبد خرید خالی است", 400);
      }

      for (const item of cartItems) {
        if (!item.product || !item.product.isActive) {
          throw new OrderValidationError(
            `محصول ${item.product?.name ?? ""} غیرفعال است`,
            400,
          );
        }

        if (!item.product.price || item.product.price <= 0) {
          throw new OrderValidationError("قیمت محصول نامعتبر است", 500);
        }

        if (!validMix(item.size?.pairSizes)) throw new OrderValidationError("ردیف قدیمی را حذف و کارتن انتخاب کنید");
        if (item.sizeId) {
          const decremented = await tx.size.updateMany({
            where: {
              id: item.sizeId,
              stock: { gte: item.quantity },
            },
            data: {
              stock: { decrement: item.quantity },
            },
          });

          if (decremented.count === 0) {
            const currentSize = await tx.size.findUnique({
              where: { id: item.sizeId },
              select: { size: true, stock: true },
            });
            const stockMsg = currentSize
              ? `موجودی کافی برای سایز ${currentSize.size} محصول ${item.product.name} نیست (موجودی: ${currentSize.stock})`
              : `سایز انتخاب‌شده برای محصول ${item.product.name} یافت نشد`;
            throw new OrderValidationError(stockMsg, 400);
          }
        }
      }

      const itemsWithPrice = cartItems.map((item) => ({
        productId: item.productId,
        quantity: item.quantity,
        price: item.product.price * item.size!.pairSizes.length,
        color: item.color,
        size: item.size?.size ?? null,
      }));

      const total = itemsWithPrice.reduce(
        (sum, i) => sum + i.price * i.quantity,
        0,
      );

      const created = await tx.order.create({
        data: {
          userId,
          status: "PENDING",
          total,
          customerName: customerName.trim(),
          customerPhone: customerPhone.trim(),
          items: { create: itemsWithPrice },
        },
        include: {
          items: {
            include: {
              product: {
                select: { id: true, name: true, brand: true, price: true },
              },
            },
          },
        },
      });

      await tx.cartItem.deleteMany({
        where: { userId },
      });

      const trackingCode = `TRK${created.id.toString().padStart(6, "0")}`;

      return tx.order.update({
        where: { id: created.id },
        data: { trackingCode },
        include: {
          items: {
            include: {
              product: {
                select: { id: true, name: true, brand: true, price: true },
              },
            },
          },
        },
      });
    }, { isolationLevel: "Serializable" });

    if (ADMIN_TELEGRAM_ID && BOT_TOKEN) {
      const itemsText = order.items
        .map(
          (i) =>
            `• ${i.product.name} (${i.quantity}x) - ${(i.price * i.quantity).toLocaleString()} ت`,
        )
        .join("\n");

      const message = `
✅ سفارش جدید
🆔 ${order.trackingCode}
👤 ${order.customerName}
📞 ${order.customerPhone}
💰 ${order.total.toLocaleString()} تومان

📦 اقلام:
${itemsText}
      `.trim();

      fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: ADMIN_TELEGRAM_ID,
          text: message,
        }),
      }).catch(() => {});
    }

    return successResponse({
      message: "سفارش با موفقیت ثبت شد",
      order,
      trackingCode: order.trackingCode,
      orderId: order.id,
    });
  } catch (error: any) {
    if (error.message === "UNAUTHORIZED") {
      return unauthorizedResponse();
    }
    if (error instanceof OrderValidationError) {
      return errorResponse(error.message, error.status);
    }

    console.error("❌ POST /api/orders error:", error);
    return errorResponse("خطا در ثبت سفارش", 500);
  }
}
