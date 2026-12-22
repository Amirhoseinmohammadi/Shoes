-- AlterTable
ALTER TABLE "orders" ADD COLUMN     "loyaltyCouponId" INTEGER,
ADD COLUMN     "loyaltyDiscount" DOUBLE PRECISION NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "loyalty_coupons" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "code" TEXT NOT NULL,
    "minOrders" INTEGER NOT NULL,
    "percent" INTEGER NOT NULL,

    CONSTRAINT "loyalty_coupons_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "loyalty_coupons_code_key" ON "loyalty_coupons"("code");

-- CreateIndex
CREATE UNIQUE INDEX "loyalty_coupons_userId_minOrders_key" ON "loyalty_coupons"("userId", "minOrders");

-- CreateIndex
CREATE UNIQUE INDEX "orders_loyaltyCouponId_key" ON "orders"("loyaltyCouponId");

-- AddForeignKey
ALTER TABLE "orders" ADD CONSTRAINT "orders_loyaltyCouponId_fkey" FOREIGN KEY ("loyaltyCouponId") REFERENCES "loyalty_coupons"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "loyalty_coupons" ADD CONSTRAINT "loyalty_coupons_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

