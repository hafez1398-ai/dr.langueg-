# LINGUA AI — پلتفرم هوشمند یادگیری زبان انگلیسی برای فارسی‌زبانان

> یک اکوسیستم کامل یادگیری انگلیسی: تعیین سطح هوشمند ۷ مهارتی، برنامهٔ روزانهٔ تطبیقی، درس‌های تصویری، مرور فاصله‌دار SM-2، آزمایشگاه مکالمه و تلفظ با هوش مصنوعی، معلم خصوصی هوشمند، داستان‌های تعاملی، کلاس‌های معلم و پنل کامل مدیریت.

ساخته‌شده با **Next.js 15 (App Router) + React 19 + TypeScript + Tailwind CSS + SQLite (better-sqlite3)** — رابط کاربری کاملاً RTL و فارسی، با پشتیبانی از حالت روشن/تاریک.

---

## ✨ قابلیت‌ها

### برای زبان‌آموز
| بخش | توضیح |
|---|---|
| **آزمون تعیین سطح** (`/placement`) | ۷ مهارت (واژگان، گرامر، درک مطلب، شنیداری، مکالمه، تلفظ، ساخت جمله) در ۷ مرحله؛ نتیجه: سطح CEFR + نقاط قوت و ضعف + دورهٔ پیشنهادی |
| **داشبورد** (`/dashboard`) | برنامهٔ روزانهٔ تطبیقی، آمادگی برای سطح بعد، پیش‌بینی یادگیری، اعلان‌ها، اهداف روزانه |
| **دوره‌ها** (`/courses`, `/lessons/[id]`) | ۶ سطح CEFR، ۱۵ واحد، ۵۲ درس با بخش‌های متنوع (تصویری، واژگان، گرامر، شنیداری، مکالمه، تمرین) |
| **واژگان** (`/vocabulary`, `/vocabulary/review`) | ۳۰۸ واژهٔ تصویری با تلفظ، مثال و الگوریتم مرور فاصله‌دار SM-2 + پخش صوتی معنی فارسی هنگام انتخاب واژه (قابل روشن/خاموش کردن) |
| **گرامر** (`/grammar`, `/grammar/[slug]`) | ۴۴ مبحث با توضیح فارسی، مثال و آزمون تعاملی + تشخیص خطاهای رایج فارسی‌زبان‌ها |
| **تمرین** (`/practice`) | آزمون‌های تطبیقی بر اساس ضعیف‌ترین مهارت |
| **آزمایشگاه مکالمه** (`/conversation`) | ۱۱ سناریوی نقش‌آفرینی با شخصیت AI، تصحیح لحظه‌ای، پیشنهاد جمله و گزارش عملکرد |
| **آزمایشگاه تلفظ** (`/pronunciation`) | ۳۴ تمرین صداهای دشوار (th, w, ɪ/iː, ...) با تشخیص گفتار مرورگر و امتیازدهی |
| **داستان‌های تعاملی** (`/stories`) | ۵ داستان سطح‌بندی‌شده با ترجمهٔ پاراگرافی، واژگان و آزمون درک مطلب |
| **معلم هوشمند** (`/tutor`) | چت با معلم شخصی‌سازی‌شده که سطح، اهداف و اشتباهاتت را می‌شناسد |
| **پیشرفت** (`/progress`) | نمودار فعالیت، تسلط مهارت‌ها، آمادگی CEFR، خطاهای پرتکرار، دستاوردها |
| **کلاس‌های من** (`/classes`) | پیوستن با کد دعوت و مشاهدهٔ تکالیف |
| **پروفایل** (`/profile`) | هدف روزانه، علاقه‌مندی‌ها، تغییر رمز، تم، صدای انگلیسی و کلید «پخش فارسی معنی واژه‌ها» |

### برای معلم
- `/teacher`: لیست کلاس‌ها با کد دعوت، اعضای کلاس با دقیقهٔ هفتگی/میانگین نمره/زنجیره، ساخت تکلیف از درس‌ها و رصد درصد تکمیل.

### برای مدیر
- `/admin` — داشبورد KPI با نمودار ۱۴ روزه
- `/admin/users` — جستجو/فیلتر، تغییر نقش/وضعیت/طرح/سطح/هدف روزانه + **پروندهٔ کاربر** (مهارت‌ها، درس‌ها، تلاش‌های نمره‌دهی‌شده، گرامر، فعالیت) + بازنشانی رمز عبور (ابطال نشست‌ها)، اعلان مستقیم، ابطال همهٔ نشست‌ها
- `/admin/content` — CRUD کامل واژگان، گرامر (با ویرایشگر سؤال‌ها)، داستان‌ها (پاراگراف/سؤال/انتشار)، تمرین‌های تلفظ + **ویرایشگر بخش‌های درس** (۹ نوع بخش: متن، کارت واژه، انتخاب تصویر، شنیداری، جمله‌سازی، نکتهٔ گرامری، جای خالی، گفتگو، گفتار) با اعتبارسنجی زنده
- `/admin/analytics` — تحلیل روند، دقت مهارت‌ها، خطاهای پرتکرار، نگهداشت واژگان، توزیع سطح
- `/admin/ai` — وضعیت ارائه‌دهندهٔ AI (بدون هیچ کلید/آدرس محرمانه)، مصرف توکن، آزمایش اتصال، سهمیه‌های روزانه
- `/admin/classes` — ساخت کلاس، مدیریت قیمت و **امکانات** طرح‌ها، **اعلان سراسری** (همه/زبان‌آموزان/معلم‌ها) با تاریخچه
- `/admin/settings` — تنظیمات سایت، اعلان سراسری، حالت تعمیر، ثبت‌نام، سهمیه‌ها، پرچم‌های قابلیت، گزارش ممیزی — ذخیره‌سازی merge-safe و اعتبارسنجی‌شده

---

## 🚀 شروع سریع

```bash
npm install
cp .env.example .env.local     # اختیاری — پیش‌فرض‌ها بدون کلید AI هم کار می‌کنند
npm run db:setup               # ساخت دیتابیس SQLite + دادهٔ دمو
npm run dev                    # http://localhost:3000
```

### حساب‌های دمو

| نقش | ایمیل | رمز |
|---|---|---|
| مدیر | `admin@lingua.ai` | `Admin@12345` |
| معلم | `teacher@lingua.ai` | `Teacher@12345` |
| زبان‌آموز | `student@lingua.ai` | `Student@12345` |

> صفحهٔ ورود دکمه‌های ورود سریع دارد.

### اسکریپت‌ها

| دستور | کار |
|---|---|
| `npm run dev` | سرور توسعه روی `0.0.0.0:3000` |
| `npm run build` / `npm start` | نسخهٔ production |
| `npm run typecheck` | بررسی TypeScript |
| `npm test` | اجرای تست‌ها (Vitest) |
| `npm run db:setup` | ریست + seed |
| `npm run db:reset` | فقط ریست |
| `npm run content:check` | اعتبارسنجی سازگاری محتوای درسی (واژگان درس‌ها، پاسخ‌ها، ...) |
| `npx tsx scripts/sync-levels.ts [--apply]` | همگام‌سازی سطح همهٔ کاربران با سطح اثبات‌شده از تمرین (پیش‌فرض dry-run) |
| `npx tsx scripts/reset-level.ts <email\|id> [--apply]` | بازنشانی «شروع از صفر» یک زبان‌آموز به A1 (پیش‌فرض dry-run؛ همان کار `POST /api/level/reset`) |

---

## 🤖 هوش مصنوعی

پیش‌فرض: **موتور محلی قطعی** (`AI_PROVIDER=local`) — بدون هیچ کلید API، همهٔ قابلیت‌ها (مکالمه، معلم، تحلیل خطا، برنامه‌ریزی) با موتور قوانین داخلی و محتوای اختصاصی کار می‌کنند.

برای اتصال مدل زبانی، در `.env.local`:

```env
# OpenAI یا سازگار (OpenRouter, Groq, ...)
AI_PROVIDER=openai
OPENAI_API_KEY=sk-...
OPENAI_MODEL=gpt-4o-mini
# OPENAI_BASE_URL=https://api.openai.com/v1

# یا Anthropic
AI_PROVIDER=anthropic
ANTHROPIC_API_KEY=sk-ant-...
ANTHROPIC_MODEL=claude-3-5-haiku-latest
```

در صورت خطای ارائه‌دهندهٔ خارجی، سیستم به‌صورت خودکار به موتور محلی برمی‌گردد (fallback) تا تجربهٔ کاربر قطع نشود.

---

## 🧠 معماری

```
src/
├── app/
│   ├── (auth)/login, register        # ورود / ثبت‌نام
│   ├── (app)/                        # لایهٔ محافظت‌شده (AppShell)
│   │   ├── dashboard, placement, courses, lessons/[id]
│   │   ├── vocabulary, vocabulary/review, grammar, grammar/[slug]
│   │   ├── practice, conversation, conversation/[scenarioId], conversation/report/[id]
│   │   ├── pronunciation, stories, stories/[id], tutor
│   │   ├── progress, classes, profile
│   │   ├── teacher/                  # نقش معلم/مدیر
│   │   └── admin/                    # نقش مدیر
│   ├── api/                          # REST API (Route Handlers)
│   ├── page.tsx (landing), pricing/
│   └── globals.css                   # توکن‌های طراحی، RTL، حالت تاریک
├── components/                       # ui, app-shell, toast, theme-provider, ...
├── content/                          # محتوای درسی: vocabulary, grammar, curriculum,
│                                     # stories, pronunciation, placement, gamification
├── lib/
│   ├── db/                           # schema, migrate, seed, reset
│   ├── learning/                     # srs (SM-2), mastery, engine, planner
│   ├── ai/                           # provider, tutor, conversation, errors, scenarios, usage
│   ├── audio/pronunciation.ts        # امتیازدهی تلفظ و تشخیص خطاهای فارسی‌زبان‌ها
│   ├── auth.ts, api.ts, middleware.ts, client-api.ts, speech.ts
│   ├── persian.ts, utils.ts, emoji.ts, client-utils.ts
└── middleware.ts                     # محافظت مسیرها (JWT در Edge)
tests/                                # تست‌های واحد (SRS, mastery, engine, utils, persian)
scripts/check-content.ts              # اعتبارسنجی محتوا
```

### API — خلاصهٔ الگو

- پاسخ‌ها همیشه `{ ok: true, data }` یا `{ ok: false, error }` هستند.
- احراز هویت: کوکی JWT (`lingua_session`، HS256 با `jose`)، رمزها با `bcryptjs`. سیاست کوکی هوشمند است: روی HTTPS با `Secure + SameSite=None + Partitioned` (سازگار با iframe و پیش‌نمایش) و روی HTTP با `SameSite=Lax`. اگر مرورگر/محیط جاسازی‌شده اجازهٔ ذخیرهٔ کوکی را ندهد، پاسخ ورود یک توکن JWT هم برمی‌گرداند که در `sessionStorage` (و در صورت مسدود بودن، `localStorage` و `window.name`) نگه داشته می‌شود. توکن در سه حامل فرستاده/پذیرفته می‌شود: هدر `Authorization: Bearer`، هدر `X-Lingua-Token` و در آخرین مرحله پارامتر `?lingua_token=` — تا حتی اگر پروکسی هدرها را حذف کند نشست برقرار بماند. گیت سمت کلاینت (`AuthGate`) نشست را با کوکی یا توکن تأیید می‌کند. همهٔ پاسخ‌های `/api` با `Cache-Control: no-store` برمی‌گردند و HTML با `no-cache` تا هیچ کش واسطه‌ای یک ۴۰۱ قدیمی را بعد از ورود تکرار نکند. CORS برای API توکن‌محور (`Access-Control-Allow-Origin: *` بدون Allow-Credentials) فعال است تا پیش‌نمایش‌های جاسازی‌شده با مبدأ مبهم هم بتوانند درخواست بزنند.
- `withAuth(handler, { roles })` / `withPublic(handler)` + `readJson` + `enforceRateLimit`.
- مسیرهای مدیریتی فقط با `roles: ['admin']`؛ معلم `['teacher','admin']`.
- Rate limit درون‌حافظه‌ای: ثبت‌نام ۱۰/دقیقه، ورود ۲۰/دقیقه، معلم هوشمند ۴۰/دقیقه + سهمیهٔ روزانه، شروع مکالمه ۲۰/دقیقه، پیام مکالمه ۶۰/دقیقه، شروع تعیین سطح ۱۰/۱۰ دقیقه، بازنشانی سطح ۵/۱۰ دقیقه.

### موتور یادگیری

- **SRS (SM-2 سبک‌شده):** `scheduleCard`, `gradeFromAnswer`, `retentionProbability`
- **تسلط مهارتی:** به‌روزرسانی EMA با `recordSkillEvidence(db, uid, skill, score, weight)`؛ `scoreToLevel` فقط سطح هر مهارت را نشان می‌دهد
- **سطح مبتنی بر شواهد (Proof-based):** `src/lib/learning/level.ts` — سطح فقط وقتی بالا می‌رود که همهٔ این پنج شرط با تمرین واقعی کامل شوند: (۱) هر شش مهارت بالای آستانهٔ آمادگی، (۲) امتیاز شواهد کافی (پاسخ تمرین ۱، مرور واژه ۱، تلفظ ۱، هر نوبت مکالمه ۲، هر درس ۱۰، هر داستان ۴)، (۳) حداقل تعداد روز فعال، (۴) بخشی از درس‌های سطح فعلی، (۵) دقت پاسخ‌های اخیر. نرخ‌های لازم در `PROMOTION_RULES` است. مهارت‌های بی‌تمرین با نیمه‌عمر ۹۰ روز افت می‌کنند و اگر سطح دیگر پشتوانه نداشته باشد، به سطح پایه (نتیجهٔ آزمون تعیین سطح) برمی‌گردد. `assessLevel` / `syncUserLevel` و APIهای داشبورد، پیشرفت و me همگام‌اند.
- **شروع از صفر (بازنشانی سطح):** `resetLearnerLevel` + `POST /api/level/reset` + کارت «شروع از صفر» در `/profile` + `scripts/reset-level.ts` (dry-run پیش‌فرض، `--apply` برای اعمال). سطح و کف تعیین سطح (`placement_level`) هر دو A1 می‌شوند، تسلط مهارت‌ها صفر می‌شود و لحظهٔ بازنشانی در `profiles.settings_json.levelReset` (همراه با شمارندهٔ مرور واژگان در آن لحظه) ثبت می‌شود؛ از آن به بعد فقط شواهد جدید در اثبات سطح حساب می‌شوند و سطح تا تمرین واقعی جدید روی A1 می‌ماند (ورود/خروج یا بارگذاری دوبارهٔ برنامه سطح را جلو نمی‌برد). سابقهٔ XP، نشان‌ها و فعالیت‌ها دست‌نخورده می‌ماند. آزمون تعیین سطح تازه یا تغییر دستی سطح توسط مدیر، دروازهٔ بازنشانی را پاک می‌کند.
- **فعالیت و XP:** `logActivity` → `{ xpAwarded, totalXp, streak, longestStreak, newAchievements, leveledUp, levelDown, level }`
- **برنامهٔ روزانه:** `buildDailyPlan` (درس، مرور، گرامر، مکالمه، تلفظ، آزمون روزانه، تعیین سطح) + `markPlanItemDone`
- **دستاوردها:** ۱۹ دستاورد در `content/gamification.ts` و ارزیابی خودکار در `evaluateAchievements`

### پخش فارسی معنی واژه‌ها (قابل روشن/خاموش کردن)

- با روشن بودن این قابلیت، هر بار که زبان‌آموز یک واژه را **انتخاب کند** (باز کردن جزئیات در بانک واژگان، نمایش معنی در کارت واژگان درس، پاسخ‌دادن/آشکار شدن معنی در مرور هوشمند، پاسخ درست در انتخاب تصویر/شنیداری/ساخت جمله، آشکار شدن ترجمهٔ داستان یا مکالمه، و پاسخ تمرین)، **معنی فارسی آن با صدای فارسی مرورگر** (Web Speech API، `/fa-IR`) خوانده می‌شود.
- کلید روشن/خاموش در **نوار بالای همهٔ صفحه‌ها** (دکمهٔ «فارسی» با آیکن بلندگو؛ `data-persian-voice-toggle`) و در **پروفایل → ظاهر و صدا** (`role="switch"`) قرار دارد. انتخاب در `localStorage` با کلید `lingua-fa-voice` ذخیره می‌شود و بین صفحه‌ها/تب‌ها همگام است (`src/lib/persian-voice.ts` + `src/components/persian-voice-provider.tsx`).
- کنار هر معنی فارسی یک دکمهٔ «بشنو» (`SpeakMeaningButton`) هست که **مستقل از حالت خودکار** همان معنی را می‌خواند.
- بدون هیچ کلید API و بدون ارسال متن به سرور: همه‌چیز محلی در مرورگر است. اگر مرورگر **صدای فارسی** نداشته باشد، قابلیت بی‌صدا می‌ماند و هرگز متن فارسی را با صدای انگلیسی نمی‌خواند (`pickVoiceFor` در `src/lib/speech.ts`؛ تست‌ها در `tests/persian-voice.test.ts`).
- صدای انگلیسی موجود (تلفظ واژه‌ها، دکمه‌های `SpeakButton`) دست‌نخورده باقی مانده است.

### نسخهٔ مستقل (Standalone) و تمام‌صفحه

- برنامه یک URL مستقیم و مستقل دارد: همان دامنهٔ عمومی خودش (در Arena/E2B: `https://<port>-<sandboxId>.e2b.app`، یا در استقرار اختصاصی: دامنهٔ شما). این آدرس در `GET /api/app-url` از روی درخواست و محیط سندباکس محاسبه می‌شود (`src/lib/app-origin.ts`) و **هرگز** از `window.location` داخل iframe پیش‌نمایش ساخته نمی‌شود (چون آن آدرس صفحهٔ میزبان است، نه برنامه).
- لینک نسخهٔ مستقل: `<origin>/dashboard#lingua_token=…` — مسیر مستقیم داشبورد؛ توکن نشست در **fragment** URL منتقل می‌شود (به سرور/لاگ/Referer نمی‌رود) و `auth-client` آن را از نوار آدرس حذف می‌کند. برای دامنهٔ اختصاصی می‌توان `APP_PUBLIC_URL` را در `.env.local` تنظیم کرد.
- تمام‌صفحهٔ واقعی (Fullscreen API) فقط وقتی فعال می‌شود که مرورگر اجازه دهد (`document.fullscreenEnabled`)؛ داخل قابی که `allowfullscreen` ندارد، برنامه درخواست تمام‌صفحه نمی‌فرستد و راهنمای نسخهٔ مستقل را نشان می‌دهد (راهنمای کامل در `fullscreen-provider.tsx`).

### دیتابیس (SQLite)

جدول‌ها: `users`, `profiles`, `user_skill_levels`, `courses`, `units`, `lessons`, `lesson_sections`, `vocabulary`, `user_vocabulary`, `grammar_topics`, `user_grammar`, `questions`, `question_attempts`, `placement_sessions`, `lesson_progress`, `conversation_sessions`, `conversation_messages`, `stories`, `story_progress`, `pronunciation_items`, `pronunciation_attempts`, `user_pronunciation`, `tutor_sessions`, `tutor_messages`, `ai_usage_log`, `activity_log`, `achievements`, `user_achievements`, `daily_plans`, `error_patterns`, `classes`, `class_members`, `assignments`, `assignment_submissions`, `plans`, `settings`, `notifications`, `audit_log`.

مسیر پیش‌فرض: `.data/lingua.db` (قابل تغییر با `DATABASE_PATH`). دادهٔ دمو در `seed.ts` تعریف شده و فقط با `db:setup`/`db:seed` وارد می‌شود.

### تنظیمات قابل تغییر از پنل مدیریت

در جدول `settings` با کلیدهای `site`، `limits` و `features` ذخیره می‌شوند و **بلافاصله** اثر می‌گذارند (`src/lib/settings.ts` تنها منبع حقیقت است و هم API و هم UI از آن می‌خوانند). ذخیره‌سازی merge-safe است: فیلدهای ارسال‌نشده و کلیدهای قدیمی حفظ می‌شوند و ورودی‌ها با zod اعتبارسنجی می‌شوند.

- `site.maintenanceMode` → صفحهٔ نگهداری به زبان‌آموزان/معلمان **و ۵۰۳ روی APIهای زبان‌آموز** (مدیران دسترسی دارند)
- `site.announcementFa` → نوار اعلان بالای برنامه
- `limits.registrationOpen` → بستن/باز کردن ثبت‌نام
- `limits.tutorDailyMessages` / `limits.conversationDailySessions` / `limits.maxActiveConversations` → سهمیهٔ **پایهٔ طرح رایگان**؛ طرح‌های `pro`/`premium` ضریب می‌گیرند (×۳/×۱۰ پیام معلم هوشمند، ×۳/×۶ جلسهٔ مکالمه، ×۲/×۴ مکالمهٔ هم‌زمان). طرح منقضی‌شده (`plan_expires_at`) خودکار به رایگان برمی‌گردد.
- `features.*` → علاوه بر پنهان‌کردن بخش‌ها در ناوبری، **APIهای همان قابلیت را برای همهٔ نقش‌ها به‌جز مدیر ۴۰۳ می‌کنند** (`aiTutor→/api/tutor`، `conversationLab→/api/conversation`، `pronunciationLab→/api/pronunciation`، `stories→/api/stories`، `classes→/api/classes`، `showPricing→صفحهٔ تعرفه`)

### مهاجرت‌های پایگاه داده

`src/lib/db/migrate.ts` با `PRAGMA user_version` نسخه‌بندی می‌شود و هنگام باز شدن DB (یک بار در هر پروسه) خودکار اجرا می‌شود: v1 جدول‌های نمره‌دهی سمت سرور، v2 پرچم `is_custom` محتوای مدیر، v3 `lesson_sections.updated_at`، v4 `questions.is_custom`، v5 `users.token_version` (ابطال نشست/بازنشانی رمز)، v6 `vocabulary.is_custom`. `seedContent` غیرمخرب است: UPSERT می‌کند (نه `INSERT OR REPLACE`) و ردیف‌های `is_custom=1` را دست نمی‌زند، پس اجرای دوبارهٔ `db:seed` پیشرفت زبان‌آموزان و محتوای ویرایش‌شدهٔ مدیر را پاک نمی‌کند.

### نمره‌دهی سمت سرور (M1)

- `POST /api/lessons/[id]/grade` پاسخ‌ها را سمت سرور می‌سنجد؛ `GET /api/lessons/[id]` کلید پاسخ‌ها را برنمی‌گرداند (بعد از پاسخ، `correctIndex`/`correctTokens` برمی‌گردد).
- `POST /api/lessons/[id]/complete` فقط `{attemptId, timeSpentSec}` می‌گیرد و نمره/XP/شواهد مهارت را از پاسخ‌های ذخیره‌شده می‌سازد (بدون پاسخ → ۴۰۰، تکرار → ۴۰۹، بازپخش → `xpAwarded: 0`).
- تمرین (`practice_sessions/practice_answers`) و مرور واژگان (`review_receipts` یک‌بارمصرف) هم سمت سرور نمره‌دهی می‌شوند؛ در تعیین سطح `score` ارسالی کلاینت پذیرفته نمی‌شود.

### سلامت سرویس

`GET /api/health` وضعیت DB، نسخهٔ اسکیما، شمارش جدول‌ها، وضعیت ارائه‌دهندهٔ AI و حالت تعمیر را بدون هیچ دادهٔ حساسی برمی‌گرداند.

---

## 🧪 تست و کیفیت

```bash
npm run typecheck      # بدون خطا
npm test               # ۱۰۶ تست واحد (۹ فایل): SRS، تسلط، موتور سطح، نمره‌دهی درس/تمرین/مرور، مهاجرت‌ها، CMS/اعتبارسنجی بخش‌ها، پرچم‌ها/سهمیه‌ها، امنیت seed، برند، فارسی
npm run content:check  # سازگاری محتوا (۰ مشکل)
npm run build          # بیلد production موفق
```

تست‌های یکپارچهٔ زنده (خارج از مخزن، در `/tmp`) روی سرور واقعی: `e2e-grading.mjs` (۵۱ بررسی نمره‌دهی سرور)، `e2e-grading-ui.mjs` (۱۶ بررسی مرورگر)، `e2e-m2.mjs` (۱۰۹ بررسی کنترل مدیر: پرچم‌ها، سهمیهٔ طرح‌ها، CMS، ویرایشگر بخش‌ها، کاربران/رمز/اعلان/ابطال نشست، اعلان گروهی) و `e2e-m2-ui.mjs` (۲۸ بررسی مرورگر صفحات مدیر).

## 📄 مجوز و محتوا

محتوای آموزشی (واژگان، گرامر، داستان‌ها، سناریوها، آزمون تعیین سطح) اختصاصی این پروژه است. تصاویر واژگان به‌صورت ایموجی/آیکون برداری رندر می‌شوند و هیچ وابستگی به سرویس تصویری خارجی وجود ندارد. تلفظ و تشخیص گفتار تنها با Web Speech API مرورگر انجام می‌شود (بدون ارسال صدا به سرور).
