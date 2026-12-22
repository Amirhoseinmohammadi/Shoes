import { prisma } from "@/lib/prisma";
import { successResponse, errorResponse } from "@/lib/apiResponse";
import { DEFAULT_PALETTE, sanitizePalette } from "@/lib/pricing";

export async function GET() {
  try {
    const setting = await prisma.storeSetting.findUnique({
      where: { id: 1 },
      select: {
        storeName: true,
        supportPhone: true,
        shippingFee: true,
        publishedPalette: true,
      },
    });

    const publishedPalette =
      sanitizePalette(setting?.publishedPalette) ?? DEFAULT_PALETTE;

    return successResponse({
      settings: {
        storeName: setting?.storeName ?? "Artmanshoes",
        supportPhone: setting?.supportPhone ?? "09120000000",
        shippingFee: setting?.shippingFee ?? 0,
        publishedPalette,
      },
    });
  } catch (error) {
    console.error("GET /api/settings error:", error);
    return errorResponse("خطا در دریافت تنظیمات فروشگاه", 500);
  }
}
