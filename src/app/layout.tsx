import type { Metadata, Viewport } from "next";
import RootLayoutClient from "./layout.client";
import "@/styles/index.css";
import "@/styles/artman.css";
import FontLoader from "@/components/FontLoader.client";
import { prisma } from "@/lib/prisma";
import { resolveHomeSupportPhone } from "@/lib/home-catalog";
import {
  DEFAULT_THEME_CONFIG,
  THEME_INIT_SCRIPT,
  buildThemeCssString,
  sanitizeThemeConfig,
  type ThemeConfig,
} from "@/lib/theme-system";

export const dynamic = "force-dynamic";

const SITE_URL = (
  process.env.NEXT_PUBLIC_APP_URL || "https://shoes-tau-self.vercel.app"
).replace(/\/+$/, "");

const ORGANIZATION_DESCRIPTION =
  "خرید عمده و کارتنی کفش از آرتمن شوز؛ هر کارتن یک رنگ، با سایزبندی متنوع (۱۰ و ۱۲ جفتی) و تسویهٔ نقدی یا چکی خارج از سایت.";

// ✅ SEO Metadata
export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "آرتمن شوز | فروش عمده و کارتنی کفش",
    template: "%s | آرتمن شوز",
  },
  description: ORGANIZATION_DESCRIPTION,
  applicationName: "آرتمن شوز",
  authors: [{ name: "آرتمن شوز" }],
  creator: "آرتمن شوز",
  keywords: [
    "خرید عمده کفش",
    "فروش کارتنی کفش",
    "پخش عمده کفش",
    "آرتمن شوز",
    "کارتن ۱۰ جفتی",
    "کارتن ۱۲ جفتی",
    "سری‌دوزی کفش",
    "کارتن با سایزبندی متنوع",
    "Artman Shoes",
  ],
  alternates: {
    canonical: "/",
  },
  robots: {
    index: true,
    follow: true,
  },
  openGraph: {
    type: "website",
    locale: "fa_IR",
    url: SITE_URL,
    siteName: "آرتمن شوز",
    title: "آرتمن شوز | فروش عمده و کارتنی کفش",
    description:
      "سفارش عمده کفش از آرتمن شوز؛ هر کارتن یک رنگ، با سایزبندی متنوع (۱۰ و ۱۲ جفتی)، قیمت شفاف هر کارتن و پیگیری ارسال با کد مرسوله.",
    images: [
      {
        url: "/og-image.png",
        width: 1200,
        height: 630,
        alt: "آرتمن شوز — فروش عمده و کارتنی کفش",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "آرتمن شوز | فروش عمده و کارتنی کفش",
    description:
      "پخش عمده کفش کارتنی ۱۰ و ۱۲ جفتی؛ هر کارتن یک رنگ با سایزبندی متنوع و شرایط فروش نقدی و چکی خارج از سایت.",
    images: ["/og-image.png"],
  },
  icons: {
    icon: [
      { url: "/icon.svg", type: "image/svg+xml" },
      { url: "/favicon.svg", type: "image/svg+xml" },
    ],
    apple: "/apple-touch-icon.png",
    shortcut: "/favicon.svg",
  },
  manifest: "/site.webmanifest",
};

const ORGANIZATION_JSON_LD = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": `${SITE_URL}/#organization`,
      name: "آرتمن شوز",
      alternateName: "Artman Shoes",
      url: SITE_URL,
      logo: `${SITE_URL}/icon.svg`,
      description: ORGANIZATION_DESCRIPTION,
    },
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      url: SITE_URL,
      name: "آرتمن شوز",
      inLanguage: "fa-IR",
      publisher: {
        "@id": `${SITE_URL}/#organization`,
      },
    },
  ],
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F7F6F2" },
    { media: "(prefers-color-scheme: dark)", color: "#121114" },
  ],
};

const VAZIRMATN_FONT_CSS_URL =
  "https://fonts.googleapis.com/css2?family=Vazirmatn:wght@400;500;800;900&display=swap";
const SHABNAM_FONT_CSS_URL =
  "https://cdn.jsdelivr.net/gh/rastikerdar/shabnam-font@v5.0.1/dist/font-face.css";

async function loadInitialStoreData(): Promise<{
  themeConfig: ThemeConfig;
  supportPhone: string;
}> {
  try {
    const setting = await prisma.storeSetting.findUnique({
      where: { id: 1 },
      select: { publishedPalette: true, supportPhone: true },
    });
    const sanitized = sanitizeThemeConfig(setting?.publishedPalette);
    return {
      themeConfig: sanitized ?? DEFAULT_THEME_CONFIG,
      supportPhone: resolveHomeSupportPhone(setting?.supportPhone),
    };
  } catch (error) {
    console.warn("layout: DB unavailable for store settings", error);
    return {
      themeConfig: DEFAULT_THEME_CONFIG,
      supportPhone: resolveHomeSupportPhone(null),
    };
  }
}

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const {
    themeConfig: initialThemeConfig,
    supportPhone: initialSupportPhone,
  } = await loadInitialStoreData();
  const themeCssString = buildThemeCssString(initialThemeConfig);

  return (
    <html
      suppressHydrationWarning
      lang="fa"
      dir="rtl"
      className="scroll-smooth"
    >
      <head suppressHydrationWarning>
        <meta name="color-scheme" content="light dark" suppressHydrationWarning />
        <script
          id="artman-theme-init"
          suppressHydrationWarning
          dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }}
        />
        <style
          id="artman-theme-vars"
          suppressHydrationWarning
          dangerouslySetInnerHTML={{ __html: themeCssString }}
        />

        <link rel="dns-prefetch" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          rel="preload"
          href="https://cdn.jsdelivr.net/gh/rastikerdar/shabnam-font@v5.0.1/dist/Shabnam.woff2"
          as="font"
          type="font/woff2"
          crossOrigin="anonymous"
        />
        <link rel="dns-prefetch" href="https://cdn.jsdelivr.net" />
        <link
          rel="preconnect"
          href="https://cdn.jsdelivr.net"
          crossOrigin="anonymous"
        />

        <FontLoader />

        <noscript>
          <link href={VAZIRMATN_FONT_CSS_URL} rel="stylesheet" />
          <link href={SHABNAM_FONT_CSS_URL} rel="stylesheet" />
        </noscript>

        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(ORGANIZATION_JSON_LD).replace(/</g, "\\u003c"),
          }}
        />
      </head>
      <body className="artman-surface bg-[var(--artman-bg)] text-[var(--artman-ink)] antialiased">
        <a href="#main-content" className="sr-only focus:not-sr-only">
          رفتن به محتوای اصلی
        </a>
        <RootLayoutClient
          initialThemeConfig={initialThemeConfig}
          initialSupportPhone={initialSupportPhone}
        >
          {children}
        </RootLayoutClient>
      </body>
    </html>
  );
}
