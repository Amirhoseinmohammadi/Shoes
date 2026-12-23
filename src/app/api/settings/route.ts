import { prisma } from "@/lib/prisma";
import { successResponse, errorResponse } from "@/lib/apiResponse";
import { DEFAULT_PALETTE, sanitizePalette } from "@/lib/pricing";
import { normalizeCheckoutTerms } from "@/lib/settlement-terms";

export async function GET() {
  try {
    const setting = await prisma.storeSetting.findUnique({
      where: { id: 1 },
      select: {
        storeName: true,
        supportPhone: true,
        shippingFee: true,
        publishedPalette: true,
        cashTermsEnabled: true,
        cashTermsLabel: true,
        cashTermsDescription: true,
        checkTermsEnabled: true,
        checkTermsLabel: true,
        checkTermsDescription: true,
        pointsPerDeliveredOrder: true,
      },
    });

    const publishedPalette =
      sanitizePalette(setting?.publishedPalette) ?? DEFAULT_PALETTE;
    const checkoutTerms = normalizeCheckoutTerms(setting);

    return successResponse({
      settings: {
        storeName: setting?.storeName ?? "Artman Shoes",
        supportPhone: setting?.supportPhone ?? "09127425130",
        shippingFee: setting?.shippingFee ?? 0,
        publishedPalette,
        checkoutTerms,
        pointsPerDeliveredOrder: setting?.pointsPerDeliveredOrder ?? 100,
      },
    });
  } catch (error) {
    console.error("GET /api/settings error:", error);
    return errorResponse("خطا در دریافت تنظیمات فروشگاه", 500);
  }
}
