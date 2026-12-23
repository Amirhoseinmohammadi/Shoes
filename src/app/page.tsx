import { preload } from "react-dom";
import Hero from "@/components/Hero";
import ArtmanMarquee from "@/components/Home/ArtmanMarquee";
import ArtmanGsapShowcase from "@/components/Home/ArtmanGsapShowcase";
import WholesaleStory from "@/components/Home/WholesaleStory";
import Products from "@/components/Products";
import { HomeWelcomeToast } from "@/components/Home/WelcomeToast";
import { prisma } from "@/lib/prisma";

export const revalidate = 60;

async function getInitialProducts() {
  try {
    const products = await prisma.product.findMany({
      where: { isActive: true },
      take: 50,
      include: { variants: { include: { images: true, sizes: true } } },
      orderBy: { id: "desc" },
    });
    return JSON.parse(JSON.stringify(products));
  } catch {
    return [];
  }
}

export default async function Home() {
  preload("/images/products/jordan/jordan-kerem.webp", {
    as: "image",
    fetchPriority: "high",
  });

  const initialProducts = await getInitialProducts();

  return (
    <div
      className="min-h-screen w-full bg-[#FFFFFF] text-[#110F13]"
      style={{ backgroundColor: "#FFFFFF", color: "#110F13" }}
    >
      <Hero />
      <ArtmanMarquee />
      <ArtmanGsapShowcase />
      <WholesaleStory />
      <div id="catalog">
        <Products headingAs="h2" initialProducts={initialProducts} />
      </div>
      <HomeWelcomeToast />
    </div>
  );
}
