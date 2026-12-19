# راهنمای تست هم‌زمانی واقعی `place_order()` (T14 — دو نشست هم‌زمان)

> **هشدار بسیار مهم درباره Supabase Web SQL Editor:**
> اجرای ترتیبی کوئری‌ها در **Supabase Web SQL Editor** به‌هیچ‌وجه تست هم‌زمانی نیست؛ زیرا SQL Editor هر اجرا را به‌صورت خودکار `COMMIT` می‌کند و امکان باز نگه‌داشتن هم‌زمان یک تراکنش بین دو تب وجود ندارد.
> تست هم‌زمانی واقعی (`T14`) **حتماً** باید با یکی از دو روش واقعی زیر اجرا شود:
> 1. **دو نشست هم‌زمان `psql`** (`04a` و `04b` در دو پنجره ترمینال مجزا)، یا
> 2. **دو درخواست HTTP هم‌زمان و موازی** با `curl` علیه Endpoint واقعی Supabase RPC (`/rest/v1/rpc/place_order`).

---

## روش ۱: دو نشست هم‌زمان `psql` با فایل‌های `04a` و `04b`

1. دو ترمینال `psql` متصل به دیتابیس توسعه باز کنید.
2. در **ترمینال ۱** فایل `supabase/validation/04a_concurrency_session_1.sql` را تا قبل از خط `COMMIT;` اجرا کنید (تراکنش قفل `pg_advisory_xact_lock` و کاهش موجودی را باز نگه می‌دارد).
3. هم‌زمان در **ترمینال ۲** فایل `supabase/validation/04b_concurrency_session_2.sql` را اجرا کنید:
   - **رفتار مورد انتظار:** ترمینال ۲ پشت قفل `pg_advisory_xact_lock` **منتظر (Blocked)** می‌ماند و خطا نمی‌دهد.
4. اکنون در **ترمینال ۱** دستور `COMMIT;` را اجرا کنید:
   - **رفتار مورد انتظار پس از Commit:**
     - ترمینال ۱ با `deduplicated = false` و `order_id` یکتا به پایان می‌رسد.
     - ترمینال ۲ بلافاصله آزاد شده و در سطح ایزولاسیون پیش‌فرض `READ COMMITTED`، پس از آزاد شدن `pg_advisory_xact_lock` اسنپ‌شات جدیدی می‌بیند که سفارش Commit‌شدهٔ ترمینال ۱ را شامل می‌شود؛ در نتیجه **همان `order_id` و `order_number`** را با `deduplicated = true` برمی‌گرداند (بدون خطای `23505` و بدون خطای جعلی `Insufficient stock`).
     - موجودی نهایی `NOK-CLAR-250G` دقیقاً `0` شده و تنها **۱ ردیف** در `orders` ثبت شده است.

---

## روش ۲: دو درخواست موازی HTTP به PostgREST (`/rest/v1/rpc/place_order`)

مناسب برای پروژه‌های میزبانی‌شده بدون دسترسی مستقیم `psql`. پس از ورود `val-customer-a@nokam-test.local` و تنظیم موقت موجودی `NOK-CLAR-250G` به `2` در SQL Editor:

```bash
# هرگز کلیدهای محرمانه یا service_role را در کد فرانت‌اند یا متغیرهای VITE_* قرار ندهید.
# هر دو درخواست به‌صورت هم‌زمان (&) با یک کلید idempotency یکسان ارسال می‌شوند:

PAYLOAD='{
  "p_items": [{"variant_id": "<CLARITY_VARIANT_UUID>", "quantity": 2}],
  "p_shipping": {
    "full_name": "Concurrency Tester",
    "phone": "+15550009999",
    "province": "CA",
    "city": "SF",
    "postal_code": "94102",
    "address": "777 Parallel Ave"
  },
  "p_idempotency_key": "val-http-concurrent-0001",
  "p_notes": "Concurrent HTTP check"
}'

curl -s -X POST "${SUPABASE_URL}/rest/v1/rpc/place_order" \
  -H "apikey: ${DEV_ANON_KEY}" \
  -H "Authorization: Bearer ${CUSTOMER_A_JWT}" \
  -H "Content-Type: application/json" \
  -d "${PAYLOAD}" &

curl -s -X POST "${SUPABASE_URL}/rest/v1/rpc/place_order" \
  -H "apikey: ${DEV_ANON_KEY}" \
  -H "Authorization: Bearer ${CUSTOMER_A_JWT}" \
  -H "Content-Type: application/json" \
  -d "${PAYLOAD}" &

wait
```

### نتیجه مورد انتظار روش ۲
- هر دو پاسخ HTTP `200 OK` برمی‌گردانند.
- یک پاسخ `"deduplicated": false` و پاسخ دیگر `"deduplicated": true` است.
- هر دو دارای `order_id` و `order_number` دقیقاً یکسان هستند و موجودی نهایی دقیقاً `0` است.
