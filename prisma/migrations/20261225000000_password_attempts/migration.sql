CREATE TABLE "password_attempts" (
  "key" TEXT PRIMARY KEY,
  "attempts" INTEGER NOT NULL,
  "expiresAt" TIMESTAMP(3) NOT NULL
);
CREATE INDEX "password_attempts_expiresAt_idx" ON "password_attempts"("expiresAt");
