import { successResponse } from "@/lib/apiResponse";
import { getOtpChannelStatus } from "@/lib/otp-sender";
import { isLegacyTelegramAuthEnabled } from "@/lib/auth-server";

export async function GET() {
  const status = getOtpChannelStatus();
  return successResponse({
    smsEnabled: status.smsEnabled,
    emailEnabled: status.emailEnabled,
    legacyTelegramEnabled: isLegacyTelegramAuthEnabled(),
  });
}

export const dynamic = "force-dynamic";
