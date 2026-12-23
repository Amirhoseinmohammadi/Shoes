---
name: artman-interface
description: Design and review Persian RTL wholesale footwear screens for Artman Shoes using the official business-card visual identity, responsive storefronts, carton selection, Telegram operator settings, and points loyalty.
---
Align visual identity with the official Artman Shoes Designer business card: crisp white surface (`#FFFFFF`, soft `#F6F6F5`, border `#E4E3DE`), charcoal/black ink (`#110F13`, muted `#4B494E`), golden yellow accent (`#C9AF0F` / `#B7A11A`, hover `#A68E0C`, soft tint `#FBF7DF`, text-safe dark gold `#725E00`), and restrained diagonal geometric cuts (`clip-path`/SVG accents) that never cause horizontal overflow. Use dark charcoal (`#110F13`) text on golden-yellow primary actions and crisp white on charcoal surfaces. Prefer the vector `ArtmanLogo` (full, mono, mark) matching the card's compass-A + line-art sneaker.

Use 4/8/16/24/32px spacing, 14–20px card radii, 44px touch targets, Persian typeface and Persian digits for prices/quantities. Keep OTP, tracking, Telegram handles, and contact inputs directionally correct (`ltr` inside RTL).

Storefront & Checkout: keep the approved mobile layout. One card per model with interactive color selector updating image, stock, price, and packaging together. On detail, show a large photo above color selector and compact two-row size/quantity matrix, carton capacity («هر کارتن یک رنگ، با سایزبندی متنوع», 10 or 12 pairs), carton price and secondary pair price. Ensure sticky cart never overlaps the color selector and primary CTA is visible in the first mobile viewport. Before checkout, show separate rows per color and carton mix, carton & pair counts, final price, discount, and admin-configured Cash/Check terms. No payment gateway, no credit deduction, and no bank/check detail form inside checkout; settlement happens outside the site. Final CTA must read «ثبت سفارش».

Profile & Loyalty: display points balance, points history, progress/distance to next reward threshold, and usable personal reward coupons (including preserved legacy coupons).

Admin: reuse the exact white/charcoal/gold palette and components. Prioritize orders awaiting dispatch, «اعلان سفارش‌ها ← تلگرام» (one-time pairing for private/group, admin approval, single active destination, test send, `DEFERRED/SENT/FAILED/UNKNOWN` delivery logs, explicit reassign), Cash/Check terms settings, and points-based loyalty rules. On narrow viewports (360px), keep zero horizontal overflow and clear next actions.
