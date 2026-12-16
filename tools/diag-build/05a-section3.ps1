
function Get-BaseInfo {
  $u = $null
  try { $u = [System.Uri]$script:Base } catch { $u = $null }
  if ($null -ne $u) {
    $p = $u.Port
    if ($u.IsDefaultPort) { if ($u.Scheme -eq 'https') { $p = 443 } else { $p = 80 } }
    if ($p -gt 0) { $script:Port = $p }
    return [pscustomobject]@{ Host = $u.Host; Port = $p; IsLocal = ($u.Host -eq '127.0.0.1' -or $u.Host -eq 'localhost' -or $u.Host -eq '::1') }
  }
  return [pscustomobject]@{ Host = '127.0.0.1'; Port = 3000; IsLocal = $true }
}

function Test-PageProbe {
  param([string]$Path, [string]$Label, [string]$Expected = '200')
  $r = Invoke-HttpProbe -Url ($script:Base + $Path) -Method 'GET' -Timeout $TimeoutMs
  $ok = $false
  if ($Expected -eq '200') { $ok = ($r.GotResponse -and $r.Status -eq 200) }
  elseif ($Expected -eq '401') { $ok = ($r.GotResponse -and $r.Status -eq 401) }
  elseif ($Expected -eq '403') { $ok = ($r.GotResponse -and $r.Status -eq 403) }
  elseif ($Expected -eq '404') { $ok = ($r.GotResponse -and $r.Status -eq 404) }
  elseif ($Expected -eq 'any') { $ok = ($r.GotResponse -and $r.Status -lt 500) }
  else { $ok = ($r.GotResponse -and $r.Status -eq 200) }
  Write-Report ('      ' + $Label.PadRight(34) + ' ' + $Path.PadRight(30) + ' → ' + $(if ($r.GotResponse) { [string]$r.Status } else { 'بدون پاسخ' }) + ' (' + [string]$r.Ms + 'ms)' + $(if ($r.Error) { ' — ' + (Get-ShortText (Protect-Secrets $r.Error) 80) } else { '' }) + $(if (-not $ok -and $r.GotResponse) { '  ⚠ غیرمنتظره' } else { '' }))
  return $r
}

function Run-Section3Live {
  Write-Banner 'بخش ۳: بررسی عملکرد نرم‌افزار (زنده)'
  $bi = Get-BaseInfo
  $script:PortListeners = @(Get-PortListeners -Port $bi.Port)
  $serverCmd = ''
  $serverPid = 0
  $serverStart = ''
  foreach ($pl in $script:PortListeners) {
    if ($pl.ProcId -gt 0) {
      $serverPid = [int]$pl.ProcId
      $serverCmd = Get-ProcessCommandLine $serverPid
      $serverStart = Get-ProcessStartTimeText $serverPid
      break
    }
  }
  $script:ServerProcId = $serverPid
  Write-Report ''
  Write-Report '۳-۰) وضعیت اجرا و پورت:'
  if ($script:PortListeners.Count -gt 0) {
    foreach ($pl in $script:PortListeners) {
      Write-Report ('    پورت ' + $bi.Port + ': در حال گوش‌دادن روی ' + $pl.Address + $(if ($pl.ProcId -gt 0) { ' | PID=' + [string]$pl.ProcId } else { '' }) + $(if ($pl.ProcName) { ' | ' + $pl.ProcName } else { '' }))
    }
    if ($serverCmd) { Write-Report ('    دستور پروسهٔ سرور: ' + (Protect-Secrets $serverCmd)) }
    if ($serverStart) { Write-Report ('    زمان شروع پروسهٔ سرور: ' + $serverStart) }
  } else {
    Write-Report ('    پورت ' + $bi.Port + ' هیچ شنونده‌ای ندارد (سرور روی این آدرس اجرا نیست).')
  }
  $tcpOk = Test-TcpPort -TargetHost $bi.Host -Port $bi.Port -Timeout 2500
  Write-Report ('    اتصال TCP به ' + $bi.Host + ':' + [string]$bi.Port + ': ' + $(if ($tcpOk) { 'برقرار' } else { 'برقرار نشد' }))

  if ($SkipLive) {
    Write-Report ''
    Write-Report '۳-۱) بررسی‌های زندهٔ HTTP با سوئیچ -SkipLive رد شد.'
    return
  }
  $script:LiveRan = $true
  if (-not $tcpOk) {
    Write-Report ''
    Write-Report '۳-۱) سرور در دسترس نیست — بررسی‌های زندهٔ HTTP انجام نشد.'
    Add-Issue -Id 'LIVE-SERVER-DOWN' -Severity 'HIGH' -Area 'اجرا' -Title ('سرور برنامه روی ' + $script:Base + ' در دسترس نیست') -File 'package.json' -Problem ('اتصال TCP به ' + $bi.Host + ':' + [string]$bi.Port + ' برقرار نشد؛ هیچ سرویسی روی این پورت گوش نمی‌دهد یا پاسخ نمی‌دهد.') -Cause 'سرور اجرا نشده (npm run start / npm run dev)، یا روی پورت/آدرس دیگری است، یا بیلد production وجود ندارد.' -Impact 'هیچ‌کدام از صفحات و APIهای برنامه برای کاربر در دسترس نیستند؛ بررسی‌های زنده (بخش ۳) ممکن نشد.' -Fix 'در ریشهٔ پروژه: npm run build و سپس npm run start (یا npm run dev) و دوباره این اسکریپت را اجرا کنید. اگر BaseUrl متفاوت است با -BaseUrl مشخص کنید.'
    Write-Report ''
    Write-Report '۳-۱) لایهٔ داده/ذخیره‌سازی (از دیتابیس و کد):'
    Write-Report ('    دیتابیس SQLite: ' + $(if ($null -ne $script:DbProbe) { '.data/lingua.db موجود' } else { 'بررسی نشد' }) + ' — برای جزئیات بخش ۶ را ببینید.')
    return
  }
  $script:LiveAlive = $true
  Add-Check 'LIVE-SERVER-UP' 'اجرا' ('سرور روی ' + $script:Base + ' پاسخ می‌دهد') $(if ($serverPid -gt 0) { 'PID=' + [string]$serverPid } else { '' })

  # ---------- ۳-۱ بررسی صفحات ----------
  Write-Report ''
  Write-Report '۳-۱) بررسی صفحات اصلی (درخواست ناشناس):'
  $rRoot = Test-PageProbe '/' 'صفحهٔ اصلی' '200'
  $rLogin = Test-PageProbe '/login' 'ورود' '200'
  $rReg = Test-PageProbe '/register' 'ثبت‌نام' '200'
  $rPrice = Test-PageProbe '/pricing' 'قیمت‌ها' '200'
  $rDash = Test-PageProbe '/dashboard' 'داشبورد (محافظت‌شده)' '200'
  $rCourses = Test-PageProbe '/courses' 'دوره‌ها (محافظت‌شده)' '200'
  $rAdmin = Test-PageProbe '/admin' 'پنل مدیریت (محافظت‌شده)' 'any'
  $rPlacement = Test-PageProbe '/placement' 'تعیین سطح (محافظت‌شده)' 'any'
  $rTutor = Test-PageProbe '/tutor' 'معلم هوشمند (محافظت‌شده)' 'any'
  $rConv = Test-PageProbe '/conversation' 'مکالمه (محافظت‌شده)' 'any'
  $rUnknownPage = Test-PageProbe '/__lingua_no_such_page__' 'صفحهٔ ناموجود' '404'

  $rootHtml = [string]$rRoot.Body
  if ($rootHtml) {
    $hasLangFa = $rootHtml -match '<html[^>]*\blang="fa"'
    $hasDirRtl = $rootHtml -match '<html[^>]*\bdir="rtl"'
    $hasTitle = $rootHtml -match '<title[^>]*>[^<]+</title>'
    $hasNextScripts = $rootHtml -match '/_next/static/'
    $hasCssLink = $rootHtml -match '/_next/static/css/'
    $hasHtmlSize = (Format-Size ([double]$rootHtml.Length))
    Write-Report ('    HTML صفحهٔ اصلی: lang=fa: ' + $(if ($hasLangFa) { 'بله' } else { 'خیر!' }) + ' | dir=rtl: ' + $(if ($hasDirRtl) { 'بله' } else { 'خیر!' }) + ' | title: ' + $(if ($hasTitle) { 'دارد' } else { 'ندارد!' }) + ' | اسکریپت‌های Next: ' + $(if ($hasNextScripts) { 'دارد' } else { 'ندارد!' }) + ' | لینک CSS: ' + $(if ($hasCssLink) { 'دارد' } else { 'ندارد!' }) + ' | حجم: ' + $hasHtmlSize)
    if (-not ($hasLangFa -and $hasDirRtl)) {
      Add-Issue -Id 'FE-LANG-DIR' -Severity 'LOW' -Area 'فرانت‌اند' -Title 'صفحهٔ اصلی با lang="fa" و dir="rtl" رندر نمی‌شود' -File 'src/app/layout.tsx' -Problem ('در HTML خروجی صفحهٔ اصلی lang=fa: ' + [string]$hasLangFa + ' و dir=rtl: ' + [string]$hasDirRtl) -Cause 'تغییر layout یا رندر نادرست.' -Impact 'جهت و زبان صفحه برای مرورگر/اسکرین‌ریدر درست اعلام نمی‌شود.' -Fix 'روی تگ html در src/app/layout.tsx مقادیر lang="fa" dir="rtl" را تضمین کنید.'
    }
    $cssMatch = [regex]::Match($rootHtml, 'href="(/_next/static/css/[^"]+\.css)"')
    if ($cssMatch.Success) {
      $cssUrl = $script:Base + $cssMatch.Groups[1].Value
      $cssProbe = Invoke-HttpProbe -Url $cssUrl -Method 'GET' -Timeout $TimeoutMs
      $cssOk = ($cssProbe.GotResponse -and $cssProbe.Status -eq 200 -and $cssProbe.Body.Length -gt 1000)
      Write-Report ('    فایل CSS اصلی (' + $cssMatch.Groups[1].Value.Substring(0, [Math]::Min(36, $cssMatch.Groups[1].Value.Length)) + '...): وضعیت ' + $(if ($cssProbe.GotResponse) { [string]$cssProbe.Status } else { 'بدون پاسخ' }) + '، حجم ' + (Format-Size ([double]$cssProbe.Body.Length)) + ' → ' + $(if ($cssOk) { 'استایل‌ها بارگذاری می‌شوند' } else { '⚠ مشکل در بارگذاری استایل' }))
      if (-not $cssOk) {
        Add-Issue -Id 'FE-CSS-MISSING' -Severity 'HIGH' -Area 'فرانت‌اند' -Title 'فایل CSS خروجی Next.js در دسترس نیست یا خالی است' -File '.next' -Problem ('درخواست به CSS خروجی (/_next/static/css/...) با وضعیت ' + $(if ($cssProbe.GotResponse) { [string]$cssProbe.Status } else { 'خطای اتصال' }) + ' و حجم ' + [string]$cssProbe.Body.Length + ' بایت پاسخ داد.') -Cause 'بیلد ناقص/ناهمخوان، حذف .next/static یا خطای مسیردهی.' -Impact 'صفحه بدون استایل (Tailwind) نمایش داده می‌شود و ظاهر برنامه کاملاً خراب است.' -Fix 'بیلد را دوباره بسازید (npm run build) و مطمئن شوید سرور با همان بیلد اجرا شده است.'
      }
    } elseif ($hasCssLink) {
      Write-Report '    لینک CSS در HTML پیدا شد اما الگوی مسیر آن قابل تجزیه نبود.'
    } else {
      Write-Report '    هشدار: هیچ لینک CSS در HTML صفحهٔ اصلی دیده نشد.'
      Add-Issue -Id 'FE-CSS-LINK-MISSING' -Severity 'HIGH' -Area 'فرانت‌اند' -Title 'HTML صفحهٔ اصلی هیچ فایل CSS ندارد' -File 'src/app/layout.tsx' -Problem 'در HTML رندرشده صفحهٔ اصلی لینک /_next/static/css دیده نشد.' -Cause 'ایمپورت global css حذف شده یا بیلد ناقص است.' -Impact 'برنامه بدون استایل Tailwind نمایش داده می‌شود.' -Fix 'ایمپورت globals.css در layout و بیلد مجدد را بررسی کنید.'
    }
  } else {
    Write-Report '    پاسخ صفحهٔ اصلی خالی بود.'
  }
  if ($rRoot.GotResponse -and $rRoot.Status -ne 200) {
    Add-Issue -Id 'LIVE-HOME-DOWN' -Severity 'CRITICAL' -Area 'اجرا' -Title ('صفحهٔ اصلی (' + '/' + ') با خطای ' + [string]$rRoot.Status + ' پاسخ می‌دهد') -File 'src/app/page.tsx' -Problem ('درخواست به / وضعیت ' + [string]$rRoot.Status + ' برگرداند.') -Cause 'خطای رندر/بیلد یا خطای سرور.' -Impact 'کاربر اولین صفحهٔ برنامه را نمی‌بیند؛ برنامه غیرقابل استفاده است.' -Fix 'لاگ سرور و بخش ۲ (تایپ/بیلد) را بررسی کنید.'
  }
  if ($rUnknownPage.GotResponse -and $rUnknownPage.Status -eq 404) {
    $nfBody = [string]$rUnknownPage.Body
    $nfFa = ($nfBody -match 'پیدا نشد' -or $nfBody -match 'یافت نشد' -or $nfBody -match 'وجود ندارد')
    Write-Report ('    صفحهٔ ۴۰۴: صفحهٔ سفارشی فارسی=' + $(if ($nfFa) { 'بله' } else { 'خیر (متن فارسی پیدا نشد)' }) + ' | حجم: ' + (Format-Size ([double]$nfBody.Length)))
  }
  # نحوهٔ محافظت صفحات محافظت‌شده
  $dashStatus = 0
  if ($rDash.GotResponse) { $dashStatus = [int]$rDash.Status }
  if ($dashStatus -eq 200) {
    $dashBody = [string]$rDash.Body
    $dashHasGate = ($dashBody -match 'AuthGate|ورود به حساب|ورود|login')
    Write-Report ('    صفحات محافظت‌شده (مثل /dashboard): وضعیت ' + [string]$dashStatus + ' — محافظت در سمت کلاینت (AuthGate) است' + $(if ($dashHasGate) { ' و HTML شامل متن ورود/گیت است' } else { '' }) + '. داده‌های حساس فقط از APIهای محافظت‌شده (۴۰۱/۴۰۳) می‌آیند.')
  } elseif ($dashStatus -eq 307 -or $dashStatus -eq 302 -or $dashStatus -eq 308) {
    Write-Report ('    صفحات محافظت‌شده (مثل /dashboard): ریدایرکت ' + [string]$dashStatus + ' به ' + (Get-HeaderValue $rDash 'location'))
  } elseif ($dashStatus -gt 0) {
    Write-Report ('    صفحات محافظت‌شده (مثل /dashboard): وضعیت ' + [string]$dashStatus)
  }
  if ($rDash.Error) { Write-Report ('    خطای درخواست /dashboard: ' + (Get-ShortText (Protect-Secrets $rDash.Error) 120)) }

  # ---------- ۳-۲ هدرهای امنیتی ----------
  Write-Report ''
  Write-Report '۳-۲) هدرهای امنیتی پاسخ صفحهٔ اصلی:'
  $hCsp = Get-HeaderValue $rRoot 'content-security-policy'
  $hNosniff = Get-HeaderValue $rRoot 'x-content-type-options'
  $hRef = Get-HeaderValue $rRoot 'referrer-policy'
  $hPerm = Get-HeaderValue $rRoot 'permissions-policy'
  $hPower = Get-HeaderValue $rRoot 'x-powered-by'
  $hFrame = Get-HeaderValue $rRoot 'x-frame-options'
  $hHsts = Get-HeaderValue $rRoot 'strict-transport-security'
  $hCache = Get-HeaderValue $rRoot 'cache-control'
  Write-Report ('    Content-Security-Policy: ' + $(if ($hCsp) { Get-ShortText $hCsp 140 } else { 'ندارد' }))
  Write-Report ('    X-Content-Type-Options: ' + $(if ($hNosniff) { $hNosniff } else { 'ندارد' }) + ' | Referrer-Policy: ' + $(if ($hRef) { $hRef } else { 'ندارد' }) + ' | X-Frame-Options: ' + $(if ($hFrame) { $hFrame } else { 'ندارد' }))
  Write-Report ('    Permissions-Policy: ' + $(if ($hPerm) { Get-ShortText $hPerm 140 } else { 'ندارد' }) + ' | X-Powered-By: ' + $(if ($hPower) { 'حاضر (' + $hPower + ')' } else { 'حذف‌شده (خوب)' }))
  Write-Report ('    Strict-Transport-Security: ' + $(if ($hHsts) { $hHsts } else { 'ندارد (روی HTTP طبیعی است؛ روی HTTPS دامنهٔ خودی باید باشد)' }) + ' | Cache-Control: ' + $(if ($hCache) { Get-ShortText $hCache 60 } else { 'ندارد' }))
  if (-not $hNosniff -or -not $hRef -or -not $hCsp) {
    Add-Issue -Id 'SEC-LIVE-HEADERS' -Severity 'MEDIUM' -Area 'امنیت' -Title 'برخی هدرهای امنیتی در پاسخ زندهٔ صفحهٔ اصلی دیده نشد' -File 'next.config.ts' -Problem ('در پاسخ HTTP زنده: CSP=' + $(if ($hCsp) { 'دارد' } else { 'ندارد' }) + ' ، nosniff=' + $(if ($hNosniff) { 'دارد' } else { 'ندارد' }) + ' ، Referrer-Policy=' + $(if ($hRef) { 'دارد' } else { 'ندارد' })) -Cause 'هدرها در next.config تعریف نشده‌اند یا این پاسخ از مسیر اعمال آن‌ها عبور نمی‌کند.' -Impact 'افزایش ریسک clickjacking، MIME sniffing و نشت Referer.' -Fix 'هدرهای امنیتی را در next.config.ts (headers) اضافه کنید و با curl بررسی کنید.'
  } elseif ($hPower) {
    Add-Issue -Id 'SEC-POWERED-BY' -Severity 'LOW' -Area 'امنیت' -Title 'هدر X-Powered-By فعال است' -File 'next.config.ts' -Problem 'پاسخ‌ها هدر X-Powered-By: Next.js را برمی‌گردانند.' -Cause 'poweredByHeader: false تنظیم نشده.' -Impact 'افشای جزئی فناوری (کم‌اهمیت).' -Fix 'در next.config: poweredByHeader: false.'
  }

  # ---------- ۳-۳ APIهای عمومی ----------
  Write-Report ''
  Write-Report '۳-۳) APIهای عمومی و سلامت:'
  $rHealth = Invoke-HttpProbe -Url ($script:Base + '/api/health') -Method 'GET' -Timeout $TimeoutMs
  $hOk = $false
  if ($rHealth.GotResponse -and $rHealth.Status -eq 200) {
    $hj = Convert-FromJsonSafe $rHealth.Body
    $script:Health = $hj
    $hd = Get-JsonField $hj 'data'
    $hOk = Convert-ToBool (Get-JsonField $hj 'ok')
    $hStatus = [string](Get-JsonField $hd 'status')
    $hWarn = Get-JsonArray $hd 'warnings'
    $hVer = [string](Get-JsonField $hd 'version')
    $hSchema = Convert-ToInt (Get-JsonField $hd 'schemaVersion') 0
    $hDb = [string](Get-JsonField $hd 'database')
    $hMaint = Convert-ToBool (Get-JsonField $hd 'maintenanceMode')
    $hFeat = Convert-ToInt (Get-JsonField $hd 'featuresEnabled') 0
    $hUptime = Convert-ToInt (Get-JsonField $hd 'uptimeSec') 0
    $hAi = Get-JsonField $hd 'ai'
    $hAiProv = [string](Get-JsonField $hAi 'provider')
    $hAiModel = [string](Get-JsonField $hAi 'model')
    $hAiConf = Convert-ToBool (Get-JsonField $hAi 'configured')
    $hCounts = Get-JsonField $hd 'counts'
    $hCT = Get-HeaderValue $rHealth 'content-type'
    Write-Report ('    /api/health → ' + [string]$rHealth.Status + ' (' + [string]$rHealth.Ms + 'ms) | ok=' + [string]$hOk + ' | status=' + $hStatus + ' | نسخه=' + $hVer + ' | دیتابیس=' + $hDb + ' | schemaVersion=' + [string]$hSchema + ' | حالت تعمیر=' + [string]$hMaint + ' | قابلیت‌های فعال=' + [string]$hFeat + ' | uptime=' + [string]$hUptime + ' ثانیه')
    Write-Report ('      AI: provider=' + $hAiProv + ' | model=' + $hAiModel + ' | configured=' + [string]$hAiConf + ' | هشدارها=[' + ($hWarn -join ', ') + '] | Cache-Control: ' + (Get-ShortText (Get-HeaderValue $rHealth 'cache-control') 50))
    if ($hCounts) {
      Write-Report ('      شمارش‌های /api/health: users=' + [string](Get-JsonField $hCounts 'users') + ' ، lessons=' + [string](Get-JsonField $hCounts 'lessons') + ' ، vocabulary=' + [string](Get-JsonField $hCounts 'vocabulary') + ' ، questions=' + [string](Get-JsonField $hCounts 'questions') + ' ، grammar_topics=' + [string](Get-JsonField $hCounts 'grammar_topics') + ' ، stories=' + [string](Get-JsonField $hCounts 'stories') + ' ، conversation_sessions=' + [string](Get-JsonField $hCounts 'conversation_sessions'))
    }
    if ($hWarn -contains 'auth_secret_default') {
      Add-Issue -Id 'SEC-LIVE-AUTH-SECRET-DEFAULT' -Severity 'CRITICAL' -Area 'امنیت' -Title 'سرور در حال اجرا از AUTH_SECRET پیش‌فرض استفاده می‌کند (هشدار auth_secret_default)' -File 'src/lib/auth.ts' -Line 22 -Problem '/api/health هشدار auth_secret_default برمی‌گرداند؛ یعنی متغیر AUTH_SECRET در محیط اجرای سرور تنظیم نشده و کد از مقدار پیش‌فرض شناخته‌شده استفاده می‌کند.' -Cause 'سرور بدون AUTH_SECRET واقعی اجرا شده است (فایل env یا متغیر محیطی تنظیم نشده).' -Impact 'هر کسی که سورس را دارد می‌تواند توکن JWT معتبر جعل کند و با نقش admin وارد شود — نفوذ کامل به حساب‌ها و داده‌ها.' -Fix 'AUTH_SECRET تصادفی ۳۲ بایتی تنظیم کنید (فایل .env.local یا متغیر محیطی)، سرور را restart کنید و مطمئن شوید warnings خالی است. برای تولید، در نبود آن برنامه را متوقف کنید.'
    }
    if ($hMaint) {
      Add-Issue -Id 'LIVE-MAINTENANCE' -Severity 'HIGH' -Area 'اجرا' -Title 'حالت تعمیر (maintenanceMode) فعال است' -File 'settings:site' -Problem '/api/health اعلام می‌کند maintenanceMode=true است.' -Cause 'تنظیم در پنل مدیریت/دیتابیس.' -Impact 'کاربران صفحهٔ تعمیر می‌بینند و برنامه در دسترس نیست.' -Fix 'در تنظیمات سایت (پنل مدیریت) حالت تعمیر را خاموش کنید اگر برنامه باید در دسترس باشد.'
    }
    if ($hStatus -ne 'healthy' -and $hStatus -ne 'ok') {
      Add-Issue -Id 'LIVE-HEALTH' -Severity 'HIGH' -Area 'اجرا' -Title ('وضعیت سلامت سرور: ' + $hStatus) -File 'src/app/api/health/route.ts' -Problem ('/api/health وضعیت «' + $hStatus + '» برگرداند.') -Cause 'خطا در دیتابیس یا سرویس وابسته.' -Impact 'برنامه ممکن است به‌درستی کار نکند.' -Fix 'جزئیات پاسخ health و لاگ سرور را بررسی کنید.'
    } else {
      Add-Check 'LIVE-HEALTH-OK' 'اجرا' ('/api/health سالم است (status=' + $hStatus + ')') ''
    }
    if ($null -ne $script:DbProbe) {
      $dbCounts = Get-JsonField $script:DbProbe 'counts'
      $dUsers = Convert-ToInt (Get-JsonField $dbCounts 'users') -1
      $dLessons = Convert-ToInt (Get-JsonField $dbCounts 'lessons') -1
      $dSchema = Convert-ToInt (Get-JsonField $script:DbProbe 'userVersion') -1
      $hUsers = Convert-ToInt (Get-JsonField $hCounts 'users') -1
      $hLessons = Convert-ToInt (Get-JsonField $hCounts 'lessons') -1
      Write-Report ('      تطبیق health با دیتابیس: users health=' + [string]$hUsers + ' / DB=' + [string]$dUsers + ' | lessons health=' + [string]$hLessons + ' / DB=' + [string]$dLessons + ' | schemaVersion health=' + [string]$hSchema + ' / DB=' + [string]$dSchema + $(if ($hUsers -eq $dUsers -and $hLessons -eq $dLessons) { ' → هم‌خوان' } else { ' → ⚠ ناهمخوان (شاید سرور به فایل DB دیگری اشاره دارد)' }))
      if ($hSchema -ne $dSchema -and $dSchema -ge 0) {
        Add-Issue -Id 'DB-HEALTH-MISMATCH' -Severity 'HIGH' -Area 'دیتابیس' -Title 'نسخهٔ schema در سرور با فایل دیتابیس بررسی‌شده تفاوت دارد' -File '.data/lingua.db' -Problem ('سرور schemaVersion=' + [string]$hSchema + ' گزارش می‌کند اما فایل دیتابیس بررسی‌شده user_version=' + [string]$dSchema + ' دارد.') -Cause 'سرور به فایل دیگری (DATABASE_PATH متفاوت) اشاره می‌کند یا فایل DB عوض شده.' -Impact 'تحلیل‌های دیتابیس این اسکریپت ممکن است مربوط به فایل دیگری باشد.' -Fix 'DATABASE_PATH سرور و مسیر فایل بررسی‌شده را یکسان کنید.'
      }
      if ($hUsers -ge 0 -and $dUsers -ge 0 -and $hUsers -ne $dUsers) {
        Write-Report '      توجه: تعداد کاربران در health با فایل DB بررسی‌شده فرق دارد (ممکن است کاربر جدید ثبت شده یا سرور DB دیگری دارد).'
      }
    }
  } else {
    Write-Report ('    /api/health → ' + $(if ($rHealth.GotResponse) { 'وضعیت ' + [string]$rHealth.Status } else { 'بدون پاسخ' }) + ' ' + (Get-ShortText (Protect-Secrets $rHealth.Error) 120))
    Add-Issue -Id 'LIVE-HEALTH-FAIL' -Severity 'HIGH' -Area 'اجرا' -Title '/api/health پاسخ سالم نمی‌دهد' -File 'src/app/api/health/route.ts' -Problem ('/api/health با وضعیت ' + $(if ($rHealth.GotResponse) { [string]$rHealth.Status } else { 'خطای اتصال' }) + ' پاسخ داد.') -Cause 'خطای سرور/دیتابیس یا عدم اجرای برنامه.' -Impact 'پایش سلامت و بخشی از عیب‌یابی کار نمی‌کند؛ ممکن است برنامه ناسالم باشد.' -Fix 'لاگ سرور را ببینید و مطمئن شوید دیتابیس باز می‌شود.'
  }
  $rAppUrl = Invoke-HttpProbe -Url ($script:Base + '/api/app-url') -Method 'GET' -Timeout $TimeoutMs
  if ($rAppUrl.GotResponse -and $rAppUrl.Status -eq 200) {
    $aj = Convert-FromJsonSafe $rAppUrl.Body
    $script:AppUrl = $aj
    $ad = Get-JsonField $aj 'data'
    $aOrigin = [string](Get-JsonField $ad 'origin')
    $aSource = [string](Get-JsonField $ad 'source')
    Write-Report ('    /api/app-url → origin=' + $aOrigin + ' | source=' + $aSource)
  } else { Write-Report ('    /api/app-url → ' + $(if ($rAppUrl.GotResponse) { [string]$rAppUrl.Status } else { 'بدون پاسخ' })) }
  $rSite = Invoke-HttpProbe -Url ($script:Base + '/api/site-config') -Method 'GET' -Timeout $TimeoutMs
  if ($rSite.GotResponse -and $rSite.Status -eq 200) {
    $sj = Convert-FromJsonSafe $rSite.Body
    $script:SiteConfig = $sj
    $sd = Get-JsonField $sj 'data'
    $site = Get-JsonField $sd 'site'
    $features = Get-JsonField $sd 'features'
    $regOpen = Convert-ToBool (Get-JsonField $sd 'registrationOpen')
    $featTxt = ''
    $featOff = @()
    if ($null -ne $features) {
      $featParts = @()
      try {
        foreach ($pr in $features.PSObject.Properties) {
          $featParts += ([string]$pr.Name + '=' + [string]$pr.Value)
          if ($pr.Value -is [bool] -and -not $pr.Value) { $featOff += [string]$pr.Name }
        }
      } catch { }
      $featTxt = Get-ShortText ($featParts -join ', ') 220
    }
    Write-Report ('    /api/site-config → عنوان=' + [string](Get-JsonField $site 'titleFa') + ' | ثبت‌نام باز=' + [string]$regOpen + ' | maintenance=' + [string](Get-JsonField $site 'maintenanceMode') + ' | features: ' + $featTxt)
    if ($featOff.Count -gt 0) { Write-Report ('      قابلیت‌های خاموش‌شده در تنظیمات: ' + ($featOff -join ', ')) }
  } else { Write-Report ('    /api/site-config → ' + $(if ($rSite.GotResponse) { [string]$rSite.Status } else { 'بدون پاسخ' })) }
  $rPlans = Invoke-HttpProbe -Url ($script:Base + '/api/plans') -Method 'GET' -Timeout $TimeoutMs
  if ($rPlans.GotResponse -and $rPlans.Status -eq 200) {
    $pj = Convert-FromJsonSafe $rPlans.Body
    $pd = Get-JsonField $pj 'data'
    $plans = Get-JsonArray $pd 'plans'
    $plTxt = @()
    foreach ($pln in $plans) { $plTxt += ([string](Get-JsonField $pln 'id') + '=' + [string](Get-JsonField $pln 'priceToman') + ' تومان/' + [string](Get-JsonField $pln 'durationDays') + ' روز') }
    Write-Report ('    /api/plans → ' + $plans.Count + ' طرح: ' + ($plTxt -join ' | '))
  } else { Write-Report ('    /api/plans → ' + $(if ($rPlans.GotResponse) { [string]$rPlans.Status } else { 'بدون پاسخ' })) }

  # ---------- ۳-۴ محافظت APIها ----------
  Write-Report ''
  Write-Report '۳-۴) محافظت مسیرهای API برای کاربر ناشناس:'
  $apiAnon = @(
    @{ Path = '/api/auth/me'; Expect = 401 },
    @{ Path = '/api/courses'; Expect = 401 },
    @{ Path = '/api/dashboard'; Expect = 401 },
    @{ Path = '/api/vocabulary'; Expect = 401 },
    @{ Path = '/api/tutor'; Expect = 401 },
    @{ Path = '/api/conversation/scenarios'; Expect = 401 },
    @{ Path = '/api/practice'; Expect = 401 },
    @{ Path = '/api/profile'; Expect = 401 },
    @{ Path = '/api/teacher'; Expect = 403 },
    @{ Path = '/api/admin/stats'; Expect = 403 }
  )
  $anonBad = New-Object 'System.Collections.Generic.List[string]'
  foreach ($ap in $apiAnon) {
    $rp = Invoke-HttpProbe -Url ($script:Base + $ap.Path) -Method 'GET' -Timeout $TimeoutMs
    $ct = Get-HeaderValue $rp 'content-type'
    $isJson = ($ct -match 'application/json')
    $okStatus = ($rp.GotResponse -and ($rp.Status -eq $ap.Expect -or $rp.Status -eq 401 -or $rp.Status -eq 403 -or $rp.Status -eq 405))
    Write-Report ('      GET ' + $ap.Path.PadRight(24) + ' → ' + $(if ($rp.GotResponse) { [string]$rp.Status } else { 'بدون پاسخ' }) + ' | ' + $(if ($isJson) { 'JSON' } else { 'غیر JSON' }) + $(if ($rp.GotResponse -and -not $okStatus) { '  ⚠ محافظت‌نشده؟' } else { '' }))
    if ($rp.GotResponse -and -not $okStatus) { [void]$anonBad.Add($ap.Path + ' => ' + [string]$rp.Status) }
  }
  if ($anonBad.Count -gt 0) {
    Add-Issue -Id 'SEC-API-ANON-ACCESS' -Severity 'CRITICAL' -Area 'امنیت' -Title 'برخی APIهای محافظت‌شده برای کاربر ناشناس پاسخ موفق/داده دادند' -File 'src/lib/api.ts' -Problem ('مسیرهای زیر بدون توکن پاسخ غیرمنتظره دادند: ' + ($anonBad -join ' ; ')) -Cause 'نبود withAuth روی handler یا باز برگشتن مسیر.' -Impact 'افشای دادهٔ کاربران و امکان عملیات غیرمجاز بدون ورود.' -Fix 'روی این handlerها withAuth/بررسی نقش را اعمال و تست ناشناس اضافه کنید.'
  } else {
    Add-Check 'SEC-API-ANON-OK' 'امنیت' ('همهٔ ' + $apiAnon.Count + ' مسیر API محافظت‌شده برای ناشناس ۴۰۱/۴۰۳/۴۰۵ دادند') ''
  }
  $rMe = Invoke-HttpProbe -Url ($script:Base + '/api/auth/me') -Method 'GET' -Headers @{ 'Authorization' = 'Bearer invalid.token.value' } -Timeout $TimeoutMs
  Write-Report ('      GET /api/auth/me با توکن نامعتبر → ' + $(if ($rMe.GotResponse) { [string]$rMe.Status } else { 'بدون پاسخ' }) + $(if ($rMe.GotResponse -and $rMe.Status -eq 401) { ' (توکن نامعتبر رد شد)' } else { ' ⚠' }))
  if ($rMe.GotResponse -and $rMe.Status -eq 200) {
    Add-Issue -Id 'SEC-INVALID-TOKEN-ACCEPTED' -Severity 'CRITICAL' -Area 'امنیت' -Title 'توکن نامعتبر/جعلی پذیرفته شد' -File 'src/lib/auth.ts' -Problem 'درخواست به /api/auth/me با Authorization: Bearer invalid.token.value پاسخ ۲۰۰ گرفت.' -Cause 'خطا در اعتبارسنجی امضا/انقضای JWT.' -Impact 'هر کسی می‌تواند بدون ورود به حساب‌ها دسترسی بگیرد.' -Fix 'اعتبارسنجی jose.jwtVerify با الگوریتم و کلید درست و بررسی انقضا/نقش را اصلاح کنید.'
  }

  # ---------- ۳-۵ CORS و preflight ----------
  Write-Report ''
  Write-Report '۳-۵) CORS و preflight:'
  $rOpt = Invoke-HttpProbe -Url ($script:Base + '/api/auth/login') -Method 'OPTIONS' -Headers @{ 'Origin' = 'https://example.test'; 'Access-Control-Request-Method' = 'POST'; 'Access-Control-Request-Headers' = 'content-type, authorization' } -Timeout $TimeoutMs
  $optAcao = Get-HeaderValue $rOpt 'access-control-allow-origin'
  $optAcac = Get-HeaderValue $rOpt 'access-control-allow-credentials'
  $optAcam = Get-HeaderValue $rOpt 'access-control-allow-methods'
  $optAcah = Get-HeaderValue $rOpt 'access-control-allow-headers'
  Write-Report ('    OPTIONS /api/auth/login → ' + $(if ($rOpt.GotResponse) { [string]$rOpt.Status } else { 'بدون پاسخ' }) + ' | allow-origin=' + $(if ($optAcao) { $optAcao } else { '(ندارد)' }) + ' | allow-credentials=' + $(if ($optAcac) { $optAcac } else { '(ندارد)' }) + ' | allow-methods=' + (Get-ShortText $optAcam 70) + ' | allow-headers=' + (Get-ShortText $optAcah 90))
  if ($optAcao -eq '*' -and $optAcac -match 'true') {
    Add-Issue -Id 'SEC-CORS-LIVE-CREDS' -Severity 'HIGH' -Area 'امنیت' -Title 'پاسخ preflight هم‌زمان allow-origin=* و allow-credentials=true دارد' -File 'src/middleware.ts' -Problem 'در پاسخ OPTIONS، Access-Control-Allow-Origin=* همراه Access-Control-Allow-Credentials: true است.' -Cause 'پیکربندی CORS در middleware.' -Impact 'مرورگرها این ترکیب را رد می‌کنند یا در صورت پیاده‌سازی نادرست، هر سایتی می‌تواند با کوکی کاربر درخواست بزند.' -Fix 'مبدأ دقیق را بازتاب دهید (فقط دامنهٔ خودی) یا credentials را حذف کنید.'
  } elseif ($rOpt.GotResponse -and $rOpt.Status -ge 200 -and $rOpt.Status -lt 300) {
    Add-Check 'SEC-CORS-PREFLIGHT-OK' 'امنیت' ('preflight با وضعیت ' + [string]$rOpt.Status + ' پاسخ داد (allow-origin=' + $(if ($optAcao) { $optAcao } else { '-' }) + ')') ''
  } elseif (-not $rOpt.GotResponse) {
    Write-Report '    ⚠ preflight پاسخی دریافت نکرد.'
  }

  # ---------- ۳-۶ رفتار خطا و اعتبارسنجی API ----------
  Write-Report ''
  Write-Report '۳-۶) رفتار API در برابر ورودی‌های نامعتبر (بدون اعتبارنامهٔ واقعی):'
  $rEmpty = Invoke-HttpProbe -Url ($script:Base + '/api/auth/login') -Method 'POST' -Body '{}' -ContentType 'application/json' -Timeout $TimeoutMs
  $rBadJson = Invoke-HttpProbe -Url ($script:Base + '/api/auth/login') -Method 'POST' -Body '{"email":' -ContentType 'application/json' -Timeout $TimeoutMs
  $rWrong = Invoke-HttpProbe -Url ($script:Base + '/api/auth/login') -Method 'POST' -Body '{"email":"nobody@example.invalid","password":"wrong-password-0"}' -ContentType 'application/json' -Timeout $TimeoutMs
  $rGetLogin = Invoke-HttpProbe -Url ($script:Base + '/api/auth/login') -Method 'GET' -Timeout $TimeoutMs
  $rUnknownApi = Invoke-HttpProbe -Url ($script:Base + '/api/__lingua_no_such_api__') -Method 'GET' -Timeout $TimeoutMs
  $rUnknownApiPost = Invoke-HttpProbe -Url ($script:Base + '/api/__lingua_no_such_api__') -Method 'POST' -Body '{}' -ContentType 'application/json' -Timeout $TimeoutMs
  $emptyCode = 0; if ($rEmpty.GotResponse) { $emptyCode = [int]$rEmpty.Status }
  $badJsonCode = 0; if ($rBadJson.GotResponse) { $badJsonCode = [int]$rBadJson.Status }
  $wrongCode = 0; if ($rWrong.GotResponse) { $wrongCode = [int]$rWrong.Status }
  $wrongCookies = @(Get-CookieNames $rWrong.SetCookies)
  $wrongHasToken = $false
  foreach ($cn in $wrongCookies) { if ($cn -match 'session|token|lingua') { $wrongHasToken = $true } }
  $emptyHasToken = $false
  foreach ($cn in @(Get-CookieNames $rEmpty.SetCookies)) { if ($cn -match 'session|token|lingua') { $emptyHasToken = $true } }
  Write-Report ('      POST /api/auth/login با {} → ' + $(if ($rEmpty.GotResponse) { [string]$emptyCode } else { 'بدون پاسخ' }) + $(if ($emptyHasToken) { ' ⚠ کوکی نشست ست شد!' } else { ' (بدون کوکی نشست)' }))
  Write-Report ('      POST /api/auth/login با JSON ناقص → ' + $(if ($rBadJson.GotResponse) { [string]$badJsonCode } else { 'بدون پاسخ' }) + ' (انتظار: ۴۰۰)')
  Write-Report ('      POST /api/auth/login با ایمیل/رمز نادرست → ' + $(if ($rWrong.GotResponse) { [string]$wrongCode } else { 'بدون پاسخ' }) + ' (انتظار: ۴۰۱)' + $(if ($wrongHasToken) { ' ⚠ کوکی نشست ست شد!' } else { ' (بدون کوکی نشست)' }))
  Write-Report ('      GET /api/auth/login → ' + $(if ($rGetLogin.GotResponse) { [string]$rGetLogin.Status } else { 'بدون پاسخ' }) + ' (انتظار: ۴۰۵)')
  Write-Report ('      GET /api/__unknown__ → ' + $(if ($rUnknownApi.GotResponse) { [string]$rUnknownApi.Status + ' | ' + (Get-HeaderValue $rUnknownApi 'content-type') } else { 'بدون پاسخ' }) + ' | POST → ' + $(if ($rUnknownApiPost.GotResponse) { [string]$rUnknownApiPost.Status + ' | ' + (Get-HeaderValue $rUnknownApiPost 'content-type') } else { 'بدون پاسخ' }))
  if ($wrongHasToken -or $emptyHasToken) {
    Add-Issue -Id 'SEC-LOGIN-SETS-COOKIE-ON-FAIL' -Severity 'CRITICAL' -Area 'امنیت' -Title 'ورود ناموفق هم کوکی نشست تنظیم می‌کند' -File 'src/app/api/auth/login/route.ts' -Problem 'پاسخ ورود با اعتبارنامهٔ نادرست یا بدنهٔ خالی شامل Set-Cookie نشست بود.' -Cause 'ست‌شدن کوکی پیش از اعتبارسنجی.' -Impact 'نشست نامعتبر/قابل سوءاستفاده ساخته می‌شود.' -Fix 'کوکی نشست را فقط پس از اعتبارسنجی کامل موفق ست کنید.'
  } elseif ($wrongCode -eq 401 -and $badJsonCode -eq 400 -and $emptyCode -eq 400) {
    Add-Check 'LIVE-LOGIN-ERRORS-OK' 'API' 'رفتار خطای ورود درست است (400 برای بدنهٔ نامعتبر، 401 برای اعتبارنامهٔ نادرست بدون کوکی)' ''
  }
  if ($rBadJson.GotResponse -and $badJsonCode -ge 500) {
    Add-Issue -Id 'API-BADJSON-500' -Severity 'HIGH' -Area 'API' -Title 'JSON نامعتبر در درخواست باعث خطای ۵۰۰ می‌شود' -File 'src/lib/api.ts' -Problem ('ارسال بدنهٔ JSON ناقص به /api/auth/login وضعیت ' + [string]$badJsonCode + ' برگرداند.') -Cause 'عدم try/catch هنگام req.json().' -Impact 'ورودی نامعتبر کاربر می‌تواند خطای سرور (۵۰۰) و لاگ خطا ایجاد کند (و در صورت افشای stack، افشای اطلاعات).' -Fix 'خواندن بدنه را در try/catch بگذارید و برای JSON نامعتبر ۴۰۰ برگردانید.'
  }
  if ($rUnknownApi.GotResponse -and ($rUnknownApi.Status -eq 200 -or $rUnknownApi.Status -eq 500)) {
    Add-Issue -Id 'API-UNKNOWN-STATUS' -Severity 'MEDIUM' -Area 'API' -Title 'API ناموجود پاسخ غیرمنتظره می‌دهد' -File 'src/middleware.ts' -Problem ('GET /api/__unknown__ وضعیت ' + [string]$rUnknownApi.Status + ' داد.') -Cause 'نبود handler 404 برای /api/*.' -Impact 'کلاینت‌ها ممکن است HTML به‌جای JSON دریافت کنند و پیام خطای غیرشفاف ببینند.' -Fix 'یک route/پاسخ JSON 404 برای /api/* تعریف کنید.'
  }
  if ($rUnknownApi.GotResponse -and $rUnknownApi.Status -eq 404) {
    $uCT = Get-HeaderValue $rUnknownApi 'content-type'
    if ($uCT -notmatch 'json') {
      Write-Report '      نکته: پاسخ ۴۰۴ مسیر API ناموجود به‌صورت HTML است (نه JSON) — برای کلاینت‌هایی که همیشه JSON انتظار دارند ممکن است parse خطا بدهد؛ بهتر است ۴۰۴ API به‌صورت JSON برگردد.'
    }
  }

  # ---------- ۳-۷ فایل‌های حساس در وب ----------
  Write-Report ''
  Write-Report '۳-۷) دسترسی وب به مسیرهای حساس:'
  $sensitivePaths = @('/.env', '/.env.local', '/.git/config', '/.git/HEAD', '/package.json', '/package-lock.json', '/tsconfig.json', '/.data/lingua.db', '/.data/lingua.db-wal', '/src/lib/auth.ts', '/.next/BUILD_ID', '/Dockerfile', '/docker-compose.yml', '/README.md')
  $exposed = New-Object 'System.Collections.Generic.List[string]'
  foreach ($sp in $sensitivePaths) {
    $rsp = Invoke-HttpProbe -Url ($script:Base + $sp) -Method 'GET' -Timeout $TimeoutMs
    $code = 0
    if ($rsp.GotResponse) { $code = [int]$rsp.Status }
    $note = ''
    if ($code -eq 200) {
      if ($sp -eq '/package.json') { $note = ' (فایل عمومی npm — بررسی محتوا: فقط متادیتا)' }
      elseif ($sp -eq '/README.md') { $note = ' (مستندات عمومی — حساس نیست ولی بهتر است حذف شود)' }
      else { $note = ' ⚠ افشای بالقوه!' }
    }
    Write-Report ('      ' + $sp.PadRight(26) + ' → ' + $(if ($rsp.GotResponse) { [string]$code } else { 'بدون پاسخ' }) + $note)
    if ($code -eq 200 -and $sp -ne '/package.json' -and $sp -ne '/README.md') { [void]$exposed.Add($sp) }
  }
  if ($exposed.Count -gt 0) {
    Add-Issue -Id 'SEC-FILE-EXPOSED' -Severity 'CRITICAL' -Area 'امنیت' -Title ('فایل حساس از طریق وب قابل دریافت است: ' + ($exposed -join ', ')) -File 'public' -Problem ('درخواست GET به این مسیرها پاسخ ۲۰۰ داد: ' + ($exposed -join ', ')) -Cause 'فایل در public/ یا مسیر سایت قرار گرفته و مستقیم سرو می‌شود.' -Impact 'افشای کلیدها/دیتابیس/سورس — نفوذ کامل.' -Fix 'فایل را از مسیر عمومی حذف کنید، .env/.data را از ریشهٔ سرویس جدا کنید و دسترسی‌ها را محدود کنید.'
  } else {
    Add-Check 'SEC-FILE-NOT-EXPOSED' 'امنیت' ('هیچ‌کدام از ' + $sensitivePaths.Count + ' مسیر حساس از وب قابل دسترسی نبود (۴۰۴)') ''
  }

  # ---------- ۳-۸ E2B / آدرس عمومی ----------
  Write-Report ''
  Write-Report '۳-۸) آدرس عمومی و E2B:'
  $appOrigin = ''
  if ($null -ne $script:AppUrl) { $ad2 = Get-JsonField $script:AppUrl 'data'; $appOrigin = [string](Get-JsonField $ad2 'origin') }
  $appSrc = ''
  if ($null -ne $script:AppUrl) { $ad3 = Get-JsonField $script:AppUrl 'data'; $appSrc = [string](Get-JsonField $ad3 'source') }
  $isE2bOrigin = ($appOrigin -match '\.e2b\.app')
  Write-Report ('    origin گزارش‌شده توسط /api/app-url: ' + $(if ($appOrigin) { $appOrigin } else { 'نامشخص' }) + ' | منبع: ' + $(if ($appSrc) { $appSrc } else { '?' }))
  if ($isE2bOrigin) {
    Add-Issue -Id 'INFRA-E2B-ORIGIN' -Severity 'HIGH' -Area 'زیرساخت' -Title 'آدرس عمومی برنامه یک دامنهٔ موقت E2B است (sandbox.e2b.app)' -File 'src/lib/app-origin.ts' -Problem ('/api/app-url آدرس ' + $appOrigin + ' را به‌عنوان مبدأ عمومی برمی‌گرداند (source=' + $appSrc + '). این آدرس به سندباکس موقت E2B وابسته است و لینک خصوصی آن بدون توکن دسترسی E2B (e2b-traffic-access-token) برای عموم ۴۰۳ می‌دهد.') -Cause 'APP_PUBLIC_URL تنظیم نشده؛ کد از E2B_SANDBOX_ID/محیط سندباکس آدرس می‌سازد.' -Impact 'لینک‌های خروجی/اشتراک‌گذاری (مثل لینک مستقل) و نشست کوکی روی دامنهٔ موقت کار می‌کند اما با پایان سندباکس از بین می‌رود و برای انتشار عمومی قابل استفاده نیست؛ نشست بین دامنه‌ها منتقل نمی‌شود.' -Fix 'برای انتشار عمومی دامنهٔ اختصاصی HTTPS داشته باشید و APP_PUBLIC_URL را روی آن تنظیم کنید (docs/standalone-deployment.md).'
  }
  if ($appSrc -eq 'request') {
    Add-Issue -Id 'INFRA-ORIGIN-FROM-REQUEST' -Severity 'MEDIUM' -Area 'زیرساخت' -Title 'آدرس عمومی از هدر درخواست (Host) استخراج می‌شود' -File 'src/lib/app-origin.ts' -Problem '/api/app-url منبع origin را request گزارش کرده؛ یعنی در نبود APP_PUBLIC_URL/متغیرهای E2B، آدرس از Host درخواست ساخته می‌شود.' -Cause 'پروکسی معکوس یا تنظیم نبودن APP_PUBLIC_URL.' -Impact 'در صورت جعل هدر Host، آدرس‌های خروجی (لینک‌ها/ریدایرکت) می‌توانند به دامنهٔ مهاجم اشاره کنند (Host header injection).' -Fix 'APP_PUBLIC_URL را صریح تنظیم کنید و در نبود آن هدر Host را اعتماد نکنید.'
  }
  $envPublic = [string][Environment]::GetEnvironmentVariable('APP_PUBLIC_URL')
  if (-not $envPublic -and -not $script:EnvDev.ContainsKey('APP_PUBLIC_URL')) {
    Write-Report '    APP_PUBLIC_URL: در محیط و فایل‌های env تنظیم نشده است.'
  } else {
    Write-Report ('    APP_PUBLIC_URL: تنظیم‌شده (' + (Show-EnvValue 'APP_PUBLIC_URL' $envPublic) + ')')
  }

  # ---------- ۳-۹ ذخیره‌سازی داده و نشست ----------
  Write-Report ''
  Write-Report '۳-۹) ذخیره‌سازی داده و پایداری نشست (شواهد):'
  if ($null -ne $script:DbProbe) {
    $dbCounts2 = Get-JsonField $script:DbProbe 'counts'
    Write-Report ('    دیتابیس SQLite: users=' + [string](Get-JsonField $dbCounts2 'users') + ' | lessons=' + [string](Get-JsonField $dbCounts2 'lessons') + ' | lesson_sections=' + [string](Get-JsonField $dbCounts2 'lesson_sections') + ' | vocabulary=' + [string](Get-JsonField $dbCounts2 'vocabulary') + ' | questions=' + [string](Get-JsonField $dbCounts2 'questions') + ' | conversation_sessions=' + [string](Get-JsonField $dbCounts2 'conversation_sessions') + ' | conversation_messages=' + [string](Get-JsonField $dbCounts2 'conversation_messages') + ' | ai_usage_log=' + [string](Get-JsonField $dbCounts2 'ai_usage_log') + ' | error_patterns=' + [string](Get-JsonField $dbCounts2 'error_patterns') + ' | activity_log=' + [string](Get-JsonField $dbCounts2 'activity_log') + ' | notifications=' + [string](Get-JsonField $dbCounts2 'notifications') + ' | lesson_progress=' + [string](Get-JsonField $dbCounts2 'lesson_progress') + ' | practice_sessions=' + [string](Get-JsonField $dbCounts2 'practice_sessions') + ' | tutor_sessions=' + [string](Get-JsonField $dbCounts2 'tutor_sessions'))
    $hasUserData = ((Convert-ToInt (Get-JsonField $dbCounts2 'users') 0) -gt 0 -and (Convert-ToInt (Get-JsonField $dbCounts2 'activity_log') 0) -gt 0 -and (Convert-ToInt (Get-JsonField $dbCounts2 'lesson_progress') 0) -gt 0)
    Write-Report ('    شواهد ذخیره‌سازی دادهٔ کاربر: ' + $(if ($hasUserData) { 'بله — ردیف‌های واقعی زبان‌آموزان (پیشرفت درس، فعالیت، واژگان) در دیتابیس وجود دارد' } else { 'داده‌های کاربر کافی برای تأیید دیده نشد' }))
  } else {
    Write-Report '    پروب دیتابیس در دسترس نبود؛ شواهد ذخیره‌سازی از دیتابیس خوانده نشد.'
  }
  $rMe2 = Invoke-HttpProbe -Url ($script:Base + '/api/auth/me') -Method 'GET' -Timeout $TimeoutMs
  $meSetCookie = @(Get-CookieNames $rMe2.SetCookies)
  Write-Report ('    رفتار نشست: /api/auth/me بدون کوکی → ' + $(if ($rMe2.GotResponse) { [string]$rMe2.Status } else { 'بدون پاسخ' }) + $(if ($meSetCookie.Count -gt 0) { ' | کوکی‌های ست‌شده: ' + ($meSetCookie -join ', ') } else { ' | بدون Set-Cookie' }) + ' (نشست از کوکی httpOnly یا هدر Authorization خوانده می‌شود؛ خروج کوکی را پاک می‌کند و JWT تا انقضا معتبر است)')
  $sig = Get-JsonField $script:Static 'signals'
  if ($null -ne $sig) {
    Write-Report ('    WebSocket: استفاده در کد=' + [string](Convert-ToInt (Get-JsonField $sig 'wsUsageCount') 0) + ' | در وابستگی‌ها=' + [string](Convert-ToBool (Get-JsonField $sig 'wsInDeps')) + ' | logout پاک‌کنندهٔ کوکی=' + [string](Convert-ToBool (Get-JsonField $sig 'logoutClearsCookie')) + ' | تابع clearSessionCookie=' + [string](Convert-ToBool (Get-JsonField $sig 'hasClearSessionCookieFn')))
    if ((Convert-ToInt (Get-JsonField $sig 'wsUsageCount') 0) -eq 0) {
      Write-Report '    → برنامه از WebSocket استفاده نمی‌کند؛ همهٔ ارتباطات کلاینت↔سرور HTTP REST است (برای مکالمه/تدریس زنده realtime ندارد و به درخواست/پاسخ عادی وابسته است).'
    }
  }
  $absFetch = @()
  if ($null -ne $sig) { $absFetch = Get-JsonArray $sig 'absoluteFetchInClient' }
  if ($absFetch.Count -gt 0) {
    Add-Issue -Id 'FE-ABSOLUTE-FETCH' -Severity 'MEDIUM' -Area 'فرانت‌اند' -Title 'فراخوانی fetch با URL مطلق در کد کلاینت' -File ([string](Get-JsonField $absFetch[0] 'file')) -Line (Convert-ToInt (Get-JsonField $absFetch[0] 'line') 0) -Problem ('در ' + $absFetch.Count + ' نقطه، fetch با آدرس https?://... ثابت صدا زده می‌شود.') -Cause 'آدرس hardcode شده.' -Impact 'در دامنه/محیط دیگر درخواست‌ها به مقصد اشتباه می‌روند (CORS/اتصال قطع).' -Fix 'از URL نسبی استفاده کنید تا از همان مبدأ برنامه سرو شود.'
  } else {
    Write-Report '    فراخوانی‌های fetch کلاینت: همه نسبی هستند (بدون آدرس ثابت http(s)://) — اتصال Frontend↔Backend از همان مبدأ برقرار است.'
  }
  # ---------- ۳-۱۰ مدیریت خطای UI ----------
  $fe = Get-JsonField $script:Static 'frontend'
  if ($null -ne $fe) {
    Write-Report ('    مدیریت خطا در UI: error.tsx=' + $(if (Convert-ToBool (Get-JsonField $fe 'hasErrorPage')) { 'دارد' } else { 'ندارد' }) + ' | not-found.tsx=' + $(if (Convert-ToBool (Get-JsonField $fe 'hasNotFoundPage')) { 'دارد' } else { 'ندارد' }) + ' | global-error.tsx=' + $(if (Convert-ToBool (Get-JsonField $fe 'hasGlobalError')) { 'دارد' } else { 'ندارد' }) + ' | loading.tsx=' + $(if (Convert-ToBool (Get-JsonField $fe 'hasLoading')) { 'دارد' } else { 'ندارد' }) + ' | پاسخ ۴۰۴ فارسی برای صفحهٔ ناموجود: ' + $(if ($rUnknownPage.GotResponse -and $rUnknownPage.Status -eq 404) { 'تأیید شد (وضعیت ۴۰۴)' } else { 'تأیید نشد' }))
  }
}
