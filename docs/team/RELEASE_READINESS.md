# گزارش آمادگی انتشار (RELEASE READINESS) — Artman Shoes

- **تاریخ:** ۱۴۰۵/۱۰/۰۳ (`2026-12-24`)
- **وضعیت گیت / انتشار:** هیچ `commit`، `push`، `deploy` یا تغییری روی Production / Neon واقعی / Vercel انجام **نشده** است. تمام تست‌ها روی PostgreSQL موقت (`embedded-postgres`) و تلگرام شبیه‌سازی‌شده (`mock`) اجرا شدند.
- **حفظ تغییرات قبلی:** تمامی اصلاحات قبلی Codex (`middleware.ts`، `credit.ts`، `orders/route.ts`، `admin/products`، `admin/users` و `phase1_regression.test.mjs`) حفظ و تقویت شدند.

---

## ۱. جدول نتایج تست‌ها (PASS / FAIL / BLOCKED)

| آزمون / سناریو | وضعیت | شواهد |
|---|---|---|
| TypeScript (`npx tsc --noEmit`) | **PASS** | کد خروج `0`، بدون خطا. |
| ESLint (`npm run lint`) | **PASS** | ۰ خطا؛ ۹ هشدار `@next/next/no-img-element` روی `<img>` پویا/base64. |
| تست واحد کارتن (`npm run test:cartons`) | **PASS** | `tests 2, pass 2, fail 0` (کارتن ۱۰ و ۱۲ جفتی تک‌رنگ با ≥۲ سایز، رد تک‌جفت/تک‌سایز). |
| تست رگرسیون فاز ۱ (`node --test tests/phase1_regression.test.mjs`) | **PASS** | `tests 5, pass 5, fail 0` (RBAC همهٔ مسیرهای ادمین، لغو پیش‌سفارش، `minOrders=null`، محصولات مدیر). |
| Production Build (`npm run build`) | **PASS** | کد خروج `0`؛ ۵۲ صفحه، Middleware `40.7 kB`، `/sitemap.xml` داینامیک (`ƒ`)، `/robots.txt`، `/about`، `/contact`، `/terms`، `/shipping`، `/faq` و `/products/[id]` داینامیک (`ƒ`). |
| تست جامع دائمی E2E (`tests/artman_v2_e2e.test.mjs`) روی `embedded-postgres` | **PASS** | `tests 1, pass 1, fail 0` (`6843ms`)؛ پوشش ۲۰ سناریو: اسنپ‌شات شرایط نقدی/چکی، رد `CREDIT`، Pairing خصوصی/گروهی، تک‌مقصد فعال، عدم نشت نشانی به تلگرام، خطای `FAILED`/`UNKNOWN` و بازارسال، عدم نشت `destinationChatIdSnapshot` در `reassign`، RBAC روی `/api/admin/products/[id]` (`401`/`403`/`200`)، انتقال `CONFIRMED → SHIPPED → DELIVERED` با باربری و کد مرسوله، تحویل هم‌زمان و اعطای دقیقاً ۱ بار امتیاز/کوپن (`POINTS_AUTO`)، مصرف و رد مصرف مجدد کوپن، نرمال‌سازی شمارهٔ فارسی (`۰۹۱۲۰۰۰۰۰۰۲`)، **`Idempotency-Key` (`200` سپس `409`)**، لغو عادی/پیش‌سفارش + منع بازگشت از `CANCELLED`، **هم‌زمانی خرید آخرین کارتن (`200`/`409`، موجودی `0`)**، **سفارش چندرنگ هم‌زمان با کسر مستقل موجودی**، و **Rate Limit بازیابی حساب (`429`)**. |
| Hydration `#418` و خطای Runtime مرورگر (Chromium Headless) | **PASS** | `hydration418: false`، `pageErrors: []`، `failedRequests: []`، `brokenImages: []` در تمام ۱۲ مسیر عمومی. |
| Responsive در `360`، `390`، `768` و `1440` | **PASS** | `responsive: []` (صفر سرریز افقی در ۱۲ مسیر عمومی × ۴ عرض + ۶ مسیر پنل مدیریت در `360` و `1440`). |
| صفحهٔ سفارشی ۴۰۴ و SEO فنی زنده | **PASS** | `/does-not-exist-404` ← HTTP `404` با صفحهٔ برندشدهٔ فارسی («این صفحه پیدا نشد»)؛ `sitemapIncludesProduct: true`، `sitemapIncludesStatic: true`، `robotsDisallowsAdmin: true`، `robotsHasSitemap: true`؛ متادیتا/OG/JSON-LD روی صفحات تأیید شد. |
| چرخهٔ مرورگری مشتری و مدیریت (`verify_flows.mjs`) | **PASS** | `customerSignup: PASS`، `multiColorCashOrder: PASS`، `telegramMockNoAddress: PASS`، `adminLogin: PASS`، `adminProductCrud: PASS` (ایجاد + لیست با تصویر و موجودی `5` + ویرایش + حذف)، `orderShipAndDeliver: PASS`. |
| **ارسال واقعی تلگرام و ثبت Webhook** | **BLOCKED** | طبق قواعد، هیچ درخواست واقعی به API تلگرام یا تغییر در Vercel انجام نشد (تنها با Mock تست شد). |
| **تنظیمات و بررسی زندهٔ Vercel / Neon واقعی** | **BLOCKED** | طبق محدودیت مأموریت، به محیط عملیاتی Neon و Vercel دست زده نشد. (رمز Neon طبق اعلام مالک/Codex قبلاً تعویض شده است.) |
| **آپلود تولیدی با Object Storage (Vercel Blob)** | **BLOCKED** | اتصال Vercel Blob نیازمند اعتبارنامه/تصمیم مالک است؛ فعلاً سقف ایمن `2MB` و بررسی magic-byte روی fallback فعلی فعال شده است. |
| **تکمیل اطلاعات تجاری نهایی (تماس/نشانی/باربری)** | **BLOCKED** | اطلاعات نامشخص جعل نشده و نیازمند تأیید مالک است. |

---

## ۲. اصلاحات انجام‌شده (بر اساس ۴ ایجنت مستقل)

### Agent 1 — Frontend & Performance
- **رفع ریشه‌ای Hydration `#418`:** ثابت‌کردن سال فوتر به `۱۴۰۵` در `Footer/index.tsx`، تزریق فونت در `useEffect` در `FontLoader.client.tsx` (به‌جای `<link media="print" onLoad>` در React 19)، تبدیل فرمت ارقام به تابع قطعی فارسی در `Hero/index.tsx`، `Header/index.tsx` و `ArtmanTopBar.tsx`، حذف `ThemeProvider` بلااستفاده در `layout.client.tsx`.
- **۴۰۴، خطا و لینک‌ها:** حذف `src/app/_not-found.tsx` و ساخت `src/app/not-found.tsx` برندشده با پالت سفید/زغالی/طلایی، بازطراحی `src/app/error.tsx`، حذف ایمیل شخصی `amirmi951@gmail.com` از فوتر و افزودن لینک‌های `/about`، `/contact`، `/terms`، `/shipping` و `/faq`.
- **فیلتر `?brand=` و UX:** فعال‌سازی لینک‌های برند در `HeroSlider.tsx` و پشتیبانی `useSearchParams` (داخل `<Suspense>`) در `Products/index.tsx`؛ حذف برچسب‌های هاردکدشدهٔ «پرفروش عمده»/«محبوب فروشگاه‌ها»؛ حذف گیت `useAuth().loading` از کاتالوگ عمومی `/products`؛ افزایش محدودهٔ لمسی دکمه‌های رنگ در `SingleShoe.tsx`.

### Agent 2 — Admin & Products
- **داشبورد و پوسته:** اصلاح باگ کشوی سفارش (`customerAddress`/`note` → `address`/`notes`) در `src/app/admin/page.tsx`؛ تغییر `ARTMan Studio` به `آرتمان شوز` در `AdminShell.tsx`.
- **تنظیمات و آپلود:** اصلاح ذخیره‌نشدن مقدار خالی `telegramBot` در `src/app/api/admin/settings/route.ts`؛ محدودکردن آپلود تصویر به `2MB` خام (سازگار با سقف `4.5MB` در Vercel)، بررسی سخت‌گیرانهٔ MIME (مسدودسازی SVG) و magic-byte در `src/app/api/admin/upload/route.ts`.
- **محصولات، سفارش‌ها و مشتریان:** اعتبارسنجی آدرس تصویر و `availabilityStatus`، همگام‌سازی `product.image` در `PUT`، نگاشت خطاهای `P2002`→`400` و `P2003`→`409` با پیام فارسی، اصلاح جابه‌جایی UTC در `toLocalInput`، مخفی‌کردن دکمهٔ تأیید نقدی روی سفارش‌های `CANCELLED`، نمایش `loyaltyPoints` و آخرین رکورد `loyaltyPointLedger` در `/admin/users`، پاک‌سازی اصطلاحات خام فنی (`OTP`/`TG:`/`.env`/`اسنپ‌شات`) در صفحات تنظیمات و مشتریان.

### Agent 3 — Security & Telegram
- **امنیت ورود، Rate Limit و سفارش:** تأیید `bcrypt(12)`، dummy-hash، `httpOnly/secure/sameSite: "lax"` و حفظ `middleware.ts` (`403` برای غیرمدیر)؛ افزودن `src/lib/rate-limit.ts` دیتابیسی (`password_attempts`)؛ Rate Limit روی `POST /api/auth/recovery` (`10/IP` و `3/identifier` در ۱۵ دقیقه) و حذف نشت متادیتای حساب؛ نرمال‌سازی ارقام فارسی/عربی شماره در `POST /api/orders` و افزودن پشتیبانی اتمیک `Idempotency-Key` (`409` روی تکرار).
- **تلگرام اپراتور:** Fail-Closed کردن `POST /api/telegram/bot` (`503` در نبود `TELEGRAM_WEBHOOK_SECRET` و `401` با مقایسهٔ constant-time `timingSafeEqual`)؛ محافظت از `hashPairingToken`؛ `isActive: false` در Pairing مجدد؛ حذف `destinationChatIdSnapshot` خام از پاسخ‌های `reassign`/`retry` (جایگزینی با `destinationChatIdMasked`)؛ **رفع باگ واقعی وضعیت `CONSUMED` → `USED` در `src/app/admin/notifications/telegram/page.tsx`**؛ ارتقای `validateInitData` به `timingSafeEqual` و هم‌رنگ‌سازی `telegram-webapp/page.tsx` با پالت برند.

### Agent 4 — SEO & Content
- **SEO فنی:** ساخت `src/app/sitemap.ts` (اصلاح‌شده به `force-dynamic` پس از QA برای نمایش زندهٔ محصولات)، `src/app/robots.ts`، افزودن `metadataBase`/`canonical`/`title.template`/JSON-LD (`Organization` و `WebSite`) در `src/app/layout.tsx`، ساخت `src/app/products/[id]/layout.tsx` (`generateMetadata` + `Product` JSON-LD با معادل ریالی)، و `noindex, nofollow` روی `redesign-preview/layout.tsx`.
- **صفحات اعتماد و ویرایش فارسی:** ساخت ۵ صفحهٔ بدون ادعای ساختگی: `about`، `contact` (خواندن پویا از DB و عدم نمایش placeholder `09120000000`)، `terms`، `shipping` و `faq` (با `FAQPage` JSON-LD)؛ اصلاح تمام مغایرت‌های واژه‌نامه در `products/[id]`، `redesign-preview`، `CheckoutModal`، `cart`، `profile` و `orders` (حفظ «ثبت سفارش» و «هر کارتن یک رنگ، با سایزبندی متنوع»).

### تست‌های دائمی اضافه‌شده
- `tests/artman_v2_e2e.test.mjs`: افزودن دائمی تست‌های RBAC (`/api/admin/products/[id]`)، ارسال با باربری و کد مرسوله، لغو عادی و پیش‌سفارش + منع بازگشت از `CANCELLED`، `Idempotency-Key`، نرمال‌سازی شمارهٔ فارسی، هم‌زمانی خرید آخرین کارتن، سفارش چندرنگ مستقل، عدم نشت `destinationChatIdSnapshot` و Rate Limit بازیابی (`429`).

---

## ۳. تصاویر نهایی موبایل، دسکتاپ و پنل مدیریت

| بخش | موبایل (`360px`) | دسکتاپ (`1440px`) |
|---|---|---|
| **خانه (`/`)** | [qa-home-mobile-360.png](file:///home/amirhosein/.gemini/antigravity/brain/2e7037b8-6d20-4574-9cd1-e41faff48c6a/qa-shots/qa-home-mobile-360.png) | [qa-home-desktop-1440.png](file:///home/amirhosein/.gemini/antigravity/brain/2e7037b8-6d20-4574-9cd1-e41faff48c6a/qa-shots/qa-home-desktop-1440.png) |
| **کاتالوگ (`/products`)** | [qa-products-mobile-360.png](file:///home/amirhosein/.gemini/antigravity/brain/2e7037b8-6d20-4574-9cd1-e41faff48c6a/qa-shots/qa-products-mobile-360.png) | [qa-products-desktop-1440.png](file:///home/amirhosein/.gemini/antigravity/brain/2e7037b8-6d20-4574-9cd1-e41faff48c6a/qa-shots/qa-products-desktop-1440.png) |
| **جزئیات محصول (`/products/1`)** | [qa-pdp-mobile-360.png](file:///home/amirhosein/.gemini/antigravity/brain/2e7037b8-6d20-4574-9cd1-e41faff48c6a/qa-shots/qa-pdp-mobile-360.png) | [qa-pdp-desktop-1440.png](file:///home/amirhosein/.gemini/antigravity/brain/2e7037b8-6d20-4574-9cd1-e41faff48c6a/qa-shots/qa-pdp-desktop-1440.png) |
| **سفارش‌ها / سبد / درباره ما / ۴۰۴** | [qa-orders-mobile-360.png](file:///home/amirhosein/.gemini/antigravity/brain/2e7037b8-6d20-4574-9cd1-e41faff48c6a/qa-shots/qa-orders-mobile-360.png) · [qa-cart-mobile-360.png](file:///home/amirhosein/.gemini/antigravity/brain/2e7037b8-6d20-4574-9cd1-e41faff48c6a/qa-shots/qa-cart-mobile-360.png) | [qa-about-desktop-1440.png](file:///home/amirhosein/.gemini/antigravity/brain/2e7037b8-6d20-4574-9cd1-e41faff48c6a/qa-shots/qa-about-desktop-1440.png) · [qa-404-desktop-1440.png](file:///home/amirhosein/.gemini/antigravity/brain/2e7037b8-6d20-4574-9cd1-e41faff48c6a/qa-shots/qa-404-desktop-1440.png) |
| **داشبورد مدیریت (`/admin`)** | — | [qa-admin-dashboard-desktop-1440.png](file:///home/amirhosein/.gemini/antigravity/brain/2e7037b8-6d20-4574-9cd1-e41faff48c6a/qa-shots/qa-admin-dashboard-desktop-1440.png) |
| **محصولات مدیریت (`/admin/products`)** | — | [qa-admin-products-desktop-1440.png](file:///home/amirhosein/.gemini/antigravity/brain/2e7037b8-6d20-4574-9cd1-e41faff48c6a/qa-shots/qa-admin-products-desktop-1440.png) |
| **سفارش‌ها و ارسال (`/admin/orders`)** | [qa-admin-orders-mobile-360.png](file:///home/amirhosein/.gemini/antigravity/brain/2e7037b8-6d20-4574-9cd1-e41faff48c6a/qa-shots/qa-admin-orders-mobile-360.png) | [qa-admin-orders-desktop-1440.png](file:///home/amirhosein/.gemini/antigravity/brain/2e7037b8-6d20-4574-9cd1-e41faff48c6a/qa-shots/qa-admin-orders-desktop-1440.png) |
| **مشتریان و تلگرام** | — | [qa-admin-users-desktop-1440.png](file:///home/amirhosein/.gemini/antigravity/brain/2e7037b8-6d20-4574-9cd1-e41faff48c6a/qa-shots/qa-admin-users-desktop-1440.png) · [qa-admin-telegram-desktop-1440.png](file:///home/amirhosein/.gemini/antigravity/brain/2e7037b8-6d20-4574-9cd1-e41faff48c6a/qa-shots/qa-admin-telegram-desktop-1440.png) |

---

## ۴. امتیاز Lighthouse (نسخهٔ Production محلی)

| صفحه | پلتفرم | Performance | Accessibility | Best Practices | SEO | LCP | CLS | FCP | TBT |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| `/` | موبایل | **87** | **94** | **96** | **100** | `2.1 s` | `0.006` | `1.4 s` | `450 ms` |
| `/` | دسکتاپ | **100** | **94** | **96** | **100** | `0.5 s` | `0.005` | `0.3 s` | `0 ms` |
| `/products` | موبایل | **87** | **95** | **96** | **100** | `2.9 s` | `0.001` | `0.9 s` | `370 ms` |
| `/products` | دسکتاپ | **100** | **95** | **96** | **100** | `0.7 s` | `0` | `0.3 s` | `10 ms` |

---

## ۵. موارد باقی‌مانده (P0 / P1 / P2)

### P0 — مانع فروش واقعی
- **تأیید چرخش `TELEGRAM_BOT_TOKEN` و تنظیم متغیرهای تلگرام روی Vercel:** توکن قدیمی `@BotFather` باید باطل و جایگزین شده باشد؛ متغیرهای وب‌هوک تلگرام در Vercel کامل شوند. *(رمز Neon قبلاً توسط مالک تعویض شده است.)*
- **اطلاعات تماس و تجاری واقعی:** شماره پشتیبانی تأییدشده، نشانی فروشگاه/انبار، ساعات کاری، شرایط دقیق ارسال باربری/کرایه و بازهٔ مرجوعی پیش از شروع تبلیغات گسترده.

### P1 — توصیهٔ قوی پیش از ترافیک بالا
- انتقال آپلود تصاویر از Base64 داخل DB به Object Storage (مثلاً **Vercel Blob** یا S3/R2).
- ثبت Webhook واقعی تلگرام پس از تنظیم متغیرها و انجام یک تست اتصال واقعی از `/admin/notifications/telegram`.
- اتصال ابزار آنالیتیکس/UTM برای پایش قیف فروش (`view_product → add_to_cart → submit_order`).

### P2 — بهبودهای غیرمسدودکننده
- کاهش `TBT` موبایل (`370–450ms`) و ۹ هشدار `@next/next/no-img-element` روی تصاویر ثابت با `next/image`.
- یکدست‌سازی رنگ چند دکمهٔ قدیمی در `/admin/products` (گرادیان بنفش «افزودن محصول جدید») و `/admin/users` (سبز «ذخیره قاعده»).
- پاک‌سازی عبارات فنی باقی‌مانده (`OTP`/`TG:`) در `src/app/admin/recovery/page.tsx`.
- هماهنگ‌سازی fallback شمارهٔ پشتیبانی قدیمی (`09127425130`) در `src/app/api/settings/route.ts` با مقدار تأییدشدهٔ مالک.
- افزودن دکمهٔ «سفارش مجدد» در `/orders` و بررسی بازنشستگی بخش‌های قدیمی `CreditTierRule` / `loyalty-rules`.

---

## ۶. اقدامات لازم توسط مالک (فقط نام متغیرها — بدون مقدار محرمانه)

1. **چرخش/تأیید کلیدها:**
   - باطل کردن توکن قدیمی تلگرام در `@BotFather` و صدور توکن جدید (`TELEGRAM_BOT_TOKEN`).
   - *(رمز Neon قبلاً تعویض شده؛ فقط همگام‌بودن `DATABASE_URL` و `DATABASE_URL_UNPOOLED` روی Vercel بررسی شود.)*
2. **متغیرهای محیطی لازم روی Vercel برای اتصال واقعی تلگرام:**
   - الزامی: `NEXT_PUBLIC_APP_URL`، `TELEGRAM_BOT_TOKEN`، `TELEGRAM_BOT_USERNAME`، `TELEGRAM_WEBHOOK_SECRET`، `TELEGRAM_BOT_WEBHOOK_ENABLED`، `TELEGRAM_REAL_SEND_ENABLED`، `SESSION_SECRET`.
   - اختیاری: `OTP_HASH_SECRET`، `TELEGRAM_PAIRING_TTL_MINUTES`، `TELEGRAM_REQUEST_TIMEOUT_MS`.
   - **توجه:** در محیط عملیاتی `TELEGRAM_API_BASE_URL` را خالی بگذارید.
3. **ثبت Webhook و تست اتصال:** طبق [راهنمای تلگرام](TELEGRAM_NOTIFICATIONS_HANDOVER.md)، یک‌بار `setWebhook` را با همان `TELEGRAM_WEBHOOK_SECRET` اجرا کنید و سپس از `/admin/notifications/telegram` مقصد شخصی یا گروهی را متصل، تأیید و با «ارسال پیام آزمایشی» بررسی نمایید.
4. **تأیید اطلاعات تجاری:** دامنهٔ رسمی، شماره پشتیبانی واقعی (در تنظیمات پنل)، نشانی، ساعات کاری، فهرست باربری‌ها، بازهٔ آماده‌سازی/ارسال و سیاست لغو/مرجوعی.
5. **تصمیم زیرساختی:** تأیید فعال‌سازی Vercel Blob برای آپلود تصاویر محصولات در Production.

---

## ۷. تصمیم نهایی GO / NO-GO (جداگانه)

| حوزه | وضعیت | دلیل |
|---|---|---|
| **Deploy (استقرار فنی کد جدید روی Staging/Production)** | **GO (مشروط به بازبینی diff و کامیت توسط مالک)** | `tsc`، `lint`، `test:cartons` (`2/2`)، `phase1_regression` (`5/5`)، `artman_v2_e2e` (تمام ۲۰ سناریو روی PostgreSQL موقت + Mock)، `next build`، تست CRUD مرورگری، صفر Hydration `#418`، صفر Overflow در `360/390/768/1440` و Lighthouse (`100` دسکتاپ / `87` موبایل / `100` SEO) همگی PASS شدند. |
| **فروش واقعی و تبلیغات گسترده (Commercial Go-Live)** | **NO-GO (تا تکمیل اقدامات مالک)** | نیازمند: ۱) چرخش `TELEGRAM_BOT_TOKEN` و تنظیم متغیرهای + ثبت Webhook واقعی تلگرام روی Vercel، ۲) تست دریافت یک پیام سفارش واقعی در تلگرام اپراتور، و ۳) ثبت شماره پشتیبانی و شرایط واقعی ارسال/تماس/مرجوعی توسط مالک. |
