import { validMix } from "@/lib/cartons";
import {
  calculateEffectivePairPrice,
  canPurchaseVariantCarton,
} from "@/lib/pricing";
import { NextRequest } from "next/server";
import { PaymentMethod, PaymentStatus, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getFreshSession } from "@/lib/auth-server";
import {
  successResponse,
  errorResponse,
  unauthorizedResponse,
} from "@/lib/apiResponse";
import { maskCheckNumber, sanitizeCheckSubmission } from "@/lib/credit";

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
  const session = await getFreshSession();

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
        statusHistory: {
          orderBy: { createdAt: "asc" },
        },
        checkSubmission: {
          include: {
            reviews: {
              orderBy: { createdAt: "asc" },
            },
          },
        },
        loyaltyCoupon: {
          select: {
            id: true,
            code: true,
            percent: true,
            minOrders: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 50,
    });

    const sanitizedOrders = orders.map((order) => ({
      ...order,
      checkSubmission: sanitizeCheckSubmission(order.checkSubmission, true),
    }));

    return successResponse({ orders: sanitizedOrders });
  } catch (error: unknown) {
    if (error instanceof Error && error.message === "UNAUTHORIZED") {
      return unauthorizedResponse();
    }

    console.error("❌ GET /api/orders error:", error);
    return errorResponse("خطا در دریافت سفارشات", 500);
  }
}

export async function POST(req: NextRequest) {
  try {
    const userId = await requireSessionAuth();

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return errorResponse("داده نامعتبر", 400);
    }

    const {
      customerName,
      customerPhone,
      address,
      notes,
      paymentMethod: rawPaymentMethod,
      checkNumber,
      checkAmount,
      checkDueDate,
      bankName,
    } = body;

    if (typeof address !== "string" || !address.trim()) {
      return errorResponse("نشانی گیرنده الزامی است", 400);
    }

    if (
      typeof customerName !== "string" ||
      !customerName.trim() ||
      customerName.trim().length < 2
    ) {
      return errorResponse("نام مشتری نامعتبر است", 400);
    }

    if (typeof customerPhone !== "string" || !customerPhone.trim()) {
      return errorResponse("شماره تماس الزامی است", 400);
    }

    const phoneRegex = /^(\+98|0)?9\d{9}$/;
    if (!phoneRegex.test(customerPhone.trim())) {
      return errorResponse("شماره تماس نامعتبر است", 400);
    }

    const paymentMethod: PaymentMethod =
      rawPaymentMethod === undefined
        ? PaymentMethod.CASH
        : (rawPaymentMethod as PaymentMethod);

    if (!Object.values(PaymentMethod).includes(paymentMethod)) {
      return errorResponse("روش پرداخت نامعتبر است", 400);
    }

    let parsedDueDate: Date | null = null;
    let parsedCheckAmount: number | null = null;
    let cleanCheckNumber = "";

    if (paymentMethod === PaymentMethod.CHECK) {
      cleanCheckNumber =
        typeof checkNumber === "string" ? checkNumber.trim() : "";
      if (cleanCheckNumber.length < 4 || cleanCheckNumber.length > 32) {
        return errorResponse("شناسه/شماره چک معتبر نیست", 400);
      }

      parsedCheckAmount = Number(checkAmount);
      if (!Number.isFinite(parsedCheckAmount) || parsedCheckAmount <= 0) {
        return errorResponse("مبلغ چک معتبر نیست", 400);
      }

      parsedDueDate =
        typeof checkDueDate === "string" && checkDueDate.trim()
          ? new Date(checkDueDate)
          : null;
      if (!parsedDueDate || Number.isNaN(parsedDueDate.getTime())) {
        return errorResponse("تاریخ سررسید چک معتبر نیست", 400);
      }
    }

    const txResult = await prisma.$transaction(
      async (tx) => {
        const cartItems = await tx.cartItem.findMany({
          where: { userId },
          include: {
            product: {
              select: {
                id: true,
                name: true,
                brand: true,
                price: true,
                discountType: true,
                discountValue: true,
                discountStartsAt: true,
                discountEndsAt: true,
                isActive: true,
              },
            },
            size: {
              include: {
                variant: {
                  select: {
                    availabilityStatus: true,
                    allowPresale: true,
                    presaleLeadTime: true,
                  },
                },
              },
            },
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

          if (!validMix(item.size?.pairSizes)) {
            throw new OrderValidationError(
              "ردیف قدیمی را حذف و کارتن انتخاب کنید",
            );
          }

          const purchaseCheck = canPurchaseVariantCarton(
            item.size?.variant,
            item.size?.stock ?? 0,
            item.quantity,
          );
          if (!purchaseCheck.allowed) {
            throw new OrderValidationError(
              purchaseCheck.reason || "این رنگ/کارتن در حال حاضر قابل سفارش نیست",
              400,
            );
          }

          if (item.sizeId && !purchaseCheck.isPresale) {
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
                ? `موجودی کافی برای کارتن ${currentSize.size} محصول ${item.product.name} نیست (موجودی: ${currentSize.stock})`
                : `کارتن انتخاب‌شده برای محصول ${item.product.name} یافت نشد`;
              throw new OrderValidationError(stockMsg, 400);
            }
          }
        }

        const itemsWithPrice = cartItems.map((item) => {
          const pairsCount = item.size!.pairSizes.length;
          const pricing = calculateEffectivePairPrice(item.product);
          return {
            productId: item.productId,
            sizeId: item.sizeId,
            quantity: item.quantity,
            price: pricing.effectivePairPrice * pairsCount,
            originalPrice: pricing.basePairPrice * pairsCount,
            discountPerPair: pricing.discountPerPair,
            color: item.color,
            size: item.size?.size ?? null,
          };
        });

        const subtotal = itemsWithPrice.reduce(
          (sum, i) => sum + i.price * i.quantity,
          0,
        );

        const code = body.loyaltyCode;
        let coupon: { id: number; percent: number } | null = null;
        if (code !== undefined && code !== null) {
          if (typeof code !== "string") {
            throw new OrderValidationError("کد تخفیف نامعتبر است");
          }
          const normalizedCode = code.trim().toUpperCase();
          if (normalizedCode !== "") {
            coupon = await tx.loyaltyCoupon.findFirst({
              where: { code: normalizedCode, userId, order: null },
              select: { id: true, percent: true },
            });
            if (!coupon) {
              throw new OrderValidationError(
                "این کد برای این حساب قابل استفاده نیست",
              );
            }
          }
        }
        const loyaltyDiscount = coupon
          ? Math.floor((subtotal * coupon.percent) / 100)
          : 0;
        const total = Math.max(0, subtotal - loyaltyDiscount);

        let initialOrderStatus: "PENDING" | "PROCESSING" = "PENDING";
        let initialPaymentStatus: PaymentStatus = PaymentStatus.PENDING;
        let creditReserved = 0;
        let historyNote = "ثبت سفارش نقدی";
        let postCreditBalanceAfter: number | null = null;

        if (paymentMethod === PaymentMethod.CHECK) {
          if (Math.abs((parsedCheckAmount ?? 0) - total) > 0.01) {
            throw new OrderValidationError(
              "مبلغ چک باید با مبلغ نهایی سفارش برابر باشد",
              400,
            );
          }
          initialPaymentStatus = PaymentStatus.CHECK_PENDING;
          historyNote = `ثبت سفارش چکی (${maskCheckNumber(cleanCheckNumber)}) — در انتظار بررسی`;
        } else if (paymentMethod === PaymentMethod.CREDIT) {
          const user = await tx.user.findUnique({
            where: { id: userId },
            select: {
              isVerified: true,
              creditLimit: true,
              creditUsed: true,
            },
          });

          if (!user || !user.isVerified) {
            throw new OrderValidationError(
              "خرید اعتباری تنها پس از احراز هویت مشتری فعال می‌شود",
              403,
            );
          }

          if (user.creditLimit <= 0) {
            throw new OrderValidationError(
              "سقف اعتبار برای حساب شما تعریف نشده است",
              400,
            );
          }

          const updatedRows = await tx.$queryRaw<
            Array<{ creditLimit: number; creditUsed: number }>
          >`
            UPDATE "users"
            SET "creditUsed" = "creditUsed" + ${total}, "updatedAt" = NOW()
            WHERE "id" = ${userId}
              AND "isVerified" = true
              AND ("creditLimit" - "creditUsed") >= ${total}
            RETURNING "creditLimit", "creditUsed"
          `;

          if (!updatedRows || updatedRows.length === 0) {
            throw new OrderValidationError(
              "ماندهٔ اعتبار قابل مصرف برای این سفارش کافی نیست",
              400,
            );
          }

          creditReserved = total;
          initialOrderStatus = "PROCESSING";
          initialPaymentStatus = PaymentStatus.CREDIT_RESERVED;
          postCreditBalanceAfter = Math.max(
            0,
            updatedRows[0].creditLimit - updatedRows[0].creditUsed,
          );
          historyNote = "ثبت سفارش اعتباری و رزرو اعتبار — در حال آماده‌سازی";
        }

        const created = await tx.order.create({
          data: {
            userId,
            status: initialOrderStatus,
            paymentMethod,
            paymentStatus: initialPaymentStatus,
            loyaltyCouponId: coupon?.id,
            loyaltyDiscount,
            creditReserved,
            total,
            customerName: customerName.trim(),
            customerPhone: customerPhone.trim(),
            address: address.trim(),
            notes: typeof notes === "string" && notes.trim() ? notes.trim() : null,
            items: { create: itemsWithPrice },
            statusHistory: {
              create: {
                status: initialOrderStatus,
                actor: "مشتری",
                note: historyNote,
              },
            },
            ...(paymentMethod === PaymentMethod.CHECK && parsedDueDate
              ? {
                  checkSubmission: {
                    create: {
                      userId,
                      checkNumber: cleanCheckNumber,
                      amount: total,
                      dueDate: parsedDueDate,
                      bankName:
                        typeof bankName === "string" && bankName.trim()
                          ? bankName.trim()
                          : null,
                      status: "PENDING",
                    },
                  },
                }
              : {}),
          },
          include: {
            items: {
              include: {
                product: {
                  select: { id: true, name: true, brand: true, price: true },
                },
              },
            },
            statusHistory: {
              orderBy: { createdAt: "asc" },
            },
            checkSubmission: true,
            loyaltyCoupon: {
              select: {
                id: true,
                code: true,
                percent: true,
                minOrders: true,
              },
            },
          },
        });

        if (
          paymentMethod === PaymentMethod.CREDIT &&
          postCreditBalanceAfter !== null
        ) {
          await tx.creditLedger.create({
            data: {
              userId,
              orderId: created.id,
              type: "RESERVE",
              amount: -total,
              balanceAfter: postCreditBalanceAfter,
              reason: `رزرو اعتبار برای سفارش #${created.id}`,
              actor: "مشتری",
            },
          });
        }

        await tx.cartItem.deleteMany({
          where: { userId },
        });

        const trackingCode = `TRK${created.id.toString().padStart(6, "0")}`;

        const updatedOrder = await tx.order.update({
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
            statusHistory: {
              orderBy: { createdAt: "asc" },
            },
            checkSubmission: true,
            loyaltyCoupon: {
              select: {
                id: true,
                code: true,
                percent: true,
                minOrders: true,
              },
            },
          },
        });

        return { order: updatedOrder, subtotal };
      },
      { isolationLevel: "Serializable" },
    );

    const { order, subtotal } = txResult;

    // Optional non-blocking Telegram admin notification (never fails order creation)
    if (ADMIN_TELEGRAM_ID && BOT_TOKEN) {
      prisma.storeSetting
        .findUnique({
          where: { id: 1 },
          select: { orderNotifications: true },
        })
        .then((setting) => {
          if (setting && !setting.orderNotifications) return;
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
💳 روش پرداخت: ${order.paymentMethod}
💰 ${order.total.toLocaleString()} تومان

📦 اقلام:
${itemsText}
          `.trim();

          return fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              chat_id: ADMIN_TELEGRAM_ID,
              text: message,
            }),
            signal: AbortSignal.timeout(5_000),
          });
        })
        .catch(() => {});
    }

    return successResponse({
      message: "سفارش با موفقیت ثبت شد",
      order: {
        ...order,
        checkSubmission: sanitizeCheckSubmission(order.checkSubmission, true),
      },
      subtotal,
      loyaltyDiscount: order.loyaltyDiscount,
      total: order.total,
      trackingCode: order.trackingCode,
      orderId: order.id,
    });
  } catch (error: unknown) {
    if (error instanceof Error && error.message === "UNAUTHORIZED") {
      return unauthorizedResponse();
    }
    if (error instanceof OrderValidationError) {
      return errorResponse(error.message, error.status);
    }
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      (error.code === "P2034" || error.code === "P2002")
    ) {
      return errorResponse(
        error.code === "P2002"
          ? "این کد تخفیف قبلاً استفاده شده است"
          : "تداخل تراکنش هم‌زمان در موجودی یا اعتبار؛ لطفاً دوباره بررسی کنید",
        409,
      );
    }

    console.error("❌ POST /api/orders error:", error instanceof Error ? error.message : "unknown");
    return errorResponse("خطا در ثبت سفارش", 500);
  }
}
