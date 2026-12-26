// 📁 src/components/FontLoader.client.tsx
"use client";

import { useEffect } from "react";

const VAZIRMATN_FONT_CSS_URL =
  "https://fonts.googleapis.com/css2?family=Vazirmatn:wght@400;500;800;900&display=swap";
const SHABNAM_FONT_CSS_URL =
  "https://cdn.jsdelivr.net/gh/rastikerdar/shabnam-font@v5.0.1/dist/font-face.css";

function ensurePreconnect(href: string, crossOrigin?: string) {
  const selector = `link[rel="preconnect"][href="${href}"]`;
  if (document.head.querySelector(selector)) return;
  const link = document.createElement("link");
  link.rel = "preconnect";
  link.href = href;
  if (crossOrigin) {
    link.crossOrigin = crossOrigin;
  }
  document.head.appendChild(link);
}

/**
 * Loads Vazirmatn (400, 500, 800, 900 with display=swap) as the unified
 * storefront font, keeping Shabnam loaded as the resilient fallback.
 */
export default function FontLoader() {
  useEffect(() => {
    if (typeof document === "undefined") return;

    ensurePreconnect("https://fonts.googleapis.com");
    ensurePreconnect("https://fonts.gstatic.com", "anonymous");

    if (!document.getElementById("artman-vazirmatn-font")) {
      const vazirLink = document.createElement("link");
      vazirLink.id = "artman-vazirmatn-font";
      vazirLink.rel = "stylesheet";
      vazirLink.href = VAZIRMATN_FONT_CSS_URL;
      vazirLink.crossOrigin = "anonymous";
      document.head.appendChild(vazirLink);
    }

    const shabnamSelector = `link[rel="stylesheet"][href="${SHABNAM_FONT_CSS_URL}"]`;
    if (
      !document.getElementById("artman-shabnam-font") &&
      !document.head.querySelector(shabnamSelector)
    ) {
      const shabnamLink = document.createElement("link");
      shabnamLink.id = "artman-shabnam-font";
      shabnamLink.rel = "stylesheet";
      shabnamLink.href = SHABNAM_FONT_CSS_URL;
      shabnamLink.crossOrigin = "anonymous";
      document.head.appendChild(shabnamLink);
    }
  }, []);

  return null;
}
