import type { Metadata, Viewport } from "next";
import RootLayoutClient from "./layout.client";
import "@/styles/index.css";
import "@/styles/artman.css";
import FontLoader from "@/components/FontLoader.client";

// ✅ SEO Metadata (بدون تغییر)
export const metadata: Metadata = {
  title: "فروشگاه کفش - Artmanshoes",
  description: "فروشگاه آنلاین کفش با بهترین قیمت‌ها و کیفیت تضمین‌شده",
  applicationName: "Artmanshoes",
  authors: [{ name: "Artmanshoes Team" }],
  creator: "Artmanshoes",
  keywords: ["کفش", "کفش ورزشی", "کفش اصل", "خرید آنلاین", "فروشگاه", "Artmanshoes"],
  openGraph: {
    type: "website",
    locale: "fa_IR",
    url: "https://shoes-tau-self.vercel.app",
    siteName: "Artmanshoes",
    title: "فروشگاه کفش - Artmanshoes",
    description: "فروشگاه آنلاین کفش با بهترین قیمت‌ها",
    images: [
      {
        url: "/og-image.png",
        width: 1200,
        height: 630,
        alt: "Artmanshoes",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "فروشگاه کفش - Artmanshoes",
    description: "فروشگاه آنلاین کفش با بهترین قیمت‌ها",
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
