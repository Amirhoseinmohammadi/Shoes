---
trigger: always_on
description: Content, B2B marketing, approval gates, and handoff workflow rules for Artman Shoes.
---

For any feature, redesign, or copy/conversion change in Artman Shoes:

Workflow chain (when copy or conversion changes are in scope):
1. `artman-marketing`: prepares conversion strategy, merchandising logic, SEO intent, KPIs, and copy drafts.
2. `artman-content-editor`: reviews, edits, and approves final Persian copy against `docs/brand/VOICE_AND_GLOSSARY.md`.
3. UI owner (`artman-design-lead`, `artman-shop-designer`, `artman-admin-designer`): implements approved text inside components/layouts.
4. `shoes-acceptance`: verifies rendering, Persian RTL layout, zero overflow at 360px and 1440px, and functional behavior.

File ownership (avoid conflicts):
- `artman-content-editor`: `docs/brand/VOICE_AND_GLOSSARY.md`, `.agents/skills/artman-content-editing/SKILL.md`, and visible copy strings in assigned files (no layout/logic edits).
- `artman-marketing`: `.agents/skills/artman-b2b-marketing/SKILL.md`, campaign/SEO/KPI briefs in `docs/marketing/` (no price/discount/logic edits).
- Shared UI shell/styles/tokens remain with `artman-design-lead`; storefront/admin pages keep their assigned UI owners.

Hard constraints (business rules locked for all agents):
- Each shoe model may have multiple colors; each carton holds ONE color only with diverse sizes (>=2 distinct sizes) and capacity of 10 or 12 pairs. Never write «مدل تک‌رنگ»; use «هر کارتن یک رنگ، با سایزبندی متنوع».
- Images, stock, pricing, and carton composition are managed per color and packaging; stock is calculated and deducted independently per color.
- Ordering multiple colors of the same model simultaneously is allowed. Single-pair retail sales and multi-color cartons are forbidden.
- Off-site Cash/Check settlement must never be contradicted by copy. Final checkout CTA remains «ثبت سفارش».
- Independent mobile/email login, admin-selected Telegram notification destination, and post-delivery loyalty points must be preserved.
- Zero fake claims, fake reviews, fabricated discounts, or artificial scarcity.
- Owner approval is mandatory before changing prices, creating/changing discounts, launching campaigns, or sending real customer/operator messages (including Telegram).
