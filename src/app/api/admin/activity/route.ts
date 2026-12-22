import { NextResponse } from "next/server";
import { errorResponse, successResponse, unauthorizedResponse } from "@/lib/apiResponse";
import { adminService } from "@/services/admin.service";
import { getFreshSession } from "@/lib/auth-server";

export async function GET() {
  try {
    const session = await getFreshSession();
    if (!session) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 },
      );
    }
    if (!session.isAdmin) {
      return errorResponse("دسترسی مدیر لازم است", 403);
    }

    const activities = await adminService.getRecentActivities();
    return successResponse({ activities });
  } catch (error) {
    console.error("GET /api/admin/activity error:", error);
    return NextResponse.json(
      { success: false, error: "خطا در دریافت فعالیت‌های اخیر" },
      { status: 500 },
    );
  }
}
