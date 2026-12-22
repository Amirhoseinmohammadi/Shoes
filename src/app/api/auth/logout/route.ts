import { errorResponse, successResponse } from "@/lib/apiResponse";
import { clearSessionCookie } from "@/lib/session";

export async function POST() {
  try {
    await clearSessionCookie();
    return successResponse({ message: "با موفقیت خارج شدید" });
  } catch (error) {
    console.error("❌ POST /api/auth/logout error:", error instanceof Error ? error.message : "unknown");
    return errorResponse("خروج انجام نشد", 500);
  }
}

export async function GET() {
  return errorResponse("Method not allowed", 405);
}
