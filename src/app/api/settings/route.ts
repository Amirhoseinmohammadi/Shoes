import { prisma } from "@/lib/prisma";
import { successResponse, errorResponse } from "@/lib/apiResponse";
import {
  DEFAULT_THEME_CONFIG,
  sanitizeThemeConfig,
  themeConfigToLegacyPalette,
} from "@/lib/theme-system";
import { normalizeCheckoutTerms } from "@/lib/settlement-terms";

export const dynamic = "force-dynamic";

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

    const themeConfig =
      sanitizeThemeConfig(setting?.publishedPalette) ?? DEFAULT_THEME_CONFIG;
    const publishedPalette = themeConfigToLegacyPalette(themeConfig);
    const checkoutTerms = normalizeCheckoutTerms(setting);

    const res = successResponse({
      settings: {
        storeName: setting?.storeName ?? "Artman Shoes",
        supportPhone: setting?.supportPhone ?? "09127425130",
        shippingFee: setting?.shippingFee ?? 0,
        publishedPalette,
        themeConfig,
        checkoutTerms,
        pointsPerDeliveredOrder: setting?.pointsPerDeliveredOrder ?? 100,
      },
    });
    res.headers.set("Cache-Control", "no-store, max-age=0");
    return res;
  } catch (error) {
    console.error("GET /api/settings error:", error);
    return errorResponse("خطا در دریافت تنظیمات فروشگاه", 500);
  }
}
