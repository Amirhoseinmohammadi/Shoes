/**
 * Mapping from original product studio photos (off-white background)
 * to pre-processed transparent WebP cutouts in public/images/products-transparent/.
 *
 * Original files in public/images/products/ are never modified or deleted;
 * consumers should fall back to the original URL on image load error.
 */
export const TRANSPARENT_PRODUCT_IMAGE_MAP: Record<string, string> = {
  "/images/products/3ghalb/3ghalb-banafsh.webp":
    "/images/products-transparent/3ghalb/3ghalb-banafsh.webp",
  "/images/products/3ghalb/3ghalb-keremi.webp":
    "/images/products-transparent/3ghalb/3ghalb-keremi.webp",
  "/images/products/3ghalb/3ghalb-pink.webp":
    "/images/products-transparent/3ghalb/3ghalb-pink.webp",

  "/images/products/bobDog/bobDog-black.webp":
    "/images/products-transparent/bobDog/bobDog-black.webp",
  "/images/products/bobDog/bobDog-blue.webp":
    "/images/products-transparent/bobDog/bobDog-blue.webp",
  "/images/products/bobDog/bobDog-pink.webp":
    "/images/products-transparent/bobDog/bobDog-pink.webp",
  "/images/products/bobDog/bobDog-tosi.webp":
    "/images/products-transparent/bobDog/bobDog-tosi.webp",

  "/images/products/doKhat/doKhat-meshki-sefid.webp":
    "/images/products-transparent/doKhat/doKhat-meshki-sefid.webp",
  "/images/products/doKhat/doKhat-meski-kerem.webp":
    "/images/products-transparent/doKhat/doKhat-meski-kerem.webp",
  "/images/products/doKhat/doKhat-sefid-kerem.webp":
    "/images/products-transparent/doKhat/doKhat-sefid-kerem.webp",
  "/images/products/doKhat/doKhat-sefid-meshki.webp":
    "/images/products-transparent/doKhat/doKhat-sefid-meshki.webp",

  "/images/products/jordan/jordan-kerem.webp":
    "/images/products-transparent/jordan/jordan-kerem.webp",
  "/images/products/jordan/jordan-sefid-meshki.webp":
    "/images/products-transparent/jordan/jordan-sefid-meshki.webp",
  "/images/products/jordan/jordan-tosi.webp":
    "/images/products-transparent/jordan/jordan-tosi.webp",

  "/images/products/koromy/koromy-pink.webp":
    "/images/products-transparent/koromy/koromy-pink.webp",

  "/images/products/lacoste/lacoste-kerem.webp":
    "/images/products-transparent/lacoste/lacoste-kerem.webp",
  "/images/products/lacoste/lacoste-meshki.webp":
    "/images/products-transparent/lacoste/lacoste-meshki.webp",
  "/images/products/lacoste/lacoste-sefid-abi.webp":
    "/images/products-transparent/lacoste/lacoste-sefid-abi.webp",
  "/images/products/lacoste/lacoste-sefid-meshki.webp":
    "/images/products-transparent/lacoste/lacoste-sefid-meshki.webp",
};

/**
 * Returns the transparent WebP cutout path for a known product photo URL
 * (ignoring any query string during lookup), or the original URL unchanged
 * so any future uploaded image falls back automatically.
 */
export function resolveTransparentProductImage(
  url: string | null | undefined,
): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed) return null;
  const queryIndex = trimmed.indexOf("?");
  const hashIndex = trimmed.indexOf("#");
  let endIndex = trimmed.length;
  if (queryIndex !== -1 && queryIndex < endIndex) endIndex = queryIndex;
  if (hashIndex !== -1 && hashIndex < endIndex) endIndex = hashIndex;
  const cleanPath = trimmed.slice(0, endIndex);
  const mapped = TRANSPARENT_PRODUCT_IMAGE_MAP[cleanPath];
  return mapped ?? trimmed;
}
