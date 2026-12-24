# گزارش نهایی تضمین کیفیت (FINAL QA REPORT) — Artman Shoes

- **تاریخ:** ۱۴۰۵/۱۰/۰۳ (`2026-12-24`)
- **محدوده:** اجرای Phase 1 (رفع ۴ دسته ایراد فنی با مالکیت فایل مستقل)، Phase 2 (تست‌های رگرسیون و بررسی‌های دسترسی/موجودی)، Phase 3 (TypeScript، Lint، Unit/Regression Tests و Production Build)
- **تغییرات روی Production / Neon / Vercel / Push / Deploy:** **هیچ‌کدام انجام نشد** (همهٔ تغییرات فقط محلی و بدون Commit هستند).

---

## ۱. جدول نتایج تست‌ها (PASS / FAIL / BLOCKED)

| آزمون | نتیجه | شواهد |
|---|---|---|
| `npx tsc --noEmit` | **PASS** | کد خروج `0`، بدون خطای TypeScript. |
| `npm run test:cartons` | **PASS** | `tests 2, pass 2, fail 0` (کارتن ۱۰ و ۱۲ جفتی تک‌رنگ با ≥۲ سایز، رد تک‌جفت/تک‌سایز). |
| `node --test tests/phase1_regression.test.mjs` | **PASS** | `tests 5, pass 5, fail 0` (ممیزی RBAC همهٔ مسیرهای `/api/admin/**`، پیش‌سفارش، منع لغو دوباره، `minOrders=null`، محصولات مدیر). |
| `npm run lint` | **PASS** | ۰ خطا؛ ۹ هشدار `@next/next/no-img-element`. |
| `npm run build` | **PASS** | کد خروج `0`؛ بیلد کامل Next.js 15.5 و Middleware (`40.7 kB`). |
| رگرسیون بصری موبایل `360px` و دسکتاپ `1440px` (از ممیزی زنده) | **PASS** | `overflow = 0` در تمام ۷ مسیر بررسی‌شده روی `https://shoes-tau-self.vercel.app`. |
| **تست E2E کامل روی PostgreSQL موقت** (`tests/artman_v2_e2e.test.mjs`) | **BLOCKED** | باینری‌های `initdb` / `postgres` / `docker` در محیط فعلی نصب نیستند (تست اجرا‌نشده PASS اعلام نشده است). |
| تست هم‌زمانی واقعی DB (دو درخواست موازی خرید آخرین کارتن) | **BLOCKED** | نیازمند سرور PostgreSQL موقت (در کد، تراکنش `Serializable` + `updateMany` با شرط `stock >= quantity` تأیید شد). |
| بررسی مهاجرت‌های زندهٔ Neon | **BLOCKED** | طبق محدودیت ممیزی، به Neon عملیاتی دست زده نشد. |

---

## ۲. چهار ایراد فنی: قبل و بعد از اصلاح

| # | حوزه | وضعیت قبل از اصلاح | وضعیت بعد از اصلاح | فایل‌های تغییریافته |
|---|---|---|---|---|
| **۱** | **امنیت و دسترسی (Agent 1)** | `src/middleware.ts` فقط ورود را چک می‌کرد (نه نقش `ADMIN`) و `GET /api/admin/products/[id]` هیچ `requireAuth(req, true)` نداشت؛ کاربر `CUSTOMER` لاگین‌شده می‌توانست به آن دسترسی داشته باشد. | افزودن `requireAuth(req, true)` به `GET /api/admin/products/[id]` + بررسی defense-in-depth در `middleware.ts` (`!session.isAdmin \|\| session.role !== "ADMIN"` ← پاسخ `403`). تمام ۲۲ مسیر ادمین/کاربران ممیزی و تأیید شدند. | `src/middleware.ts`, `src/app/api/admin/products/[id]/route.ts` |
| **۲** | **موجودی و پیش‌سفارش (Agent 2)** | `releaseOrderReservationsOnce` هنگام لغو سفارش، موجودی همه اقلام دارای `sizeId` را `increment` می‌کرد — حتی اگر پیش‌سفارش بوده و اصلاً کسر نشده باشند. همچنین امکان تغییر وضعیت از `CANCELLED` به `DELIVERED` وجود داشت. | ثبت فرادادهٔ داخلی `SYSTEM_PREORDER_META` (`PREORDER_SKIP_STOCK:[...]`) بدون تغییر schema در `OrderStatusHistory` هنگام ثبت پیش‌سفارش، رد آن در `releaseOrderReservationsOnce`، فیلتر کردن آن از پاسخ‌های مشتری (`GET /api/orders` و `GET /api/orders/[id]`) و مسدود کردن بازگشت از `CANCELLED` با `INVALID_STATUS_TRANSITION` (`400`). | `src/lib/credit.ts`, `src/app/api/orders/route.ts`, `src/app/api/orders/[id]/route.ts`, `src/services/order.service.ts`, `src/app/api/admin/orders/route.ts` |
| **۳** | **مشتریان و وفاداری (Agent 3)** | در `/admin/users` فراخوانی `c.minOrders.toLocaleString("fa-IR")` روی کوپن‌های `POINTS_AUTO` (`minOrders: null`) کل صفحه را کرش می‌کرد؛ همچنین `FIXED_COUPON` با علامت `٪` و `POINTS_AUTO` با برچسب «دستی» نمایش داده می‌شد. | بررسی null روی `minOrders`، نمایش `پس از X امتیاز` برای `POINTS_AUTO`، برچسب درست «جایزهٔ امتیازی / خودکار / دستی» و نمایش `تومان` برای `FIXED_COUPON`. هم‌خوانی APIهای `users`، `loyalty-point-rules` و `loyalty-coupons` تأیید شد. | `src/app/admin/users/page.tsx` |
| **۴** | **مدیریت محصولات (Agent 4)** | `GET /api/admin/products` فیلد `image` و `stock` تجمیعی نداشت؛ در نتیجه تمام کارت‌های `/admin/products` ایموجی `📸` نشان می‌دادند، KPI «موجود در انبار» همیشه صفر بود، واحد «عدد» به‌جای «کارتن» نمایش داده می‌شد و `/admin/products/new` با `const loading = false` خطای دسترسی فلش می‌زد. | محاسبهٔ `image` از اولین تصویر واریانت و `stock` از مجموع `variants[].sizes[].stock` در API (و پر کردن `image` هنگام `POST`)، نمایش `fa-IR` و واحد «کارتن»، اصلاح `authLoading` در صفحهٔ افزودن محصول و غیرفعال کردن دکمهٔ ذخیره هنگام آپلود در صفحهٔ ویرایش. | `src/app/api/admin/products/route.ts`, `src/app/admin/products/page.tsx`, `src/app/admin/products/new/page.tsx`, `src/app/admin/products/[id]/page.tsx` |

*(حجم کل تغییرات: ۱۲ فایل، `+172 / -27` خط، بدون تغییر در `prisma/schema.prisma` و بدون تغییر در طراحی تأییدشده یا قواعد کارتن ۱۰ و ۱۲ جفتی.)*

---

## ۳. نتایج عددی موجودی، امتیاز و کوپن

| سناریو | قبل | بعد | منبع |
|---|---|---|---|
| لغو سفارش ترکیبی (کارتن عادی `sizeId=10` با موجودی `5` و سفارش `2`؛ کارتن پیش‌فروش `sizeId=20` با موجودی `0` و سفارش `1`) | عادی: `5` / پیش‌فروش: **`1` (افزایش اشتباه!)** | عادی: `5` / پیش‌فروش: **`0` (دقیق)** | تست شبیه‌سازی حالت‌دار `tests/phase1_regression.test.mjs` |
| لغو تکراری همان سفارش | موجودی تغییر نمی‌کند (قفل `stockReleased: false`) | عادی: `5` / پیش‌فروش: **`0`** | تست `tests/phase1_regression.test.mjs` |
| اعتبارسنجی کارتن عمده | ۱۰ و ۱۲ جفتی با ≥۲ سایز | `pass 2/2` | `npm run test:cartons` |
| امتیاز تحویل سفارش و صدور کوپن خودکار | در کد: قفل اتمیک `pointsAwarded: false` + `skipDuplicates: true` | **تست DB واقعی: BLOCKED** (نبود PostgreSQL موقت) | `src/lib/credit.ts` |

---

## ۴. تصاویر مسیر مشتری و مدیریت

تصاویر واقعی ثبت‌شده از نسخهٔ زنده (`https://shoes-tau-self.vercel.app`) در ممیزی هم‌تراز:
- خانه: [home-desktop.png](file:///home/amirhosein/.gemini/antigravity/brain/b479f7c8-f70e-4962-8adb-faa352e21f05/home-desktop.png) | [home-mobile.png](file:///home/amirhosein/.gemini/antigravity/brain/b479f7c8-f70e-4962-8adb-faa352e21f05/home-mobile.png)
- کاتالوگ: [products-desktop.png](file:///home/amirhosein/.gemini/antigravity/brain/b479f7c8-f70e-4962-8adb-faa352e21f05/products-desktop.png) | [products-mobile.png](file:///home/amirhosein/.gemini/antigravity/brain/b479f7c8-f70e-4962-8adb-faa352e21f05/products-mobile.png)
- جزئیات محصول: [product-detail-desktop.png](file:///home/amirhosein/.gemini/antigravity/brain/b479f7c8-f70e-4962-8adb-faa352e21f05/product-detail-desktop.png) | [product-detail-mobile.png](file:///home/amirhosein/.gemini/antigravity/brain/b479f7c8-f70e-4962-8adb-faa352e21f05/product-detail-mobile.png)
- سبد / ورود / مدیریت: [cart-mobile.png](file:///home/amirhosein/.gemini/antigravity/brain/b479f7c8-f70e-4962-8adb-faa352e21f05/cart-mobile.png) | [login-mobile.png](file:///home/amirhosein/.gemini/antigravity/brain/b479f7c8-f70e-4962-8adb-faa352e21f05/login-mobile.png) | [admin-desktop.png](file:///home/amirhosein/.gemini/antigravity/brain/b479f7c8-f70e-4962-8adb-faa352e21f05/admin-desktop.png)

*(تصاویر جدید از داخل `/admin/products` و `/admin/users` پس از اصلاح نیازمند سرور محلی متصل به PostgreSQL است.)*

---

## ۵. موارد باقی‌مانده با اولویت P0 / P1 / P2

- **P0 (اقدام مالک):** چرخش فوری `TELEGRAM_BOT_TOKEN` و `DATABASE_URL` در Neon/Vercel (به‌دلیل نشت تاریخی `.env` در Git و سن ۴۲۷ روزهٔ کلیدها).
- **P1 (زیرساخت و تلگرام):** تنظیم `TELEGRAM_WEBHOOK_SECRET`، `TELEGRAM_BOT_USERNAME`، `TELEGRAM_BOT_WEBHOOK_ENABLED` و `TELEGRAM_REAL_SEND_ENABLED` در Vercel و ثبت Webhook.
- **P1 (فنی/SEO/تولید):** اجرای `tests/artman_v2_e2e.test.mjs` روی محیط دارای PostgreSQL، رفع خطای `React #418` روی موبایل `/`، تغییر نام `src/app/_not-found.tsx` به `src/app/not-found.tsx`، افزودن `sitemap.ts`/`robots.ts`/متادیتای سروری PDP و انتقال آپلود Base64 به Object Storage (مثلاً Vercel Blob).
- **P2 (بهبود و تجارت):** افزودن آنالیتیکس/UTM، دکمهٔ «سفارش مجدد»، صفحات اعتماد/ارسال/FAQ، Rate Limit روی `POST /api/auth/recovery`، و رفع ناهمخوانی نام فیلد `customerAddress`/`note` در کشوی داشبورد ادمین.

---

## ۶. اعلام وضعیت GO / NO-GO

| حوزه | وضعیت | دلیل |
|---|---|---|
| **آمادگی کد فاز ۱ (محلی)** | **GO (پس از بازبینی نهایی)** | ۴ ایراد فنی P0/P1 رفع شد؛ `tsc`، `lint`، `test:cartons` (`2/2`)، `phase1_regression` (`5/5`) و `next build` همگی PASS شدند. |
| **انتشار روی Production و فروش واقعی** | **NO-GO** | ۱) چرخش کلیدهای قدیمی `TELEGRAM_BOT_TOKEN` و `DATABASE_URL` توسط مالک انجام نشده، ۲) متغیرهای وب‌هوک تلگرام روی Vercel تنظیم نشده، ۳) تست کامل E2E روی PostgreSQL موقت در این محیط `BLOCKED` بوده است. |
