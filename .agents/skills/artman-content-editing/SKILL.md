---
name: artman-content-editing
description: Edit and standardize Persian RTL UX copy for Artman Shoes storefront and admin using correct half-spaces, Persian digits, concise human tone, and the official project glossary.
---
Follow `docs/brand/VOICE_AND_GLOSSARY.md` and `.agents/rules/artman-content-marketing.md`.

Checklist for every visible Persian string (headings, buttons, labels, placeholders, errors, success/empty states, order statuses, descriptions, notifications, and SEO metadata):
1. Orthography & characters: replace Arabic `ي`/`ك` with Persian `ی`/`ک`. Normalize half-spaces (`\u200c`) in verbs (`می‌شود`، `نمی‌تواند`، `می‌توانید`), plurals (`سفارش‌ها`، `کارتن‌ها`، `رنگ‌ها`، `مغازه‌داران`), comparatives (`بهتر`، `سریع‌تر`، `جدیدترین`), and indefinite/prefix forms (`سفارشی`، `بی‌دردسر`، `تک‌رنگ`).
2. Numerals: render displayed prices, counts, pairs, cartons, sizes, and percentages with Persian digits (`۰۱۲۳۴۵۶۷۸۹`). Keep OTP, phone inputs, SKUs, tracking codes, Telegram handles, URLs, and API enums in ASCII/`ltr`.
3. Tone: professional, warm, concise, direct, wholesale-friendly. Remove filler, repetitive explanations, robotic phrasing, and internal technical terms (`API`, `JSON`, `id`, `webhook`, `DEFERRED`, etc. must be translated or explained clearly for operators without breaking code identifiers).
4. Glossary lock: use `کارتن`, `جفت`, `موجودی`, `ثبت سفارش`, `شرایط فروش`, `امتیاز`, `جایزه`, `نشانی تحویل`, `نام تحویل‌گیرنده`. Keep final checkout button exact: `ثبت سفارش`.
5. Business safety: preserve carton rules (each model may have multiple colors; each carton holds one color only, 10 or 12 pairs, diverse sizes >=2; never write «مدل تک‌رنگ», use «هر کارتن یک رنگ، با سایزبندی متنوع»; simultaneous multi-color orders allowed; no single-pair or multi-color cartons; stock deducted independently per color) and off-site settlement phrasing (cash/check coordination outside the site). Never invent discounts, scarcity, guarantees, or delivery promises.
6. Code safety: modify visible strings only. Never alter TypeScript types, API payloads, Prisma enums, route paths, test IDs, or pricing logic. Update `docs/brand/VOICE_AND_GLOSSARY.md` whenever a new recurring term is approved.
