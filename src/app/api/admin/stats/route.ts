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

    const stats = await adminService.getDashboardStats();
    return successResponse({ stats });
  } catch (error) {
    console.error("GET /api/admin/stats error:", error);
    return NextResponse.json(
      { success: false, error: "خطا در دریافت آمار داشبورد" },
      { status: 500 },
    );
  }
}
