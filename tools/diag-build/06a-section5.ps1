
function Run-Section5Security {
  Write-Banner 'بخش ۵: بررسی امنیت'
  $s = $script:Static
  $security = $null; $secrets = $null; $signals = $null; $docs = $null; $configs = $null
  if ($null -ne $s) {
    $security = Get-JsonField $s 'security'
    $secrets = Get-JsonField $s 'secrets'
    $signals = Get-JsonField $s 'signals'
    $docs = Get-JsonField $s 'docs'
    $configs = Get-JsonField $s 'configs'
  }
  $db = $script:DbProbe
  $dbOk = $false
  if ($null -ne $db) { $dbOk = Convert-ToBool (Get-JsonField $db 'ok') }

  Write-Report ''
  Write-Report '۵-۰) اصل: در این گزارش هیچ کلید API، رمز، توکن یا کوکی چاپ یا ذخیره نمی‌شود؛ از فایل‌های env فقط نام کلیدها و برای متغیرهای غیرحساسِ مشخص مقدارشان گزارش می‌شود؛ از اسرار کد فقط مکان و نوع گزارش می‌شود.'

  # ---------- ۵-۱ اسرار ----------
  Write-Report ''
  Write-Report '۵-۱) اسرار و کلیدهای حساس:'
  $authFb = $false
  $demoCredsInUi = $false
  $seedPw = $false
  if ($null -ne $secrets) {
    $hits = Get-JsonArray $secrets 'hits'
    $fb = Get-JsonField $secrets 'fallbackSecret'
    $envExDef = Convert-ToBool (Get-JsonField $secrets 'envExampleDefault')
    $fbLen = 0
    if ($null -ne $fb) { $fbLen = Convert-ToInt (Get-JsonField $fb 'length') 0 }
    $realKinds = @('private-key', 'openai-key', 'anthropic-key', 'google-api-key', 'github-token', 'aws-access-key', 'jwt-literal', 'secret-literal')
    $realHits = @($hits | Where-Object { $realKinds -contains [string](Get-JsonField $_ 'kind') })
    $pwHits = @($hits | Where-Object { [string](Get-JsonField $_ 'kind') -eq 'password-literal' })
    $seedHits = @($hits | Where-Object { [string](Get-JsonField $_ 'kind') -eq 'seed-hash-call' })
    Write-Report ('    کلید/توکن واقعی در سورس: ' + $realHits.Count + ' مورد | رمز ثابت در کد: ' + $pwHits.Count + ' مورد (فقط مکان) | هش رمز در seed: ' + $seedHits.Count + ' مورد | AUTH_SECRET پیش‌فرض در کد: ' + $(if ($fbLen -gt 0) { 'بله (طول ' + $fbLen + ')' } else { 'خیر' }) + ' | .env.example با همان پیش‌فرض: ' + $(if ($envExDef) { 'بله' } else { 'خیر' }))
    if ($realHits.Count -eq 0) { Write-Report '    → هیچ الگوی کلید API واقعی (sk-…, AIza…, ghp_…, AKIA…, BEGIN PRIVATE KEY, JWT) در کد پیدا نشد.' }
    else { Add-Issue -Id 'SEC-HARDCODED-KEY' -Severity 'CRITICAL' -Area 'امنیت' -Title ('کلید/توکن واقعی در سورس: ' + $realHits.Count + ' مورد') -File ([string](Get-JsonField $realHits[0] 'file')) -Line (Convert-ToInt (Get-JsonField $realHits[0] 'line') 0) -Problem ('الگوی کلید واقعی یافت شد: ' + (($realHits | Select-Object -First 5 | ForEach-Object { [string](Get-JsonField $_ 'kind') + ' @ ' + (Get-RelPath ([string](Get-JsonField $_ 'file'))) + ':' + (Convert-ToInt (Get-JsonField $_ 'line') 0) }) -join ' ; ') + ' — مقدار هرگز چاپ نمی‌شود.') -Cause 'نوشتن مستقیم کلید در کد به‌جای env.' -Impact 'سوءاستفاده از کلید و هزینه/دسترسی غیرمجاز.' -Fix 'کلید را فوراً بچرخانید (rotate) و از متغیر محیطی بخوانید.' }
    if ($pwHits.Count -gt 0) {
      $demoCredsInUi = $true
      $pw0 = $pwHits[0]
      Write-Report ('      محل‌های رمز ثابت در کد: ' + (($pwHits | Select-Object -First 8 | ForEach-Object { [string](Get-JsonField $_ 'kind') + ' @ ' + (Get-RelPath ([string](Get-JsonField $_ 'file'))) + ':' + (Convert-ToInt (Get-JsonField $_ 'line') 0) }) -join ' ; '))
    }
    if ($seedHits.Count -gt 0) { $seedPw = $true; Write-Report ('      محل‌های هش رمز در seed: ' + (($seedHits | Select-Object -First 8 | ForEach-Object { (Get-RelPath ([string](Get-JsonField $_ 'file'))) + ':' + (Convert-ToInt (Get-JsonField $_ 'line') 0) }) -join ' ; ')) }
    if ($fbLen -gt 0) {
      $authFb = $true
      Add-Issue -Id 'SEC-AUTH-SECRET-FALLBACK' -Severity 'CRITICAL' -Area 'امنیت' -Title 'AUTH_SECRET پیش‌فرض شناخته‌شده در کد (در نبود env استفاده می‌شود)' -File ([string](Get-JsonField $fb 'file')) -Line (Convert-ToInt (Get-JsonField $fb 'line') 0) -Problem ('در src/lib/auth.ts در صورت تنظیم‌نبودن AUTH_SECRET از یک رشتهٔ ثابت (طول ' + $fbLen + ') برای امضای JWT استفاده می‌شود؛ مقدار در گزارش نمی‌آید.') -Cause 'مقدار پیش‌فرض توسعه برای راحتی اجرا.' -Impact 'بدون AUTH_SECRET واقعی، هر کسی با خواندن سورس می‌تواند توکن JWT معتبر برای نقش admin جعل کند.' -Fix 'در محیط تولید در نبود AUTH_SECRET برنامه را متوقف کنید (fail-fast)؛ مقدار تصادفی ۳۲ بایتی تنظیم کنید؛ هشدار health را در تولید به خطا تبدیل کنید.'
    }
    if ($envExDef) {
      Add-Issue -Id 'SEC-ENV-EXAMPLE-DEFAULT-SECRET' -Severity 'MEDIUM' -Area 'امنیت' -Title '.env.example همان مقدار پیش‌فرض AUTH_SECRET را دارد' -File '.env.example' -Problem 'مقدار AUTH_SECRET در .env.example برابر مقدار پیش‌فرض کد است (نمایش داده نمی‌شود).' -Cause 'کپی‌کردن مقدار پیش‌فرض به نمونه.' -Impact 'ریسک کپی‌شدن مستقیم به تولید بدون تغییر → جعل JWT.' -Fix 'در .env.example مقدار AUTH_SECRET را خالی بگذارید و توضیح دهید مقدار تصادفی لازم است.'
    }
  }
  $envFiles = @($script:EnvFilesFound)
  $hasEnvExample = ($envFiles -contains '.env.example')
  $hasRealEnv = ($envFiles -contains '.env') -or ($envFiles -contains '.env.local') -or ($envFiles -contains '.env.production') -or ($envFiles -contains '.env.production.local')
  Write-Report ('    فایل‌های env موجود: ' + $(if ($envFiles.Count -gt 0) { $envFiles -join ', ' } else { 'هیچ' }) + ' | فایل env واقعی (dotenv محلی/تولید): ' + $(if ($hasRealEnv) { 'دارد' } else { 'ندارد' }))
  if (-not $hasRealEnv -and $script:EnvFilesFound.Count -gt 0) {
    Write-Report '    → AUTH_SECRET و تنظیمات فقط از متغیرهای محیطی سیستم تأمین می‌شوند؛ اگر سرور در پنجره/سرویس دیگری اجرا شود که این متغیر را ندارد، از مقدار پیش‌فرض استفاده می‌شود.'
  }
  if ($null -ne $signals) {
    $hasPwReset = Convert-ToBool (Get-JsonField $signals 'passwordResetEmail')
    Write-Report ('    سرویس ایمیل/بازیابی رمز: ' + $(if ($hasPwReset) { 'موجود' } else { 'وجود ندارد (هیچ nodemailer/SMTP/Reset flow در کد دیده نشد)' }))
    if (-not $hasPwReset) {
      Add-Issue -Id 'SEC-NO-PASSWORD-RESET' -Severity 'MEDIUM' -Area 'امنیت' -Title 'بازیابی رمز عبور (Forgot Password) وجود ندارد' -File 'src/app/api/auth' -Problem 'در کد هیچ مسیر/سرویس بازیابی رمز از طریق ایمیل یافت نشد (نه nodemailer/SMTP و نه route مربوط).' -Cause 'سرویس ایمیل پیاده‌سازی نشده.' -Impact 'کاربری که رمز را فراموش کند برای همیشه قفل می‌شود یا باید مدیر دستی حساب را بازنشانی کند؛ سوءاستفادهٔ کاربران/پشتیبانی را زیاد می‌کند.' -Fix 'مسیر /api/auth/forgot و /api/auth/reset با توکن کوتاه‌عمر و سرویس ایمیل اضافه کنید (یا حداقل صفحهٔ راهنمای تماس با پشتیبانی).'
    }
    $hasPay = Convert-ToBool (Get-JsonField $signals 'paymentGateway')
    Write-Report ('    درگاه پرداخت: ' + $(if ($hasPay) { 'موجود' } else { 'وجود ندارد' }))
    if (-not $hasPay) {
      Add-Issue -Id 'REL-NO-PAYMENT-GATEWAY' -Severity 'MEDIUM' -Area 'انتشار' -Title 'درگاه پرداخت واقعی برای طرح‌های پولی وجود ندارد' -File 'src/app/(app)/pricing' -Problem 'طرح‌های پولی (pro ۲۹۰٬۰۰۰ تومان/۳۰ روز، premium ۵۹۰٬۰۰۰ تومان/۹۰ روز) در pricing/plans نمایش داده می‌شوند اما هیچ درگاه پرداخت (زرین‌پال/آیدی‌پی/استرایپ…) در کد نیست.' -Cause 'فروش/اشتراک واقعی پیاده‌سازی نشده.' -Impact 'کاربر نمی‌تواند طرح بخرد؛ در انتشار عمومی درآمدی وجود ندارد و «طرح پولی» فقط نمایشی است (سوئیچ طرح در پنل مدیریت/seed انجام می‌شود).' -Fix 'قبل از انتشار تجاری: درگاه پرداخت را متصل کنید (create/verify callback + webhook + تغییر plan_expires_at) یا فعلاً صفحهٔ قیمت‌ها را غیرفعال/«به‌زودی» کنید.'
    }
    $certPdf = Convert-ToBool (Get-JsonField $signals 'certificatePdf')
    Write-Report ('    گواهی پایان سطح (PDF/قابلیت): ' + $(if ($certPdf) { 'متن «گواهی پایان» در کد دیده شد — بررسی کنید پیاده‌سازی دانلود واقعی دارد یا فقط متن بازاریابی' } else { 'وجود ندارد' }))
  }
  # متغیرهای env در سرور از روی health
  if ($null -ne $script:Health) {
    $hd = Get-JsonField $script:Health 'data'
    $hWarn = Get-JsonArray $hd 'warnings'
    $hAi = Get-JsonField $hd 'ai'
    $aiProv = [string](Get-JsonField $hAi 'provider')
    $aiConf = Convert-ToBool (Get-JsonField $hAi 'configured')
    Write-Report ('    محیط سرور در حال اجرا (از /api/health): AI provider=' + $aiProv + ' | configured=' + [string]$aiConf + ' | هشدارها=[' + ($hWarn -join ', ') + ']')
    if ($hWarn -contains 'auth_secret_default') {
      Write-Report '    → سرور با AUTH_SECRET پیش‌فرض اجرا می‌شود (ریسک بحرانی جعل توکن — بخش ۳).'
    }
    if ($aiConf) {
      Write-Report '    → ارائه‌دهندهٔ هوش مصنوعی خارجی (LLM) پیکربندی‌شده فعال است؛ کلید آن محرمانه است و هرگز در این گزارش نمی‌آید.'
    } else {
      Write-Report '    → AI خارجی پیکربندی نشده؛ مسیرهای AI با موتور قاعده‌ای محلی اجرا می‌شوند (هزینه/نشت کلید ندارد).'
    }
  }

  # ---------- ۵-۲ احراز هویت و نشست ----------
  Write-Report ''
  Write-Report '۵-۲) احراز هویت، نشست و کنترل دسترسی:'
  if ($null -ne $security) {
    $authSec = Get-JsonField $security 'auth'
    $mw = Get-JsonField $security 'middleware'
    $apiSec = Get-JsonField $security 'api'
    $nextSec = Get-JsonField $security 'nextConfig'
    if ($null -ne $authSec) {
      $cookieOk = (Convert-ToBool (Get-JsonField $authSec 'hasCookieHttpOnly')) -and (Convert-ToBool (Get-JsonField $authSec 'hasBcrypt'))
      Write-Report ('    کوکی نشست: httpOnly=' + [string](Get-JsonField $authSec 'hasCookieHttpOnly') + ' ، SameSite=None(HTTPS)=' + [string](Get-JsonField $authSec 'hasSameSiteNone') + ' ، SameSite=Lax=' + [string](Get-JsonField $authSec 'hasSameSiteLax') + ' ، Secure=' + [string](Get-JsonField $authSec 'hasSecure') + ' ، Partitioned=' + [string](Get-JsonField $authSec 'hasPartitioned') + ' | JWT انقضا=' + [string](Get-JsonField $authSec 'hasJwtExpiry') + ' | طول نشست=' + [string](Convert-ToInt (Get-JsonField $authSec 'sessionDays') 0) + ' روز | token_version=' + [string](Get-JsonField $authSec 'hasTokenVersion') + ' | bcrypt=' + [string](Get-JsonField $authSec 'hasBcrypt'))
      if (-not (Convert-ToBool (Get-JsonField $authSec 'hasCookieHttpOnly'))) {
        Add-Issue -Id 'SEC-COOKIE-NOT-HTTPONLY' -Severity 'HIGH' -Area 'امنیت' -Title 'کوکی نشست httpOnly نیست' -File 'src/lib/auth.ts' -Problem 'در کد کوکی نشست با httpOnly: true ست نمی‌شود.' -Cause 'نبود پرچم httpOnly در cookies.set.' -Impact 'اسکریپت XSS می‌تواند توکن نشست را بخواند و بدزدد.' -Fix 'در کوکی نشست httpOnly: true را تنظیم کنید.'
      }
      if (Convert-ToBool (Get-JsonField $authSec 'hasQueryToken')) {
        Add-Issue -Id 'SEC-TOKEN-IN-QUERY' -Severity 'MEDIUM' -Area 'امنیت' -Title 'پذیرش توکن نشست در پارامتر query (?token=)' -File 'src/lib/auth.ts' -Problem 'کد توکن نشست را علاوه بر هدر/کوکی از پارامتر URL «?token=» هم می‌پذیرد.' -Cause 'سازگاری با پروکسی/E2B که هدرها را حذف می‌کند.' -Impact 'لو رفتن توکن در لاگ‌های دسترسی، تاریخچهٔ مرورگر و Referer؛ نشست ۷ روزه است.' -Fix 'این مسیر را محدود/کوتاه‌عمر کنید، پارامتر token را از لاگ‌ها حذف کنید و به‌سمت فقط هدر/کوکی مهاجرت کنید.'
      }
      if (Convert-ToBool (Get-JsonField $authSec 'hasTokenVersion')) {
        Write-Report '    → ابطال نشست: token_version در JWT هست (با تغییر رمز/خروج می‌توان توکن‌های قبلی را باطل کرد — بررسی کنید خروج هم آن را افزایش دهد).'
      } else {
        Add-Issue -Id 'SEC-TOKEN-NO-REVOKE' -Severity 'MEDIUM' -Area 'امنیت' -Title 'JWT بدون سازوکار ابطال (خروج/تغییر رمز توکن‌های قبلی را باطل نمی‌کند)' -File 'src/lib/auth.ts' -Problem 'در اعتبارسنجی نشست، بررسی token_version/لیست ابطال دیده نشد؛ خروج فقط کوکی را پاک می‌کند.' -Cause 'JWT بی‌حالت (stateless) بدون لیست ابطال.' -Impact 'توکن دزدیده‌شده تا پایان انقضا (۷ روز) معتبر می‌ماند؛ خروج کاربر واقعاً نشست را نمی‌بندد.' -Fix 'فیلد token_version در users اضافه کنید، در JWT و اعتبارسنجی بررسی کنید و در خروج/تغییر رمز افزایش دهید.'
      }
      if (-not (Convert-ToBool (Get-JsonField $authSec 'hasBcrypt'))) {
        Add-Issue -Id 'SEC-PASSWORD-HASH' -Severity 'HIGH' -Area 'امنیت' -Title 'هش امن رمز عبور (bcrypt/argon2) در کد تشخیص داده نشد' -File 'src/lib/auth.ts' -Problem 'در src/lib/auth.ts الگوی bcrypt/argon2 دیده نشد.' -Cause 'احتمالاً هش ساده.' -Impact 'افشای دیتابیس = شکستن سریع رمزها.' -Fix 'از bcrypt (هزینه ۱۰-۱۲) یا argon2id استفاده کنید.'
      }
    }
    if ($null -ne $mw) {
      Write-Report ('    middleware: بررسی JWT=' + [string](Get-JsonField $mw 'hasJwtVerify') + ' ، محافظت /api/admin=' + [string](Get-JsonField $mw 'guardsAdmin') + ' ، محافظت /api/teacher=' + [string](Get-JsonField $mw 'guardsTeacher') + ' | CORS wildcard(*)= ' + [string](Get-JsonField $mw 'corsWildcard') + ' ، allow-credentials=' + [string](Get-JsonField $mw 'allowsCredentials'))
      if (-not (Convert-ToBool (Get-JsonField $mw 'guardsAdmin'))) {
        Add-Issue -Id 'SEC-MW-ADMIN' -Severity 'HIGH' -Area 'امنیت' -Title 'محافظت نقش admin در middleware تشخیص داده نشد' -File 'src/middleware.ts' -Problem 'در middleware الگوی محافظت مسیرهای /api/admin دیده نشد.' -Cause 'حذف/تغییر middleware.' -Impact 'در صورت نبود بررسی نقش در routeها، کاربران عادی به APIهای مدیریتی دسترسی می‌یابند.' -Fix 'در middleware نقش admin را برای /api/admin و /admin بررسی کنید و in-route هم نقش را تکرار کنید (defense in depth).'
      }
      if ((Convert-ToBool (Get-JsonField $mw 'corsWildcard')) -and (Convert-ToBool (Get-JsonField $mw 'allowsCredentials'))) {
        Add-Issue -Id 'SEC-CORS-CREDS' -Severity 'HIGH' -Area 'امنیت' -Title 'CORS با allow-origin=* و allow-credentials=true' -File 'src/middleware.ts' -Problem 'ترکیب نادرست CORS.' -Cause 'پیکربندی کلی.' -Impact 'مرورگر ترکیب را رد می‌کند؛ یا در صورت اجازه، هر سایتی با کوکی کاربر درخواست می‌زند.' -Fix 'مبدأ دقیق را بازتاب دهید یا credentials را بردارید.'
      }
    }
    if ($null -ne $apiSec) {
      Write-Report ('    لایهٔ API: no-store=' + [string](Get-JsonField $apiSec 'hasNoStore') + ' ، rate-limit=' + [string](Get-JsonField $apiSec 'hasRateLimit') + ' ، guard مسیر درخواست=' + [string](Get-JsonField $apiSec 'hasGuardRequestPath') + ' ، سطل‌ها در حافظه=' + [string](Get-JsonField $apiSec 'rateBucketsInMemory'))
    }
    if ($null -ne $nextSec) {
      Write-Report ('    هدرهای امنیتی در کد next.config: CSP/frame-ancestors=' + [string](Get-JsonField $nextSec 'frameAncestors') + ' ، nosniff=' + [string](Get-JsonField $nextSec 'nosniff') + ' ، Referrer-Policy=' + [string](Get-JsonField $nextSec 'referrerPolicy') + ' ، Permissions-Policy=' + [string](Get-JsonField $nextSec 'permissionsPolicy') + ' ، poweredByHeader=false=' + [string](Get-JsonField $nextSec 'poweredByHeaderFalse') + ' ، no-cache HTML=' + [string](Get-JsonField $nextSec 'htmlNoCache'))
    }
    $ssPlain = Get-JsonArray $security 'selectStarUsers'
    $ssDetail = Get-JsonArray $security 'selectStarUsersDetail'
    if ($ssPlain.Count -gt 0) {
      $leak = $false
      foreach ($ss in $ssDetail) { if (Convert-ToBool (Get-JsonField $ss 'passwordHashInResponseBlock')) { $leak = $true } }
      if ($leak) {
        Add-Issue -Id 'SEC-PASSWORD-HASH-LEAK' -Severity 'CRITICAL' -Area 'امنیت' -Title 'احتمال افشای password_hash در پاسخ API' -File ([string]$ssPlain[0]) -Problem 'SELECT * FROM users و ارجاع password_hash در بلوک پاسخ.' -Cause 'برگرداندن ردیف کامل.' -Impact 'افشای هش رمزها.' -Fix 'فقط ستون‌های لازم را SELECT کنید.'
      } else {
        Add-Issue -Id 'SEC-SELECT-STAR-USERS' -Severity 'MEDIUM' -Area 'امنیت' -Title 'SELECT * FROM users در مسیر مدیریتی' -File ([string]$ssPlain[0]) -Line 14 -Problem ('در ' + [string]$ssPlain[0] + ' از SELECT * FROM users استفاده شده (پاسخ فعلی فقط ستون‌های منتخب را برمی‌گرداند).') -Cause 'واکشی ردیف کامل.' -Impact 'ریسک افشای آیندهٔ password_hash در صورت تغییر کد یا لاگ.' -Fix 'ستون‌ها را صریح SELECT کنید و password_hash را واکشی نکنید.'
      }
    } else {
      Write-Report '    SELECT * FROM users: هیچ موردی در مسیرهای API پیدا نشد.'
    }
    $sqlItems = @()
    if ($null -ne $s) { $sqlItems = Get-JsonArray (Get-JsonField $s 'sqlInterp') 'items' }
    Write-Report ('    SQL با رشتهٔ قالب: ' + $sqlItems.Count + ' مورد (جزئیات در بخش ۲-۱۰؛ بخش‌های ساختاری از فهرست‌های داخلی هستند؛ مقادیر کاربر با پارامتر ? پاس می‌شوند).')
  } else {
    Write-Report '    تحلیل امنیتی کد در دسترس نیست (بخش ۲ اجرا نشد).'
  }

  # ---------- ۵-۳ کنترل دسترسی مسیرها از کد ----------
  if ($null -ne $s) {
    $routes = Get-JsonArray $s 'apiRoutes'
    $noRole = New-Object 'System.Collections.Generic.List[string]'
    $noWrap = New-Object 'System.Collections.Generic.List[string]'
    foreach ($r in $routes) {
      $rt = [string](Get-JsonField $r 'route')
      if ($rt -like '/api/admin*' -and (Convert-ToBool (Get-JsonField $r 'wrapped')) -and -not (Convert-ToBool (Get-JsonField $r 'adminRole'))) { [void]$noRole.Add([string](Get-JsonField $r 'file')) }
      if (-not (Convert-ToBool (Get-JsonField $r 'wrapped')) -and $rt -ne '/api/health') { [void]$noWrap.Add([string](Get-JsonField $r 'file')) }
    }
    Write-Report ('    کنترل دسترسی API: مسیرهای admin بدون بررسی نقش=' + $noRole.Count + ' | مسیرهای بدون withAuth/withPublic=' + $noWrap.Count + '. برای نقش‌ها از بررسی middleware + withAuth استفاده شده است.')
  }

  # ---------- ۵-۴ CORS/Cookie زنده ----------
  Write-Report ''
  Write-Report '۵-۴) تنظیمات زندهٔ CORS/کوکی (اگر سرور در دسترس بود):'
  if ($script:LiveRan -and $script:LiveAlive) {
    Write-Report '    → نتایج در بخش ۳-۵ (preflight) و ۳-۶ (رفتار خطای ورود/کوکی) آمده است.'
  } else {
    Write-Report '    → بررسی زنده انجام نشد (سرور در دسترس نبود یا -SkipLive).'
  }

  # ---------- ۵-۵ آسیب‌پذیری وابستگی‌ها ----------
  Write-Report ''
  Write-Report '۵-۵) آسیب‌پذیری وابستگی‌ها (npm audit):'
  if ($SkipNpmAudit) { Write-Report '    با سوئیچ -SkipNpmAudit رد شد.' }
  else {
    $nodeExe = Get-NodeRunner
    $npmCli = Get-NpmCliJs
    if ($nodeExe -and $npmCli) {
      Write-Host '  اجرای npm audit (فقط خواندن) ...' -ForegroundColor DarkGray
      $ar = Invoke-Npm -NpmArgs @('audit', '--json') -TimeoutMs 120000
      $aj = Convert-FromJsonSafe ([string]$ar.StdOut)
      if ($null -eq $aj) {
        $iA = ([string]$ar.StdOut).IndexOf('{')
        if ($iA -ge 0) { $aj = Convert-FromJsonSafe (([string]$ar.StdOut).Substring($iA)) }
      }
      if ($null -ne $aj) {
        $meta = Get-JsonField $aj 'metadata'
        $vm = Get-JsonField $meta 'vulnerabilities'
        $vCritical = 0; $vHigh = 0; $vMod = 0; $vLow = 0
        if ($null -ne $vm) {
          $vCritical = Convert-ToInt (Get-JsonField $vm 'critical') 0
          $vHigh = Convert-ToInt (Get-JsonField $vm 'high') 0
          $vMod = Convert-ToInt (Get-JsonField $vm 'moderate') 0
          $vLow = Convert-ToInt (Get-JsonField $vm 'low') 0
        }
        $vTotal = $vCritical + $vHigh + $vMod + $vLow
        Write-Report ('    npm audit: مجموع=' + $vTotal + ' (critical=' + $vCritical + ' ، high=' + $vHigh + ' ، moderate=' + $vMod + ' ، low=' + $vLow + ')')
        $vulns = Get-JsonField $aj 'vulnerabilities'
        if ($null -ne $vulns) {
          try {
            foreach ($pr in $vulns.PSObject.Properties) {
              $v = $pr.Value
              $sev = [string](Get-JsonField $v 'severity')
              $direct = Convert-ToBool (Get-JsonField $v 'isDirect')
              $via = Get-JsonArray $v 'via'
              $viaNames = @()
              foreach ($vi in $via) { if ($vi -is [string]) { $viaNames += [string]$vi } else { $vnm = [string](Get-JsonField $vi 'title'); if (-not $vnm) { $vnm = [string](Get-JsonField $vi 'name') }; $viaNames += $vnm } }
              $fix = Get-JsonField $v 'fixAvailable'
              $fixTxt = ''
              if ($fix -is [bool]) { $fixTxt = $(if ($fix) { 'وصلهٔ خودکار موجود' } else { 'بدون وصلهٔ خودکار (نیاز به تغییر عمده)' }) }
              elseif ($null -ne $fix) { $fixTxt = ('ارتقا به ' + [string](Get-JsonField $fix 'name') + '@' + [string](Get-JsonField $fix 'version') + $(if (Convert-ToBool (Get-JsonField $fix 'isSemVerMajor')) { ' (تغییر نسخهٔ عمده)' } else { '' })) }
              Write-Report ('      - ' + [string]$pr.Name + ' | شدت=' + $sev + $(if ($direct) { ' | مستقیم' } else { ' | غیرمستقیم' }) + ' | از طریق: ' + (Get-ShortText ($viaNames -join ', ') 90) + $(if ($fixTxt) { ' | رفع: ' + $fixTxt } else { '' }))
              $sevL = $sev.ToLowerInvariant()
              $sevClass = 'LOW'
              if ($sevL -eq 'critical') { $sevClass = 'CRITICAL' } elseif ($sevL -eq 'high') { $sevClass = 'HIGH' } elseif ($sevL -eq 'moderate') { $sevClass = 'MEDIUM' }
              Add-Issue -Id ('DEP-VULN-' + ([string]$pr.Name).ToUpperInvariant().Replace('@', '').Replace('/', '-')) -Severity $sevClass -Area 'وابستگی' -Title ('آسیب‌پذیری شناخته‌شده در بستهٔ ' + [string]$pr.Name + ' (شدت ' + $sev + ')') -File 'package.json' -Problem ('npm audit برای ' + [string]$pr.Name + ': شدت=' + $sev + $(if ($direct) { ' (وابستگی مستقیم)' } else { ' (غیرمستقیم)' }) + ' | از طریق: ' + (Get-ShortText ($viaNames -join ', ') 120)) -Cause 'نسخهٔ فعلی بسته آسیب‌پذیری شناخته‌شده دارد.' -Impact ($(if ($sevClass -eq 'HIGH' -or $sevClass -eq 'CRITICAL') { 'باگ امنیتی/پایداری با احتمال بهره‌برداری؛ در صورت انتشار عمومی باید پیش از انتشار رفع شود.' } else { 'باگ امنیتی/پایداری با شدت متوسط — در برنامهٔ به‌روزرسانی رفع شود.' })) -Fix ($(if ($fixTxt) { $fixTxt + ' — npm audit fix (یا ارتقای دستی) و سپس اجرای مجدد تست‌ها/بیلد.' } else { 'به‌روزرسانی بسته یا جایگزینی آن؛ در صورت نبود وصله، ریسک را مستند/محدود کنید.' }))
            }
          } catch { }
        }
        if ($vTotal -eq 0) { Add-Check 'DEP-AUDIT-OK' 'وابستگی' 'npm audit بدون آسیب‌پذیری شناخته‌شده' '' }
      } else {
        Write-Report ('    npm audit خروجی JSON نداد (کد خروج ' + [string]$ar.ExitCode + '): ' + (Get-ShortText (Protect-Secrets ([string]$ar.StdErr + ' ' + [string]$ar.StdOut)) 160))
        if ($ar.ExitCode -ne 0 -and ([string]$ar.StdErr + [string]$ar.StdOut) -match 'ENOTFOUND|EAI_AGAIN|ECONNREFUSED|network') {
          Write-Report '    → احتمالاً به دلیل نبود دسترسی اینترنت/رجیستری npm؛ این بخش با -SkipNpmAudit قابل رد کردن است.'
        }
      }
    } else {
      Write-Report '    npm/Node در دسترس نیست؛ npm audit اجرا نشد.'
    }
  }

  # ---------- ۵-۶ کاربران/حساب‌ها و داده ----------
  Write-Report ''
  Write-Report '۵-۶) حساب‌های نمونه و ریسک دادهٔ کاربران:'
  $demoCount = 0
  if ($dbOk) {
    $demo = Get-JsonField $db 'demoAccounts'
    if ($null -ne $demo) {
      $demoCount = Convert-ToInt (Get-JsonField $demo 'stillDefaultCount') 0
      $demoRoles = Get-JsonArray $demo 'rolesStillDefault'
      Write-Report ('    حساب‌های نمونه با رمز پیش‌فرض: ' + $demoCount + $(if ($demoCount -gt 0) { ' (نقش‌ها: ' + ($demoRoles -join ', ') + ')' } else { '' }) + ' — رمزها نمایش داده نمی‌شوند.')
    }
    $usersObj = Get-JsonField $db 'users'
    if ($null -ne $usersObj) {
      $byRole = Get-JsonField $usersObj 'byRole'
      $byRoleTxt = ''
      try { $byRoleTxt = (@($byRole.PSObject.Properties | ForEach-Object { [string]$_.Name + '=' + [string]$_.Value }) -join ' ، ') } catch { }
      Write-Report ('    کاربران دیتابیس: ' + [string](Convert-ToInt (Get-JsonField $usersObj 'total') 0) + ' (' + $byRoleTxt + ') | بدون placement_level: ' + [string](Convert-ToInt (Get-JsonField $usersObj 'withoutPlacement') 0) + ' | با رمز hash‌شده: ' + [string](@((Get-JsonArray $usersObj 'rows') | Where-Object { Convert-ToBool (Get-JsonField $_ 'hasPassword') }).Count))
    }
    if ($demoCount -gt 0) {
      Add-Issue -Id 'SEC-DEMO-ACCOUNTS-ACTIVE' -Severity 'CRITICAL' -Area 'امنیت' -Title ('حساب‌های نمونه با رمز پیش‌فرض فعال‌اند (' + $demoCount + ' حساب)') -File '.data/lingua.db' -Problem ('' + $demoCount + ' حساب نمونه (از جمله نقش‌های admin/teacher/student) هنوز رمز پیش‌فرض seed را دارند و همان رمزها در دکمه‌های ورود سریع صفحهٔ ورود/کد seed هستند.') -Cause 'seed دمو اجرا شده و رمزها تغییر نکرده.' -Impact 'هر بازدیدکنندهٔ نسخهٔ عمومی می‌تواند با یک کلیک وارد حساب admin شود و به همهٔ داده‌ها و تنظیمات دسترسی کامل بگیرد.' -Fix 'قبل از انتشار: رمزها را تصادفی/قوی کنید یا حساب‌های دمو را حذف/غیرفعال کنید؛ ورود سریع نمونه فقط در محیط توسعه؛ در تولید seed دمو را اجرا نکنید.'
    }
  } else {
    Write-Report '    پروب دیتابیس در دسترس نبود.'
  }
  if ($demoCredsInUi -or $seedPw) {
    Add-Issue -Id 'SEC-DEMO-LOGIN-UI' -Severity 'HIGH' -Area 'امنیت' -Title 'دکمه/کد ورود سریع نمونه در صفحهٔ ورود' -File 'src/app/(auth)/login/page.tsx' -Problem 'در صفحهٔ ورود، اطلاعات حساب‌های نمونه (admin/teacher/student) به‌صورت ثابت در کد رابط کاربری وجود دارد (مقادیر نمایش داده نمی‌شود).' -Cause 'قابلیت نمایشی برای دمو.' -Impact 'در نسخهٔ عمومی، ورود به حساب‌های مدیریتی با یک کلیک برای همه ممکن است.' -Fix 'این دکمه‌ها را با شرط NODE_ENV !== "production" یا یک فلگ محیطی غیرفعال/پنهان کنید و در تولید حذف کنید.'
  }
  # داده‌های کاربر در گزارش: شمارش‌ها بدون شناسه
  if ($dbOk) {
    $dbSizes = Get-JsonField $db 'sizes'
    if ($null -ne $dbSizes) {
      $uTotal = 0
      $uObj = Get-JsonField $db 'users'
      if ($null -ne $uObj) { $uTotal = Convert-ToInt (Get-JsonField $uObj 'total') 0 }
      Write-Report ('    دیتابیس شامل داده‌های واقعی کاربران است (' + [string]$uTotal + ' کاربر ثبت‌شده — نگاه کنید به بخش ۶)؛ در این گزارش هیچ نام/ایمیل/رمز کاربری چاپ نمی‌شود.')
    }
    Write-Report ('    افشای وب مسیرهای حساس (/.env, /.data, /.git): ' + $(if ($script:LiveRan -and $script:LiveAlive) { 'در بخش ۳-۷ بررسی شد' } else { 'بررسی زنده انجام نشد' }) + '.')
  }
  Write-Report '    توصیه‌های امنیتی عمومی برای انتشار: HTTPS + دامنهٔ اختصاصی، AUTH_SECRET قوی، حذف حساب‌های دمو، محدودکردن CORS، پشتیبان‌گیری امن دیتابیس، لاگ‌گیری بدون دادهٔ حساس، به‌روزرسانی وابستگی‌ها.'
}
