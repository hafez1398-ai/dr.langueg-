
function Run-Section6Infra {
  Write-Banner 'بخش ۶: زیرساخت و انتشار'
  $s = $script:Static
  $db = $script:DbProbe
  $dbOk = $false
  if ($null -ne $db) { $dbOk = Convert-ToBool (Get-JsonField $db 'ok') }
  $sum = $null; $configs = $null; $docs = $null; $signals = $null; $dbSchema = $null
  if ($null -ne $s) {
    $sum = Get-JsonField $s 'summary'
    $configs = Get-JsonField $s 'configs'
    $docs = Get-JsonField $s 'docs'
    $signals = Get-JsonField $s 'signals'
    $dbSchema = Get-JsonField $s 'dbSchema'
  }

  # ---------- ۶-۱ E2B ----------
  Write-Report ''
  Write-Report '۶-۱) وضعیت E2B و محیط میزبانی:'
  $e2bSandbox = [string][Environment]::GetEnvironmentVariable('E2B_SANDBOX_ID')
  $e2bToken = [string][Environment]::GetEnvironmentVariable('E2B_TRAFFIC_TOKEN')
  $appOrigin = ''; $appSrc = ''
  if ($null -ne $script:AppUrl) { $ad = Get-JsonField $script:AppUrl 'data'; $appOrigin = [string](Get-JsonField $ad 'origin'); $appSrc = [string](Get-JsonField $ad 'source') }
  $isE2b = ($appOrigin -match '\.e2b\.app') -or ($e2bSandbox -ne '')
  Write-Report ('    متغیر E2B_SANDBOX_ID در این پنجره: ' + $(if ($e2bSandbox) { 'تنظیم‌شده' } else { 'تنظیم نشده' }) + ' | E2B_TRAFFIC_TOKEN: ' + $(if ($e2bToken) { 'تنظیم‌شده (مقدار مخفی)' } else { 'تنظیم نشده' }) + ' | origin برنامه: ' + $(if ($appOrigin) { $appOrigin } else { 'نامشخص' }) + ' (source=' + $(if ($appSrc) { $appSrc } else { '?' }) + ')')
  if ($isE2b) {
    Write-Report '    → برنامه در محیط سندباکس E2B (یا شبیه آن) اجرا می‌شود: آدرس *.e2b.app موقت است و لینک عمومی آن بدون توکن دسترسی E2B (هدر e2b-traffic-access-token) برای غریبه‌ها ۴۰۳ می‌دهد؛ این توکن فقط از طریق لینک دارای fragment (#token=…) قابل ارائه است (به docs/standalone-deployment.md مراجعه کنید).'
    Add-Issue -Id 'INFRA-E2B-DEPENDENT' -Severity 'HIGH' -Area 'زیرساخت' -Title 'میزبانی فعلی به سندباکس موقت E2B وابسته است' -File 'src/lib/app-origin.ts' -Problem ('مبدأ عمومی گزارش‌شده (' + $appOrigin + '، source=' + $appSrc + ') یک دامنهٔ E2B است؛ برنامه برای دسترسی کاربران به توکن دسترسی E2B یا آدرس سندباکس وابسته است.') -Cause 'APP_PUBLIC_URL تنظیم نشده و برنامه در سندباکس Arena/E2B اجرا می‌شود.' -Impact 'آدرس با توقف/بازسازی سندباکس عوض می‌شود؛ لینک عمومی برای عموم ۴۰۳ است؛ کوکی/نشست به دامنهٔ موقت گره می‌خورد؛ مناسب انتشار عمومی نیست.' -Fix 'برای انتشار: دامنهٔ اختصاصی HTTPS + APP_PUBLIC_URL + اجرای مستقل (Docker یا Node ۲۲ خالص طبق docs/standalone-deployment.md).'
  } else {
    Write-Report '    → نشانه‌ای از اجرای سندباکس E2B در این محیط/پاسخ /api/app-url دیده نشد.'
  }
  $envPublic = [string][Environment]::GetEnvironmentVariable('APP_PUBLIC_URL')
  $envPublicFile = ''
  if ($script:EnvProd.ContainsKey('APP_PUBLIC_URL')) { $envPublicFile = [string]$script:EnvProd['APP_PUBLIC_URL'] }
  if (-not $envPublic -and -not $envPublicFile) {
    Write-Report '    APP_PUBLIC_URL: تنظیم نشده (نه در محیط، نه در فایل‌های env).'
    Add-Issue -Id 'INFRA-NO-APP-PUBLIC-URL' -Severity 'MEDIUM' -Area 'زیرساخت' -Title 'APP_PUBLIC_URL تنظیم نشده است' -File '.env.example' -Problem 'متغیر APP_PUBLIC_URL در محیط اجرا و فایل‌های env موجود نیست؛ آدرس عمومی برنامه از هدر درخواست/E2B استنتاج می‌شود.' -Cause 'برای اجرای محلی/E2B لازم نبوده.' -Impact 'در استقرار با دامنهٔ اختصاصی، لینک‌های خروجی/ریدایرکت‌ها ممکن است آدرس اشتباه بسازند و رفتار کوکی/نشست ناپایدار شود.' -Fix 'برای هر استقرار مشخص APP_PUBLIC_URL=https://your-domain را تنظیم کنید (و آن را در .env.example مستند کنید).'
  } else {
    Write-Report ('    APP_PUBLIC_URL: تنظیم‌شده → ' + (Show-EnvValue 'APP_PUBLIC_URL' $(if ($envPublic) { $envPublic } else { $envPublicFile })))
  }

  # ---------- ۶-۲ Frontend/Backend ----------
  Write-Report ''
  Write-Report '۶-۲) وضعیت Frontend/Backend:'
  $bi = Get-BaseInfo
  $listeners = @($script:PortListeners)
  Write-Report ('    پورت برنامه: ' + $bi.Port + ' | شنونده‌ها: ' + $(if ($listeners.Count -gt 0) { (($listeners | ForEach-Object { ([string]$_.Address + ' (PID ' + [string]$_.ProcId + ')') }) -join ' ، ') } else { 'هیچ' }))
  Write-Report ('    یکپارچگی Frontend/Backend: Frontend و APIها در یک پروسهٔ Next.js (App Router + Route Handlers) روی یک پورت اجرا می‌شوند؛ صدا زدن APIها از کلاینت با URL نسبی (بدون CORS بین‌دامنه‌ای) است.')
  if ($script:LiveRan -and $script:LiveAlive) {
    Write-Report '    وضعیت زنده: سرور پاسخ می‌دهد (جزئیات در بخش ۳).'
  } elseif ($SkipLive) {
    Write-Report '    وضعیت زنده: با -SkipLive رد شد.'
  } else {
    Write-Report '    وضعیت زنده: سرور در دسترس نیست (بخش ۳ را ببینید).'
  }
  $signalsNull = ($null -eq $signals)
  Write-Report ('    وضعیت WebSocket/Realtime: ' + $(if (-not $signalsNull -and (Convert-ToInt (Get-JsonField $signals 'wsUsageCount') 0) -eq 0) { 'استفاده نمی‌شود — برنامه صرفاً HTTP REST است (مناسب Serverless/Standalone؛ برای همگام‌سازی realtime نیاز به توسعه دارد).' } else { 'دارد' }) )
  $buildTxt = ''
  if ($script:BuildTime) { $buildTxt = $script:BuildTime.ToString('yyyy-MM-dd HH:mm:ss') }
  Write-Report ('    بیلد: ' + $(if ($script:BuildId) { 'BUILD_ID=' + $script:BuildId + ' | زمان=' + $buildTxt + ' | هم‌خوان با کد=' + $(if ($script:BuildFresh) { 'بله' } else { 'خیر' }) } else { 'بیلد production وجود ندارد' }))

  # ---------- ۶-۳ دیتابیس ----------
  Write-Report ''
  Write-Report '۶-۳) وضعیت دیتابیس (SQLite):'
  if ($dbOk) {
    $sizes = Get-JsonField $db 'sizes'
    $dbFile = [string](Get-JsonField $db 'dbPath')
    Write-Report ('    فایل: ' + (Get-RelPath $dbFile) + ' | integrity_check=' + [string](Get-JsonField $db 'integrity') + ' | foreign_key_check=' + [string](Convert-ToInt (Get-JsonField $db 'fkIssues') -1) + ' مورد | journal_mode=' + [string](Get-JsonField $db 'journalMode') + ' | user_version=' + [string](Convert-ToInt (Get-JsonField $db 'userVersion') 0) + ' | جدول‌ها=' + [string](Convert-ToInt (Get-JsonField $db 'tableCount') 0) + ' | ایندکس‌ها=' + [string](Convert-ToInt (Get-JsonField $db 'indexCount') 0))
    if ($null -ne $sizes) {
      $szDb = Convert-ToInt (Get-JsonField $sizes 'db') 0
      $szWal = Convert-ToInt (Get-JsonField $sizes 'wal') 0
      $szShm = Convert-ToInt (Get-JsonField $sizes 'shm') 0
      $walPct = Convert-ToInt (Get-JsonField $sizes 'walSharePct') 0
      Write-Report ('    حجم: db=' + (Format-Size ([double]$szDb)) + ' | wal=' + (Format-Size ([double]$szWal)) + ' | shm=' + (Format-Size ([double]$szShm)) + ' | سهم WAL از کل=' + [string]$walPct + '٪' + $(if ($szWal -gt $szDb) { ' ⚠ فایل WAL بزرگ‌تر از خود دیتابیس است' } else { '' }))
      if ($szWal -gt [int64](10MB)) {
        Add-Issue -Id 'DB-WAL-LARGE' -Severity 'MEDIUM' -Area 'دیتابیس' -Title ('فایل WAL دیتابیس بزرگ است (' + (Format-Size ([double]$szWal)) + ') — نیاز به checkpoint/پشتیبان‌گیری WAL-safe') -File (Get-RelPath ($dbFile + '-wal')) -Problem ('فایل همراه -wal با حجم ' + (Format-Size ([double]$szWal)) + ' (' + [string]$walPct + '٪ کل داده) وجود دارد. بخش عمدهٔ داده‌های جدید فقط در WAL است.') -Cause 'حالت journal_mode=WAL و نبود checkpoint/بستن تمیز یا نوشتن سنگین.' -Impact 'کپی‌کردن تنها فایل lingua.db باعث از دست رفتن دادهٔ WAL می‌شود (پشتیبان ناقص)؛ رشد بی‌کنترل WAL دیسک را پر می‌کند؛ وابستگی به نوشتن هم‌زمان همان پروسه.' -Fix 'برای پشتیبان‌گیری امن از db.backup() استفاده کنید یا قبل از کپی PRAGMA wal_checkpoint(TRUNCATE)؛ در توقف تمیز سرور WAL به‌طور خودکار merge می‌شود؛ یک اسکریپت پشتیبان‌گیری زمان‌بندی‌شده اضافه کنید.'
      }
    }
    if ([string](Get-JsonField $db 'integrity') -ne 'ok') {
      Add-Issue -Id 'DB-INTEGRITY' -Severity 'CRITICAL' -Area 'دیتابیس' -Title ('بررسی یکپارچگی دیتابیس ناموفق: ' + [string](Get-JsonField $db 'integrity')) -File (Get-RelPath $dbFile) -Problem ('PRAGMA integrity_check نتیجهٔ «' + [string](Get-JsonField $db 'integrity') + '» داد.') -Cause 'خرابی فایل، قطع برق، کپی ناسازگار یا دیسک معیوب.' -Impact 'احتمال از دست رفتن/خرابی داده‌های کاربران؛ خطاهای زمان اجرا در کوئری‌ها.' -Fix 'فوراً از فایل + WAL نسخهٔ پشتیبان بگیرید؛ با sqlite3 دیتابیس را recover/vacuum کنید یا به آخرین بکاپ سالم برگردید.'
    }
    $fv = Convert-ToInt (Get-JsonField $db 'fkIssues') 0
    if ($fv -gt 0) {
      Add-Issue -Id 'DB-FK-ORPHANS' -Severity 'HIGH' -Area 'دیتابیس' -Title ($fv.ToString() + ' نقض کلید خارجی (رکورد یتیم) در دیتابیس') -File (Get-RelPath $dbFile) -Problem ('PRAGMA foreign_key_check تعداد ' + $fv + ' رکورد یتیم برگرداند.') -Cause 'حذف/درج بدون رعایت کلید خارجی یا اجرای PRAGMA foreign_keys=OFF در جایی.' -Impact 'داده‌های ناسازگار و خطا در JOINها/حذف‌ها.' -Fix 'رکوردهای یتیم را پاک‌سازی کنید و مطمئن شوید PRAGMA foreign_keys=ON در همهٔ اتصال‌ها فعال است.'
    }
    $missingT = Get-JsonArray $db 'missingTables'
    if ($missingT.Count -gt 0) {
      Add-Issue -Id 'DB-MISSING-TABLES' -Severity 'CRITICAL' -Area 'دیتابیس' -Title ($missingT.Count.ToString() + ' جدول مورد انتظار در دیتابیس وجود ندارد') -File (Get-RelPath $dbFile) -Problem ('جدول‌های غایب: ' + ($missingT -join ', ')) -Cause 'مهاجرت‌ها نیمه‌اجرا شده‌اند یا فایل DB قدیمی/اشتباه است.' -Impact 'قابلیت‌های وابسته به این جدول‌ها در زمان اجرا خطا می‌دهند.' -Fix 'مهاجرت‌ها را اجرا کنید (npm run db:migrate یا راه‌اندازی برنامه) و در صورت لزوم از بکاپ سالم بازیابی کنید.'
    }
    if ($null -ne $dbSchema) {
      $maxMig = Convert-ToInt (Get-JsonField $dbSchema 'maxMigration') 0
      $uv = Convert-ToInt (Get-JsonField $db 'userVersion') 0
      Write-Report ('    نسخهٔ schema: دیتابیس=' + $uv + ' | کد تا مهاجرت=' + $maxMig + ' | ' + $(if ($uv -eq $maxMig) { 'هم‌خوان' } else { 'ناهمخوان!' }))
    }
    $orph = Get-JsonField $db 'orphans'
    if ($null -ne $orph) {
      $orphTxt = @()
      try { foreach ($pr in $orph.PSObject.Properties) { $orphTxt += ([string]$pr.Name + '=' + [string]$pr.Value) } } catch { }
      Write-Report ('    بررسی یتیم‌ها/ارتباط‌ها: ' + ($orphTxt -join ' ، '))
      $orphBad = 0
      try { foreach ($pr in $orph.PSObject.Properties) { $vv = Convert-ToInt $pr.Value 0; if ($vv -gt 0 -and ([string]$pr.Name -notmatch 'storyProgressRows')) { $orphBad += $vv } } } catch { }
      if ($orphBad -gt 0) {
        Add-Issue -Id 'DB-ORPHAN-DATA' -Severity 'MEDIUM' -Area 'دیتابیس' -Title ($orphBad.ToString() + ' رکورد یتیم/ناقص در ارتباط‌های دیتابیس') -File (Get-RelPath $dbFile) -Problem ('شمارش‌های غیرصفر: ' + ($orphTxt -join ' ، ')) -Cause 'درج/حذف ناسازگار یا seed ناقص.' -Impact 'نمایش داده‌های ناقص در UI و خطاهای JOIN.' -Fix 'اسکریپت پاک‌سازی/مهاجرت داده برای رفع رکوردهای یتیم بنویسید و در seed قیدهای کلید خارجی را رعایت کنید.'
      }
    }
  } elseif ($null -ne $db -and -not (Convert-ToBool (Get-JsonField $db 'exists'))) {
    Write-Report ('    فایل دیتابیس ' + (Get-RelPath (Get-DbPath)) + ' وجود ندارد.')
    Add-Issue -Id 'DB-MISSING' -Severity 'HIGH' -Area 'دیتابیس' -Title 'فایل دیتابیس SQLite وجود ندارد' -File '.data/lingua.db' -Problem ('فایل دیتابیس در مسیر ' + (Get-RelPath (Get-DbPath)) + ' پیدا نشد.') -Cause 'هنوز db:migrate/db:seed اجرا نشده یا مسیر DATABASE_PATH متفاوت است.' -Impact 'برنامه بدون دیتابیس راه‌اندازی نمی‌شود یا جداول خالی/خطا می‌دهد.' -Fix 'دیتابیس را با اسکریپت مهاجرت/seed بسازید (npm run db:setup برای محلی) یا DATABASE_PATH را درست تنظیم کنید.'
  } else {
    Write-Report '    وضعیت دیتابیس قابل بررسی نبود (پروب Node/DB اجرا نشد).'
  }
  $dataDir = Join-PathParts $script:Root '.data'
  if (Test-Path -LiteralPath $dataDir -PathType Container) {
    $dataItems = @(Get-ChildItem -LiteralPath $dataDir -File -ErrorAction SilentlyContinue | ForEach-Object { [string]$_.Name + ' (' + (Format-Size ([double]$_.Length)) + ')' })
    Write-Report ('    محتویات .data/: ' + ($dataItems -join ' ، '))
  }
  # نبود پشتیبان‌گیری خودکار
  $backupDirs = @('.lingua-backups', 'backups', '.backups') | Where-Object { Test-Path -LiteralPath (Join-PathParts $script:Root $_) -PathType Container }
  $hasBackupHelper = $false
  if ($null -ne $s) {
    $pkgObj = Get-JsonField $s 'package'
    $scriptsObj = Get-JsonField $pkgObj 'scripts'
    if ($null -ne $scriptsObj) {
      try { foreach ($pr in $scriptsObj.PSObject.Properties) { if ([string]$pr.Name -match 'backup' -or [string]$pr.Value -match 'backup') { $hasBackupHelper = $true } } } catch { }
    }
  }
  if (@($backupDirs).Count -eq 0 -and -not $hasBackupHelper) {
    Write-Report '    پشتیبان‌گیری خودکار/اسکریپت backup: پیدا نشد.'
    Add-Issue -Id 'OPS-NO-BACKUP' -Severity 'MEDIUM' -Area 'عملیات' -Title 'سازوکار پشتیبان‌گیری از دیتابیس وجود ندارد' -File '.data/lingua.db' -Problem 'هیچ اسکریپت/دستور backup در package.json و هیچ پوشهٔ پشتیبان زمان‌بندی‌شده یافت نشد؛ دیتابیس در WAL است و کپی سادهٔ فایل ناقص است.' -Cause 'پشتیبان‌گیری به محیط اجرا/آرنا واگذار شده.' -Impact 'در صورت خرابی دیسک/فایل، همهٔ داده‌های کاربران از بین می‌رود؛ امکان بازگردانی وجود ندارد.' -Fix 'یک اسکریپت backup با بهتر-sqlite3 db.backup() (یا wal_checkpoint(TRUNCATE)+کپی) بسازید و زمان‌بندی/دستی اجرا کنید؛ نسخهٔ پشتیبان را خارج از میزبان نگه دارید.'
  }

  # ---------- ۶-۴ پورت‌ها ----------
  Write-Report ''
  Write-Report '۶-۴) پورت‌ها و سرویس‌ها:'
  Write-Report ('    پورت مورد استفاده برنامه: ' + $bi.Port + ' (' + $(if ($listeners.Count -gt 0) { 'در حال شنیدن' } else { 'بدون شنونده' }) + ') | آدرس پایهٔ بررسی زنده: ' + $script:Base)
  if ($listeners.Count -gt 0) {
    foreach ($l in $listeners) {
      $cmd = ''
      if ($l.ProcId -gt 0) { $cmd = Get-ProcessCommandLine $l.ProcId }
      Write-Report ('    شنونده: ' + [string]$l.Address + ':' + [string]$bi.Port + ' | PID=' + [string]$l.ProcId + $(if ($cmd) { ' | ' + (Get-ShortText (Protect-Secrets $cmd) 140) } else { '' }))
      if ($l.Address -eq '127.0.0.1' -or $l.Address -eq '::1') {
        Write-Report '    نکته: سرور فقط روی loopback گوش می‌دهد — از بیرون (شبکه/پروکسی/سندباکس) قابل دسترسی نیست مگر پروکسی محلی؛ برای دسترسی بیرونی روی 0.0.0.0 یا با -H 0.0.0.0 اجرا شود.'
        Add-Issue -Id 'INFRA-LOOPBACK-ONLY' -Severity 'MEDIUM' -Area 'زیرساخت' -Title 'سرور فقط روی loopback (127.0.0.1) گوش می‌دهد' -File 'package.json' -Problem ('سرور روی ' + [string]$l.Address + ':' + [string]$bi.Port + ' شنونده است.') -Cause 'دستور start/dev آدرس اتصال را محدود کرده (پیش‌فرض Next.js: 0.0.0.0 اما ممکن است -H 127.0.0.1 داده شده باشد).' -Impact 'در کانتینر/سندباکس/شبکه، پروکسی یا کاربران بیرونی نمی‌توانند به برنامه برسند.' -Fix 'در استقرار، سرور را روی 0.0.0.0 و پشت پروکسی معکوس با TLS اجرا کنید (next start -H 0.0.0.0 -p 3000).'
      } elseif ($l.Address -eq '0.0.0.0' -or $l.Address -eq '::' -or $l.Address -eq '*') {
        Write-Report '    → سرور روی همهٔ رابط‌ها (0.0.0.0) شنونده است — با پروکسی/فایروال مناسب محافظت شود.'
      }
    }
  }
  foreach ($otherPort in @(3001, 8080, 5432, 6379)) {
    $ls = @(Get-PortListeners -Port $otherPort)
    if ($ls.Count -gt 0) { Write-Report ('    پورت ' + $otherPort + ': در حال استفاده (' + (($ls | ForEach-Object { [string]$_.Address + ' PID ' + [string]$_.ProcId }) -join ' ، ') + ')') }
  }
  Write-Report '    نیاز پورتی برنامه: فقط یک پورت HTTP (پیش‌فرض 3000)؛ دیتابیس SQLite فایل محلی است (بدون پورت)؛ کنسول تست/بیلد پورت اضافه نیاز ندارد.'

  # ---------- ۶-۵ اجرای مستقل ----------
  Write-Report ''
  Write-Report '۶-۵) امکان اجرای مستقل (Standalone) و استقرار:'
  $hasDockerfile = $false; $hasCompose = $false; $hasDockerignore = $false; $hasStandaloneDoc = $false; $hasRoadmap = $false; $readmeMentionsDocker = $false
  if ($null -ne $configs) {
    $cf = Get-JsonField $configs 'files'
    $hasDockerfile = Convert-ToBool (Get-JsonField $cf 'Dockerfile')
    $hasCompose = Convert-ToBool (Get-JsonField $cf 'docker-compose.yml')
    $hasDockerignore = Convert-ToBool (Get-JsonField $cf '.dockerignore')
  }
  if ($null -ne $docs) {
    $hasStandaloneDoc = Convert-ToBool (Get-JsonField $docs 'standaloneDocExists')
    $hasRoadmap = Convert-ToBool (Get-JsonField $docs 'roadmapExists')
    $readmeMentionsDocker = Convert-ToBool (Get-JsonField $docs 'readmeMentionsDocker')
  }
  $hasDocker = $hasDockerfile -or $hasCompose
  Write-Report ('    Dockerfile=' + $(if ($hasDockerfile) { 'دارد' } else { 'ندارد' }) + ' | docker-compose=' + $(if ($hasCompose) { 'دارد' } else { 'ندارد' }) + ' | .dockerignore=' + $(if ($hasDockerignore) { 'دارد' } else { 'ندارد' }) + ' | docs/standalone-deployment.md=' + $(if ($hasStandaloneDoc) { 'دارد' } else { 'ندارد' }) + ' | docs/production-roadmap.md=' + $(if ($hasRoadmap) { 'دارد' } else { 'ندارد' }) + ' | README اشاره به Docker=' + $(if ($readmeMentionsDocker) { 'بله' } else { 'خیر' }))
  if ($hasDockerfile) {
    $dk = Read-Text (Join-PathParts $script:Root 'Dockerfile')
    $baseImg = ''
    $mImg = [regex]::Match($dk, '(?m)^\s*FROM\s+([^\s]+)')
    if ($mImg.Success) { $baseImg = $mImg.Groups[1].Value }
    $hasVolume = ($dk -match '(?m)^\s*VOLUME\s')
    $hasExpose = ($dk -match '(?m)^\s*EXPOSE\s+(\d+)')
    $exposePort = ''
    if ($hasExpose) { $exposePort = $Matches[1] }
    $dkCmd = [regex]::Match($dk, '(?m)^\s*CMD\s+(.+)$')
    Write-Report ('    Dockerfile: تصویر پایه=' + $baseImg + ' | VOLUME=' + $(if ($hasVolume) { 'دارد (داده ماندگار)' } else { 'ندارد' }) + ' | EXPOSE=' + $(if ($exposePort) { $exposePort } else { 'ندارد' }) + ' | CMD=' + $(if ($dkCmd.Success) { Get-ShortText $dkCmd.Groups[1].Value 70 } else { 'ندارد' }))
    if (-not $hasVolume) {
      Add-Issue -Id 'DOCKER-NO-VOLUME' -Severity 'HIGH' -Area 'انتشار' -Title 'Dockerfile حجم ماندگار (VOLUME) برای دیتابیس ندارد' -File 'Dockerfile' -Problem 'در Dockerfile دستور VOLUME برای /app/.data دیده نشد؛ با حذف/بازسازی کانتینر، دادهٔ SQLite از بین می‌رود.' -Cause 'Volume در تصویر تعریف نشده.' -Impact 'از دست رفتن داده‌های کاربران در استقرار کانتینری بدون mount صریح.' -Fix 'VOLUME /app/.data (یا volume در compose) را تعریف و در docker run مونت کنید.'
    }
  }
  if ($hasDocker) {
    $compose = Read-Text (Join-PathParts $script:Root 'docker-compose.yml')
    if ($compose -match 'AUTH_SECRET') {
      $fallbackInCompose = $compose -match 'AUTH_SECRET[^\n]*:-'
      Write-Report ('    docker-compose: AUTH_SECRET تعریف شده' + $(if ($fallbackInCompose) { ' (با مقدار پیش‌فرض در صورت تنظیم‌نبودن! — باید در تولید مقدار واقعی داده شود)' } else { '' }) + ' | ' + $(if ($compose -match 'volume') { 'volume برای داده تعریف شده' } else { 'بدون volume!' }))
      if ($fallbackInCompose) {
        Add-Issue -Id 'DOCKER-COMPOSE-SECRET-DEFAULT' -Severity 'HIGH' -Area 'انتشار' -Title 'docker-compose برای AUTH_SECRET مقدار پیش‌فرض دارد' -File 'docker-compose.yml' -Problem 'در docker-compose.yml متغیر AUTH_SECRET با مقدار جایگزین پیش‌فرض (:-...) تعریف شده؛ اگر کاربرها آن را تنظیم نکنند، همان مقدار توسعه استفاده می‌شود.' -Cause 'راحتی اجرای محلی.' -Impact 'استقرار سریع docker compose بدون تغییر env، برنامه را با AUTH_SECRET شناخته‌شده و قابل جعل بالا می‌آورد.' -Fix 'در compose مقدار پیش‌فرض را حذف کنید (AUTH_SECRET: ${AUTH_SECRET:?AUTH_SECRET required}) تا بدون مقدار واقعی اجرا نشود.'
      }
    }
    if ($hasStandaloneDoc) {
      Write-Report '    → مسیر اجرای مستقل مستند شده است: docs/standalone-deployment.md (Docker compose یا Node ۲۲ بدون Docker، دامنهٔ اختصاصی + APP_PUBLIC_URL، کوکی‌ها، محدودیت لینک E2B).'
    }
  } elseif ($hasStandaloneDoc) {
    Write-Report '    → سند استقرار مستقل موجود است (docs/standalone-deployment.md) اما Dockerfile/compose در پروژه نیست؛ اجرای بدون Docker با Node ۲۲ طبق سند ممکن است.'
  } else {
    Add-Issue -Id 'REL-NO-DEPLOY' -Severity 'MEDIUM' -Area 'انتشار' -Title 'هیچ Dockerfile/مستند استقرار در پروژه نیست' -File 'docs' -Problem 'نه Dockerfile/docker-compose و نه سند استقرار پیدا شد.' -Cause 'استقرار به محیط اجرا واگذار شده.' -Impact 'اجرای مستقل و انتشار عمومی دشوار/غیرتکرارپذیر است.' -Fix 'Dockerfile (node:22-slim + volume + healthcheck) و docker-compose + سند استقرار اضافه کنید.'
  }
  $pkgScripts = @()
  $hasStartScript = $false; $hasBuildScript = $false
  if ($null -ne $s) {
    $sc2 = Get-JsonField (Get-JsonField $s 'package') 'scripts'
    if ($null -ne $sc2) {
      try { foreach ($pr in $sc2.PSObject.Properties) { if ([string]$pr.Name -eq 'start') { $hasStartScript = $true }; if ([string]$pr.Name -eq 'build') { $hasBuildScript = $true }; if ([string]$pr.Name -in @('start','build','dev','db:migrate')) { $pkgScripts += ([string]$pr.Name + ': ' + (Get-ShortText ([string]$pr.Value) 60)) } } } catch { }
    }
  }
  Write-Report ('    اسکریپت‌های اجرا/استقرار: ' + ($pkgScripts -join ' | ') + ' | start=' + $(if ($hasStartScript) { 'دارد' } else { 'ندارد!' }) + ' | build=' + $(if ($hasBuildScript) { 'دارد' } else { 'ندارد!' }))
  Write-Report '    مسیر اجرای مستقل بدون Docker: Node.js 22 + npm ci + npm run build + npm run start (سرور Next.js standalone یا next start)؛ دیتابیس SQLite فایل محلی؛ نیاز به متغیر AUTH_SECRET و APP_PUBLIC_URL و اختیاری AI_PROVIDER/کلید AI. چهارچوب: docs/standalone-deployment.md.'
  # وابستگی به محیط خصوصی
  $absEnvDeps = @()
  if ([string][Environment]::GetEnvironmentVariable('E2B_SANDBOX_ID')) { $absEnvDeps += 'E2B_SANDBOX_ID' }
  $hostname = ''
  try { $hostname = [System.Net.Dns]::GetHostName() } catch { }
  $isArena = $false
  if ($appOrigin -match 'e2b\.app') { $isArena = $true }
  if ($isArena) {
    Write-Report '    وابستگی‌های محیط خصوصی توسعه: (۱) آدرس عمومی *.e2b.app و توکن دسترسی E2B برای نمایش؛ (۲) نبود APP_PUBLIC_URL و AUTH_SECRET در env (پیش‌فرض توسعه)؛ (۳) سرور در همین sandbox (پورت 3000) اجرا می‌شود؛ (۴) مسیر /tmp و node_modules نصب‌شده محلی.'
    Add-Issue -Id 'REL-DEV-ENV-DEPENDENT' -Severity 'MEDIUM' -Area 'انتشار' -Title 'برنامه به محیط توسعهٔ خصوصی (E2B/Arena/فایل محلی) وابسته است' -File 'src/lib/app-origin.ts' -Problem 'موارد وابسته به محیط خصوصی: AUTH_SECRET روی مقدار پیش‌فرض کد، APP_PUBLIC_URL تنظیم‌نشده، origin از سندباکس E2B، دیتابیس SQLite روی فایل محلی .data/، رمزهای دمو فعال. هیچ‌کدام مانع اجرای مستقل نیستند اما پیش‌فرض‌های توسعه برای انتشار عمومی امن نیستند.' -Cause 'پروژه عمدتاً برای اجرا/نمایش در محیط توسعه آماده شده.' -Impact 'انتشار عمومی با همین پیش‌فرض‌ها = جعل JWT، حساب‌های دمو باز، آدرس موقت، نبود پشتیبان.' -Fix 'چک‌لیست انتشار: AUTH_SECRET واقعی + اجبار در نبود آن، حذف/تغییر حساب‌های دمو، APP_PUBLIC_URL دامنه، HTTPS، پشتیبان‌گیری WAL-safe، حذف ورود سریع نمونه، به‌روزرسانی وابستگی‌های آسیب‌پذیر.'
  } else {
    Write-Report ('    وابستگی‌های محیط خصوصی توسعه: نشانهٔ E2B دیده نشد؛ با این حال AUTH_SECRET/APP_PUBLIC_URL باید در محیط تولید تنظیم شوند. hostname=' + $hostname)
  }
}
