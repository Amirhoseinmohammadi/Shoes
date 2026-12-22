-- CreateEnum
CREATE TYPE "DiscountType" AS ENUM ('PERCENT', 'FIXED');

-- CreateEnum
CREATE TYPE "VariantAvailability" AS ENUM ('AVAILABLE', 'IN_PRODUCTION', 'LOW_STOCK', 'OUT_OF_STOCK', 'MADE_TO_ORDER');

-- AlterTable
ALTER TABLE "order_items" ADD COLUMN     "discountPerPair" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "originalPrice" DOUBLE PRECISION;

-- AlterTable
ALTER TABLE "products" ADD COLUMN     "discountEndsAt" TIMESTAMP(3),
ADD COLUMN     "discountStartsAt" TIMESTAMP(3),
ADD COLUMN     "discountType" "DiscountType",
ADD COLUMN     "discountValue" DOUBLE PRECISION,
ADD COLUMN     "subCategory" TEXT;

-- AlterTable
ALTER TABLE "variants" ADD COLUMN     "allowPresale" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "availabilityStatus" "VariantAvailability" NOT NULL DEFAULT 'AVAILABLE',
ADD COLUMN     "presaleLeadTime" TEXT;

-- CreateTable
CREATE TABLE "store_settings" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "storeName" TEXT NOT NULL DEFAULT 'فروشگاه کفش ایران استپس',
    "supportPhone" TEXT NOT NULL DEFAULT '09120000000',
    "shippingFee" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "telegramBot" TEXT NOT NULL DEFAULT '@IranStepsBot',
    "orderNotifications" BOOLEAN NOT NULL DEFAULT true,
    "publishedPalette" JSONB,
    "previewPalette" JSONB,
    "previousPalette" JSONB,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "store_settings_pkey" PRIMARY KEY ("id")
);
