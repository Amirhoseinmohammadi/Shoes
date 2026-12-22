import { NextResponse } from "next/server";
import { errorResponse, successResponse } from "@/lib/apiResponse";
import { getFreshSession } from "@/lib/auth-server";

export async function GET() {
  try {
    const session = await getFreshSession();

    if (!session) {
      return errorResponse("No active session", 401);
    }

    return successResponse({ user: session.user });
  } catch (error) {
    console.error("❌ GET /api/auth/session error:", error instanceof Error ? error.message : "unknown");
    return errorResponse("Failed to read session", 500);
  }
}

export async function POST() {
  return NextResponse.json(
    {
      success: false,
      error: "Method not allowed",
    },
    { status: 405 },
  );
}

export const dynamic = "force-dynamic";
