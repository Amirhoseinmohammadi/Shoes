import type { Metadata, Viewport } from "next";
import RootLayoutClient from "./layout.client";
import "@/styles/index.css";
import "@/styles/artman.css";
import FontLoader from "@/components/FontLoader.client";

const SITE_URL = (
  process.env.NEXT_PUBLIC_APP_URL || "https://shoes-tau-self.vercel.app"
).replace(/\/+$/, "");

const ORGANIZATION_DESCRIPTION =
  "خرید عمده و کارتنی کفش از آرتمان شوز؛ هر کارتن یک رنگ، با سایزبندی متنوع (۱۰ و ۱۲ جفتی) و تسویهٔ نقدی یا چکی خارج از سایت.";

// ✅ SEO Metadata
export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "آرتمان شوز | فروش عمده و کارتنی کفش",
    template: "%s | آرتمان شوز",
  },
  description: ORGANIZATION_DESCRIPTION,
  applicationName: "آرتمان شوز",
  authors: [{ name: "آرتمان شوز" }],
  creator: "آرتمان شوز",
  keywords: [
    "خرید عمده کفش",
    "فروش کارتنی کفش",
    "پخش عمده کفش",
    "آرتمان شوز",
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
    siteName: "آرتمان شوز",
    title: "آرتمان شوز | فروش عمده و کارتنی کفش",
    description:
      "سفارش عمده کفش از آرتمان شوز؛ هر کارتن یک رنگ، با سایزبندی متنوع (۱۰ و ۱۲ جفتی)، قیمت شفاف هر کارتن و پیگیری ارسال با کد مرسوله.",
    images: [
      {
        url: "/og-image.png",
        width: 1200,
        height: 630,
        alt: "آرتمان شوز — فروش عمده و کارتنی کفش",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "آرتمان شوز | فروش عمده و کارتنی کفش",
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
      name: "آرتمان شوز",
      alternateName: "Artman Shoes",
      url: SITE_URL,
      logo: `${SITE_URL}/icon.svg`,
      description: ORGANIZATION_DESCRIPTION,
    },
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      url: SITE_URL,
      name: "آرتمان شوز",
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
    { media: "(prefers-color-scheme: light)", color: "#FFFFFF" },
    { media: "(prefers-color-scheme: dark)", color: "#FFFFFF" },
  ],
};

export async function generateStaticParams() {
  return [{ locale: "fa" }];
}

const SHABNAM_FONT_CSS_URL =
  "https://cdn.jsdelivr.net/gh/rastikerdar/shabnam-font@v5.0.1/dist/font-face.css";

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      suppressHydrationWarning
      lang="fa"
      dir="rtl"
      className="scroll-smooth"
    >
      <head>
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
          <link href={SHABNAM_FONT_CSS_URL} rel="stylesheet" />
        </noscript>

        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(ORGANIZATION_JSON_LD).replace(/</g, "\\u003c"),
          }}
        />
      </head>
      <body className="font-shabnam artman-surface bg-[var(--artman-ivory)] text-[var(--artman-ink)] antialiased">
        <a href="#main-content" className="sr-only focus:not-sr-only">
          رفتن به محتوای اصلی
        </a>
        <RootLayoutClient>{children}</RootLayoutClient>
      </body>
    </html>
  );
}
