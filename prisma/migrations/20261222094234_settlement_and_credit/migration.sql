-- CreateEnum
CREATE TYPE "PaymentMethod" AS ENUM ('CASH', 'CHECK', 'CREDIT');

-- CreateEnum
CREATE TYPE "PaymentStatus" AS ENUM ('PENDING', 'PAID', 'CHECK_PENDING', 'CHECK_APPROVED', 'CHECK_REJECTED', 'CREDIT_RESERVED', 'RELEASED');

-- CreateEnum
CREATE TYPE "CheckStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- CreateEnum
CREATE TYPE "CreditEventType" AS ENUM ('LIMIT_CHANGE', 'RESERVE', 'RELEASE', 'RULE_APPLY');

-- AlterTable
ALTER TABLE "order_items" ADD COLUMN     "sizeId" INTEGER;

-- AlterTable
ALTER TABLE "orders" ADD COLUMN     "countedSuccess" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "creditReleased" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "creditReserved" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "paymentMethod" "PaymentMethod" NOT NULL DEFAULT 'CASH',
ADD COLUMN     "paymentStatus" "PaymentStatus" NOT NULL DEFAULT 'PENDING',
ADD COLUMN     "stockReleased" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "creditLimit" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "creditUsed" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "isVerified" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "successfulOrdersCount" INTEGER NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "check_submissions" (
    "id" SERIAL NOT NULL,
    "orderId" INTEGER NOT NULL,
    "userId" INTEGER NOT NULL,
    "checkNumber" TEXT NOT NULL,
    "amount" DOUBLE PRECISION NOT NULL,
    "dueDate" TIMESTAMP(3) NOT NULL,
    "bankName" TEXT,
    "status" "CheckStatus" NOT NULL DEFAULT 'PENDING',
    "rejectionReason" TEXT,
    "reviewedBy" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "check_submissions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "check_review_logs" (
    "id" SERIAL NOT NULL,
    "checkId" INTEGER NOT NULL,
    "status" "CheckStatus" NOT NULL,
    "reason" TEXT,
    "actor" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "check_review_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "credit_ledger" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "orderId" INTEGER,
    "type" "CreditEventType" NOT NULL,
    "amount" DOUBLE PRECISION NOT NULL,
    "balanceAfter" DOUBLE PRECISION NOT NULL,
    "reason" TEXT NOT NULL,
    "actor" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "credit_ledger_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "credit_tier_rules" (
    "id" SERIAL NOT NULL,
    "minSuccessfulOrders" INTEGER NOT NULL,
    "creditLimit" DOUBLE PRECISION NOT NULL,
    "label" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "credit_tier_rules_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "check_submissions_orderId_key" ON "check_submissions"("orderId");

-- CreateIndex
CREATE INDEX "check_submissions_status_createdAt_idx" ON "check_submissions"("status", "createdAt");

-- CreateIndex
CREATE INDEX "check_review_logs_checkId_createdAt_idx" ON "check_review_logs"("checkId", "createdAt");

-- CreateIndex
CREATE INDEX "credit_ledger_userId_createdAt_idx" ON "credit_ledger"("userId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "credit_tier_rules_minSuccessfulOrders_key" ON "credit_tier_rules"("minSuccessfulOrders");

-- AddForeignKey
ALTER TABLE "check_submissions" ADD CONSTRAINT "check_submissions_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "check_submissions" ADD CONSTRAINT "check_submissions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "check_review_logs" ADD CONSTRAINT "check_review_logs_checkId_fkey" FOREIGN KEY ("checkId") REFERENCES "check_submissions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "credit_ledger" ADD CONSTRAINT "credit_ledger_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "credit_ledger" ADD CONSTRAINT "credit_ledger_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "orders"("id") ON DELETE SET NULL ON UPDATE CASCADE;
