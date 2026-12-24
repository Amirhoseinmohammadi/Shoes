# گزارش ممیزی جامع پروژه ARTMan Shoes (Full Project Audit)

- **تاریخ ممیزی:** ۱۴۰۵/۱۰/۰۳ (`2026-12-24`)
- **تهیه‌کننده:** Project Manager (`artman-project-manager`) با مشارکت موازی ایجنت‌های تخصصی: `research` (امنیت و قواعد کسب‌وکار)، `artman-admin-designer` (پنل مدیریت)، `artman-shop-designer` (فروشگاه و تجربه کاربری)، `artman-marketing` (بازاریابی B2B) و `artman-content-editor` (ویرایش و متن فارسی)
- **نوع ممیزی:** فقط‌خواندنی (بدون تغییر کد، تنظیمات، دیتابیس عملیاتی، Commit، Push یا Deploy)
- **نسخهٔ بررسی‌شده:** `main` @ `0040b71` (مطابق با `origin/main` و آخرین استقرار Production در Vercel)

---

## ۱. خلاصهٔ وضعیت فعلی پروژه

پروژهٔ **آرتمان شوز (Artman Shoes Designer)** از نظر معماری هستهٔ فروش عمده، هویت بصری کارت ویزیت (سفید `#FFFFFF` / زغالی `#110F13` / طلایی `#C9AF0F`)، جریان‌های کارتن ۱۰ و ۱۲ جفتی تک‌رنگ با سایزبندی متنوع، تسویهٔ نقدی/چکی خارج از سایت، سیستم اعلان تلگرام اپراتور و موتور امتیاز وفاداری در **وضعیت فنی پیشرفته و آمادهٔ رفع ایرادات پایانی** است.

آخرین استقرار Vercel Production (`dpl_GJth6zLfgAjB4xn3HHECpDYeiqQv`) حدود ۷ دقیقه پیش از شروع ممیزی روی آدرس `https://shoes-tau-self.vercel.app` آماده (`Ready`) شده و مخزن محلی، `origin/main` و `HEAD` همگی دقیقاً روی کامیت `0040b71` (حذف ۴ لینک خراب منوی پروفایل) هم‌تراز هستند. هیچ تغییر Commit‌نشده یا Push‌نشده‌ای در مخزن وجود ندارد.

با این حال، به دلیل **۲ ایراد P0 (امنیت کلیدهای تاریخی در Git و کرش رانتایم `/admin/users` روی کوپن امتیازی)**، **چند ایراد P1 در پنل مدیر، کنترل دسترسی و SEO**، **نبود متغیرهای محیطی وب‌هوک تلگرام روی Vercel** و **عدم اجرای E2E در این محیط به دلیل نبود باینری PostgreSQL/Docker**، پروژه در حال حاضر برای شروع تبلیغات و فروش تجاری گسترده **NO-GO** است، اما با یک اسپرینت متمرکز اصلاحات (۴ تا ۶ روز کاری + اقدامات مالک) به وضعیت **GO** می‌رسد.

---

## ۲. درصد پیشرفت مستند هر بخش و کل پروژه

معیار محاسبه: هر بخش بر اساس معیارهای واقعی SRS، PLAN، امنیت و تست زنده وزن‌دهی و امتیازدهی شده است (کامل = ۱۰۰٪، ناقص = ۵۰–۸۵٪، انجام‌نشده = ۰٪).

| بخش | وزن | پیشرفت | معیار و دلیل مستند |
|---|---:|---:|---|
| ۱. زیرساخت، مخزن و هم‌ترازی نسخه‌ها | ۱۰٪ | **۸۵٪** | هم‌ترازی کامل Local/`origin/main`/Vercel، `tsc --noEmit` بدون خطا؛ کسر امتیاز به‌خاطر نشت تاریخی `.env` و نبود متغیرهای وب‌هوک تلگرام روی Vercel. |
| ۲. فروشگاه و تجربه کاربری (موبایل و دسکتاپ) | ۲۰٪ | **۸۲٪** | تمام صفحات اصلی در ۳۶۰px و ۱۴۴۰px بدون overflow رندر می‌شوند؛ کسر به‌خاطر `src/app/_not-found.tsx` (به‌جای `not-found.tsx`)، خطای Hydration #418 روی موبایل `/` و نبود `sitemap`/`robots`/`generateMetadata` محصول. |
| ۳. قوانین کسب‌وکار عمده و کارتن | ۲۰٪ | **۸۸٪** | اعتبارسنجی کارتن ۱۰/۱۲ جفتی، سفارش چند رنگ، کسر اتمیک موجودی، تسویه خارج از سایت و محاسبه سروری قیمت PASS؛ کسر به‌خاطر باگ افزایش موجودی در لغو پیش‌فروش (`src/lib/credit.ts`). |
| ۴. احراز هویت و امنیت | ۱۵٪ | **۶۰٪** | bcrypt(12)، کوکی `httpOnly`/`secure`/`sameSite`، `sessionVersion` و Rate Limit رمز/OTP فعال است؛ کسر به‌خاطر `.env` تاریخی + چرخش‌نشدن `TELEGRAM_BOT_TOKEN` (۴۲۷ روزه)، نبود گارد `requireAuth(req, true)` در `GET /api/admin/products/[id]` و نبود Rate Limit روی بازیابی حساب. |
| ۵. پنل مدیریت | ۱۵٪ | **۷۲٪** | سفارش‌ها، تنظیمات/چک‌ها و تلگرام کامل هستند؛ کسر به‌خاطر کرش `/admin/users` روی `minOrders: null`، خرابی نمایش عکس/موجودی در `/admin/products`، آپلود Base64 بالای سقف Vercel و ناهماهنگی نام فیلد در کشوی داشبورد. |
| ۶. تست و تضمین کیفیت (QA / E2E) | ۱۰٪ | **۵۵٪** | `tsc`، `next lint`، `test:cartons` (۲/۲) و اسکرین‌شات/آدیت زنده PASS؛ کسر به‌خاطر نبود PostgreSQL/Docker در محیط فعلی جهت بازتولید E2E کامل و Lighthouse. |
| ۷. بازاریابی، محتوا و آمادگی تبلیغات | ۱۰٪ | **۵۸٪** | واژه‌نامه و پیام «هر کارتن یک رنگ، با سایزبندی متنوع» تا حد زیادی رعایت شده؛ کسر به‌خاطر نبود آنالیتیکس/UTM، صفحات اعتماد/ارسال/FAQ، دامنهٔ رسمی، دکمهٔ سفارش مجدد و چند مغایرت P1–P3 متن. |
| **جمع کل وزنی پروژه** | **۱۰۰٪** | **۷۳٫۶٪** | پیشرفت واقعی عملیاتی پروژه (پس از احتساب شکاف‌های امنیتی، SEO و تجاری). |

---

## ۳. جدول وضعیت تمام قابلیت‌ها

راهنما: **✅ کامل** | **🟡 ناقص** | **🔴 انجام‌نشده / خراب** | **⚪ تأییدنشده در این ممیزی**

### الف) فروشگاه و مشتری
| قابلیت | وضعیت | شواهد و توضیحات |
|---|---|---|
| صفحهٔ اصلی، هویت برند و ویترین GSAP | 🟡 | رندر تمیز، بدون overflow؛ **خطای React #418 (Hydration) روی موبایل `/`**. |
| کاتالوگ، جستجو، فیلتر و تب گروه سنی | 🟡 | جستجو/فیلتر/تب سالم؛ مسدودشدن کاتالوگ عمومی تا پایان `useAuth().loading` و هدف لمسی کوچک رنگ‌ها (`24–28px`). |
| صفحهٔ محصول، انتخاب رنگ و ترکیب سایز کارتن | ✅ | جدول دو‌ردیفه `SizeMixTable`، گالری/لایت‌باکس کیبوردپذیر و نمایش قیمت هر جفت و کارتن. |
| سبد خرید و ثبت سفارش (`ثبت سفارش`) | ✅ | ردیف‌های مجزا برای چند رنگ، شرایط نقدی/چکی از `/api/settings`، انتخاب کوپن وفاداری و بدون درگاه/فرم بانکی. |
| ورود و ثبت‌نام با موبایل و رمز عبور | ✅ | `POST /api/auth/password` با `bcrypt(12)`، `password_attempts` و نرمال‌سازی موبایل ایران. |
| ورود با ایمیل / OTP | 🟡 | مسیر OTP ایمیل/موبایل پیاده‌سازی شده، اما در Vercel ارسال واقعی OTP تنظیم/تأیید نشده (`OTP_REAL_SEND_ENABLED`). |
| پروفایل مشتری و منوی حساب (`0040b71`) | ✅ | ۴ لینک خراب (`/profile/edit`, `/wishlist`, `/notifications`, `/settings`) در `0040b71` حذف شدند. |
| تاریخچهٔ سفارش، پیگیری و کد مرسوله | ✅ | تایم‌لاین ۵مرحله‌ای، کپی کد پیگیری/مرسوله با `aria-live` و نمایش اسنپ‌شات شرایط فروش. |
| سیستم وفاداری و صدور/مصرف کوپن امتیازی | 🟡 | منطق بک‌اند و نمایش در پروفایل پیاده‌سازی شده؛ **E2E زنده در این نشست به‌دلیل نبود PG تأیید نشد** و دکمهٔ ورود دستی کد کمپین ندارد. |
| دکمهٔ «سفارش مجدد» | 🔴 | در `src/app/orders/page.tsx` پیاده‌سازی نشده است. |
| صفحهٔ سفارشی ۴۰۴ | 🔴 | `src/app/_not-found.tsx` با پیشوند `_` در App Router نادیده گرفته می‌شود (`src/app/not-found.tsx` وجود ندارد). |
| SEO فنی (`sitemap.xml`، `robots.txt`، `canonical`، JSON-LD) | 🔴 | `GET /sitemap.xml` و `GET /robots.txt` زنده خطای `404` می‌دهند و PDP متادیتای سروری ندارد. |
| آنالیتیکس، UTM و رهگیری قیف فروش | 🔴 | هیچ ابزار تحلیلی یا رویداد قیف (`view_product` → `submit_order`) متصل نیست. |

### ب) پنل مدیریت
| قابلیت | وضعیت | شواهد و توضیحات |
|---|---|---|
| داشبورد و گزارش‌ها (`/admin`) | 🟡 | KPIها واقعی‌اند؛ کشوی سریع سفارش فیلدهای `customerAddress`/`note` را به‌جای `address`/`notes` می‌خواند و نمودار فقط ۶ سفارش اخیر است. |
| لیست محصولات (`/admin/products`) | 🔴 | تصویر و موجودی را از ریشهٔ محصول می‌خواند (که وجود ندارد)؛ همه کارت‌ها `📸` نشان می‌دهند و KPI «موجود در انبار» صفر است. |
| ایجاد/ویرایش محصول، رنگ، کارتن و پیش‌فروش | 🟡 | متصل به DB؛ **ریسک P1 آپلود Base64** (تا ~۶.۷MB، بالاتر از سقف ۴.۵MB در Vercel) و فلش پیام «دسترسی غیرمجاز» حین لود در `/admin/products/new`. |
| مشتریان و اطلاعات حساب (`/admin/users`) | 🔴 | **کرش P0 رانتایم** برای مشتری دارای کوپن `POINTS_AUTO` (`minOrders: null` روی `toLocaleString()`). |
| بازیابی و رفع تعارض حساب (`/admin/recovery`) | ✅ | متصل به DB؛ تنها نقص: نبود Rate Limit روی ارسال عمومی `POST /api/auth/recovery`. |
| سفارش‌ها، تأیید، لغو، ارسال و کد مرسوله (`/admin/orders`) | ✅ | فیلتر، تغییر وضعیت، باربری/کد مرسوله و تاریخچهٔ وضعیت کامل است (فقط نیاز به state machine برای منع بازگشت از `CANCELLED`). |
| شرایط فروش نقدی/چکی و صف چک‌ها (`/admin/settings`, `/admin/checks`) | ✅ | قفل عدم غیرفعال‌سازی هم‌زمان، پالت رنگ (پیش‌نمایش/انتشار/بازگردانی) و لاگ بررسی چک کامل است. |
| مدیریت امتیاز، تخفیف و پروموشن | 🟡 | موتور جدید امتیاز (`/api/admin/loyalty-point-rules`) و کوپن دستی متصل‌اند؛ `/api/admin/loyalty-rules` قدیمی بدون UI است. |
| تنظیم مقصد تلگرام شخصی یا گروه (`/admin/notifications/telegram`) | 🟡 | کد/UI کامل و عملیاتی است؛ **اما متغیرهای محیطی وب‌هوک روی Vercel تنظیم نشده‌اند و توکن بات ۴۲۷ روزه است.** |

---

## ۴. جدول نتایج واقعی تست‌ها (PASS / FAIL / BLOCKED)

| تست | نتیجه | شواهد واقعی |
|---|---|---|
| هم‌ترازی Git Local و `origin/main` | **PASS** | `git ls-remote origin main HEAD` ← `0040b71b05a29f24cb0d96b5a7775b63fd318364` (مطابق با `HEAD`). |
| بررسی TypeScript (`npx tsc --noEmit`) | **PASS** | کد خروج `0`، بدون خطای تایپ. |
| تست واحد کارتن (`npm run test:cartons`) | **PASS** | `tests 2, pass 2, fail 0` (اعتبارسنجی ۱۰ و ۱۲ جفتی و رد تک‌سایز/تک‌جفت). |
| بررسی Lint (`npm run lint`) | **PASS** | بدون خطا؛ ۹ هشدار `@next/next/no-img-element` روی `<img>` خام. |
| سلامت HTTP سایت زنده | **PASS** | `/`, `/products`, `/cart`, `/login`, `/profile`, `/orders`, `/admin`, `/api/products`, `/api/settings`, `/api/auth/config` ← `200`؛ `/api/auth/session` ← `401`. |
| بررسی پاسخ `404`، `sitemap.xml`، `robots.txt` | **FAIL** | `/does-not-exist-audit` ← `404` (صفحه پیش‌فرض Next.js به‌دلیل `_not-found.tsx`)؛ `/sitemap.xml` ← `404`؛ `/robots.txt` ← `404`. |
| گارد احراز هویت مهمان روی `/api/admin/*` | **PASS** | تمام اندپوینت‌های آزمایش‌شده (`/stats`, `/orders`, `/users`, `/products`, `/products/6`, `/settings`, `/telegram`, `/api/users`) برای مهمان `401` برگرداندند. |
| گارد نقش `ADMIN` روی `GET /api/admin/products/[id]` | **FAIL** | `src/middleware.ts` فقط ورود را چک می‌کند و `GET /api/admin/products/[id]/route.ts:53-86` فاقد `requireAuth(req, true)` است (کاربر `CUSTOMER` لاگین‌شده می‌تواند بخواند). |
| ریسپانسیو موبایل `360px` و دسکتاپ `1440px` (Chromium Headless) | **PASS** | `overflow = 0` در موبایل `360px` و `overflow = -15` در دسکتاپ `1440px` در تمام ۷ مسیر بررسی‌شده. |
| خطای Console / Hydration روی سایت زنده | **FAIL** | روی موبایل `/`: `Minified React error #418` (Hydration mismatch). سایر صفحات بدون خطای کنسول. |
| سلامت HTTP تصاویر `.webp` | **PASS** | ۳ تصویر گزارش‌شده به‌عنوان `lazy` زیر چین صفحه (`/images/products/jordan/jordan-kerem.webp` و دو مورد دیگر) در بررسی مستقیم `curl` همگی `200` برگرداندند. |
| بررسی تاریخچهٔ Git برای فایل `.env` | **FAIL** | `.env` در بیش از ۲۰ کامیت تاریخی (`4294669` تا `12d6187`) کامیت شده است (مقادیر چاپ نشدند). |
| بررسی Migrationهای دیتابیس عملیاتی Neon | **BLOCKED** | `DATABASE_URL` محلی روی `127.0.0.1:55432` در دسترس نیست (`P1001`) و دسترسی خواندنی به Neon بدون تغییر محیط استفاده نشد. |
| تست کامل E2E روی دیتابیس موقت (`tests/artman_v2_e2e.test.mjs`) | **BLOCKED** | باینری‌های `initdb`/`postgres` و `docker` در این محیط نصب نیستند. |
| Build کامل (`next build`) و Lighthouse | **BLOCKED** | اجرای `next build` و Lighthouse برای حفظ کامل حالت read-only و نبود ابزار `lighthouse` اجرا نشدند. |
| تست Chrome DevTools Subagent | **BLOCKED** | `DevToolsActivePort` روی Chrome کاربر فعال نبود؛ با Chromium Headless محلی جایگزین و اسکرین‌شات گرفته شد. |

---

## ۵. گالری تصاویر فعلی فروشگاه و مدیریت (موبایل و دسکتاپ)

تصاویر زنده مستقیماً در تاریخ `2026-12-24` از `https://shoes-tau-self.vercel.app` با Chromium Headless در دو عرض **`1440×900`** و **`360×800`** ثبت شده‌اند و در پوشهٔ آرتیفکت ممیزی ذخیره هستند:

| صفحه | دسکتاپ (۱۴۴۰×۹۰۰) | موبایل (۳۶۰×۸۰۰) | وضعیت بصری |
|---|---|---|---|
| **خانه (`/`)** | [home-desktop.png](file:///home/amirhosein/.gemini/antigravity/brain/b479f7c8-f70e-4962-8adb-faa352e21f05/home-desktop.png) | [home-mobile.png](file:///home/amirhosein/.gemini/antigravity/brain/b479f7c8-f70e-4962-8adb-faa352e21f05/home-mobile.png) | هویت برند، تیتر، CTA و اسلایدر تمیز؛ `overflow=0`؛ خطای Hydration #418 در موبایل. |
| **کاتالوگ (`/products`)** | [products-desktop.png](file:///home/amirhosein/.gemini/antigravity/brain/b479f7c8-f70e-4962-8adb-faa352e21f05/products-desktop.png) | [products-mobile.png](file:///home/amirhosein/.gemini/antigravity/brain/b479f7c8-f70e-4962-8adb-faa352e21f05/products-mobile.png) | گرید ۴ستونه دسکتاپ و ۲ستونه موبایل، تب‌های RTL طلایی، کارت کارتن خوانا. |
| **محصول (`/products/6`)** | [product-detail-desktop.png](file:///home/amirhosein/.gemini/antigravity/brain/b479f7c8-f70e-4962-8adb-faa352e21f05/product-detail-desktop.png) | [product-detail-mobile.png](file:///home/amirhosein/.gemini/antigravity/brain/b479f7c8-f70e-4962-8adb-faa352e21f05/product-detail-mobile.png) | جدول سایزبندی دو‌ردیفه شفاف، انتخاب رنگ و قیمت هر کارتن/جفت عالی. |
| **سبد خرید (`/cart`)** | [cart-desktop.png](file:///home/amirhosein/.gemini/antigravity/brain/b479f7c8-f70e-4962-8adb-faa352e21f05/cart-desktop.png) | [cart-mobile.png](file:///home/amirhosein/.gemini/antigravity/brain/b479f7c8-f70e-4962-8adb-faa352e21f05/cart-mobile.png) | حالت خالی سبد بسیار تمیز و واضح با CTA بازگشت به محصولات. |
| **ورود (`/login`)** | [login-desktop.png](file:///home/amirhosein/.gemini/antigravity/brain/b479f7c8-f70e-4962-8adb-faa352e21f05/login-desktop.png) | [login-mobile.png](file:///home/amirhosein/.gemini/antigravity/brain/b479f7c8-f70e-4962-8adb-faa352e21f05/login-mobile.png) | فرم موبایل/رمز با لوگوی رسمی آرتمان شوز و بخش بازیابی حساب قدیمی تلگرام. |
| **مدیریت (`/admin` غیرلاگین)** | [admin-desktop.png](file:///home/amirhosein/.gemini/antigravity/brain/b479f7c8-f70e-4962-8adb-faa352e21f05/admin-desktop.png) | [admin-mobile.png](file:///home/amirhosein/.gemini/antigravity/brain/b479f7c8-f70e-4962-8adb-faa352e21f05/admin-mobile.png) | مسدودسازی درست دسترسی غیرمجاز با صفحهٔ «دسترسی غیرمجاز». |

*(نمای داخلی صفحات احرازشدهٔ `/admin/*` بدون نشست ادمین آزمایشی در این ممیزی خواندنی تصویربرداری نشد.)*

---

## ۶. فهرست باگ‌ها و مشکلات (اولویت P0 تا P3)

### P0 — بحرانی (مانع بهره‌برداری تجاری)
1. **نشت تاریخی `.env` در Git و چرخش‌نشدن کلیدها:** فایل `.env` در تاریخچهٔ Git (`4294669` تا `12d6187`) وجود دارد. در Vercel نیز `TELEGRAM_BOT_TOKEN` و `DATABASE_URL` حدود **۴۲۷ روز پیش** ساخته شده‌اند و هنوز تعویض نشده‌اند.
2. **کرش رانتایم `/admin/users` روی کوپن امتیازی (`minOrders: null`):** در `src/app/admin/users/page.tsx` (~خطوط ۷۸۸–۸۰۲)، متد `c.minOrders.toLocaleString("fa-IR")` بدون بررسی `null` صدا زده می‌شود که برای هر مشتری دارای کوپن `POINTS_AUTO` باعث سقوط کل صفحه می‌شود.

### P1 — بالا (امنیت، منطق کسب‌وکار، خرابی صفحه و SEO)
3. **دور زدن دسترسی `ADMIN` در `GET /api/admin/products/[id]`:** `src/app/api/admin/products/[id]/route.ts:53-86` فاقد `requireAuth(req, true)` است و `src/middleware.ts` فقط ورود را بررسی می‌کند (نه نقش `ADMIN`).
4. **بادکردن مصنوعی موجودی در لغو سفارش پیش‌فروش:** `src/lib/credit.ts:163-173` (`releaseOrderReservationsOnce`) هنگام لغو، موجودی تمام اقلام دارای `sizeId` را افزایش می‌دهد حتی اگر پیش‌فروش بوده و اصلاً کسر نشده باشند.
5. **خرابی تصاویر و موجودی در `/admin/products`:** صفحهٔ `src/app/admin/products/page.tsx` فیلدهای `product.image` و `product.stock` را در ریشه می‌خواند که در `GET /api/admin/products` موجود نیستند (KPI «موجود در انبار» همیشه صفر و همه کارت‌ها `📸`).
6. **ریسک سقف ۴.۵MB درخواست Serverless در آپلود Base64:** `src/app/api/admin/upload/route.ts` فایل تا ۵MB را به Base64 (~۶.۷MB) تبدیل می‌کند که در ذخیرهٔ محصول می‌تواند روی Vercel خطای Payload Too Large بدهد و DB را حجیم کند.
7. **خطای Hydration (`React #418`) روی موبایل `/`:** در Chromium Headless با عرض `360px` خطای `#418` روی صفحهٔ اصلی ثبت شد.
8. **صفحهٔ سفارشی ۴۰۴ بی‌اثر:** `src/app/_not-found.tsx` به‌دلیل پیشوند `_` نادیده گرفته می‌شود؛ باید به `src/app/not-found.tsx` منتقل شود.
9. **نبود زیرساخت SEO و آنالیتیکس پیش از تبلیغات:** فایل‌های `src/app/sitemap.ts` و `src/app/robots.ts` وجود ندارند (`404` زنده)، `products/[id]` کلاینت‌محور و بدون `generateMetadata`/JSON-LD است، و هیچ آنالیتیکس/UTM متصل نیست.
10. **برچسب‌های هاردکدشده بدون دادهٔ واقعی فروش:** عبارات «پرفروش عمده» و «محبوب فروشگاه‌ها» در `Hero/index.tsx` و `ArtmanGsapShowcase.tsx` به دادهٔ واقعی `OrderItem` متصل نیستند.
11. **عبارت ممنوعه و مغایرت‌های واژه‌نامه:** `src/app/redesign-preview/page.tsx:76` عبارت «تک‌رنگ»، `src/components/Home/WholesaleStory.tsx:9` عبارت «بسته‌های ۱۰ یا ۱۲ جفتی» به‌جای «کارتن‌های ۱۰ یا ۱۲ جفتی»، `src/components/Admin/AdminShell.tsx:221,290` عبارت `ARTMan Studio` به‌جای `آرتمان شوز`، و `src/app/admin/products/page.tsx:396` واحد «عدد» به‌جای «کارتن»/«جفت» دارد.

### P2 — متوسط
12. نبود State Machine در `src/services/order.service.ts:168-252` برای منع بازگشت از `CANCELLED` به `DELIVERED`.
13. پذیرش POST بدون هدر در `src/app/api/telegram/bot/route.ts:21-31` در صورت خالی بودن `TELEGRAM_WEBHOOK_SECRET`.
14. نبود Rate Limit روی `POST /api/auth/recovery` (`src/app/api/auth/recovery/route.ts:40-104`).
15. نمایش نادرست `customerAddress`/`note` به‌جای `address`/`notes` در کشوی داشبورد `src/app/admin/page.tsx`.
16. فلش پیام «دسترسی غیرمجاز» حین لود در `src/app/admin/products/new/page.tsx` (`loading = false` هاردکدشده).
17. ذخیره‌نشدن مقدار خالی `telegramBot` در `src/app/api/admin/settings/route.ts:177-180`.
18. باقی‌ماندن پالت/استایل قدیمی در `error.tsx`، `telegram-webapp/page.tsx`، `OtpAuthForm.tsx` و `redesign-preview/**`.
19. مسدودشدن کاتالوگ عمومی `/products` تا پایان `useAuth().loading` و کوچک‌بودن دکمهٔ رنگ (`24–28px`) در `SingleShoe.tsx`.
20. اصطلاحات فنی خام (`OTP`, `TG:`, `.env`, `اسنپ‌شات`) در پنل مدیر و ایمیل شخصی `amirmi951@gmail.com` در فوتر.
21. نبود صفحات اعتماد، شرایط فروش/ارسال باربری، FAQ و دکمهٔ پشتیبانی مستقیم در مسیر خرید.
22. نبود دکمهٔ «سفارش مجدد» در `/orders`، ورودی دستی کد کمپین در سبد و ذخیرهٔ نشانی پیش‌فرض در پروفایل.

### P3 — جزئی
23. نبود هدر `Idempotency-Key` صریح روی `POST /api/orders` و عدم نرمال‌سازی ارقام فارسی در regex شماره تماس `src/app/api/orders/route.ts:132`.
24. اندپوینت بلااستفادهٔ `/api/admin/loyalty-rules` در UI مدیریت.
25. بازگرداندن `destinationChatIdSnapshot` خام در پاسخ `POST /api/admin/telegram/notifications/[id]/reassign`.
26. مهاجرت تگ‌های خام `<img>` (۹ هشدار ESLint) به `next/image` و افزودن `noindex` به `/redesign-preview/**`.
27. ریزه‌کاری‌های نگارشی/نیم‌فاصله (`رد شده`↔`ردشده`، `صفحه اصلی`↔`صفحهٔ اصلی`، `#{id}` انگلیسی و ایموجی `⚠️`).

---

## ۷. وضعیت امنیت و زیرساخت

### مقایسهٔ تغییرات Codex و Antigravity
- **الگوی Codex** (`docs/team/agents/commerce.toml`, `quality.toml` و کامیت‌های پیشین `abcd634`, `12d6187`, `bb6de82`): پایه‌گذاری معماری کارتن، مدل داده، Auth مستقل و پکیج `redesign`.
- **الگوی Antigravity** (`.agents/agents/*`, `.agents/rules/*`, کامیت‌های `533266a` و `0040b71`): اضافه کردن نقش‌های `artman-marketing` و `artman-content-editor`، یکپارچه‌سازی `AdminShell`، ارتقای تصاویر محصولات و حذف ۴ لینک خراب پروفایل (`0040b71`).

### وضعیت متغیرهای محیطی Vercel (فقط نام کلیدها، بدون مقدار)
| نام متغیر | وضعیت در Vercel | سن / محیط | وضعیت امنیتی |
|---|---|---|---|
| `DATABASE_URL` | موجود (Secret) | **۴۲۷ روز** (Dev/Prev/Prod) | 🔴 نیازمند چرخش (پس از نشت تاریخی `.env`) |
| `DATABASE_URL_UNPOOLED` | موجود (Config) | ۴۲۵ روز (Dev) / ۲ روز (Prev branch) | 🟡 تبدیل به Secret + چرخش |
| `TELEGRAM_BOT_TOKEN` | موجود (Secret) | **۴۲۷ روز** (Dev/Prev/Prod) | 🔴 توکن قدیمی است؛ **تعویض نشده** |
| `SESSION_SECRET` | موجود (Secret) | ۲ روز (Prod/Prev) | ✅ جدید است |
| `NEXT_PUBLIC_ADMIN_USER_ID` | موجود (Config) | ۴۲۷ روز | 🟡 بررسی و در صورت عدم نیاز حذف شود |
| `NEXT_PUBLIC_APP_URL` | موجود (Config) | ۴۲۷ روز | 🟡 با دامنهٔ رسمی جایگزین شود |
| `OTP_SMS_PROVIDER` / `OTP_EMAIL_PROVIDER` / `OTP_REAL_SEND_ENABLED` | موجود (Config) | ۲ روز (Prod/Prev) | ⚪ برای فعال‌سازی واقعی نیاز به تأیید مالک |
| `LEGACY_TELEGRAM_AUTH_ENABLED` / `LEGACY_TELEGRAM_ADMIN_SYNC` | موجود (Config) | ۲ روز (Prod/Prev) | ✅ گیت‌شده |
| `TELEGRAM_WEBHOOK_SECRET` | **ناموجود** | — | 🔴 الزامی پیش از فعال‌سازی ربات |
| `TELEGRAM_BOT_USERNAME` | **ناموجود** | — | 🔴 الزامی برای لینک اتصال اپراتور |
| `TELEGRAM_BOT_WEBHOOK_ENABLED` / `TELEGRAM_REAL_SEND_ENABLED` | **ناموجود** | — | 🔴 الزامی برای ارسال اعلان واقعی |

---

## ۸. موارد باقی‌مانده از SRS و PLAN

بر اساس `design/SRS.md` و `docs/team/PLAN.md`:
- **SRS / N04 (عملکرد و بکاپ):** آزمون بار ۵۰ کاربر هم‌زمان (هدف `< 2s`) و استراتژی بکاپ روزانه + تست بازیابی دیتابیس Neon انجام نشده است.
- **SRS / پرسش‌های باز تجاری:** تأیید نهایی دامنهٔ رسمی، ایمیل سازمانی، شرایط دقیق ارسال باربری و کرایه، قواعد لغو/مرجوعی پس از ارسال، و واحد رسمی قیمت/حداقل سفارش عمده.
- **SRS / F07 & F08 (چک و اعتبار):** تصمیم مالک دربارهٔ نگه‌داشتن یا بازنشستگی کامل بخش‌های قدیمی `CreditTierRule` و `CheckSubmission`.
- **PLAN (فاز نهایی تجاری):** ثبت Webhook واقعی تلگرام پس از تعویض توکن، اتصال Object Storage (مثل Vercel Blob) به‌جای آپلود Base64، و اجرای مجدد E2E کامل روی PostgreSQL موقت.

---

## ۹. تفکیک اقدامات: Agentها در برابر مالک کسب‌وکار

| کارهای تیم Agentها (بدون نیاز به مالک) | اقداماتی که به مالک (Owner) نیاز دارند |
|---|---|
| رفع کرش P0 در `/admin/users` (`minOrders: null`) | چرخش فوری `TELEGRAM_BOT_TOKEN` در `@BotFather` (باطل کردن توکن قدیمی) |
| افزودن `requireAuth(req, true)` به `GET /api/admin/products/[id]` و بررسی نقش در middleware | چرخش رمز/URL دیتابیس Neon (`DATABASE_URL`) و حذف دسترسی قدیمی |
| اصلاح باگ موجودی لغو پیش‌فروش (`releaseOrderReservationsOnce`) | تنظیم `TELEGRAM_WEBHOOK_SECRET`, `TELEGRAM_BOT_USERNAME`, `TELEGRAM_BOT_WEBHOOK_ENABLED`, `TELEGRAM_REAL_SEND_ENABLED` در Vercel |
| اصلاح نمایش تصویر/موجودی `/admin/products` و کشوی داشبورد | تأیید دامنهٔ رسمی، ایمیل سازمانی، ساعات کاری و شماره/کانال پشتیبانی |
| تبدیل `_not-found.tsx` به `not-found.tsx` + افزودن `sitemap.ts`/`robots.ts`/JSON-LD | ارائهٔ اطلاعات واقعی ارسال (باربری‌ها، بازه آماده‌سازی، کرایه) و شرایط فروش/لغو |
| رفع خطای Hydration `#418` موبایل در `/` | تأیید انتقال آپلود تصاویر به Object Storage (مثلاً Vercel Blob) |
| اصلاح مغایرت‌های واژه‌نامه (`VOICE_AND_GLOSSARY.md`) و برچسب‌های هاردکدشده | تأیید صریح هرگونه کمپین تخفیف، قیمت، کد پروموشن و ارسال پیام واقعی به مشتریان |
| افزودن دکمهٔ «سفارش مجدد»، آنالیتیکس/UTM و انتقال آپلود به Blob | ثبت نهایی Webhook تلگرام و انجام تست اتصال اپراتور/گروه |

---

## ۱۰. نقشهٔ راه مرحله‌بندی‌شده تا شروع فروش واقعی

| مرحله | زمان تخمینی | مسئول | خروجی و معیار پایان |
|---|---|---|---|
| **فاز ۱: امن‌سازی و رفع باگ‌های P0/P1** | ۱–۲ روز | مالک + `coordinator` + `artman-admin-designer` | چرخش کلیدهای Neon/Telegram، رفع کرش `/admin/users`، بستن `GET /api/admin/products/[id]`، اصلاح لغو پیش‌فروش و `/admin/products`. |
| **فاز ۲: پایداری تولید، آپلود و Hydration** | ۱–۲ روز | `coordinator` + `artman-shop-designer` | انتقال آپلود به Vercel Blob، رفع React #418، انتقال `not-found.tsx`، تکمیل `src/app/sitemap.ts`/`robots.ts`/JSON-LD و افزودن state machine سفارش. |
| **فاز ۳: آماده‌سازی اعتمادسازی و محتوا** | ۱–۲ روز | مالک + `artman-marketing` + `artman-content-editor` | درج دامنه و کانال پشتیبانی رسمی، صفحات شرایط ارسال/فروش/FAQ، اصلاح واژه‌نامه و حذف برچسب‌های هاردکدشده. |
| **فاز ۴: اتصال تلگرام، آنالیتیکس و آزمون پذیرش نهایی** | ۱ روز | مالک + `shoes-acceptance` | ثبت متغیرها و Webhook تلگرام، تست ارسال آزمایشی، اجرای کامل `artman_v2_e2e.test.mjs` روی PG موقت و گرفتن تأیید نهایی. |
| **فاز ۵: راه‌اندازی نرم (Soft Launch) و تبلیغات** | پیوسته | مالک + `artman-marketing` | پایش ۴ KPI اصلی (تکمیل سفارش، رهاسازی سبد، میانگین کارتن، خرید تکراری) و سپس شروع کمپین تبلیغاتی. |

*(تخمین کل تا شروع فروش واقعی مطمئن: **۴ تا ۷ روز کاری** مشروط به انجام سریع چرخش کلیدها و ارائهٔ اطلاعات تجاری از سمت مالک.)*

---

## ۱۱. اعلام جداگانه آمادگی (GO / NO-GO)

| حوزه | وضعیت | دلیل خلاصه |
|---|---|---|
| **آمادگی فنی (Technical Readiness)** | **NO-GO (مشروط — نزدیک به GO)** | هستهٔ فروشگاه و API سالم است، اما کرش P0 `/admin/users`، خرابی نمایش `/admin/products`، باگ موجودی لغو پیش‌فروش، خطای Hydration `#418` و نبود E2E تأییدشده مانع تایید فوری است. |
| **آمادگی امنیتی (Security Readiness)** | **NO-GO** | نشت تاریخی `.env` در Git، چرخش‌نشدن `TELEGRAM_BOT_TOKEN` و `DATABASE_URL` (۴۲۷ روزه)، نبود گارد ادمین در `GET /api/admin/products/[id]` و نبود `TELEGRAM_WEBHOOK_SECRET`. |
| **آمادگی تجاری (Commercial Readiness)** | **NO-GO** | نبود دامنهٔ رسمی، SEO کامل (`sitemap`/`robots`/PDP metadata)، آنالیتیکس/UTM، صفحات اعتماد/ارسال، ایمیل/شماره پشتیبانی رسمی و متغیرهای فعال تلگرام. |

---

## ۱۲. سه اقدام بعدی با بیشترین تأثیر

1. **چرخش فوری کلیدهای افشاشده + تنظیم متغیرهای تلگرام روی Vercel (اقدام مالک):** باطل کردن توکن قدیمی `@BotFather`، چرخش `DATABASE_URL` در Neon و ست کردن `TELEGRAM_WEBHOOK_SECRET`، `TELEGRAM_BOT_USERNAME`، `TELEGRAM_BOT_WEBHOOK_ENABLED` و `TELEGRAM_REAL_SEND_ENABLED`.
2. **رفع ۴ باگ بحرانی کد در یک اسپرینت کوتاه (اقدام تیم فنی):** کرش `minOrders: null` در `/admin/users`، افزودن `requireAuth(req, true)` در `GET /api/admin/products/[id]`، اصلاح آزادسازی موجودی پیش‌فروش در `releaseOrderReservationsOnce` و اصلاح نمایش تصویر/موجودی در `/admin/products`.
3. **تکمیل زیرساخت تبلیغات و تجربهٔ کاربری (SEO + Hydration + Not Found):** رفع خطای `React #418` در موبایل `/`، تبدیل `_not-found.tsx` به `not-found.tsx`، افزودن `sitemap.ts`/`robots.ts`/متادیتای سروری محصول و انتقال آپلود تصاویر از Base64 به Vercel Blob.
