import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { validMix } from "@/lib/cartons";
import {
  calculateEffectivePairPrice,
  canPurchaseVariantCarton,
} from "@/lib/pricing";

const SITE_URL = (
  process.env.NEXT_PUBLIC_APP_URL || "https://shoes-tau-self.vercel.app"
).replace(/\/+$/, "");

function toAbsoluteImageUrl(url: string | null | undefined): string | null {
  if (!url || !url.trim()) return null;
  const trimmed = url.trim();
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
    return trimmed;
  }
  return `${SITE_URL}${trimmed.startsWith("/") ? "" : "/"}${trimmed}`;
}

async function getProductForSeo(rawId: string) {
  const productId = Number.parseInt(rawId, 10);
  if (!Number.isInteger(productId) || productId <= 0) return null;

  try {
    return await prisma.product.findFirst({
      where: { id: productId, isActive: true },
      select: {
        id: true,
        name: true,
        brand: true,
        price: true,
        discountType: true,
        discountValue: true,
        discountStartsAt: true,
        discountEndsAt: true,
        description: true,
        image: true,
        category: true,
        subCategory: true,
        variants: {
          select: {
            color: true,
            availabilityStatus: true,
            allowPresale: true,
            presaleLeadTime: true,
            images: { select: { url: true }, take: 1 },
            sizes: { select: { stock: true, pairSizes: true } },
          },
        },
      },
    });
  } catch (error) {
    console.warn("products/[id]/layout: DB unavailable for SEO metadata", error);
    return null;
  }
}

function buildDescription(product: NonNullable<Awaited<ReturnType<typeof getProductForSeo>>>) {
  const parts: string[] = [
    `خرید عمده ${product.name}`,
    product.brand ? `برند ${product.brand}` : "",
    product.category ? `دستهٔ ${product.category}` : "",
  ].filter(Boolean);

  const colorCount = product.variants.length;
  const colorPart =
    colorCount > 0
      ? `عرضه در ${colorCount.toLocaleString("fa-IR")} رنگ؛ `
      : "";

  const base = `${parts.join(" — ")}. ${colorPart}هر کارتن یک رنگ، با سایزبندی متنوع (۱۰ و ۱۲ جفتی) و تسویهٔ نقدی یا چکی خارج از سایت.`;

  const extra = product.description?.trim();
  if (!extra) return base;
  const compactExtra = extra.replace(/\s+/g, " ").slice(0, 80);
  return `${base} ${compactExtra}`;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const product = await getProductForSeo(id);

  if (!product) {
    return {
      title: "جزئیات محصول عمده",
      description:
        "خرید عمده و کارتنی کفش از آرتمان شوز؛ هر کارتن یک رنگ، با سایزبندی متنوع (۱۰ و ۱۲ جفتی) و تسویهٔ نقدی یا چکی خارج از سایت.",
      alternates: {
        canonical: `/products/${id}`,
      },
    };
  }

  const title = product.brand
    ? `${product.name} (${product.brand}) | خرید عمده کفش`
    : `${product.name} | خرید عمده کفش`;
  const description = buildDescription(product);
  const firstVariantImage = product.variants.find((v) => v.images[0]?.url)
    ?.images[0]?.url;
  const ogImage =
    toAbsoluteImageUrl(firstVariantImage || product.image) ||
    `${SITE_URL}/og-image.png`;

  return {
    title,
    description,
    alternates: {
      canonical: `/products/${product.id}`,
    },
    openGraph: {
      type: "website",
      locale: "fa_IR",
      url: `${SITE_URL}/products/${product.id}`,
      siteName: "آرتمان شوز",
      title,
      description,
      images: [
        {
          url: ogImage,
          alt: product.name,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [ogImage],
    },
  };
}

export default async function ProductDetailLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const product = await getProductForSeo(id);

  let productJsonLd: Record<string, unknown> | null = null;

  if (product) {
    const pricing = calculateEffectivePairPrice({
      price: Number(product.price) || 0,
      discountType: product.discountType,
      discountValue: product.discountValue,
      discountStartsAt: product.discountStartsAt,
      discountEndsAt: product.discountEndsAt,
    });

    const images = Array.from(
      new Set(
        [
          product.image,
          ...product.variants.flatMap((v) => v.images.map((img) => img.url)),
        ]
          .map((u) => toAbsoluteImageUrl(u))
          .filter((u): u is string => Boolean(u)),
      ),
    );

    let hasReadyStock = false;
    let hasPresale = false;
    const capacities = new Set<number>();

    for (const variant of product.variants) {
      for (const s of variant.sizes) {
        if (!validMix(s.pairSizes)) continue;
        capacities.add(s.pairSizes.length);
        const check = canPurchaseVariantCarton(variant, s.stock, 1);
        if (check.allowed) {
          if (check.isPresale) hasPresale = true;
          else hasReadyStock = true;
        }
      }
    }

    const availability = hasReadyStock
      ? "https://schema.org/InStock"
      : hasPresale
        ? "https://schema.org/PreOrder"
        : "https://schema.org/OutOfStock";

    const cartonPricesToman = Array.from(capacities)
      .map((cap) => pricing.effectivePairPrice * cap)
      .filter((p) => p > 0);

    const minCartonToman =
      cartonPricesToman.length > 0 ? Math.min(...cartonPricesToman) : 0;
    const maxCartonToman =
      cartonPricesToman.length > 0 ? Math.max(...cartonPricesToman) : 0;

    // Schema.org requires ISO 4217 currency code; store prices are in Toman (1 Toman = 10 IRR).
    const offers =
      minCartonToman > 0
        ? minCartonToman === maxCartonToman
          ? {
              "@type": "Offer",
              url: `${SITE_URL}/products/${product.id}`,
              priceCurrency: "IRR",
              price: String(Math.round(minCartonToman * 10)),
              availability,
              itemCondition: "https://schema.org/NewCondition",
            }
          : {
              "@type": "AggregateOffer",
              url: `${SITE_URL}/products/${product.id}`,
              priceCurrency: "IRR",
              lowPrice: String(Math.round(minCartonToman * 10)),
              highPrice: String(Math.round(maxCartonToman * 10)),
              availability,
            }
        : undefined;

    productJsonLd = {
      "@context": "https://schema.org",
      "@type": "Product",
      name: product.name,
      description: buildDescription(product),
      ...(images.length > 0 ? { image: images } : {}),
      ...(product.brand
        ? {
            brand: {
              "@type": "Brand",
              name: product.brand,
            },
          }
        : {}),
      ...(product.category ? { category: product.category } : {}),
      ...(offers ? { offers } : {}),
    };
  }

  return (
    <>
      {productJsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(productJsonLd).replace(/</g, "\\u003c"),
          }}
        />
      )}
      {children}
    </>
  );
}
