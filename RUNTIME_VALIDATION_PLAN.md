# برنامه اعتبارسنجی اجرایی دیتابیس (Phase 2.2 — Runtime Validation Plan)

این سند نقشه کامل تست و راستی‌آزمایی اجرایی (Runtime Validation) برای دیتابیس **NOKAM Coffee Roasters** روی یک پروژه **کاملاً جدید توسعه (Fresh Supabase Development Project)** است.

> **وضعیت فعلی:** این اسکریپت‌ها و مستندات برای اجرای آزمایشی آماده شده‌اند و **هنوز روی PostgreSQL یا Supabase اجرا نشده‌اند**. هیچ ادعایی درباره پاس‌شدن تست‌های Runtime پیش از اجرای واقعی وجود ندارد.

---

## ۱. قوانین ایمنی و پیش‌نیازهای ساخت کاربران آزمایشی

1. **فقط در محیط توسعه (Fresh Dev Project):** این اسکریپت‌ها شامل تغییر موقت کاتالوگ (در `01a`/`01b`)، ثبت سفارش‌های آزمایشی و پاک‌سازی نهایی هستند؛ **هرگز در محیط Production اجرا نکنید.**
2. **محافظت از کلید `service_role`:** کلید `service_role` هرگز نباید در کد فرانت‌اند، فایل‌های `src/` یا متغیرهای `VITE_*` قرار گیرد.
3. **عدم تغییر فایل‌های فرانت‌اند (`src/` و UI).** فایل‌های `001_initial_schema.sql` و `004_order_rpc.sql` (همراه با `DATABASE_DESIGN.md` و اسکریپت‌های اعتبارسنجی) در حسابرسی کامل پیش از استقرار اصلاح و همگام‌سازی شده‌اند.
4. **پیش‌نیاز ساخت ۳ کاربر آزمایشی از طریق Supabase Auth Dashboard یا Auth API (بدون تکیه به درج مستقیم در جداول داخلی GoTrue):**
   - `val-customer-a@nokam-test.local` (همراه با `user_metadata: {"full_name": "Customer A", "role": "admin"}` و ایمیل تأییدشده — برای راستی‌آزمایی واقعی رد متادیتای `admin`)
   - `val-customer-b@nokam-test.local` (ایمیل تأییدشده)
   - `val-admin@nokam-test.local` (ایمیل تأییدشده)

---

## ۲. ماتریس تست‌ها و کانتکست‌های JWT موردنیاز

| شناسه تست | عنوان سناریو | فایل اسکریپت | کانتکست نقش / JWT موردنیاز | نتیجه مورد انتظار |
| --- | --- | --- | --- | --- |
| **T01** | اجرای ترتیبی Migrationها (`001` → `004`) و بررسی RLS روی ۱۰ جدول | `01_schema_and_seed_checks.sql` | `postgres` / `supabase_admin` | هر ۱۰ جدول با `rowsecurity = true` ساخته شوند؛ ۶ Slug و ۱۰ Variant موجود باشند. |
| **T02** | ایمنی اجرای مجدد `003_seed_products.sql` (جداسازی کامل دست‌کاری و بازگردانی) | `01a_seed_rerun_prepare.sql` → `003` → `01b_seed_rerun_verify_and_restore.sql` | `postgres` / `supabase_admin` | تغییر آزمایشی قیمت/`image_url`/`is_active`/`stock` پس از اجرای مجدد `003` حفظ شود، واریانت حذف‌شده دوباره درج گردد و سپس بلافاصله کاتالوگ به حالت تمیز بازگردد. |
| **T03** | بررسی Triggerهای Auth، رد متادیتای `role: 'admin'`، همگام‌سازی ایمیل و ارتقای ادمین با UUID | `01_schema_and_seed_checks.sql` | `postgres` + کاربران واقعی Auth | متادیتای `role: 'admin'` هنگام ثبت‌نام نادیده گرفته شده و `'customer'` شود؛ تغییر ایمیل در `auth.users` به `profiles` منتقل شود؛ ادمین با `auth.users.id` ارتقا یابد. |
| **T04** | دسترسی بازدیدکننده ناشناس (`anon`) به کاتالوگ و مسدودیت منابع خصوصی | `02_rls_and_privilege_checks.sql` | **`anon`** JWT / Role | فقط محصولات و Variantهای `is_active = true` (و Variantهایی که محصول والدشان فعال است) خوانده شوند؛ تمام ۹ جدول خصوصی (شامل `addresses`، `cart_items`، `order_items`)، `is_admin()`، `current_profile_role()`، `generate_order_number()`، `place_order()` و `order_number_seq` رد شوند. |
| **T05** | دسترسی کاربر عادی (`authenticated`)، انزوای بین‌کاربری، `payments`/`contact_messages`/`newsletter_subscribers` و `cart_items` FK | `02_rls_and_privilege_checks.sql` | **`authenticated`** JWT (کاربر A و کاربر B) | کاربر A فقط ردیف‌های خود را ببیند؛ تغییر/حذف آدرس یا سفارش کاربر B بی‌اثر یا رد شود؛ `SELECT` کاربر عادی روی `payments`، `contact_messages` و `newsletter_subscribers` دقیقاً `0` ردیف برگرداند و عملیات نوشتن غیرمجاز با `insufficient_privilege` (یا `0` ردیف RLS در `UPDATE contact_messages`) رد شود؛ جفت ناسازگار `cart_items` با FK رد شود. |
| **T06** | حفاظت از `role` و `email` در `profiles` در لایه `GRANT` و آزمون واقعی Trigger (`SECURITY INVOKER`) با `NULL` claim | `02_rls_and_privilege_checks.sql` | **`authenticated`** + **`service_role` با `NULL` JWT claim** | تغییر `role` یا `email` توسط `authenticated` در لایه `GRANT` رد شود؛ و با شبیه‌سازی نشست `service_role` بدون JWT claim (`auth.role() IS NULL`)، Triggerهای `SECURITY INVOKER` (`trg_profiles_prevent_escalation` و `trg_orders_protect_financials`) از طریق بررسی دوگانه `current_user` + `auth.role()` تغییر غیرمجاز را رد کنند. |
| **T07** | عملیات اختصاصی مدیر (`admin`) و حریم خصوصی آدرس‌ها و سبد خرید | `02_rls_and_privilege_checks.sql` | **`admin`** JWT | مدیر همه سفارش‌ها، پروفایل‌ها، پرداخت‌ها، پیام‌های تماس و مشترکین خبرنامه را بخواند و وضعیت سفارش و `contact_messages.status` را به‌روزرسانی کند، اما به `addresses` و `cart_items` سایر کاربران دسترسی نداشته باشد. |
| **T08** | حفاظت از مالکیت، Snapshot آدرس و فیلدهای مالی سفارش | `02_rls_and_privilege_checks.sql` | **`admin`** و **`authenticated`** | تغییر `total`، `subtotal`، `shipping_*` یا `notes` پس از ثبت سفارش رد شود. |
| **T09** | تغییر غیرمجاز وضعیت پرداخت (`paid` / `refunded` / پرش از `pending_payment` یا `cancelled`) | `02_rls_and_privilege_checks.sql` و `03_order_and_payment_rpc_checks.sql` | **`admin`** و **`service_role`** | حتی ادمین نتواند وضعیت را `'paid'` یا `'refunded'` کند یا سفارش `'pending_payment'`/`'cancelled'` را به `'processing'` ببرد؛ حتی `service_role` بدون رکورد تأییدشده/بازپرداخت‌شده در `payments` نتواند وضعیت را `'paid'` یا `'refunded'` کند. |
| **T10** | ثبت سفارش معتبر `place_order()` + تکرار با همان `idempotency_key` و Payload یکسان | `03_order_and_payment_rpc_checks.sql` | **`authenticated`** JWT (کاربر A و کاربر B) | اولین اجرا `deduplicated = false` و پاک‌سازی سبد؛ تکرار با Payload یکسان همان سفارش را با `deduplicated = true` برگرداند؛ کاربر B با همان کلید سفارش مستقل ثبت کند. |
| **T11** | استفاده مجدد از `idempotency_key` با Payload متفاوت + اعتبارسنجی دقیق JSON | `03_order_and_payment_rpc_checks.sql` | **`authenticated`** JWT | کلید تکراری با Payload متفاوت خطای صریح بدهد؛ ورودی‌های خراب (`1.5`، `-1`، کلید گم‌شده `address` در `p_shipping`، آدرس بالای ۵۰۰ کاراکتر و `notes` بالای ۵۰۰ کاراکتر) با پیام خطای دقیق رد شوند. |
| **T12** | کمبود موجودی (`Insufficient stock`) و Rollback کامل تراکنش | `03_order_and_payment_rpc_checks.sql` | **`authenticated`** JWT | سفارش دوآیتمی با کمبود موجودی آیتم دوم به‌طور کامل Rollback شود (سفارش ثبت نشود، موجودی آیتم اول و سبد دست‌نخورده بمانند). |
| **T13** | یکپارچگی پرداخت و سفارش (`payments` مالکیت، مبلغ، تغییرناپذیری `verified` و سازگاری `refunded`) | `03_order_and_payment_rpc_checks.sql` | **`service_role`** JWT (با پاک‌سازی `sub`) | درج پرداخت با `user_id` متفاوت، `amount <> orders.total`، `verified` بدون `verified_at` یا پرداخت `verified` تکراری رد شود؛ پس از ثبت پرداخت معتبر، تغییر وضعیت سفارش به `'paid'` توسط `service_role` موفق باشد؛ تغییر پرداخت `'verified'` به `'failed'` رد شود؛ و تغییر سفارش به `'refunded'` پیش از `'refunded'` شدن پرداخت رد و پس از آن مجاز باشد. |
| **T14** | هم‌زمانی واقعی `place_order()` با دو نشست موازی | `04_concurrency_place_order.md` + `04a` / `04b` | **۲ نشست هم‌زمان `psql`** یا **۲ درخواست HTTP موازی** | اجرای ترتیبی SQL Editor معتبر نیست؛ در دو نشست هم‌زمان روی `stock = 2` و `quantity = 2`، تنها ۱ سفارش ثبت، موجودی دقیقاً `0` و نشست دوم `deduplicated = true` برگرداند. |

---

## ۳. ترتیب دقیق اجرا روی پروژه Supabase توسعه

1. اجرای Migrationها به ترتیب: `001` → `002` → `003` → `004`.
2. ساخت ۳ کاربر آزمایشی در Supabase Auth Dashboard / API طبق بخش ۱.
3. اجرای `supabase/validation/01_schema_and_seed_checks.sql` (`T01` و `T03`).
4. اجرای چرخه مستقل Seed Rerun (`T02`):
   - `supabase/validation/01a_seed_rerun_prepare.sql`
   - اجرای مجدد `supabase/migrations/003_seed_products.sql`
   - `supabase/validation/01b_seed_rerun_verify_and_restore.sql`
5. اجرای `supabase/validation/02_rls_and_privilege_checks.sql` (`T04` تا `T09`).
6. اجرای `supabase/validation/03_order_and_payment_rpc_checks.sql` (`T10` تا `T13`).
7. اجرای تست هم‌زمانی واقعی (`T14`) طبق `supabase/validation/04_concurrency_place_order.md` با دو ترمینال `psql` هم‌زمان (`04a` و `04b`) یا دو `curl` موازی.
8. اجرای `supabase/validation/99_cleanup_dev_test_data.sql` برای پاک‌سازی داده‌های آزمایشی و بازیابی کامل محصولات و واریانت‌ها.
