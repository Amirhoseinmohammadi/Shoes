-- AlterEnum
ALTER TYPE "LoyaltyCouponSource" ADD VALUE IF NOT EXISTS 'POINTS_AUTO';

-- CreateEnum
CREATE TYPE "LoyaltyRewardType" AS ENUM ('PERCENT_COUPON', 'FIXED_COUPON');

-- CreateEnum
CREATE TYPE "LoyaltyPointEventType" AS ENUM ('ORDER_DELIVERED', 'MANUAL_ADJUST');

-- CreateEnum
CREATE TYPE "TelegramDestinationType" AS ENUM ('PRIVATE', 'GROUP');

-- CreateEnum
CREATE TYPE "TelegramDestinationStatus" AS ENUM ('PENDING_APPROVAL', 'APPROVED', 'REJECTED', 'DISCONNECTED');

-- CreateEnum
CREATE TYPE "TelegramPairingStatus" AS ENUM ('PENDING', 'USED', 'EXPIRED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "TelegramNotificationStatus" AS ENUM ('PENDING', 'SENDING', 'DEFERRED', 'SENT', 'FAILED', 'UNKNOWN');

-- AlterTable: users
ALTER TABLE "users"
  ADD COLUMN IF NOT EXISTS "loyaltyPoints" INTEGER NOT NULL DEFAULT 0;

-- AlterTable: orders
ALTER TABLE "orders"
  ADD COLUMN IF NOT EXISTS "paymentTermLabel" TEXT,
  ADD COLUMN IF NOT EXISTS "paymentTermSnapshot" TEXT,
  ADD COLUMN IF NOT EXISTS "paymentTermSnapshotAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "pointsAwarded" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable: store_settings
ALTER TABLE "store_settings"
  ADD COLUMN IF NOT EXISTS "cashTermsEnabled" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS "cashTermsLabel" TEXT NOT NULL DEFAULT 'نقدی',
  ADD COLUMN IF NOT EXISTS "cashTermsDescription" TEXT NOT NULL DEFAULT 'تسویه نقدی خارج از سایت پس از هماهنگی با فروشگاه انجام می‌شود.',
  ADD COLUMN IF NOT EXISTS "checkTermsEnabled" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS "checkTermsLabel" TEXT NOT NULL DEFAULT 'چکی',
  ADD COLUMN IF NOT EXISTS "checkTermsDescription" TEXT NOT NULL DEFAULT 'شرایط و هماهنگی دریافت چک خارج از سایت و پس از تأیید فروشگاه انجام می‌شود.',
  ADD COLUMN IF NOT EXISTS "pointsPerDeliveredOrder" INTEGER NOT NULL DEFAULT 100;

-- AlterTable: loyalty_coupons (preserve all historical rows!)
ALTER TABLE "loyalty_coupons"
  ALTER COLUMN "minOrders" DROP NOT NULL,
  ALTER COLUMN "percent" SET DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "minPoints" INTEGER,
  ADD COLUMN IF NOT EXISTS "pointRuleId" INTEGER,
  ADD COLUMN IF NOT EXISTS "rewardType" "LoyaltyRewardType" NOT NULL DEFAULT 'PERCENT_COUPON',
  ADD COLUMN IF NOT EXISTS "discountAmount" DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS "label" TEXT;

-- CreateTable: loyalty_point_reward_rules
CREATE TABLE "loyalty_point_reward_rules" (
    "id" SERIAL NOT NULL,
    "minPoints" INTEGER NOT NULL,
    "rewardType" "LoyaltyRewardType" NOT NULL DEFAULT 'PERCENT_COUPON',
    "discountPercent" INTEGER,
    "discountAmount" DOUBLE PRECISION,
    "label" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "loyalty_point_reward_rules_pkey" PRIMARY KEY ("id")
);

-- CreateTable: loyalty_point_ledger
CREATE TABLE "loyalty_point_ledger" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "orderId" INTEGER,
    "type" "LoyaltyPointEventType" NOT NULL DEFAULT 'ORDER_DELIVERED',
    "points" INTEGER NOT NULL,
    "balanceAfter" INTEGER NOT NULL,
    "reason" TEXT NOT NULL,
    "actor" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "loyalty_point_ledger_pkey" PRIMARY KEY ("id")
);

-- CreateTable: telegram_destinations
CREATE TABLE "telegram_destinations" (
    "id" SERIAL NOT NULL,
    "type" "TelegramDestinationType" NOT NULL,
    "chatId" TEXT NOT NULL,
    "displayName" TEXT NOT NULL,
    "username" TEXT,
    "status" "TelegramDestinationStatus" NOT NULL DEFAULT 'PENDING_APPROVAL',
    "isActive" BOOLEAN NOT NULL DEFAULT false,
    "approvedAt" TIMESTAMP(3),
    "approvedByLabel" TEXT,
    "lastTestAt" TIMESTAMP(3),
    "lastTestStatus" "TelegramNotificationStatus",
    "lastTestError" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "telegram_destinations_pkey" PRIMARY KEY ("id")
);

-- CreateTable: telegram_pairing_codes
CREATE TABLE "telegram_pairing_codes" (
    "id" SERIAL NOT NULL,
    "type" "TelegramDestinationType" NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "codePrefix" TEXT NOT NULL,
    "status" "TelegramPairingStatus" NOT NULL DEFAULT 'PENDING',
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "consumedAt" TIMESTAMP(3),
    "createdByUserId" INTEGER,
    "createdByLabel" TEXT,
    "resultingDestinationId" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "telegram_pairing_codes_pkey" PRIMARY KEY ("id")
);

-- CreateTable: order_notifications
CREATE TABLE "order_notifications" (
    "id" SERIAL NOT NULL,
    "orderId" INTEGER NOT NULL,
    "idempotencyKey" TEXT NOT NULL,
    "destinationId" INTEGER,
    "destinationNameSnapshot" TEXT,
    "destinationTypeSnapshot" "TelegramDestinationType",
    "destinationChatIdSnapshot" TEXT,
    "reassignedFromName" TEXT,
    "reassignedAt" TIMESTAMP(3),
    "reassignedByLabel" TEXT,
    "status" "TelegramNotificationStatus" NOT NULL DEFAULT 'PENDING',
    "messageText" TEXT NOT NULL,
    "totalCartons" INTEGER NOT NULL DEFAULT 0,
    "totalPairs" INTEGER NOT NULL DEFAULT 0,
    "telegramMessageId" TEXT,
    "attemptCount" INTEGER NOT NULL DEFAULT 0,
    "lastAttemptAt" TIMESTAMP(3),
    "sentAt" TIMESTAMP(3),
    "lastErrorCode" TEXT,
    "lastError" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "order_notifications_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "loyalty_point_reward_rules_isActive_minPoints_idx" ON "loyalty_point_reward_rules"("isActive", "minPoints");
CREATE UNIQUE INDEX "loyalty_point_reward_rules_active_minPoints_key" ON "loyalty_point_reward_rules"("minPoints") WHERE "isActive" = true;

CREATE INDEX "loyalty_point_ledger_userId_createdAt_idx" ON "loyalty_point_ledger"("userId", "createdAt");
CREATE INDEX "loyalty_point_ledger_orderId_idx" ON "loyalty_point_ledger"("orderId");
CREATE UNIQUE INDEX "loyalty_point_ledger_order_delivered_unique_key" ON "loyalty_point_ledger"("orderId") WHERE "type" = 'ORDER_DELIVERED' AND "orderId" IS NOT NULL;

CREATE UNIQUE INDEX "loyalty_coupons_userId_minPoints_key" ON "loyalty_coupons"("userId", "minPoints");

CREATE UNIQUE INDEX "telegram_destinations_chatId_key" ON "telegram_destinations"("chatId");
CREATE INDEX "telegram_destinations_status_isActive_idx" ON "telegram_destinations"("status", "isActive");
CREATE UNIQUE INDEX "telegram_destinations_single_active_key" ON "telegram_destinations"("isActive") WHERE "isActive" = true;

CREATE UNIQUE INDEX "telegram_pairing_codes_tokenHash_key" ON "telegram_pairing_codes"("tokenHash");
CREATE INDEX "telegram_pairing_codes_status_expiresAt_idx" ON "telegram_pairing_codes"("status", "expiresAt");

CREATE UNIQUE INDEX "order_notifications_orderId_key" ON "order_notifications"("orderId");
CREATE UNIQUE INDEX "order_notifications_idempotencyKey_key" ON "order_notifications"("idempotencyKey");
CREATE INDEX "order_notifications_status_createdAt_idx" ON "order_notifications"("status", "createdAt");
CREATE INDEX "order_notifications_destinationId_idx" ON "order_notifications"("destinationId");

-- AddForeignKey
ALTER TABLE "loyalty_coupons" ADD CONSTRAINT "loyalty_coupons_pointRuleId_fkey"
  FOREIGN KEY ("pointRuleId") REFERENCES "loyalty_point_reward_rules"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "loyalty_point_ledger" ADD CONSTRAINT "loyalty_point_ledger_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "loyalty_point_ledger" ADD CONSTRAINT "loyalty_point_ledger_orderId_fkey"
  FOREIGN KEY ("orderId") REFERENCES "orders"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "telegram_pairing_codes" ADD CONSTRAINT "telegram_pairing_codes_resultingDestinationId_fkey"
  FOREIGN KEY ("resultingDestinationId") REFERENCES "telegram_destinations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "order_notifications" ADD CONSTRAINT "order_notifications_orderId_fkey"
  FOREIGN KEY ("orderId") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "order_notifications" ADD CONSTRAINT "order_notifications_destinationId_fkey"
  FOREIGN KEY ("destinationId") REFERENCES "telegram_destinations"("id") ON DELETE SET NULL ON UPDATE CASCADE;
