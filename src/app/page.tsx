import { preload } from "react-dom";
import HomeHero from "@/components/Home/HomeHero";
import HomeMarquee from "@/components/Home/HomeMarquee";
import HomeCatalogSection from "@/components/Home/HomeCatalogSection";
import HomePurchaseSteps from "@/components/Home/HomePurchaseSteps";
import HomeDesignServices from "@/components/Home/HomeDesignServices";
import { HomeWelcomeToast } from "@/components/Home/WelcomeToast";
import {
  formatTelHref,
  pickHomeHeroProduct,
  resolveHomeHeroImage,
  resolveHomeSupportPhone,
  type HomeProduct,
} from "@/lib/home-catalog";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

async function getInitialProducts(): Promise<HomeProduct[]> {
  try {
    const products = await prisma.product.findMany({
      where: { isActive: true },
      take: 50,
      include: { variants: { include: { images: true, sizes: true } } },
      orderBy: { id: "desc" },
    });
    return JSON.parse(JSON.stringify(products)) as HomeProduct[];
  } catch {
    return [];
  }
}

async function getHomeStoreSettings() {
  try {
    const setting = await prisma.storeSetting.findUnique({
      where: { id: 1 },
      select: {
        supportPhone: true,
        cashTermsEnabled: true,
        checkTermsEnabled: true,
      },
    });
    const phone = resolveHomeSupportPhone(setting?.supportPhone);
    return {
      telHref: formatTelHref(phone),
      showCashAndCheckTerms: Boolean(
        setting?.cashTermsEnabled && setting?.checkTermsEnabled,
      ),
    };
  } catch {
    const phone = resolveHomeSupportPhone(null);
    return {
      telHref: formatTelHref(phone),
      showCashAndCheckTerms: false,
    };
  }
}

export default async function Home() {
  const [initialProducts, storeSettings] = await Promise.all([
    getInitialProducts(),
    getHomeStoreSettings(),
  ]);

  const featuredHero = pickHomeHeroProduct(initialProducts);
  const { imageUrl: heroImageUrl } = resolveHomeHeroImage(featuredHero);
  if (heroImageUrl) {
    preload(heroImageUrl, {
      as: "image",
      fetchPriority: "high",
    });
  }

  return (
    <>
      <div className="w-full flex-1">
        <HomeHero featured={featuredHero} telHref={storeSettings.telHref} />
        <HomeMarquee
          showCashAndCheckTerms={storeSettings.showCashAndCheckTerms}
        />
        <HomeCatalogSection initialProducts={initialProducts} />
        <HomePurchaseSteps />
        <HomeDesignServices telHref={storeSettings.telHref} />
      </div>
      <HomeWelcomeToast />
    </>
  );
}
