-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('CUSTOMER', 'ADMIN');

-- CreateEnum
CREATE TYPE "AuthChannel" AS ENUM ('PHONE', 'EMAIL');

-- CreateEnum
CREATE TYPE "OtpPurpose" AS ENUM ('LOGIN', 'LINK');

-- CreateEnum
CREATE TYPE "RecoveryStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'RESOLVED');

-- AlterTable: keep internal User.id and all legacy relations untouched
ALTER TABLE "users"
  ALTER COLUMN "telegramId" DROP NOT NULL,
  ADD COLUMN "role" "UserRole" NOT NULL DEFAULT 'CUSTOMER',
  ADD COLUMN "authPhone" TEXT,
  ADD COLUMN "phoneVerifiedAt" TIMESTAMP(3),
  ADD COLUMN "authEmail" TEXT,
  ADD COLUMN "emailVerifiedAt" TIMESTAMP(3),
  ADD COLUMN "sessionVersion" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "lastLoginAt" TIMESTAMP(3),
  ADD COLUMN "legacyMigratedAt" TIMESTAMP(3);

-- CreateIndex
CREATE UNIQUE INDEX "users_authPhone_key" ON "users"("authPhone");
CREATE UNIQUE INDEX "users_authEmail_key" ON "users"("authEmail");

-- CreateTable
CREATE TABLE "auth_otps" (
    "id" SERIAL NOT NULL,
    "channel" "AuthChannel" NOT NULL,
    "identifier" TEXT NOT NULL,
    "purpose" "OtpPurpose" NOT NULL DEFAULT 'LOGIN',
    "targetUserId" INTEGER,
    "codeHash" TEXT NOT NULL,
    "salt" TEXT NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "maxAttempts" INTEGER NOT NULL DEFAULT 5,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "consumedAt" TIMESTAMP(3),
    "requestIp" TEXT,
    "userAgent" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "auth_otps_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "account_recovery_requests" (
    "id" SERIAL NOT NULL,
    "requesterUserId" INTEGER,
    "targetUserId" INTEGER,
    "channel" "AuthChannel" NOT NULL,
    "identifier" TEXT NOT NULL,
    "identifierVerifiedAt" TIMESTAMP(3),
    "claimedName" TEXT,
    "claimedTelegram" TEXT,
    "lastOrderRef" TEXT,
    "note" TEXT,
    "status" "RecoveryStatus" NOT NULL DEFAULT 'PENDING',
    "conflictType" TEXT,
    "resolutionNote" TEXT,
    "reviewedByUserId" INTEGER,
    "reviewedByLabel" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "account_recovery_requests_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "auth_otps_channel_identifier_createdAt_idx" ON "auth_otps"("channel", "identifier", "createdAt");
CREATE INDEX "auth_otps_identifier_purpose_consumedAt_idx" ON "auth_otps"("identifier", "purpose", "consumedAt");
CREATE INDEX "auth_otps_expiresAt_idx" ON "auth_otps"("expiresAt");

-- CreateIndex
CREATE INDEX "account_recovery_requests_status_createdAt_idx" ON "account_recovery_requests"("status", "createdAt");
CREATE INDEX "account_recovery_requests_channel_identifier_idx" ON "account_recovery_requests"("channel", "identifier");

-- AddForeignKey
ALTER TABLE "auth_otps" ADD CONSTRAINT "auth_otps_targetUserId_fkey"
  FOREIGN KEY ("targetUserId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "account_recovery_requests" ADD CONSTRAINT "account_recovery_requests_requesterUserId_fkey"
  FOREIGN KEY ("requesterUserId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "account_recovery_requests" ADD CONSTRAINT "account_recovery_requests_targetUserId_fkey"
  FOREIGN KEY ("targetUserId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "account_recovery_requests" ADD CONSTRAINT "account_recovery_requests_reviewedByUserId_fkey"
  FOREIGN KEY ("reviewedByUserId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
