-- CreateEnum
CREATE TYPE "LoyaltyCouponSource" AS ENUM ('AUTO', 'MANUAL');

-- CreateTable
CREATE TABLE "loyalty_discount_rules" (
    "id" SERIAL NOT NULL,
    "minOrders" INTEGER NOT NULL,
    "percent" INTEGER NOT NULL,
    "label" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "loyalty_discount_rules_pkey" PRIMARY KEY ("id")
);

-- AlterTable
ALTER TABLE "loyalty_coupons" ADD COLUMN "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN "ruleId" INTEGER,
ADD COLUMN "source" "LoyaltyCouponSource" NOT NULL DEFAULT 'MANUAL';

-- CreateIndex
CREATE INDEX "loyalty_discount_rules_isActive_minOrders_idx" ON "loyalty_discount_rules"("isActive", "minOrders");

-- CreateIndex (unique active threshold)
CREATE UNIQUE INDEX "loyalty_discount_rules_active_minOrders_key" ON "loyalty_discount_rules"("minOrders") WHERE "isActive" = true;

-- AddForeignKey
ALTER TABLE "loyalty_coupons" ADD CONSTRAINT "loyalty_coupons_ruleId_fkey" FOREIGN KEY ("ruleId") REFERENCES "loyalty_discount_rules"("id") ON DELETE SET NULL ON UPDATE CASCADE;
