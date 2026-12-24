// 📁 src/components/FontLoader.client.tsx
"use client";

import { useEffect } from "react";

const SHABNAM_FONT_CSS_URL =
  "https://cdn.jsdelivr.net/gh/rastikerdar/shabnam-font@v5.0.1/dist/font-face.css";

export default function FontLoader() {
  useEffect(() => {
    if (typeof document === "undefined") return;
    const selector = `link[rel="stylesheet"][href="${SHABNAM_FONT_CSS_URL}"]`;
    if (document.head.querySelector(selector)) return;

    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = SHABNAM_FONT_CSS_URL;
    link.crossOrigin = "anonymous";
    document.head.appendChild(link);
  }, []);

  return null;
}
