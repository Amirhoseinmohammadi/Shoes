import { validMix } from "@/lib/cartons";
import { canPurchaseVariantCarton } from "@/lib/pricing";
import { NextRequest } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getFreshSession } from "@/lib/auth-server";
import {
  successResponse,
  errorResponse,
  unauthorizedResponse,
} from "@/lib/apiResponse";

class CartValidationError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

async function requireSessionAuth(): Promise<number | null> {
  const session = await getFreshSession();
  return typeof session?.userId === "number" ? session.userId : null;
}

async function fetchUserCart(userId: number) {
  return prisma.cartItem.findMany({
    where: { userId },
    include: {
      product: {
        include: {
          variants: { include: { images: true } },
        },
      },
      size: true,
    },
    orderBy: { createdAt: "desc" },
  });
}

async function validateSizeStock(
  tx: Prisma.TransactionClient | typeof prisma,
  sizeId: number,
  requestedQty: number,
  expectedProductId?: number,
) {
  const sizeRecord = await tx.size.findUnique({
    where: { id: sizeId },
    select: {
      id: true,
      stock: true,
      pairSizes: true,
      variant: {
        select: {
          productId: true,
          color: true,
          availabilityStatus: true,
          allowPresale: true,
          presaleLeadTime: true,
        },
      },
    },
  });

  if (
    !sizeRecord || !validMix(sizeRecord.pairSizes) ||
    (expectedProductId !== undefined &&
      sizeRecord.variant.productId !== expectedProductId)
  ) {
    throw new CartValidationError("اندازه مشخص شده معتبر نیست", 400);
  }

  const check = canPurchaseVariantCarton(
    sizeRecord.variant,
    sizeRecord.stock,
    requestedQty,
  );
  if (!check.allowed) {
    throw new CartValidationError(
      check.reason || `موجودی کافی برای کارتن انتخابی نیست. حداکثر موجودی: ${sizeRecord.stock}`,
      400,
    );
  }

  return sizeRecord;
}

export async function GET() {
  try {
    const userId = await requireSessionAuth();
    if (!userId) {
      return unauthorizedResponse();
    }

    const cartItems = await fetchUserCart(userId);
    return successResponse({ cartItems });
  } catch (err) {
    console.error("GET /api/cart error:", err);
    return errorResponse("خطا در دریافت سبد خرید", 500);
  }
}

export async function POST(req: NextRequest) {
  try {
    const userId = await requireSessionAuth();
    if (!userId) {
      return unauthorizedResponse();
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return errorResponse("داده نامعتبر", 400);
    }

    const productId = Number(body.productId);
    const quantity =
      body.quantity === undefined ? 1 : Number(body.quantity);
    const normalizedSizeId =
      body.sizeId !== undefined && body.sizeId !== null && body.sizeId !== ""
        ? Number(body.sizeId)
        : null;
    let normalizedColor =
      typeof body.color === "string" && body.color.trim()
        ? body.color.trim()
        : null;

    if (
      !Number.isInteger(productId) ||
      productId <= 0 ||
      !Number.isInteger(quantity) ||
      quantity <= 0 ||
      quantity > 1000 ||
      (normalizedSizeId !== null &&
        (!Number.isInteger(normalizedSizeId) || normalizedSizeId <= 0))
    ) {
      return errorResponse("داده نامعتبر", 400);
    }

    if (!normalizedSizeId) return errorResponse("کارتن را انتخاب کنید",400);
    const product = await prisma.product.findUnique({
      where: { id: productId },
      select: { id: true, isActive: true },
    });

    if (!product || !product.isActive) {
      return errorResponse("محصول نامعتبر یا غیرفعال", 400);
    }

    await prisma.$transaction(async (tx) => {
      if (normalizedSizeId !== null) {
        const sizeRecord = await validateSizeStock(
          tx,
          normalizedSizeId,
          quantity,
          productId,
        );
        if (sizeRecord.variant.color) {
          normalizedColor = sizeRecord.variant.color;
        }
      }

      const existing = await tx.cartItem.findFirst({
        where: {
          userId,
          productId,
          color: normalizedColor,
          sizeId: normalizedSizeId,
        },
      });

      const newQuantity = existing ? existing.quantity + quantity : quantity;
      if (newQuantity > 1000) {
        throw new CartValidationError("حداکثر تعداد مجاز ۱۰۰۰ کارتن است", 400);
      }

      if (normalizedSizeId !== null) {
        await validateSizeStock(tx, normalizedSizeId, newQuantity, productId);
      }

      if (existing) {
        await tx.cartItem.update({
          where: { id: existing.id },
          data: { quantity: newQuantity },
        });
      } else {
        await tx.cartItem.create({
          data: {
            userId,
            productId,
            quantity,
            color: normalizedColor,
            sizeId: normalizedSizeId,
          },
        });
      }
    });

    const cartItems = await fetchUserCart(userId);
    return successResponse({ cartItems });
  } catch (err: any) {
    if (err instanceof CartValidationError) {
      return errorResponse(err.message, err.status);
    }
    console.error("POST /api/cart error:", err);
    return errorResponse("خطا در افزودن به سبد خرید", 500);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const userId = await requireSessionAuth();
    if (!userId) {
      return unauthorizedResponse();
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return errorResponse("داده نامعتبر", 400);
    }

    const cartItemId = Number(body.cartItemId);
    const quantity = Number(body.quantity);

    if (
      !Number.isInteger(cartItemId) ||
      cartItemId <= 0 ||
      !Number.isInteger(quantity) ||
      quantity < 0 ||
      quantity > 1000
    ) {
      return errorResponse("تعداد یا شناسه نامعتبر است", 400);
    }

    const existingItem = await prisma.cartItem.findUnique({
      where: { id: cartItemId },
    });

    if (!existingItem) {
      return errorResponse("آیتم در سبد خرید یافت نشد", 404);
    }

    if (existingItem.userId !== userId) {
      return errorResponse("Forbidden - cart item does not belong to user", 403);
    }

    if (quantity === 0) {
      await prisma.cartItem.delete({ where: { id: cartItemId } });
    } else {
      if (!existingItem.sizeId) return errorResponse("ردیف قدیمی را حذف و کارتن انتخاب کنید",400);
      if (existingItem.sizeId) {
        await validateSizeStock(
          prisma,
          existingItem.sizeId,
          quantity,
          existingItem.productId,
        );
      }
      await prisma.cartItem.update({
        where: { id: cartItemId },
        data: { quantity },
      });
    }

    const cartItems = await fetchUserCart(userId);
    return successResponse({ cartItems });
  } catch (err: any) {
    if (err instanceof CartValidationError) {
      return errorResponse(err.message, err.status);
    }
    console.error("PATCH /api/cart error:", err);
    return errorResponse("خطا در بروزرسانی", 500);
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const userId = await requireSessionAuth();
    if (!userId) {
      return unauthorizedResponse();
    }

    const id = Number(new URL(req.url).searchParams.get("id"));
    if (!Number.isInteger(id) || id <= 0) {
      return errorResponse("شناسه نامعتبر", 400);
    }

    const itemToDelete = await prisma.cartItem.findUnique({ where: { id } });
    if (!itemToDelete) {
      return errorResponse("آیتم در سبد خرید یافت نشد", 404);
    }
    if (itemToDelete.userId !== userId) {
      return errorResponse("Forbidden - cart item does not belong to user", 403);
    }

    await prisma.cartItem.delete({ where: { id } });

    const cartItems = await fetchUserCart(userId);
    return successResponse({ cartItems });
  } catch (err) {
    console.error("DELETE /api/cart error:", err);
    return errorResponse("خطا در حذف", 500);
  }
}
