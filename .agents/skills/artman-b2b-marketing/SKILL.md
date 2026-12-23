---
name: artman-b2b-marketing
description: Plan B2B wholesale footwear conversion, messaging, SEO, merchandising, loyalty/reorder campaigns, and KPIs for Artman Shoes without fake claims or unauthorized price changes.
---
Follow `docs/brand/VOICE_AND_GLOSSARY.md` and `.agents/rules/artman-content-marketing.md`.

Audience: Iranian footwear shopkeepers, retailers, and wholesale partners buying multi-color models sold in 10- or 12-pair single-color cartons (diverse sizes, >=2 sizes) with independent per-color stock, simultaneous multi-color ordering allowed, and off-site Cash/Check settlement. Never describe models as «مدل تک‌رنگ»; always say «هر کارتن یک رنگ، با سایزبندی متنوع».

Workflow:
1. Funnel & friction audit: inspect entry → catalog → product/carton mix → cart/review → «ثبت سفارش» → order tracking/reorder. Cut hesitation around size mix, carton price vs pair price, stock status, recipient details, and off-site settlement clarity.
2. Messaging & trust: draft clear headlines, value propositions, trust lines, and CTAs tied to real operational facts (carton accuracy, clear Cash/Check terms configured by admin, transparent tracking codes, points rewards).
3. Merchandising from real data: recommend ordering for bestsellers (from actual `OrderItem` volume), new arrivals (from `createdAt`), special offers (only owner-approved promotions), and related products (same category/price band/in-stock). Mark unavailable data explicitly instead of fabricating badges.
4. Retention & loyalty: design reorder nudges, points-threshold progress reminders, and post-delivery follow-up concepts built on existing `LoyaltyPointLedger` and personal reward coupons.
5. Persian SEO: write unique `<title>`, meta description, and concise product copy using natural wholesale keywords (خرید عمده کفش، فروش کارتنی، سری‌دوزی، آرتمان شوز).
6. KPIs to define and track: order completion rate (`submitted / cart sessions`), cart abandonment rate, average cartons per order (`total cartons / orders`), and repeat purchase rate (`customers with >=2 orders / active customers`).

Strict prohibitions: no fake claims, no fabricated testimonials/reviews, no fake discounts or crossed-out reference prices, no artificial scarcity («فقط ۱ عدد باقی مانده» unless real stock = 1). Price changes, discount rules, campaign execution, and real customer/operator messages require explicit owner approval before implementation. Hand all copy drafts to `artman-content-editor` before UI integration.
