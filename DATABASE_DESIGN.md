# مستند طراحی دیتابیس NOKAM Coffee Roasters

این سند ساختار کامل دیتابیس PostgreSQL (هدف: Supabase)، روابط جداول، سیاست‌های امنیت سطری (RLS)، سطوح دسترسی `REVOKE`/`GRANT`، داده‌های اولیه محصولات، عملیات حساس سمت سرور و رویه‌های امن عملیاتی را برای تبدیل فروشگاه **NOKAM Coffee Roasters** به یک فروشگاه Full-Stack مستند می‌کند.

> **وضعیت اجرا (Pre-Deployment Static Audit):** اصلاحات امنیتی و رفع اشکال‌های حسابرسی کامل پیش از استقرار روی فایل‌های `001_initial_schema.sql` و `004_order_rpc.sql` (و تست‌های اعتبارسنجی متناظر) اعمال شده است. تمام فایل‌ها به‌صورت ایستا بازبینی شده‌اند و هنوز روی هیچ پروژه Supabase یا موتور PostgreSQL اجرا نشده‌اند.

---

## ۱. نمودار روابط جداول (ERD)

```text
auth.users (Supabase Auth — مدل هویت الزامی مبتنی بر ایمیل)
   │
   │ 1 : 1 (id PK/FK, ساخت خودکار با handle_new_user و همگام‌سازی ایمیل با sync_profile_email_from_auth)
   ▼
profiles (id, full_name, email, phone, role, preferred_roast, preferred_brew_method, tasting_note_preference, created_at, updated_at)
   │
   ├── 1 : N ──▶ addresses (id, user_id, full_name, phone, province, city, postal_code, address, is_default, created_at, updated_at)
   │
   ├── 1 : N ──▶ cart_items (id, user_id, product_id, variant_id, quantity, created_at, updated_at)
   │                [FK ترکیبی (variant_id, product_id) ──▶ product_variants(id, product_id)]
   │
   ├── 1 : N ──▶ orders (id, user_id, order_number, idempotency_key, idempotency_request_hash, status, subtotal, shipping_cost, total, shipping_*, notes)
   │                │  [UNIQUE (user_id, idempotency_key) + UNIQUE (id, user_id)]
   │                │
   │                ├── 1 : N ──▶ order_items (id, order_id, product_id, variant_id, product_name, weight, sku, unit_price, quantity, total_price)
   │                │
   │                └── 1 : N ──▶ payments (id, order_id, user_id, provider, idempotency_key, gateway_session_id, transaction_ref_id, amount, currency, status)
   │                                 [FK ترکیبی (order_id, user_id) ──▶ orders(id, user_id) + Trigger تطابق مبلغ و حداکثر ۱ پرداخت verified]
   │
   └── 1 : N (nullable FK) ──▶ contact_messages (id, user_id, name, email, subject, message, status, created_at, updated_at)

products (id, legacy_key, name, slug, short_description, description, category, categories[], roast_level, origin, processing_method, tasting_notes[], brew_recommendation, featured_rank, image_url, image_alt, is_active)
   │
   ├── 1 : N ──▶ product_variants (id, product_id, weight, weight_full_label, price, stock, sku, is_active)
   │                │  [UNIQUE (product_id, weight) + UNIQUE (id, product_id)]
   │                ├──▶ cart_items (variant_id, product_id)
   │                └──▶ order_items.variant_id (ON DELETE SET NULL + snapshot preserved)
   │
   └──▶ order_items.product_id (ON DELETE SET NULL + snapshot preserved)

newsletter_subscribers (id, email [case-insensitive unique], status, created_at, updated_at)
```

---

## ۲. شرح فایل‌های Migration و ساختار جداول

### فایل‌های Migration
- `supabase/migrations/001_initial_schema.sql`: تعریف extension، توابع trigger زمان/امنیت با `SET search_path = public, pg_catalog`، توابع همگام‌سازی و حفاظت از `profiles`/`orders`/`payments`، sequence شماره سفارش، هر ۱۰ جدول اصلی و `REVOKE ALL` اجرای مستقیم روی توابع داخلی trigger.
- `supabase/migrations/002_rls_policies.sql`: فعال‌سازی RLS روی تمام ۱۰ جدول، تفکیک `REVOKE`/`GRANT` در سطح جدول، ستون و Sequence (با درنظر گرفتن پیش‌فرض‌های Supabase)، توابع `is_admin()` و `current_profile_role()` بدون دسترسی `anon`، و سیاست‌های تفکیک‌شده برای `anon`، `authenticated` و `admin`.
- `supabase/migrations/003_seed_products.sql`: Seed شش محصول اصلی NOKAM و ۱۰ وزن متناظر دقیقاً مطابق `src/data/shopCoffees.ts` با `ON CONFLICT DO NOTHING` برای ایمنی کامل در اجرای مجدد تولیدی.
- `supabase/migrations/004_order_rpc.sql`: تابع‌های `public.generate_order_number()` (محدود به `service_role`/زمینه داخلی امن) و `public.place_order(...)` با اعتبارسنجی سخت‌گیرانه JSON، اثرانگشت SHA-256 برای Idempotency، قفل‌گذاری بدون Deadlock، کسر اتمی موجودی و پاک‌سازی سبد.

### توضیح نکات کلیدی جداول و قیدها

1. **`profiles` و مدل هویت ثبت‌نام (Signup Identity Model)**
   - مدل احراز هویت رسمی NOKAM **مبتنی بر ایمیل در Supabase Auth** است (ثبت‌نام بدون ایمیل مثل Phone-Only بدون ایمیل پشتیبانی نمی‌شود).
   - ستون `email` در `profiles` دارای قید `email = lower(btrim(email))` همراه با Regex اعتبارسنجی است و توسط کاربر قابل تغییر نیست؛ هم با `GRANT UPDATE (full_name, phone, preferred_roast, preferred_brew_method, tasting_note_preference)` و هم با Trigger `trg_profiles_prevent_escalation` (`SECURITY INVOKER` با بررسی دوگانه `current_user` و `COALESCE(auth.role(), '')`) مسدود شده است.
   - تابع `handle_new_user()` پیش از بررسی حداقل طول ۲ کاراکتر، نام مشتق‌شده را با `btrim(left(derived_name, 120))` برش و تمیزکاری می‌کند تا برش ۱۲۰ کاراکتری هرگز باعث نقض قید `CHECK (char_length(btrim(full_name)) >= 2)` نشود.
   - تغییر ایمیل تأییدشده در `auth.users` به‌صورت یک‌طرفه توسط Trigger `on_auth_user_email_updated` (`sync_profile_email_from_auth` به‌صورت `SECURITY DEFINER` با مالکیت `postgres`) به `public.profiles` منتقل می‌شود.

2. **`products` و `product_variants`**
   - قید `chk_products_category_in_categories` تضمین می‌کند دسته اصلی (`category`) همواره عضو آرایه `categories` باشد.
   - فرمت وزن در `product_variants` و `order_items` با `CHECK (weight ~ '^[1-9][0-9]{0,3}(g|kg)$')` اعتبارسنجی می‌شود تا ضمن حفظ کامل وزن‌های فعلی فرانت‌اند (`'250g'` و `'1kg'`)، افزودن بسته‌های آینده (مثل `'500g'` یا `'2kg'`) بدون نیاز به تغییر Schema ممکن باشد.
   - قید `UNIQUE (id, product_id)` روی `product_variants` امکان اتصال کلید خارجی ترکیبی از `cart_items` را فراهم می‌کند.

3. **`addresses`**
   - خصوصی برای مالک ردیف (`auth.uid() = user_id`)؛ مدیران فروشگاه دسترسی مستقیم به دفترچه آدرس شخصی کاربران ندارند (حریم خصوصی) و اطلاعات ارسال هر سفارش به‌صورت Snapshot داخل `orders` ذخیره می‌شود.

4. **`cart_items`**
   - دارای قید `fk_cart_items_variant_product` روی `(variant_id, product_id)` به `product_variants(id, product_id)` است تا ثبت جفت ناسازگار محصول و وزن توسط کلاینت غیرممکن باشد.

5. **`orders`**
   - یکتایی Idempotency به‌صورت کاربرمحور `UNIQUE (user_id, idempotency_key)` همراه با `idempotency_request_hash` (هش ۶۴ کاراکتری SHA-256) و طول محدود `8..128` کاراکتر تعریف شده است.
   - تمام فیلدهای `shipping_*` دارای حداقل و حداکثر طول دقیق (`full_name`: `2..120`، `phone`: `6..32`، `province`/`city`: `2..100`، `postal_code`: `4..24`، `address`: `5..500`) و `notes` محدود به `500` کاراکتر هستند.
   - Trigger `trg_orders_protect_financials` (`SECURITY INVOKER` با بررسی دوگانه `current_user IN ('postgres', 'supabase_admin') OR (current_user = 'service_role' AND COALESCE(auth.role(), '') = 'service_role')`) علاوه بر ستون‌های مالی و مالکیت، `idempotency_key`، `idempotency_request_hash`، تمام ستون‌های Snapshot ارسال، `notes` و `created_at` را قفل می‌کند، جلوی تغییر مستقیم وضعیت به `'paid'` یا `'refunded'` را از مسیرهای غیراز زمینه امن سرور می‌گیرد، مانع خروج سفارش `'refunded'` به وضعیت‌های دیگر و بازگشت سفارش به `'pending_payment'` می‌شود، مانع ورود سفارش پرداخت‌نشده/لغوشده به مراحل پردازش می‌شود و حتی برای `service_role` وجود رکورد متناظر تأییدشده/بازپرداخت‌شده در `payments` را الزام می‌کند.

6. **`order_items`**
   - نگهداری Snapshot تغییرناپذیر نام محصول، وزن، SKU، قیمت واحد، تعداد و جمع ردیف با `ON DELETE SET NULL` روی مرجع محصول/وزن.

7. **`payments`**
   - علاوه بر `idx_payments_one_verified_per_order` و یکتایی `idempotency_key`/`gateway_session_id`/`transaction_ref_id`، دارای کلید خارجی ترکیبی `(order_id, user_id) REFERENCES orders(id, user_id)` و Trigger `trg_payments_validate_order` (`SECURITY INVOKER`) است که همسان‌بودن `payments.user_id = orders.user_id` و `payments.amount = orders.total` را در سطح دیتابیس اجباری می‌کند. همچنین در عملیات `UPDATE`، ستون‌های `order_id`، `user_id`، `amount` و `currency` تغییرناپذیر هستند، پرداخت `'verified'` فقط می‌تواند در `'verified'` بماند یا به `'refunded'` برود، پرداخت `'refunded'` به هیچ وضعیت دیگری برنمی‌گردد و `status = 'verified'` بدون `verified_at IS NOT NULL` پذیرفته نمی‌شود.

8. **`contact_messages` و `newsletter_subscribers`**
   - هر دو جدول دارای ستون `updated_at` و Trigger `set_updated_at()` هستند تا تغییرات وضعیت رسیدگی به پیام‌ها و اشتراک/لغو اشتراک خبرنامه ثبت شوند.

---

## ۳. سیاست‌های دسترسی (RLS) و سطح `REVOKE`/`GRANT`

پیش از تعریف دستورات، تمام دسترسی‌های پیش‌فرض جداول و Sequenceها در `public` از `PUBLIC`، `anon` و `authenticated` سلب (`REVOKE ALL`) و دسترسی کامل `service_role` برقرار می‌شود:

| جدول / Sequence | `anon` | `authenticated` (کاربر عادی با RLS) | `admin` (با RLS `is_admin()`) |
| --- | --- | --- | --- |
| `profiles` | مسدود (بدون `GRANT`) | `SELECT` و `UPDATE` فقط روی ۵ ستون ترجیحات/نام/تلفن خود (`role` و `email` بدون `GRANT` و قفل با Trigger) | `SELECT` همه پروفایل‌ها |
| `products` / `product_variants` | فقط `SELECT` موارد فعال (`products_select_anon_active` بدون فراخوانی `is_admin()`) | فقط `SELECT` موارد فعال | `SELECT` همه + `INSERT`/`UPDATE`/`DELETE` |
| `addresses` | مسدود | `SELECT`/`INSERT`/`UPDATE`/`DELETE` فقط برای ردیف‌های خود | مسدود (حفظ حریم خصوصی) |
| `cart_items` | مسدود | `SELECT`/`INSERT`/`UPDATE`/`DELETE` فقط برای ردیف‌های خود | مسدود |
| `orders` | مسدود | فقط `SELECT` سفارش‌های خود (`INSERT`/`DELETE` بدون `GRANT` و مسدود) | `SELECT` همه + `UPDATE (status)` (به‌جز `'paid'`/`'refunded'` و مراحل پس از پرداخت برای سفارش پرداخت‌نشده) |
| `order_items` | مسدود | فقط `SELECT` اقلام سفارش‌های خود | `SELECT` همه |
| `payments` | مسدود | **کاملاً مسدود** | فقط `SELECT` برای مغایرت‌گیری |
| `contact_messages` | مسدود (ارسال فقط از Edge Function) | مسدود | `SELECT` همه + `UPDATE (status)` |
| `newsletter_subscribers` | مسدود (ثبت فقط از Edge Function) | مسدود | فقط `SELECT` |
| `order_number_seq` | مسدود | مسدود | مسدود (استفاده فقط داخل توابع `service_role` / `SECURITY DEFINER`) |

### سطوح دسترسی توابع
- `public.is_admin()` و `public.current_profile_role()`: `SECURITY DEFINER` با `SET search_path = public, pg_catalog`؛ اجرا **فقط** برای `authenticated` و `service_role` (از `PUBLIC` و `anon` سلب شده است).
- `public.generate_order_number()`: `SECURITY DEFINER` با `SET search_path = public, pg_catalog`؛ اجرا **فقط** برای `service_role` و فراخوانی داخلی از `place_order()` (از `PUBLIC`، `anon` و `authenticated` سلب شده است).
- `public.place_order(...)`: `SECURITY DEFINER` با `SET search_path = public, pg_catalog`؛ اجرا برای `authenticated` و `service_role` (از `PUBLIC` و `anon` سلب شده است).
- توابع Trigger با **`SECURITY INVOKER`** (`prevent_profile_privilege_escalation`، `validate_payment_order_consistency`، `prevent_order_financial_mutation`): با `SET search_path = public, pg_catalog` و بدون مجوز اجرای مستقیم برای `PUBLIC`، `anon` و `authenticated`. استفاده از `SECURITY INVOKER` عمدی است تا `current_user` در بررسی دوگانه `current_user IN ('postgres', 'supabase_admin') OR (current_user = 'service_role' AND COALESCE(auth.role(), '') = 'service_role')` هویت واقعی فراخواننده را حفظ کند و توسط مالک تابع (`postgres`) پوشانده نشود. (فراخوانی `BEFORE UPDATE` توسط PostgreSQL برای DML مجاز همچنان انجام می‌شود، در حالی که RPC مستقیم مسدود است.)
- سایر توابع Trigger داخلی (`set_updated_at` به صورت `SECURITY INVOKER`؛ `handle_new_user` و `sync_profile_email_from_auth` به صورت `SECURITY DEFINER` تا عملیات سیستمی روی `auth.users` با `current_user = 'postgres'` مجاز باشد): همه با `SET search_path = public, pg_catalog` و بدون مجوز اجرای مستقیم برای `PUBLIC`، `anon` و `authenticated`.

---

## ۴. نقش‌های کاربری و رویه امن ارتقای مدیر (`Admin Bootstrap`)

- در زمان ثبت‌نام، `handle_new_user()` همواره `role = 'customer'` درج می‌کند و `raw_user_meta_data` را نادیده می‌گیرد.
- **ممنوعیت ارتقا بر اساس ایمیل قابل‌ویرایش:** اگرچه اکنون `profiles.email` از سمت کاربر قفل شده است، به‌عنوان یک اصل امنیتی پایدار، ارتقای حساب به مدیر **هرگز نباید فقط با تکیه بر ایمیل درون جدول پروفایل انجام شود**؛ بلکه باید با **UUID معتبر کاربر در `auth.users`** (قابل مشاهده در بخش Authentication داشبورد Supabase) انجام شود:

```sql
-- 1) ابتدا UUID حساب موردنظر را مستقیماً از auth.users بررسی و تأیید کنید:
SELECT id, email, email_confirmed_at
FROM auth.users
WHERE id = '00000000-0000-0000-0000-000000000000';

-- 2) سپس ارتقا را منحصراً بر اساس id (UUID) در محیط SQL Editor / service_role اجرا کنید:
UPDATE public.profiles p
SET role = 'admin'
FROM auth.users u
WHERE p.id = u.id
  AND u.id = '00000000-0000-0000-0000-000000000000'
  AND u.email_confirmed_at IS NOT NULL;
```

---

## ۵. داده‌های Seed اولیه (`003_seed_products.sql`) و بازنشانی محیط توسعه

مقادیر ۶ محصول و ۱۰ وزن دقیقاً مطابق `src/data/shopCoffees.ts` درج می‌شوند:

| شناسه قبلی / Slug | نام محصول | دسته اصلی (دسته‌ها) | رُست | وزن و قیمت | موجودی Seed | تصویر محلی (`image_url`) |
| --- | --- | --- | --- | --- | --- | --- |
| `nokam-no-01` | NOKAM No.01 | Filter (`['Filter']`) | Light Roast | `250g`: `$22.00` · `1kg`: `$76.00` | `25` / `15` | `nokam_no_01_light.webp` |
| `nokam-no-02` | NOKAM No.02 | Filter (`['Filter','Espresso']`) | Medium Roast | `250g`: `$21.00` · `1kg`: `$72.00` | `25` / `15` | `nokam_no_02_medium.webp` |
| `nokam-no-03` | NOKAM No.03 | Espresso (`['Espresso']`) | Dark Roast | `250g`: `$22.00` · `1kg`: `$76.00` | `25` / `15` | `nokam_no_03_dark.webp` |
| `nokam-house-reserve` | NOKAM House Reserve | Specialty (`['Specialty','Filter']`) | Light-Medium Roast | `250g`: `$28.00` | `12` | `nokam_hero_packaging.webp` |
| `nokam-velvet-espresso` | Studio Espresso Blend | Espresso (`['Espresso']`) | Medium-Dark Roast | `250g`: `$24.00` · `1kg`: `$82.00` | `25` / `15` | `nokam_guide_espresso.webp` |
| `nokam-clarity-lot` | Seasonal Filter Lot | Specialty (`['Specialty','Filter']`) | Light Roast | `250g`: `$26.00` | `12` | `nokam_guide_pourover.webp` |

- **ایمنی اجرای مجدد (Production Seed Safety):** فایل `003_seed_products.sql` در هر دو بخش محصولات و وزن‌ها از `ON CONFLICT DO NOTHING` استفاده می‌کند. بنابراین اجرای دوباره آن در محیط عملیاتی هرگز قیمت‌های واقعی، موجودی انبار، SKU، لینک تصاویر یا وضعیت فعال/غیرفعال محصولات را بازنویسی نمی‌کند؛ و با `JOIN` مستقیم روی محصولات موجود (`slug` یا `legacy_key`)، درج وزن‌های جاافتاده نیز بدون خطا انجام می‌شود.
- **بازنشانی داده‌های آزمایشی در محیط توسعه/تست (Development Reset):** در محیط تولید نباید داده‌های کاتالوگ با Migration بازنویسی شوند. اگر در محیط محلی توسعه یا تست نیاز به بازنشانی کامل کاتالوگ و موجودی نمونه دارید، **فقط روی دیتابیس لوکال** پس از پاک‌سازی سفارش‌های تستی از جدول‌های آزمایشی، از اسکریپت مجزای `supabase/seed.sql` (خارج از پوشه `migrations/`) یا بازاجرای دستی `TRUNCATE public.cart_items, public.product_variants, public.products RESTART IDENTITY;` و سپس اجرای `003_seed_products.sql` استفاده کنید (هرگز این دستور را در محیط Production اجرا نکنید).

---

## ۶. ثبت سفارش اتمی سمت سرور (`public.place_order`)

1. بررسی `auth.uid()` و اعتبار کلید `p_idempotency_key` (`8..128` کاراکتر).
2. اعتبارسنجی دقیق ساختار و مقادیر JSON:
   - `p_items`: آرایه غیرخالی با حداکثر ۵۰ ردیف، هر عضو Object شامل `variant_id` (رشته با الگوی UUID) و `quantity` (عدد صحیح مثبت `1..20` و مجموع حداکثر `20` به ازای هر وزن).
   - `p_shipping`: شیء JSON با ۶ فیلد رشته‌ای معتبر (بررسی ایمن در برابر `NULL`/کلید گم‌شده با `IS DISTINCT FROM 'string'` و بررسی صریح `IS NULL` پیش از مقایسه طول) و محدود به طول‌های جدول `orders`.
   - `p_notes`: رشته اختیاری با حداکثر ۵۰۰ کاراکتر.
3. ساخت Payload کانونیکال و محاسبه اثرانگشت SHA-256 (`pg_catalog.sha256`).
4. سریال‌سازی درخواست‌های هم‌زمانِ `(user_id, idempotency_key)` با قفل `pg_advisory_xact_lock` ۶۳بیتی مشتق از SHA-256؛ **بدون اتکا به نبود برخورد هش برای درستی منطق**، زیرا در ادامه هم با جستجوی دقیق `(user_id, idempotency_key)`، هم قید `orders_user_idempotency_unique` و هم `ON CONFLICT ON CONSTRAINT orders_user_idempotency_unique DO NOTHING` درستی کامل تضمین می‌شود. اگر کلید تکراری با Payload متفاوت ارسال شود، درخواست رد (`RAISE EXCEPTION`) می‌شود و اگر Payload یکسان باشد، سفارش اصلی با `deduplicated = true` برگردانده می‌شود.
5. قفل ردیف‌های `product_variants` به ترتیب صعودی UUID (`FOR UPDATE OF pv`) در یک گذر، محاسبه قیمت و هزینه ارسال (`>= $75.00 رایگان، در غیر این صورت $6.00`) و درج اتمی `orders`، `order_items`، کاهش `stock` و پاک‌سازی اقلام از `cart_items`.

---

## ۷. محدودیت‌های فعلی و وضعیت بررسی

- **بازبینی ایستا vs تست اجرایی:** تمام فایل‌های Migration (`001`–`004`)، مستندات و اسکریپت‌های اعتبارسنجی در حسابرسی کامل پیش از استقرار به‌صورت ایستا (Static Audit) بازبینی و اصلاح شده‌اند؛ هیچ اتصال به Supabase یا اجرای SQL روی PostgreSQL انجام نشده است. راستی‌آزمایی اجرایی و تست‌های هم‌زمانی پس از استقرار روی یک پروژه Development تازه انجام خواهند شد.
