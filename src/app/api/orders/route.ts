import { validMix } from "@/lib/cartons";
import {
  calculateEffectivePairPrice,
  canPurchaseVariantCarton,
} from "@/lib/pricing";
import { NextRequest } from "next/server";
import { PaymentMethod, PaymentStatus, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getFreshSession } from "@/lib/auth-server";
import { normalizeIranPhone } from "@/lib/identity";
import {
  claimIdempotencyKey,
  releaseIdempotencyKey,
} from "@/lib/rate-limit";
import {
  successResponse,
  errorResponse,
  unauthorizedResponse,
} from "@/lib/apiResponse";
import {
  PRESALE_META_ACTOR,
  formatPresaleSkipNote,
  sanitizeCheckSubmission,
} from "@/lib/credit";
import { resolveSelectedCheckoutTerm } from "@/lib/settlement-terms";
import {
  createOrderNotificationInTx,
  dispatchOrderNotification,
} from "@/lib/telegram-notifications";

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
          where: {
            NOT: { actor: PRESALE_META_ACTOR },
          },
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
            discountAmount: true,
            rewardType: true,
            label: true,
            minOrders: true,
            minPoints: true,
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
    return errorResponse("خطا در دریافت سفارش‌ها", 500);
  }
}

export async function POST(req: NextRequest) {
  let claimedIdempotencyDbKey: string | null = null;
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

    const normalizedCustomerPhone = normalizeIranPhone(customerPhone);
    if (!normalizedCustomerPhone) {
      return errorResponse("شماره تماس نامعتبر است", 400);
    }

    const paymentMethod: PaymentMethod =
      rawPaymentMethod === undefined
        ? PaymentMethod.CASH
        : (rawPaymentMethod as PaymentMethod);

    if (paymentMethod === PaymentMethod.CREDIT) {
      return errorResponse(
        "ثبت سفارش فقط با شرایط نقدی یا چکی انجام می‌شود؛ تسویه خارج از سایت هماهنگ می‌گردد.",
        400,
      );
    }

    if (
      paymentMethod !== PaymentMethod.CASH &&
      paymentMethod !== PaymentMethod.CHECK
    ) {
      return errorResponse("شرایط پرداخت انتخاب‌شده نامعتبر است", 400);
    }

    const rawIdempotencyKey = req.headers.get("idempotency-key");
    if (rawIdempotencyKey !== null) {
      const trimmedKey = rawIdempotencyKey.trim();
      if (
        !trimmedKey ||
        trimmedKey.length > 128 ||
        !/^[A-Za-z0-9._:-]+$/.test(trimmedKey)
      ) {
        return errorResponse("کلید یکتای سفارش (Idempotency-Key) نامعتبر است", 400);
      }
      const claim = await claimIdempotencyKey("order-create", userId, trimmedKey);
      if (!claim.claimed) {
        return errorResponse(
          "این سفارش قبلاً ثبت شده یا در حال پردازش است؛ لطفاً از ثبت تکراری خودداری کنید.",
          409,
        );
      }
      claimedIdempotencyDbKey = claim.dbKey;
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

        const presaleSizeIds: number[] = [];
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

          if (item.sizeId && purchaseCheck.isPresale) {
            presaleSizeIds.push(item.sizeId);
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
            pairCountPerCarton: pairsCount,
          };
        });

        const subtotal = itemsWithPrice.reduce(
          (sum, i) => sum + i.price * i.quantity,
          0,
        );

        const code = body.loyaltyCode;
        let coupon: {
          id: number;
          percent: number;
          rewardType: "PERCENT_COUPON" | "FIXED_COUPON";
          discountAmount: number | null;
        } | null = null;
        if (code !== undefined && code !== null) {
          if (typeof code !== "string") {
            throw new OrderValidationError("کد تخفیف نامعتبر است");
          }
          const normalizedCode = code.trim().toUpperCase();
          if (normalizedCode !== "") {
            coupon = await tx.loyaltyCoupon.findFirst({
              where: { code: normalizedCode, userId, order: null },
              select: {
                id: true,
                percent: true,
                rewardType: true,
                discountAmount: true,
              },
            });
            if (!coupon) {
              throw new OrderValidationError(
                "این کد برای این حساب قابل استفاده نیست",
              );
            }
          }
        }
        const rawDiscount = coupon
          ? coupon.rewardType === "FIXED_COUPON"
            ? Math.max(0, Math.floor(coupon.discountAmount ?? 0))
            : Math.floor((subtotal * coupon.percent) / 100)
          : 0;
        const loyaltyDiscount = Math.min(subtotal, rawDiscount);
        const total = Math.max(0, subtotal - loyaltyDiscount);

        const storeSetting = await tx.storeSetting.findUnique({
          where: { id: 1 },
          select: {
            cashTermsEnabled: true,
            cashTermsLabel: true,
            cashTermsDescription: true,
            checkTermsEnabled: true,
            checkTermsLabel: true,
            checkTermsDescription: true,
          },
        });
        const resolvedTerm = resolveSelectedCheckoutTerm(
          storeSetting,
          paymentMethod,
        );
        if (resolvedTerm.allowed === false) {
          throw new OrderValidationError(resolvedTerm.error, 400);
        }

        const termSnapshotAt = new Date();
        const initialPaymentStatus: PaymentStatus =
          paymentMethod === PaymentMethod.CHECK
            ? PaymentStatus.CHECK_PENDING
            : PaymentStatus.PENDING;
        const historyNote =
          paymentMethod === PaymentMethod.CHECK
            ? `ثبت سفارش با شرایط ${resolvedTerm.term.label} — هماهنگی چک خارج از سایت`
            : `ثبت سفارش با شرایط ${resolvedTerm.term.label} — تسویه خارج از سایت`;

        const created = await tx.order.create({
          data: {
            userId,
            status: "PENDING",
            paymentMethod,
            paymentStatus: initialPaymentStatus,
            paymentTermLabel: resolvedTerm.term.label,
            paymentTermSnapshot: resolvedTerm.term.description,
            paymentTermSnapshotAt: termSnapshotAt,
            loyaltyCouponId: coupon?.id,
            loyaltyDiscount,
            creditReserved: 0,
            total,
            customerName: customerName.trim(),
            customerPhone: normalizedCustomerPhone,
            address: address.trim(),
            notes: typeof notes === "string" && notes.trim() ? notes.trim() : null,
            items: {
              create: itemsWithPrice.map((i) => ({
                productId: i.productId,
                sizeId: i.sizeId,
                quantity: i.quantity,
                price: i.price,
                originalPrice: i.originalPrice,
                discountPerPair: i.discountPerPair,
                color: i.color,
                size: i.size,
              })),
            },
            statusHistory: {
              create: [
                {
                  status: "PENDING",
                  actor: "مشتری",
                  note: historyNote,
                },
                ...(presaleSizeIds.length > 0
                  ? [
                      {
                        status: "PENDING" as const,
                        actor: PRESALE_META_ACTOR,
                        note: formatPresaleSkipNote(presaleSizeIds),
                      },
                    ]
                  : []),
              ],
            },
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
                discountAmount: true,
                rewardType: true,
                label: true,
                minOrders: true,
                minPoints: true,
              },
            },
          },
        });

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
                discountAmount: true,
                rewardType: true,
                label: true,
                minOrders: true,
                minPoints: true,
              },
            },
          },
        });

        const pairCountsByKey = itemsWithPrice.map((i) => i.pairCountPerCarton);
        const notification = await createOrderNotificationInTx(tx, {
          id: updatedOrder.id,
          trackingCode: updatedOrder.trackingCode,
          customerName: updatedOrder.customerName,
          total: updatedOrder.total,
          paymentMethod: updatedOrder.paymentMethod,
          paymentTermLabel: updatedOrder.paymentTermLabel,
          paymentTermSnapshot: updatedOrder.paymentTermSnapshot,
          items: updatedOrder.items.map((item, idx) => ({
            quantity: item.quantity,
            color: item.color,
            size: item.size,
            pairCountPerCarton: pairCountsByKey[idx] ?? null,
            product: { name: item.product.name },
          })),
        });

        return { order: updatedOrder, subtotal, notificationId: notification.id };
      },
      { isolationLevel: "Serializable" },
    );

    const { order, subtotal, notificationId } = txResult;

    // Best-effort dispatch AFTER the DB transaction has durably committed.
    // Telegram outage, block, timeout, or missing destination NEVER fails order creation.
    let notificationStatus: string | undefined;
    try {
      const dispatch = await dispatchOrderNotification(notificationId);
      notificationStatus = dispatch.status;
    } catch {
      notificationStatus = "FAILED";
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
      notificationStatus,
    });
  } catch (error: unknown) {
    if (claimedIdempotencyDbKey) {
      await releaseIdempotencyKey(claimedIdempotencyDbKey);
    }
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
