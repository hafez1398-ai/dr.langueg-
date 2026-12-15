# نسخهٔ مستقل LINGUA AI — استقرار روی دامنهٔ اختصاصی

> چرا؟ در محیط فعلی (پیش‌نمایش Arena / سندباکس E2B) برنامه در iframe اجرا می‌شود و «دامنهٔ پیش‌نمایش» سندباکس
> (`https://<port>-<sandboxId>.e2b.app`) از بیرون معمولاً **خصوصی** است: درخواست بدون هدر
> `e2b-traffic-access-token` پاسخ **403** می‌گیرد (E2B Docs → Restricting public access). پس لینک
> `*.e2b.app` در تب جدید مرورگر عادی فقط وقتی کار می‌کند که پلتفرم Arena دسترسی عمومی آن سندباکس را باز کرده باشد یا
> مرورگر از طریق پروکسی خود Arena (همان صفحه) به آن برسد. برای یک URL مستقل **دائمی و عمومی**، برنامه را روی دامنهٔ
> خودت اجرا کن؛ همان کد، همان دیتابیس SQLite، همان احراز هویت JWT.

## ۱) اجرا روی هر سرور لینوکسی با Docker

```bash
cp .env.example .env
# در .env این دو را تنظیم کن:
#   AUTH_SECRET=<یک رشتهٔ تصادفی بلند>
#   APP_PUBLIC_URL=https://lingua.example.com

docker compose up -d --build
docker compose exec lingua-ai npm run db:seed   # فقط بار اول: دادهٔ دمو + حساب‌های دمو
```

برنامه روی پورت `3000` بالا می‌آید؛ یک Reverse Proxy (Caddy/Nginx/Traefik/Cloudflare Tunnel) جلوی آن بگذار تا
`https://lingua.example.com` مستقیم به LINGUA AI برسد.

- مثال Caddy:
  ```
  lingua.example.com {
      reverse_proxy 127.0.0.1:3000
  }
  ```
- دیتابیس SQLite در والیوم `lingua-data` (`/app/.data/lingua.db`) ذخیره می‌شود؛ با `DATABASE_PATH` قابل تغییر است.
- `APP_PUBLIC_URL` همان «مبدأ عمومی» برنامه است: لینک نسخهٔ مستقل (`<origin>/dashboard#lingua_token=…`) از همان
  ساخته می‌شود و کوکی نشست روی HTTPS با `Secure; SameSite=None; Partitioned` تنظیم می‌شود.

## ۲) بدون Docker (Node 22)

```bash
npm ci
npm run build
npm run db:seed        # فقط بار اول
AUTH_SECRET=... APP_PUBLIC_URL=https://lingua.example.com npm run start
```

## ۳) سرویس‌های PaaS (Railway / Render / Fly.io / VPS …)

همان `Dockerfile` را استفاده کن (یا Build: `npm ci && npm run build`، Start: `npm run start`).
متغیرها: `AUTH_SECRET`، `APP_PUBLIC_URL` (دامنهٔ عمومی سرویس)، و در صورت نیاز `OPENAI_API_KEY`/`ANTHROPIC_API_KEY`.
اگر PaaS دیسک دائمی می‌دهد، مسیر `DATABASE_PATH` را به همان دیسک بده (SQLite یک فایل است).

## ۴) لینک نسخهٔ مستقل از داخل برنامه

دکمهٔ «تمام‌صفحه» در حالت قاب پیش‌نمایش، راهنما را باز می‌کند و لینک
`<APP_PUBLIC_URL یا مبدأ درخواست>/dashboard#lingua_token=…` را می‌سازد. این لینک:

- مستقیماً **داشبورد** را باز می‌کند (نه صفحهٔ اصلی یا میزبان)؛
- نشست فعلی را با توکن در fragment (`#lingua_token=…` — هرگز به سرور/لاگ/Referer نمی‌رود) به تب جدید منتقل می‌کند و
  سپس از نوار آدرس پاک می‌شود؛
- در نسخهٔ مستقل (خارج از iframe) دکمهٔ تمام‌صفحه با Fullscreen API واقعی کار می‌کند و خروج با Esc است.

## ۵) نکتهٔ پلتفرم Arena

اگر بخواهی در همان سندباکس Arena این لینک مستقیم کار کند، پلتفرم باید یکی از این دو را انجام دهد:

1. **دسترسی عمومی سندباکس**: در E2B Console → Project → General → «Allow public traffic by default» را روشن
   کند (یا سندباکس با `allowPublicTraffic: true` ساخته شود) تا `https://<port>-<sandboxId>.e2b.app` از هر مرورگری باز شود؛ یا
2. **انتشار مستقل**: کد را از همین ریپو روی دامنه/هاست خودت (با `APP_PUBLIC_URL`) مستقر کند.

این دو مورد از داخل کد برنامه قابل تغییر نیستند.
