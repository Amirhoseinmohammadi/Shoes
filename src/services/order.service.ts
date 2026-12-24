import { prisma } from "@/lib/prisma";
import { OrderStatus, PaymentStatus, Prisma } from "@prisma/client";
import {
  markOrderDeliveredSuccess,
  releaseOrderReservationsOnce,
} from "@/lib/credit";

export interface CreateOrderInput {
  userId: number;
  customerName: string;
  customerPhone: string;
  address?: string;
  notes?: string;
  items: {
    productId: number;
    sizeId?: number;
    quantity: number;
    price: number;
    color?: string;
    size?: string;
  }[];
}

const orderInclude = {
  items: {
    include: {
      product: true,
    },
  },
  statusHistory: {
    orderBy: { createdAt: "asc" as const },
  },
  checkSubmission: {
    include: {
      reviews: {
        orderBy: { createdAt: "asc" as const },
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
  notification: {
    select: {
      id: true,
      status: true,
      destinationId: true,
      destinationNameSnapshot: true,
      destinationTypeSnapshot: true,
      reassignedFromName: true,
      reassignedAt: true,
      telegramMessageId: true,
      attemptCount: true,
      lastAttemptAt: true,
      sentAt: true,
      lastError: true,
    },
  },
};

export const orderService = {
  async createOrder(data: CreateOrderInput) {
    const total = data.items.reduce(
      (sum, item) => sum + item.price * item.quantity,
      0,
    );
    const trackingCode = `TRK-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).substring(2, 6).toUpperCase()}`;

    return prisma.order.create({
      data: {
        userId: data.userId,
        customerName: data.customerName,
        customerPhone: data.customerPhone,
        address: data.address,
        notes: data.notes,
        total,
        trackingCode,
        status: OrderStatus.PENDING,
        items: {
          create: data.items.map((item) => ({
            productId: item.productId,
            sizeId: item.sizeId ?? null,
            quantity: item.quantity,
            price: item.price,
            color: item.color,
            size: item.size,
          })),
        },
      },
      include: orderInclude,
    });
  },

  async getUserOrders(userId: number) {
    return prisma.order.findMany({
      where: { userId },
      include: orderInclude,
      orderBy: { createdAt: "desc" },
    });
  },

  async getOrderById(id: number) {
    return prisma.order.findUnique({
      where: { id },
      include: {
        user: true,
        ...orderInclude,
      },
    });
  },

  async getAllOrders(params?: {
    status?: OrderStatus;
    limit?: number;
    offset?: number;
  }) {
    const where: Record<string, unknown> = {};
    if (params?.status) {
      where.status = params.status;
    }

    return prisma.order.findMany({
      where,
      include: {
        user: true,
        ...orderInclude,
      },
      orderBy: { createdAt: "desc" },
      take: params?.limit,
      skip: params?.offset,
    });
  },

  async updateOrderStatus(
    id: number,
    statusOrPatch:
      | OrderStatus
      | {
          status?: OrderStatus;
          paymentStatus?: PaymentStatus;
          carrierName?: string | null;
          shipmentCode?: string | null;
          note?: string | null;
          actor?: string | null;
        },
  ) {
    const patch =
      typeof statusOrPatch === "string"
        ? { status: statusOrPatch }
        : statusOrPatch;

    const maxAttempts = 8;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        return await prisma.$transaction(
          async (tx) => {
            const existing = await tx.order.findUnique({ where: { id } });
            if (!existing) {
              return null;
            }

            const nextStatus = patch.status ?? existing.status;
            const nextPaymentStatus = patch.paymentStatus ?? existing.paymentStatus;

            if (
              existing.status === OrderStatus.CANCELLED &&
              nextStatus !== OrderStatus.CANCELLED
            ) {
              throw new Error("INVALID_STATUS_TRANSITION");
            }
            const nextCarrier =
              patch.carrierName !== undefined
                ? patch.carrierName?.trim() || null
                : existing.carrierName;
            const nextShipmentCode =
              patch.shipmentCode !== undefined
                ? patch.shipmentCode?.trim() || null
                : existing.shipmentCode;

            if (
              nextStatus === OrderStatus.SHIPPED &&
              (!nextCarrier || !nextShipmentCode)
            ) {
              throw new Error("SHIPMENT_DETAILS_REQUIRED");
            }

            const shipmentChanged =
              (patch.carrierName !== undefined &&
                nextCarrier !== existing.carrierName) ||
              (patch.shipmentCode !== undefined &&
                nextShipmentCode !== existing.shipmentCode);

            const shippedAt =
              nextStatus === OrderStatus.SHIPPED ||
              (nextCarrier && nextShipmentCode && shipmentChanged)
                ? existing.shippedAt ?? new Date()
                : existing.shippedAt;

            const actor = patch.actor?.trim() || "ادمین";
            const historyNoteParts: string[] = [];
            if (patch.note?.trim()) historyNoteParts.push(patch.note.trim());
            if (shipmentChanged && nextCarrier && nextShipmentCode) {
              historyNoteParts.push(
                `ارسال با ${nextCarrier} • کد مرسوله: ${nextShipmentCode}`,
              );
            }
            if (
              patch.paymentStatus !== undefined &&
              patch.paymentStatus !== existing.paymentStatus
            ) {
              historyNoteParts.push(`به‌روزرسانی وضعیت پرداخت`);
            }

            await tx.order.update({
              where: { id },
              data: {
                status: nextStatus,
                paymentStatus: nextPaymentStatus,
                carrierName: nextCarrier,
                shipmentCode: nextShipmentCode,
                shippedAt,
                ...(patch.status !== undefined ||
                patch.paymentStatus !== undefined ||
                shipmentChanged ||
                patch.note
                  ? {
                      statusHistory: {
                        create: {
                          status: nextStatus,
                          actor,
                          note: historyNoteParts.join(" — ") || null,
                        },
                      },
                    }
                  : {}),
              },
            });

            if (nextStatus === OrderStatus.DELIVERED) {
              await markOrderDeliveredSuccess(tx, id, actor);
            } else if (nextStatus === OrderStatus.CANCELLED) {
              await releaseOrderReservationsOnce(tx, id, actor);
            }

            return tx.order.findUnique({
              where: { id },
              include: {
                user: true,
                ...orderInclude,
              },
            });
          },
          { isolationLevel: "Serializable" },
        );
      } catch (err) {
        if (
          err instanceof Prisma.PrismaClientKnownRequestError &&
          err.code === "P2034" &&
          attempt < maxAttempts
        ) {
          const delayMs = Math.floor((20 + Math.random() * 45) * attempt);
          await new Promise((r) => setTimeout(r, delayMs));
          continue;
        }
        throw err;
      }
    }
    return null;
  },

  async getRecentOrders(limit = 5) {
    return prisma.order.findMany({
      take: limit,
      orderBy: { createdAt: "desc" },
      include: {
        user: true,
        ...orderInclude,
      },
    });
  },
};
