
function Run-GitAnalysis {
  Write-Report ''
  Write-Report '۱-۷) تاریخچهٔ Git و تغییرات اخیر:'
  $gitDir = Join-PathParts $script:Root '.git'
  if (-not (Test-Path -LiteralPath $gitDir -PathType Container)) {
    Write-Report '    پوشهٔ .git وجود ندارد — پروژه در مخزن Git نیست.'
    Add-Issue -Id 'GIT-NO-REPO' -Severity 'LOW' -Area 'پروژه' -Title 'پوشهٔ .git وجود ندارد' -File '.git' -Problem 'پروژه تحت کنترل نسخه Git نیست.' -Cause 'پروژه بدون git clone کپی شده یا .git حذف شده.' -Impact 'تاریخچهٔ تغییرات و امکان بازگشت به نسخهٔ قبل وجود ندارد.' -Fix 'اگر باید مخزن باشد: git init / clone صحیح؛ در غیر این صورت از نسخه‌های پشتیبان منظم استفاده کنید.'
    return
  }
  $gAvail = Get-GitRunner
  if (-not $gAvail) {
    Write-Report '    .git موجود است ولی دستور git در PATH نیست؛ بررسی تاریخچه انجام نشد.'
    Add-Issue -Id 'DIAG-GIT-NOTFOUND' -Severity 'LOW' -Area 'ابزار' -Title 'دستور git در PATH پیدا نشد' -File '.git' -Problem 'پوشهٔ .git موجود است اما ابزار git در دسترس نیست.' -Cause 'Git نصب نیست یا در PATH نیست.' -Impact 'بررسی تاریخچه و وضعیت مخزن انجام نشد.' -Fix 'Git for Windows را نصب کنید یا PATH را اصلاح کنید.'
    return
  }
  $gBranch = Invoke-Git @('rev-parse', '--abbrev-ref', 'HEAD')
  $gHead = Invoke-Git @('log', '-1', '--format=%h|%ad|%s', '--date=short')
  $gCount = Invoke-Git @('rev-list', '--count', 'HEAD')
  $gStatus = Invoke-Git @('status', '--porcelain')
  $gRemote = Invoke-Git @('remote', '-v')
  $gLog = Invoke-Git @('log', '-8', '--format=%h|%ad|%an|%s', '--date=short')
  $gTags = Invoke-Git @('tag', '--sort=-creatordate')
  $gBranches = Invoke-Git @('branch', '-a', '--format=%(refname:short)')
  $branchTxt = ([string]$gBranch.StdOut).Trim()
  Write-Report ('    شاخهٔ فعلی: ' + $(if ($branchTxt) { $branchTxt } else { '(نامشخص — احتمالاً HEAD جدا)' }))
  Write-Report ('    آخرین کامیت: ' + ([string]$gHead.StdOut).Trim())
  Write-Report ('    تعداد کل کامیت‌ها: ' + ([string]$gCount.StdOut).Trim())
  $remotes = @((([string]$gRemote.StdOut) -split "`r?`n") | Where-Object { $_.Trim() -ne '' })
  Write-Report ('    مخازن ریموت: ' + $(if ($remotes.Count -gt 0) { ($remotes -join ' | ') } else { 'هیچ' }))
  $branches = @((([string]$gBranches.StdOut) -split "`r?`n") | Where-Object { $_.Trim() -ne '' })
  if ($branches.Count -gt 0) { Write-Report ('    شاخه‌ها: ' + ($branches -join ', ')) }
  $tags = @((([string]$gTags.StdOut) -split "`r?`n") | Where-Object { $_.Trim() -ne '' })
  Write-Report ('    تگ‌ها/نسخه‌ها: ' + $(if ($tags.Count -gt 0) { (($tags | Select-Object -First 8) -join ', ') } else { 'هیچ برچسب نسخه‌ای ثبت نشده (مثلاً v1.0.0)' }))
  if ($tags.Count -eq 0) {
    Add-Issue -Id 'REL-NO-TAGS' -Severity 'LOW' -Area 'انتشار' -Title 'هیچ تگ نسخه‌ای در Git ثبت نشده است' -File '.git' -Problem 'مخزن هیچ tag ندارد.' -Cause 'فرایند نسخه‌گذاری/انتشار تعریف نشده.' -Impact 'شناسایی نسخهٔ منتشرشده و بازگشت به نسخهٔ پایدار دشوار است.' -Fix 'پس از تست کامل یک نسخه، تگ معنادار بسازید (مثلاً v1.0.0) و در صورت انتشار، Release ایجاد کنید.'
  }
  $statusLines = @((([string]$gStatus.StdOut) -split "`r?`n") | Where-Object { $_.Trim() -ne '' })
  if ($statusLines.Count -eq 0) { Write-Report '    وضعیت working tree: تمیز (بدون تغییر ثبت‌نشده).' }
  else {
    Write-Report ('    وضعیت working tree: ' + $statusLines.Count + ' تغییر ثبت‌نشده:')
    foreach ($sl in ($statusLines | Select-Object -First 15)) { Write-Report ('      ' + (Protect-Secrets ([string]$sl))) }
    Add-Issue -Id 'GIT-DIRTY' -Severity 'LOW' -Area 'پروژه' -Title 'تغییرات ثبت‌نشده در working tree وجود دارد' -File '.git' -Problem ($statusLines.Count.ToString() + ' فایل تغییرکرده/جدید ثبت‌نشده در مخزن وجود دارد: ' + (($statusLines | Select-Object -First 5) -join ' ; ')) -Cause 'آخرین تغییرات کامیت نشده‌اند.' -Impact 'نسخهٔ روی دیسک با آخرین کامیت یکی نیست؛ ممکن است تغییرات مهم در مخزن ذخیره نشده باشند.' -Fix 'تغییرات را بازبینی و در صورت نیاز با git add/commit ثبت کنید.'
  }
  $logLines = @((([string]$gLog.StdOut) -split "`r?`n") | Where-Object { $_.Trim() -ne '' })
  if ($logLines.Count -gt 0) {
    Write-Report '    آخرین کامیت‌ها:'
    foreach ($ll in $logLines) { Write-Report ('      ' + (Protect-Secrets ([string]$ll))) }
  }
  $gEnvHist = Invoke-Git @('log', '--all', '--format=%h', '--name-only', '--', '.env', '.env.local', '.env.production')
  $envHistLines = @((([string]$gEnvHist.StdOut) -split "`r?`n") | Where-Object { $_.Trim() -ne '' })
  if ($envHistLines.Count -gt 0) {
    Write-Report '    هشدار: فایل env واقعی در تاریخچهٔ Git دیده شده — بررسی کنید مقادیر محرمانه در Git ثبت نشده باشند.'
    Add-Issue -Id 'SEC-ENV-IN-GIT' -Severity 'HIGH' -Area 'امنیت' -Title 'فایل env واقعی در تاریخچهٔ Git ثبت شده است' -File '.git' -Problem 'تاریخچهٔ Git فایل‌های .env/.env.local/.env.production را نشان می‌دهد.' -Cause 'فایل env بدون gitignore کامل کامیت شده.' -Impact 'کلیدها و رمزهای محرمانه برای هر کسی که به مخزن دسترسی دارد قابل خواندن است (حتی پس از حذف فایل، در تاریخچه می‌ماند).' -Fix 'فوراً همهٔ کلیدها/رمزهای آن فایل را بچرخانید (rotate)، فایل را از تاریخچه پاک کنید (git filter-repo) و .env* را در .gitignore نگه دارید.'
  }
  $gDirtyDb = @($statusLines | Where-Object { $_ -match '\.db|\.data/' })
  if ($gDirtyDb.Count -gt 0) { Write-Report '    توجه: فایل‌های دیتابیس/داده در تغییرات ثبت‌نشده دیده شد — داده‌های محلی نباید در Git ثبت شوند.' }
}

function Run-Section2 {
  Write-Banner 'بخش ۲: شناسایی خطاهای برنامه (تحلیل ایستا، ابزارها، امنیت کد)'
  $s = $script:Static
  if ($null -eq $s) {
    Write-Report ''
    Write-Report '۲) تحلیل ایستای کد در دسترس نیست (پروب Node اجرا نشد یا خطا داد) — فقط بررسی‌های ساده انجام می‌شود.'
    Add-Issue -Id 'DIAG-STATIC-PROBE' -Severity 'MEDIUM' -Area 'ابزار' -Title 'تحلیل ایستای کد اجرا نشد' -File 'LINGUA-AI-FULL-DIAGNOSTIC.ps1' -Problem 'پروب Node برای اسکن کدها خروجی معتبر نداد.' -Cause 'Node.js در دسترس نبود یا خطای زمان اجرا در پروب رخ داد.' -Impact 'بخش‌های ۲ و ۴ (ایمپورت‌ها، مسیرها، اسکن اسرار، قابلیت‌های موتور) ناقص می‌مانند.' -Fix 'مطمئن شوید Node.js نصب و در PATH است و در ریشهٔ پروژه npm ci اجرا شده، سپس اسکریپت را دوباره اجرا کنید.'
    return
  }
  $sum = Get-JsonField $s 'summary'
  $pkgInfo = Get-JsonField $s 'package'
  $configs = Get-JsonField $s 'configs'
  $imports = Get-JsonField $s 'imports'
  $apiRoutes = Get-JsonArray $s 'apiRoutes'
  $apiRefs = Get-JsonField $s 'apiRefs'
  $pages = Get-JsonField $s 'pages'
  $dead = Get-JsonField $s 'deadExports'
  $markers = Get-JsonField $s 'markers'
  $secrets = Get-JsonField $s 'secrets'
  $sqlInterp = Get-JsonField $s 'sqlInterp'
  $perf = Get-JsonField $s 'perf'
  $frontend = Get-JsonField $s 'frontend'
  $docs = Get-JsonField $s 'docs'
  $dbSchema = Get-JsonField $s 'dbSchema'
  $security = Get-JsonField $s 'security'
  $signals = Get-JsonField $s 'signals'

  $srcCount = Convert-ToInt (Get-JsonField $sum 'srcFileCount') 0
  $testCount = Convert-ToInt (Get-JsonField $sum 'testFileCount') 0
  $apiRouteCount = Convert-ToInt (Get-JsonField $sum 'apiRouteFiles') 0
  $pageCount = Convert-ToInt (Get-JsonField $sum 'pageFiles') 0
  $compCount = Convert-ToInt (Get-JsonField $sum 'componentFiles') 0
  $locSource = Convert-ToInt (Get-JsonField $sum 'locSource') 0
  $locTests = Convert-ToInt (Get-JsonField $sum 'locTests') 0
  $publicImages = Convert-ToInt (Get-JsonField $sum 'publicImages') 0
  $publicAudio = Convert-ToInt (Get-JsonField $sum 'publicAudio') 0
  Write-Report ''
  Write-Report ('۲-۰) خلاصهٔ اسکن: ' + $srcCount + ' فایل src (' + $locSource.ToString('N0') + ' خط)، ' + $testCount + ' فایل تست (' + $locTests.ToString('N0') + ' خط)، ' + $pageCount + ' صفحه (page.tsx)، ' + $apiRouteCount + ' مسیر API (route.ts)، ' + $compCount + ' کامپوننت | فایل تصویری در public: ' + $publicImages + ' | فایل صوتی در public: ' + $publicAudio)

  # ---------- ۲-۱ سینتکس و تایپ (tsc) ----------
  Write-Report ''
  Write-Report '۲-۱) بررسی سینتکس و تایپ‌ها (TypeScript):'
  $tscBin = Join-PathParts $script:Root 'node_modules/typescript/bin/tsc'
  $nodeExe = Get-NodeRunner
  if ($nodeExe -and (Test-Path -LiteralPath $tscBin -PathType Leaf)) {
    $tr = Invoke-Proc -FileName $nodeExe -Arguments @($tscBin, '--noEmit', '--incremental', 'false', '--pretty', 'false') -WorkingDirectory $script:Root -TimeoutMs 300000
    $tsOut = ([string]$tr.StdOut + "`n" + [string]$tr.StdErr)
    $tsErrLines = @(($tsOut -split "`r?`n") | Where-Object { $_ -match '^\S.*\(\d+,\d+\): error TS\d+' })
    if ($tr.TimedOut) {
      Write-Report '    tsc: TIMEOUT (بیش از ۵ دقیقه) — پروژه بزرگ است یا مشکلی در اجرا هست.'
      Add-Issue -Id 'TYPE-TSC-TIMEOUT' -Severity 'MEDIUM' -Area 'تایپ' -Title 'اجرای tsc به پایان نرسید (Timeout)' -File 'tsconfig.json' -Problem 'بررسی TypeScript در ۳۰۰ ثانیه تمام نشد.' -Cause 'پروژهٔ بزرگ، سیستم کند، یا ابزار مسدود.' -Impact 'وجود/نبود خطاهای تایپ مشخص نشد.' -Fix 'دستی اجرا کنید: npx tsc --noEmit --incremental false'
    } elseif ($tr.ExitCode -eq 0 -and $tsErrLines.Count -eq 0) {
      Write-Report '    tsc --noEmit: بدون خطا (کد خروج ۰، خروجی خطا خالی).'
      Add-Check 'TYPE-TSC-OK' 'تایپ' 'بررسی TypeScript بدون خطا' 'tsc --noEmit --incremental false => exit 0'
    } else {
      $tsErrCount = $tsErrLines.Count
      if ($tsErrCount -eq 0) { $tsErrCount = 1 }
      Write-Report ('    tsc --noEmit: ' + $tsErrLines.Count + ' خطا (کد خروج ' + [string]$tr.ExitCode + ')')
      foreach ($tl in ($tsErrLines | Select-Object -First 20)) { Write-Report ('      ' + (Protect-Secrets $tl)) }
      if ($tsErrLines.Count -eq 0) { Write-Report ('      ' + (Get-ShortText (Protect-Secrets $tsOut) 300)) }
      $firstErr = ''
      $firstFile = 'tsconfig.json'
      $firstLine = 0
      if ($tsErrLines.Count -gt 0) {
        $firstErr = [string]$tsErrLines[0]
        $mm = [regex]::Match($firstErr, '^(.+?)\((\d+),\d+\): error (TS\d+): (.*)$')
        if ($mm.Success) { $firstFile = (Get-RelPath $mm.Groups[1].Value); $firstLine = [int]$mm.Groups[2].Value }
      }
      if ($tsErrCount -ne $tsErrLines.Count) { $firstErr = Get-ShortText (Protect-Secrets $tsOut) 240 }
      Add-Issue -Id 'TYPE-TSC-ERRORS' -Severity 'HIGH' -Area 'تایپ' -Title ('وجود ' + $tsErrCount + ' خطای TypeScript در کد') -File $firstFile -Line $firstLine -Problem ('tsc --noEmit با خطا شکست خورد. نمونه: ' + (Get-ShortText $firstErr 220)) -Cause 'تغییر کد بدون هم‌خوان کردن نوع‌ها، یا ارتقای نسخهٔ کتابخانه‌ها.' -Impact 'بیلد production (که type-check دارد) ممکن است شکست بخورد؛ ممکن است در زمان اجرا خطا رخ دهد.' -Fix 'خطاهای گزارش‌شده را به‌ترتیب رفع کنید و دوباره npx tsc --noEmit --incremental false را اجرا کنید.'
    }
  } else {
    Write-Report '    tsc: اجرا نشد (Node.js یا node_modules/typescript موجود نیست).'
    if ($nodeExe -and -not (Test-Path -LiteralPath $tscBin -PathType Leaf)) {
      Add-Issue -Id 'DEP-TSC-MISSING' -Severity 'MEDIUM' -Area 'وابستگی' -Title 'بستهٔ typescript نصب نشده (tsc در دسترس نیست)' -File 'package.json' -Problem 'فایل node_modules/typescript/bin/tsc پیدا نشد.' -Cause 'npm install/ci کامل اجرا نشده.' -Impact 'امکان بررسی خطاهای تایپ پیش از بیلد وجود ندارد.' -Fix 'در ریشهٔ پروژه npm ci را اجرا کنید (typescript در devDependencies است).'
    }
  }
  if ($null -ne $configs) {
    $tv = Convert-ToBool (Get-JsonField $configs 'tsconfigValid')
    $tsStrict = Convert-ToBool (Get-JsonField $configs 'tsconfigStrict')
    $tsNoEmit = Convert-ToBool (Get-JsonField $configs 'tsconfigNoEmit')
    $aliasOk = Convert-ToBool (Get-JsonField $configs 'aliasAtMapped')
    $aliasTargets = Get-JsonArray $configs 'aliasAtTargets'
    $mr = [string](Get-JsonField $configs 'moduleResolution')
    Write-Report ('    tsconfig: معتبر=' + $(if ($tv) { 'بله' } else { 'خیر!' }) + ' | strict=' + $(if ($tsStrict) { 'فعال' } else { 'غیرفعال!' }) + ' | noEmit=' + $(if ($tsNoEmit) { 'بله' } else { 'خیر' }) + ' | مسیر @/*=' + $(if ($aliasOk) { ($aliasTargets -join ',') } else { 'تعریف نشده!' }) + ' | moduleResolution=' + $mr)
    if (-not $tv) {
      Add-Issue -Id 'CFG-TSCONFIG-INVALID' -Severity 'HIGH' -Area 'تنظیمات' -Title 'tsconfig.json قابل تجزیه نیست' -File 'tsconfig.json' -Problem 'tsconfig.json پیدا نشد یا ساختار JSON آن (پس از حذف کامنت‌ها) نامعتبر است.' -Cause 'خطای ویرایشی در tsconfig.' -Impact 'tsc و Next.js نمی‌توانند تنظیمات تایپ را بخوانند؛ بیلد ممکن است شکست بخورد.' -Fix 'ساختار tsconfig.json را با یک JSON معتبر اصلاح کنید.'
    } elseif (-not $tsStrict) {
      Add-Issue -Id 'CFG-TS-NOT-STRICT' -Severity 'LOW' -Area 'تنظیمات' -Title 'حالت strict در TypeScript غیرفعال است' -File 'tsconfig.json' -Problem 'compilerOptions.strict برابر true نیست.' -Cause 'تصمیم اولیهٔ پروژه.' -Impact 'خطاهای null/undefined و نوع‌ها دیرتر (در زمان اجرا) آشکار می‌شوند.' -Fix 'strict را true کنید و خطاهای حاصل را رفع کنید.'
    }
    if ($tv -and -not $aliasOk) {
      Add-Issue -Id 'CFG-TS-ALIAS' -Severity 'HIGH' -Area 'تنظیمات' -Title 'نام مستعار @/* در tsconfig تعریف نشده' -File 'tsconfig.json' -Problem 'paths["@/*"] در tsconfig پیدا نشد، در حالی که کد از ایمپورت‌های @/... استفاده می‌کند.' -Cause 'حذف/تغییر تنظیمات paths.' -Impact 'tsc نمی‌تواند ماژول‌های @/... را حل کند (خطاهای گسترده در بیلد).' -Fix 'در tsconfig اضافه کنید: "paths": { "@/*": ["./src/*"] } و مطمئن شوید next.config آن را پشتیبانی می‌کند.'
    }
    $esCfg = Convert-ToBool (Get-JsonField $configs 'eslintConfig')
    $esDep = Convert-ToBool (Get-JsonField $configs 'eslintDep')
    if (-not $esCfg -and -not $esDep) {
      Add-Issue -Id 'CFG-NO-ESLINT' -Severity 'LOW' -Area 'تنظیمات' -Title 'پیکربندی ESLint وجود ندارد' -File 'package.json' -Problem 'نه فایل تنظیمات ESLint در ریشه هست و نه eslint در وابستگی‌ها.' -Cause 'در پروژه تعریف نشده است.' -Impact 'خطاهای رایج کد (متغیر بی‌استفاده، وابستگی نادرست hookها، ...) پیش از اجرا گرفته نمی‌شود؛ دستور lint در package.json عملاً کار نمی‌کند.' -Fix 'eslint و eslint-config-next را نصب و eslint.config.mjs اضافه کنید (یا دستور lint را اصلاح/حذف کنید).'
    }
    $giEnv = Convert-ToBool (Get-JsonField $configs 'gitignoreHasEnv')
    $giData = Convert-ToBool (Get-JsonField $configs 'gitignoreHasData')
    Write-Report ('    .gitignore: پوشش .env=' + $(if ($giEnv) { 'دارد' } else { 'ندارد!' }) + ' | پوشش .data/=' + $(if ($giData) { 'دارد' } else { 'ندارد!' }))
    if (-not $giEnv) {
      Add-Issue -Id 'SEC-GITIGNORE-NO-ENV' -Severity 'HIGH' -Area 'امنیت' -Title '.gitignore فایل‌های env را پوشش نمی‌دهد' -File '.gitignore' -Problem 'الگوی .env در .gitignore پیدا نشد.' -Cause 'حذف/ناقص بودن .gitignore.' -Impact 'فایل‌های حاوی کلیدها و رمزها ممکن است اشتباهاً کامیت شوند.' -Fix 'به .gitignore اضافه کنید: .env*  (با استثنای !.env.example).'
    }
    if (-not $giData) {
      Add-Issue -Id 'DATA-NOT-IGNORED' -Severity 'MEDIUM' -Area 'داده' -Title '.gitignore پوشهٔ دادهٔ محلی (.data/) را پوشش نمی‌دهد' -File '.gitignore' -Problem 'الگوی .data در .gitignore پیدا نشد.' -Cause 'حذف/ناقص بودن .gitignore.' -Impact 'دیتابیس SQLite شامل دادهٔ کاربران ممکن است در Git ثبت شود (افشای داده).' -Fix '.data/ و *.db* را به .gitignore اضافه کنید و مطمئن شوید قبلاً کامیت نشده‌اند.'
    }
  }

  # ---------- ۲-۲ ایمپورت‌ها ----------
  Write-Report ''
  Write-Report '۲-۲) ایمپورت‌ها و وابستگی‌های ارجاع‌شده:'
  if ($null -ne $imports) {
    $unresolved = Get-JsonArray $imports 'unresolved'
    $extMissing = Get-JsonArray $imports 'externalMissing'
    $checked = Convert-ToInt (Get-JsonField $imports 'checked') 0
    Write-Report ('    ایمپورت‌های نسبی/داخلی بررسی‌شده: ' + $checked + ' | حل‌نشده: ' + $unresolved.Count + ' | بستهٔ خارجی اعلام‌نشده: ' + $extMissing.Count)
    if ($unresolved.Count -gt 0) {
      $ul = @()
      foreach ($lu in ($unresolved | Select-Object -First 10)) { $ul += ((Get-RelPath ([string](Get-JsonField $lu 'file'))) + ':' + (Convert-ToInt (Get-JsonField $lu 'line') 0) + ' => ' + [string](Get-JsonField $lu 'spec')) }
      foreach ($u in $ul) { Write-Report ('      - ' + (Protect-Secrets $u)) }
      $luf = $unresolved[0]
      Add-Issue -Id 'IMP-LOCAL-UNRESOLVED' -Severity 'HIGH' -Area 'ایمپورت' -Title ($unresolved.Count.ToString() + ' ایمپورت داخلی به فایل/ماژول ناموجود اشاره می‌کند') -File ([string](Get-JsonField $luf 'file')) -Line (Convert-ToInt (Get-JsonField $luf 'line') 0) -Problem ('ایمپورت‌های حل‌نشده: ' + (($ul | Select-Object -First 5) -join ' ; ')) -Cause 'فایل مقصد حذف/جابه‌جا شده یا مسیر ایمپورت غلط است.' -Impact 'بیلد Next.js با خطای Module not found شکست می‌خورد یا بخشی از برنامه کار نمی‌کند.' -Fix 'فایل‌های مقصد را بازیابی یا مسیرهای ایمپورت را اصلاح کنید.'
    } else { Add-Check 'IMP-LOCAL-OK' 'ایمپورت' 'همهٔ ایمپورت‌های داخلی حل شدند' ($checked.ToString() + ' ایمپورت بررسی شد') }
    if ($extMissing.Count -gt 0) {
      $extNames = @($extMissing | ForEach-Object { if ($_ -is [string]) { [string]$_ } else { [string](Get-JsonField $_ 'name') } })
      Write-Report ('      بسته‌های اعلام‌نشده: ' + ($extNames -join ', '))
      Add-Issue -Id 'DEP-UNDECLARED' -Severity 'HIGH' -Area 'وابستگی' -Title 'کد از بسته‌هایی استفاده می‌کند که در package.json نیستند' -File 'package.json' -Problem ('بسته‌های خارجی استفاده‌شده ولی اعلام‌نشده: ' + ($extNames -join ', ')) -Cause 'نصب تصادفی یا حذف از package.json.' -Impact 'روی نصب تازه (npm ci) بیلد یا اجرا شکست می‌خورد.' -Fix 'بسته‌های نام‌برده را با npm install --save به package.json اضافه کنید.'
    } else { Add-Check 'DEP-IMPORTS-OK' 'وابستگی' 'همهٔ بسته‌های ایمپورت‌شده در package.json اعلام شده‌اند' '' }
  }
  if ($null -ne $pkgInfo) {
    $deps = Get-JsonArray $pkgInfo 'deps'
    $notInstalled = @($deps | Where-Object { -not (Convert-ToBool (Get-JsonField $_ 'installed')) })
    $mismatch = @($deps | Where-Object { Convert-ToBool (Get-JsonField $_ 'mismatch') })
    Write-Report ('    وابستگی‌های بررسی‌شده: ' + $deps.Count + ' | نصب‌نشده: ' + $notInstalled.Count + ' | ناهمخوان با اعلام: ' + $mismatch.Count + ' | lockfile: ' + $(if (Convert-ToBool (Get-JsonField $pkgInfo 'lockfile')) { 'موجود' } else { 'ناموجود' }) + ' | engines: ' + $(if (Convert-ToBool (Get-JsonField $pkgInfo 'hasEngines')) { 'تعریف‌شده' } else { 'تعریف‌نشده' }))
    if ($notInstalled.Count -gt 0) {
      $niNames = @()
      foreach ($ni in ($notInstalled | Select-Object -First 10)) { $niNames += ([string](Get-JsonField $ni 'name') + '@' + [string](Get-JsonField $ni 'declared')) }
      Add-Issue -Id 'DEP-NOT-INSTALLED' -Severity 'HIGH' -Area 'وابستگی' -Title ($notInstalled.Count.ToString() + ' بستهٔ اعلام‌شده در node_modules نصب نشده') -File 'package.json' -Problem ('بسته‌های نصب‌نشده: ' + ($niNames -join ', ')) -Cause 'npm install/ci کامل اجرا نشده یا node_modules قدیمی است.' -Impact 'برنامه/بیلد/تست ممکن است خطای Module not found بدهد.' -Fix 'در ریشهٔ پروژه npm ci را اجرا کنید.'
    }
    if ($mismatch.Count -gt 0) {
      $mmNames = @()
      foreach ($mi in ($mismatch | Select-Object -First 8)) { $mmNames += ([string](Get-JsonField $mi 'name') + ': اعلام=' + [string](Get-JsonField $mi 'declared') + ' نصب=' + [string](Get-JsonField $mi 'version')) }
      Add-Issue -Id 'DEP-VERSION-MISMATCH' -Severity 'MEDIUM' -Area 'وابستگی' -Title ($mismatch.Count.ToString() + ' بسته با نسخهٔ اعلام‌شده در package.json نصب شده نیست') -File 'package-lock.json' -Problem ('ناهمخوانی نسخه: ' + ($mmNames -join ' ; ')) -Cause 'package.json تغییر کرده ولی npm install/ci اجرا نشده.' -Impact 'رفتار برنامه ممکن است با نسخهٔ مورد انتظار متفاوت باشد؛ بیلد تکرارپذیر نیست.' -Fix 'npm install را اجرا کنید و lockfile را کامیت کنید؛ سپس npm ci را تست کنید.'
    }
    if (-not (Convert-ToBool (Get-JsonField $pkgInfo 'lockfile'))) {
      Add-Issue -Id 'DEP-NO-LOCK' -Severity 'MEDIUM' -Area 'وابستگی' -Title 'فایل package-lock.json وجود ندارد' -File 'package-lock.json' -Problem 'نسخهٔ دقیق وابستگی‌ها قفل نشده است.' -Cause 'فایل حذف شده یا هرگز ساخته نشده.' -Impact 'نصب‌ها روی سیستم‌های مختلف نسخه‌های متفاوتی می‌گیرند و بیلد تکرارپذیر نیست.' -Fix 'package-lock.json را بسازید و کامیت کنید؛ در استقرار از npm ci استفاده کنید.'
    }
    $nativeOk = Convert-ToBool (Get-JsonField $pkgInfo 'nativeOk')
    Write-Report ('    بارگذاری ماژول بومی better-sqlite3 با Node فعلی: ' + $(if ($nativeOk) { 'موفق (تست in-memory)' } else { 'ناموفق یا بررسی‌نشده' }))
    if (-not $nativeOk) {
      Add-Issue -Id 'DEP-NATIVE-BROKEN' -Severity 'HIGH' -Area 'وابستگی' -Title 'ماژول بومی better-sqlite3 بارگذاری نمی‌شود' -File 'node_modules/better-sqlite3' -Problem ('بارگذاری better-sqlite3 در Node شکست خورد: ' + (Get-ShortText (Protect-Secrets ([string](Get-JsonField $pkgInfo 'nativeError'))) 160)) -Cause 'نسخهٔ Node با ماژول بومی کامپایل‌شده هم‌خوان نیست یا نصب ناقص است (npm rebuild لازم است).' -Impact 'همهٔ بخش‌های دیتابیس برنامه از کار می‌افتند.' -Fix 'با همان نسخهٔ Node پروژه اجرا کنید: npm rebuild better-sqlite3 (یا npm ci)؛ در Docker از node:22-bookworm-slim استفاده شود.'
    }
    if (-not (Convert-ToBool (Get-JsonField $pkgInfo 'hasEngines'))) {
      Add-Issue -Id 'CFG-NO-ENGINES' -Severity 'LOW' -Area 'تنظیمات' -Title 'محدودهٔ نسخهٔ Node در package.json تعریف نشده (engines)' -File 'package.json' -Problem 'فیلد engines وجود ندارد، پس نسخهٔ سازگار Node اعلام نشده است.' -Cause 'در زمان ساخت پروژه تعیین نشده است.' -Impact 'روی سیستم‌های دیگر ممکن است Node ناسازگار استفاده شود و خطاهای بیلد/اجرا رخ دهد.' -Fix 'در package.json اضافه شود: "engines": { "node": ">=22 <23" } (Dockerfile از node:22 استفاده می‌کند).'
    }
  }

  # ---------- ۲-۳ محتوای آموزشی ----------
  Write-Report ''
  Write-Report '۲-۳) بررسی محتوای آموزشی (scripts/check-content.ts):'
  $tsxBin = Join-PathParts $script:Root 'node_modules/tsx/dist/cli.mjs'
  if ($SkipTests) { Write-Report '    رد شد (سوئیچ -SkipTests).' }
  elseif ($nodeExe -and (Test-Path -LiteralPath $tsxBin -PathType Leaf) -and (Test-Path -LiteralPath (Join-PathParts $script:Root 'scripts/check-content.ts') -PathType Leaf)) {
    $cr = Invoke-Proc -FileName $nodeExe -Arguments @($tsxBin, 'scripts/check-content.ts') -WorkingDirectory $script:Root -TimeoutMs 120000
    $ccOut = [string]$cr.StdOut
    $ccLines = @(($ccOut -split "`r?`n") | Where-Object { $_.Trim() -ne '' })
    $issuesCount = -1
    foreach ($cl in $ccLines) {
      $mcc = [regex]::Match([string]$cl, '^issues:\s*(\d+)')
      if ($mcc.Success) { $issuesCount = [int]$mcc.Groups[1].Value }
      Write-Report ('      ' + (Protect-Secrets ([string]$cl)))
    }
    if ($cr.TimedOut) {
      Add-Issue -Id 'CONTENT-TIMEOUT' -Severity 'MEDIUM' -Area 'محتوا' -Title 'اجرای check-content به پایان نرسید' -File 'scripts/check-content.ts' -Problem 'بررسی محتوا timeout شد.' -Cause 'سیستم کند یا خطای اجرایی.' -Impact 'سالم بودن محتوای آموزشی تأیید نشد.' -Fix 'دستی اجرا کنید: npx tsx scripts/check-content.ts'
    } elseif ($issuesCount -eq 0) {
      Add-Check 'CONTENT-OK' 'محتوا' 'بررسی یکپارچگی محتوای آموزشی: issues: 0' ''
    } elseif ($issuesCount -gt 0) {
      Add-Issue -Id 'CONTENT-ISSUES' -Severity 'MEDIUM' -Area 'محتوا' -Title ('check-content تعداد ' + $issuesCount + ' گروه مشکل محتوایی گزارش کرد') -File 'scripts/check-content.ts' -Problem ('خروجی: ' + (Get-ShortText (($ccLines | Where-Object { $_ -notmatch '^issues:' }) -join ' | ') 300) + ' — جمع‌بندی: issues: ' + $issuesCount) -Cause 'ارتباط واژگان/دستور/داستان/ظرفیت سؤالات در محتوای src/content ناسازگار است.' -Impact 'بخشی از درس‌ها/تمرین‌ها ممکن است ناقص نمایش داده شوند یا امتیازدهی درست نداشته باشند.' -Fix 'خطوط گزارش‌شدهٔ check-content را بررسی و محتوای src/content را اصلاح کنید.'
    } else {
      Write-Report '    توجه: خط issues در خروجی پیدا نشد (check-content همیشه خط «issues: N» چاپ می‌کند و کد خروج را تنظیم نمی‌کند).'
    }
  } else {
    Write-Report '    اجرا نشد (tsx یا scripts/check-content.ts یا Node در دسترس نیست).'
  }

  # ---------- ۲-۴ تست‌ها ----------
  Write-Report ''
  Write-Report '۲-۴) تست‌های خودکار (vitest):'
  $vitestBin = Join-PathParts $script:Root 'node_modules/vitest/vitest.mjs'
  if ($SkipTests) { Write-Report '    رد شد (سوئیچ -SkipTests).' }
  elseif ($nodeExe -and (Test-Path -LiteralPath $vitestBin -PathType Leaf)) {
    $vd = Initialize-TempDir
    $vReport = ''
    if ($vd) { $vReport = Join-Path $vd 'vitest-report.json' }
    $vArgs = @($vitestBin, 'run', '--reporter=json')
    if ($vReport) { $vArgs += ('--outputFile=' + $vReport) }
    Write-Host '  اجرای vitest ...' -ForegroundColor DarkGray
    $vr = Invoke-Proc -FileName $nodeExe -Arguments $vArgs -WorkingDirectory $script:Root -TimeoutMs 600000
    $vj = $null
    if ($vReport -and (Test-Path -LiteralPath $vReport -PathType Leaf)) {
      $vj = Convert-FromJsonSafe (Read-Text $vReport)
      try { [System.IO.File]::Delete($vReport) } catch { }
    }
    if ($null -eq $vj) {
      $outTxt = [string]$vr.StdOut
      $i0 = $outTxt.IndexOf('{"numTotalTestSuites"')
      if ($i0 -ge 0) { $vj = Convert-FromJsonSafe $outTxt.Substring($i0) }
    }
    if ($null -ne $vj) {
      $vTotal = Convert-ToInt (Get-JsonField $vj 'numTotalTests') 0
      $vPass = Convert-ToInt (Get-JsonField $vj 'numPassedTests') 0
      $vFail = Convert-ToInt (Get-JsonField $vj 'numFailedTests') 0
      $vSuites = Convert-ToInt (Get-JsonField $vj 'numTotalTestSuites') 0
      $vSuitesFail = Convert-ToInt (Get-JsonField $vj 'numFailedTestSuites') 0
      Write-Report ('    vitest: ' + $vPass + '/' + $vTotal + ' تست پاس، ' + $vFail + ' ناموفق | ' + $vSuites + ' مجموعه (' + $vSuitesFail + ' ناموفق) | زمان: ' + [string]$vr.Ms + ' میلی‌ثانیه')
      if ($vFail -gt 0 -or $vSuitesFail -gt 0) {
        $failedNames = New-Object 'System.Collections.Generic.List[string]'
        try {
          foreach ($trr in (Get-JsonArray $vj 'testResults')) {
            $fname = [string](Get-JsonField $trr 'name')
            foreach ($ar in (Get-JsonArray $trr 'assertionResults')) {
              if ([string](Get-JsonField $ar 'status') -eq 'failed') {
                if ($failedNames.Count -lt 10) { [void]$failedNames.Add(([string](Get-JsonField $ar 'fullName') + ' [' + (Get-RelPath $fname) + ']')) }
              }
            }
          }
        } catch { }
        foreach ($fn in $failedNames) { Write-Report ('      ✗ ' + (Protect-Secrets $fn)) }
        Add-Issue -Id 'TEST-VITEST-FAIL' -Severity 'HIGH' -Area 'تست' -Title ($vFail.ToString() + ' تست vitest ناموفق است') -File 'tests' -Problem ('از ' + $vTotal + ' تست، ' + $vFail + ' ناموفق: ' + (Get-ShortText (($failedNames | Select-Object -First 4) -join ' ; ') 240)) -Cause 'تغییر کد یا محتوا که با انتظارات تست‌ها هم‌خوان نیست.' -Impact 'بخشی از منطق برنامه (که تست پوشش می‌دهد) ممکن است نادرست کار کند.' -Fix 'با اجرای npx vitest run نام تست‌های ناموفق را ببینید و کد یا تست را اصلاح کنید.'
      } else {
        Add-Check 'TEST-VITEST-OK' 'تست' ('تست‌های vitest: ' + $vPass + '/' + $vTotal + ' پاس') ''
      }
    } else {
      Write-Report ('    vitest اجرا شد ولی خروجی JSON نداشت (کد خروج ' + [string]$vr.ExitCode + '): ' + (Get-ShortText (Protect-Secrets ([string]$vr.StdErr + ' ' + [string]$vr.StdOut)) 240))
      if ($vr.ExitCode -ne 0) {
        Add-Issue -Id 'TEST-VITEST-ERROR' -Severity 'HIGH' -Area 'تست' -Title 'اجرای vitest با خطا تمام شد' -File 'vitest.config.mts' -Problem ('خروجی قابل تجزیه نبود (کد خروج ' + [string]$vr.ExitCode + '): ' + (Get-ShortText (Protect-Secrets ([string]$vr.StdErr + ' ' + [string]$vr.StdOut)) 200)) -Cause 'خطای پیکربندی vitest یا خطای ایمپورت در تست‌ها.' -Impact 'تأیید صحت منطق برنامه انجام نشد.' -Fix 'دستی اجرا کنید: npx vitest run'
      }
    }
  } else {
    Write-Report '    vitest اجرا نشد (node_modules/vitest نصب نیست یا Node در دسترس نیست).'
    if ($nodeExe) {
      Add-Issue -Id 'DEP-VITEST-MISSING' -Severity 'LOW' -Area 'وابستگی' -Title 'بستهٔ vitest نصب نشده' -File 'package.json' -Problem 'node_modules/vitest/vitest.mjs پیدا نشد.' -Cause 'npm ci کامل اجرا نشده.' -Impact 'اجرای تست‌ها ممکن نیست.' -Fix 'npm ci را در ریشهٔ پروژه اجرا کنید.'
    }
  }

  # ---------- ۲-۵ بیلد ----------
  Write-Report ''
  Write-Report '۲-۵) وضعیت بیلد Next.js:'
  $buildIdPath = Join-PathParts $script:Root '.next/BUILD_ID'
  if (Test-Path -LiteralPath $buildIdPath -PathType Leaf) {
    $script:BuildId = (Read-Text $buildIdPath).Trim()
    try { $script:BuildTime = (New-Object System.IO.FileInfo($buildIdPath)).LastWriteTime } catch { }
    $abm = Join-PathParts $script:Root '.next/app-build-manifest.json'
    $abmPages = -1
    if (Test-Path -LiteralPath $abm -PathType Leaf) {
      $abmJ = Convert-FromJsonSafe (Read-Text $abm)
      $abmP = Get-JsonField $abmJ 'pages'
      if ($null -ne $abmP) { try { $abmPages = @($abmP.PSObject.Properties).Count } catch { } }
    }
    Write-Report ('    بیلد موجود: BUILD_ID=' + $script:BuildId + ' | زمان ساخت: ' + $(if ($script:BuildTime) { $script:BuildTime.ToString('yyyy-MM-dd HH:mm:ss') } else { 'نامشخص' }) + ' | ورودی‌های manifest: ' + $(if ($abmPages -ge 0) { [string]$abmPages } else { 'نامشخص' }))
    $newer = 0
    $newerExample = ''
    if ($script:BuildTime) {
      $srcDir = Join-PathParts $script:Root 'src'
      $srcFilesLive = Get-TreeFileInfo -Root $srcDir -Extensions @('.ts', '.tsx', '.css', '.json', '.md')
      foreach ($sf in $srcFilesLive) {
        if ($sf.Modified -gt $script:BuildTime) { $newer++; if (-not $newerExample) { $newerExample = $sf.Rel } }
      }
      foreach ($rf3 in @('package.json', 'package-lock.json', 'next.config.ts', 'tsconfig.json', 'postcss.config.mjs', 'tailwind.config.ts')) {
        $pp = Join-PathParts $script:Root $rf3
        if (Test-Path -LiteralPath $pp -PathType Leaf) {
          try { if ((New-Object System.IO.FileInfo($pp)).LastWriteTime -gt $script:BuildTime) { $newer++; if (-not $newerExample) { $newerExample = $rf3 } } } catch { }
        }
      }
    }
    if ($newer -gt 0) {
      $script:BuildFresh = $false
      Write-Report ('    توجه: ' + $newer + ' فایل بعد از زمان بیلد تغییر کرده (مثلاً ' + $newerExample + ') — بیلد فعلی ممکن است با کد فعلی هم‌خوان نباشد.')
      Add-Issue -Id 'BUILD-STALE' -Severity 'MEDIUM' -Area 'بیلد' -Title 'بیلد production قدیمی‌تر از کد فعلی است' -File '.next/BUILD_ID' -Problem ($newer.ToString() + ' فایل از زمان ساخت بیلد (' + $(if ($script:BuildTime) { $script:BuildTime.ToString('yyyy-MM-dd HH:mm') } else { '?' }) + ') جدیدترند؛ نمونه: ' + $newerExample) -Cause 'کد پس از آخرین next build تغییر کرده و بیلد دوباره اجرا نشده.' -Impact 'سرور در حال اجرا نسخهٔ قدیمی کد را سرو می‌کند؛ رفتار مشاهده‌شده با کد فعلی یکی نیست.' -Fix 'بیلد را دوباره بسازید: npm run build (یا اسکریپت را با -RunBuild اجرا کنید) و سرور را restart کنید.'
    } else {
      $script:BuildFresh = $true
      Write-Report '    بیلد با کد فعلی هم‌خوان است (فایلی جدیدتر از بیلد پیدا نشد).'
    }
  } else {
    $script:BuildFresh = $false
    Write-Report '    بیلد production موجود نیست (.next/BUILD_ID پیدا نشد).'
    Add-Issue -Id 'BUILD-MISSING' -Severity 'MEDIUM' -Area 'بیلد' -Title 'بیلد production وجود ندارد (.next/BUILD_ID نیست)' -File '.next' -Problem 'خروجی next build در پروژه نیست.' -Cause 'هنوز بیلد ساخته نشده یا پاک شده است.' -Impact 'اجرای production (npm run start) بدون بیلد ممکن نیست (next start خطای «Could not find a production build» می‌دهد).' -Fix 'اجرا کنید: npm run build (یا این اسکریپت را با -RunBuild اجرا کنید).'
  }
  if ($RunBuild) {
    Write-Report ''
    Write-Report '۲-۵-ب) اجرای واقعی next build (سوئیچ -RunBuild):'
    $nextBin = Join-PathParts $script:Root 'node_modules/next/dist/bin/next'
    if ($nodeExe -and (Test-Path -LiteralPath $nextBin -PathType Leaf)) {
      $bEnv = @{ 'NEXT_TELEMETRY_DISABLED' = '1' }
      Write-Host '  اجرای next build (ممکن است چند دقیقه طول بکشد) ...' -ForegroundColor DarkGray
      $br = Invoke-Proc -FileName $nodeExe -Arguments @($nextBin, 'build') -WorkingDirectory $script:Root -TimeoutMs 900000 -EnvVars $bEnv
      $bOut = [string]$br.StdOut + "`n" + [string]$br.StdErr
      $bTail = @(($bOut -split "`r?`n") | Where-Object { $_.Trim() -ne '' } | Select-Object -Last 12)
      foreach ($bl in $bTail) { Write-Report ('      ' + (Protect-Secrets $bl)) }
      if ($br.ExitCode -eq 0 -and -not $br.TimedOut) {
        Write-Report '    next build: موفق (کد خروج ۰).'
        try { $script:BuildTime = (New-Object System.IO.FileInfo($buildIdPath)).LastWriteTime; $script:BuildId = (Read-Text $buildIdPath).Trim(); $script:BuildFresh = $true } catch { }
        Add-Check 'BUILD-NEXT-OK' 'بیلد' 'next build با موفقیت انجام شد' ''
      } else {
        Add-Issue -Id 'BUILD-NEXT-FAIL' -Severity 'CRITICAL' -Area 'بیلد' -Title 'بیلد production (next build) شکست خورد' -File 'next.config.ts' -Problem ('next build با کد خروج ' + [string]$br.ExitCode + $(if ($br.TimedOut) { ' (Timeout)' } else { '' }) + ' پایان یافت. خروجی: ' + (Get-ShortText (Protect-Secrets (($bTail | Select-Object -Last 6) -join ' | ')) 400)) -Cause 'خطای کامپایل/تایپ/ایمپورت یا کمبود منابع در زمان بیلد.' -Impact 'نسخهٔ production قابل استقرار ساخته نمی‌شود؛ برنامه قابل انتشار نیست.' -Fix 'خطاهای خروجی بیلد را رفع کنید (اغلب در بخش ۲-۱ دیده می‌شوند) و دوباره npm run build را اجرا کنید.'
      }
    } else {
      Write-Report '    next build اجرا نشد (باینری next یا Node در دسترس نیست).'
    }
  }

  # ---------- ۲-۶ مسیرها و APIها ----------
  Write-Report ''
  Write-Report '۲-۶) مسیرهای API، محافظت و ارجاع‌ها:'
  $routeNoAuth = New-Object 'System.Collections.Generic.List[string]'
  $routeAdminNoRole = New-Object 'System.Collections.Generic.List[string]'
  $routeNoNodeRuntime = New-Object 'System.Collections.Generic.List[string]'
  $routeWithAuth = 0
  $routeWithPublic = 0
  foreach ($r in $apiRoutes) {
    $route = [string](Get-JsonField $r 'route')
    $rfile = [string](Get-JsonField $r 'file')
    $atype = [string](Get-JsonField $r 'authType')
    $usesDb = Convert-ToBool (Get-JsonField $r 'usesDb')
    $nodeRt = Convert-ToBool (Get-JsonField $r 'nodeRuntime')
    $adminRole = Convert-ToBool (Get-JsonField $r 'adminRole')
    if ($atype -eq 'withAuth') { $routeWithAuth++; if ($route -like '/api/admin*' -and -not $adminRole) { [void]$routeAdminNoRole.Add($rfile) } }
    elseif ($atype -eq 'withPublic') { $routeWithPublic++ }
    else { if ($route -ne '/api/health') { [void]$routeNoAuth.Add($rfile) } }
    if ($usesDb -and -not $nodeRt) { [void]$routeNoNodeRuntime.Add($rfile) }
  }
  Write-Report ('    مسیرهای API: ' + $apiRoutes.Count + ' | با احراز هویت (withAuth): ' + $routeWithAuth + ' | عمومی (withPublic): ' + $routeWithPublic + ' | بدون پوشش: ' + ($apiRoutes.Count - $routeWithAuth - $routeWithPublic) + ' | مسیر استفاده‌کننده از DB بدون runtime=nodejs: ' + $routeNoNodeRuntime.Count)
  if ($routeNoAuth.Count -gt 0) {
    Write-Report ('      مسیرهای بدون withAuth/withPublic: ' + ($routeNoAuth -join ', '))
    Add-Issue -Id 'API-NO-AUTH-WRAPPER' -Severity 'MEDIUM' -Area 'API' -Title 'مسیر API بدون پوشش احراز هویت (withAuth/withPublic)' -File ([string]$routeNoAuth[0]) -Problem ('این مسیرها از withAuth یا withPublic استفاده نمی‌کنند: ' + ($routeNoAuth -join ', ')) -Cause 'handler خام بدون بررسی نشست نوشته شده.' -Impact 'اگر داده‌ای برگرداند یا تغییر دهد، ممکن است بدون احراز هویت قابل فراخوانی باشد.' -Fix 'handler را با withAuth (یا در صورت عمومی بودن، با withPublic) بپوشانید و سطح دسترسی را مشخص کنید.'
  } else { Add-Check 'API-WRAPPED-OK' 'API' 'همهٔ مسیرهای API دارای پوشش withAuth/withPublic هستند (یا عمومی شناخته‌شده)' '' }
  if ($routeAdminNoRole.Count -gt 0) {
    Add-Issue -Id 'API-ADMIN-ROLE' -Severity 'HIGH' -Area 'API' -Title 'مسیر /api/admin بدون بررسی نقش admin' -File ([string]$routeAdminNoRole[0]) -Problem ('دست‌کم یک مسیر admin در پوشش withAuth نقش admin را بررسی نمی‌کند: ' + ($routeAdminNoRole -join ', ')) -Cause 'احتمالاً withAuth بدون گزینهٔ نقش فراخوانی شده.' -Impact 'کاربر عادی (غیر admin) ممکن است به عملیات مدیریتی دسترسی پیدا کند.' -Fix 'با withAuth(..., { role: "admin" }) یا بررسی معادل آن، نقش admin را اجباری کنید.'
  }
  if ($routeNoNodeRuntime.Count -gt 0) {
    Add-Issue -Id 'API-DB-EDGE-RUNTIME' -Severity 'HIGH' -Area 'API' -Title 'مسیر API استفاده‌کننده از دیتابیس بدون runtime=nodejs' -File ([string]$routeNoNodeRuntime[0]) -Problem ('این مسیرها از better-sqlite3 استفاده می‌کنند اما runtime = nodejs را تعیین نکرده‌اند: ' + ($routeNoNodeRuntime -join ', ')) -Cause 'فراموشی تعیین runtime در route.' -Impact 'در صورت بیلد برای Edge runtime، ماژول بومی better-sqlite3 در دسترس نخواهد بود و مسیر خطا می‌دهد.' -Fix 'در همهٔ routeهای دارای DB خط export const runtime = "nodejs" را اضافه کنید.'
  }
  if ($null -ne $apiRefs) {
    $unmatched = Get-JsonArray $apiRefs 'unmatched'
    $apiRefTotal = Convert-ToInt (Get-JsonField $apiRefs 'total') 0
    $unmatchedCount = Convert-ToInt (Get-JsonField $apiRefs 'unmatchedCount') $unmatched.Count
    Write-Report ('    ارجاع‌های API در کد (فراخوانی‌ها): ' + $apiRefTotal + ' مسیر یکتا | بدون مسیر متناظر: ' + $unmatchedCount)
    if ($unmatched.Count -gt 0) {
      $unList = @()
      foreach ($u in ($unmatched | Select-Object -First 12)) { $unList += ([string](Get-JsonField $u 'path') + ' (' + (Get-RelPath ([string](Get-JsonField $u 'file'))) + ':' + (Convert-ToInt (Get-JsonField $u 'line') 0) + ')') }
      Write-Report ('      بدون مسیر: ' + ($unList -join ' ; '))
      $u0 = $unmatched[0]
      Add-Issue -Id 'API-REF-UNMATCHED' -Severity 'HIGH' -Area 'API' -Title ($unmatchedCount.ToString() + ' ارجاع API به مسیر ناموجود اشاره می‌کند') -File ([string](Get-JsonField $u0 'file')) -Line (Convert-ToInt (Get-JsonField $u0 'line') 0) -Problem ('ارجاع‌های بدون route.ts متناظر: ' + ($unList -join ' ; ')) -Cause 'مسیر API تغییر نام/حذف شده اما فراخوانی‌های کلاینت به‌روز نشده‌اند.' -Impact 'در زمان اجرا درخواست به ۴۰۴ می‌خورد و قابلیت مربوطه کار نمی‌کند.' -Fix 'route.ts مربوطه را بسازید یا فراخوانی را به مسیر موجود اصلاح کنید.'
    } else { Add-Check 'API-REFS-OK' 'API' 'همهٔ ارجاع‌های API در کد مسیر متناظر دارند' ($apiRefTotal.ToString() + ' مسیر بررسی شد') }
  }
  if ($null -ne $pages) {
    $pageRoutes = Get-JsonArray $pages 'routes'
    $hrefCount = Convert-ToInt (Get-JsonField $pages 'hrefCount') 0
    $missingHrefs = Get-JsonArray $pages 'missingHrefs'
    $mhCount = Convert-ToInt (Get-JsonField $pages 'missingHrefsCount') $missingHrefs.Count
    Write-Report ('    صفحات: ' + (Convert-ToInt (Get-JsonField $pages 'count') 0) + ' | لینک‌های داخلی بررسی‌شده: ' + $hrefCount + ' | بدون صفحهٔ متناظر: ' + $mhCount)
    if ($mhCount -gt 0) {
      $mhList = @()
      foreach ($mh in ($missingHrefs | Select-Object -First 10)) { $mhList += ([string](Get-JsonField $mh 'href') + ' (' + (Get-RelPath ([string](Get-JsonField $mh 'file'))) + ':' + (Convert-ToInt (Get-JsonField $mh 'line') 0) + ')') }
      Write-Report ('      لینک‌های بدون صفحه: ' + ($mhList -join ' ; '))
      $mh0 = $missingHrefs[0]
      Add-Issue -Id 'ROUTE-DEAD-LINK' -Severity 'MEDIUM' -Area 'مسیریابی' -Title ($mhCount.ToString() + ' لینک داخلی به صفحهٔ ناموجود اشاره می‌کند') -File ([string](Get-JsonField $mh0 'file')) -Line (Convert-ToInt (Get-JsonField $mh0 'line') 0) -Problem ('لینک‌های بدون page.tsx متناظر: ' + ($mhList -join ' ; ')) -Cause 'صفحه حذف/جابه‌جا شده یا href اشتباه نوشته شده.' -Impact 'کلیک کاربر به ۴۰۴ می‌رسد (تجربهٔ کاربری خراب).' -Fix 'صفحهٔ مقصد را اضافه کنید یا لینک را به مسیر موجود اصلاح کنید.'
    } else { Add-Check 'ROUTE-LINKS-OK' 'مسیریابی' 'همهٔ لینک‌های داخلی صفحهٔ متناظر دارند' ($hrefCount.ToString() + ' لینک بررسی شد') }
  }

  # ---------- ۲-۷ نشانگرهای کد ----------
  Write-Report ''
  Write-Report '۲-۷) کدهای ناقص / آزمایشی و نشانگرها:'
  if ($null -ne $markers) {
    $todoCount = Convert-ToInt (Get-JsonField $markers 'todoCount') 0
    $todos = Get-JsonArray $markers 'todos'
    $tsIgnore = Convert-ToInt (Get-JsonField $markers 'tsIgnore') 0
    $tsExpect = Convert-ToInt (Get-JsonField $markers 'tsExpect') 0
    $eslintDis = Convert-ToInt (Get-JsonField $markers 'eslintDisable') 0
    $dbgCount = Convert-ToInt (Get-JsonField $markers 'debuggerCount') 0
    $consoleApi = Get-JsonArray $markers 'consoleApi'
    $consoleClient = Convert-ToInt (Get-JsonField $markers 'consoleClientCount') (Convert-ToInt (Get-JsonField $markers 'consoleClient') 0)
    $evalCount = Convert-ToInt (Get-JsonField $markers 'evalCount') 0
    $notImpl = Get-JsonArray $markers 'notImplemented'
    $susp = Get-JsonArray $markers 'suspiciousFiles'
    Write-Report ('    TODO/FIXME/XXX/HACK: ' + $todoCount + ' | @ts-ignore: ' + $tsIgnore + ' | @ts-expect-error: ' + $tsExpect + ' | eslint-disable: ' + $eslintDis + ' | debugger: ' + $dbgCount + ' | console در API: ' + $consoleApi.Count + ' | console در صفحات/کامپوننت: ' + $consoleClient + ' | eval: ' + $evalCount + ' | notImplemented: ' + $notImpl.Count + ' | فایل مشکوک: ' + $susp.Count)
    if ($todoCount -gt 0 -and $todos.Count -gt 0) {
      $td0 = $todos[0]
      Add-Issue -Id 'CODE-TODO' -Severity 'LOW' -Area 'کیفیت کد' -Title ('یادداشت‌های کد ناتمام (TODO/FIXME/...): ' + $todoCount + ' مورد') -File ([string](Get-JsonField $td0 'file')) -Line (Convert-ToInt (Get-JsonField $td0 'line') 0) -Problem ('موارد: ' + (($todos | Select-Object -First 8 | ForEach-Object { (Get-RelPath ([string](Get-JsonField $_ 'file'))) + ':' + (Convert-ToInt (Get-JsonField $_ 'line') 0) + ' (' + [string](Get-JsonField $_ 'kind') + ')' }) -join ' ; ')) -Cause 'کارهای نیمه‌تمام در کد رها شده‌اند.' -Impact 'ممکن است قابلیت‌های ناقص یا رفتار موقت در برنامه باقی مانده باشد.' -Fix 'هر مورد را بررسی و تکمیل یا به issue/برنامهٔ کار منتقل کنید.'
    }
    if ($tsIgnore + $tsExpect -gt 0) {
      Add-Issue -Id 'CODE-TS-IGNORE' -Severity 'LOW' -Area 'کیفیت کد' -Title ('نادیده‌گرفتن خطای تایپ با @ts-ignore/@ts-expect-error: ' + ($tsIgnore + $tsExpect) + ' مورد') -File 'src' -Problem ('@ts-ignore: ' + $tsIgnore + ' | @ts-expect-error: ' + $tsExpect) -Cause 'رفع سریع خطای تایپ بدون درست کردن نوع.' -Impact 'خطاهای نوعی واقعی پنهان می‌مانند و ممکن است در زمان اجرا رخ دهند.' -Fix 'با تعریف نوع درست یا type guard، این دستورها را حذف کنید.'
    }
    if ($evalCount -gt 0) {
      Add-Issue -Id 'SEC-EVAL' -Severity 'HIGH' -Area 'امنیت' -Title ('استفاده از eval در کد: ' + $evalCount + ' مورد') -File 'src' -Problem 'در کد از eval استفاده شده است.' -Cause 'الگوی ناامن اجرای کد.' -Impact 'در صورت ورود دادهٔ کاربر به آن، امکان اجرای کد دلخواه (XSS/تزریق) وجود دارد.' -Fix 'eval را با منطق صریح/JSON.parse جایگزین کنید.'
    }
    if ($dbgCount -gt 0) {
      Add-Issue -Id 'CODE-DEBUGGER' -Severity 'LOW' -Area 'کیفیت کد' -Title ('دستور debugger باقی مانده: ' + $dbgCount + ' مورد') -File 'src' -Problem 'دستور debugger در کد مانده است.' -Cause 'باقی‌ماندهٔ عیب‌یابی.' -Impact 'اجرای برنامه با DevTools باز متوقف می‌شود.' -Fix 'دستورهای debugger را حذف کنید.'
    }
    if ($consoleApi.Count -gt 0) {
      $co0 = $consoleApi[0]
      Add-Issue -Id 'CODE-CONSOLE-API' -Severity 'LOW' -Area 'کیفیت کد' -Title ('console.log/warn در مسیرهای API: ' + $consoleApi.Count + ' مورد') -File ([string](Get-JsonField $co0 'file')) -Line (Convert-ToInt (Get-JsonField $co0 'line') 0) -Problem 'در routeهای API از console استفاده شده؛ ممکن است دادهٔ حساس یا پرحجم در لاگ سرور چاپ شود.' -Cause 'لاگ‌گذاری موقت.' -Impact 'نشت احتمالی اطلاعات در لاگ‌ها و شلوغی خروجی.' -Fix 'از یک logger ساختاریافته یا حذف لاگ‌ها استفاده کنید.'
    }
    if ($susp.Count -gt 0) {
      Add-Issue -Id 'CODE-SUSPICIOUS-FILE' -Severity 'LOW' -Area 'کیفیت کد' -Title ($susp.Count.ToString() + ' فایل مشکوک/باقی‌مانده (bak/old/copy/...) در پروژه') -File ([string]$susp[0]) -Problem ('فایل‌های مشکوک: ' + (($susp | Select-Object -First 10) -join ' ; ')) -Cause 'کپی/پشتیبان/آزمایشی که پاک نشده.' -Impact 'شلوغی مخزن و احتمال سردرگمی/افشای کد قدیمی.' -Fix 'در صورت عدم نیاز حذف یا به پوشهٔ خارج از مخزن منتقل کنید.'
    }
    if ($notImpl.Count -gt 0) {
      $ni0 = $notImpl[0]
      Add-Issue -Id 'CODE-NOT-IMPLEMENTED' -Severity 'MEDIUM' -Area 'کیفیت کد' -Title ('بخش‌های پیاده‌سازی‌نشده (not implemented): ' + $notImpl.Count + ' مورد') -File ([string](Get-JsonField $ni0 'file')) -Line (Convert-ToInt (Get-JsonField $ni0 'line') 0) -Problem ('موارد: ' + (($notImpl | Select-Object -First 5 | ForEach-Object { (Get-RelPath ([string](Get-JsonField $_ 'file'))) + ':' + (Convert-ToInt (Get-JsonField $_ 'line') 0) }) -join ' ; ')) -Cause 'قابلیت نیمه‌کاره رها شده.' -Impact 'در مسیرهای مربوطه خطای زمان اجرا رخ می‌دهد.' -Fix 'پیاده‌سازی را کامل کنید یا مسیر را با خطای معنادار/غیرفعال‌سازی موقت ببندید.'
    }
  }
  if ($null -ne $frontend) {
    $ucm = Get-JsonArray $frontend 'useClientMisses'
    $ucmCount = Convert-ToInt (Get-JsonField $frontend 'useClientMissCount') $ucm.Count
    $dang = Get-JsonArray $frontend 'dangerously'
    $dangerFile = ''
    $dangerLine = 0
    if ($dang.Count -gt 0) { $dangerFile = [string](Get-JsonField $dang[0] 'file'); $dangerLine = Convert-ToInt (Get-JsonField $dang[0] 'line') 0 }
    $langOk = Convert-ToBool (Get-JsonField $frontend 'layoutLangFa')
    $dirOk = Convert-ToBool (Get-JsonField $frontend 'layoutDirRtl')
    $langAttr = Convert-ToBool (Get-JsonField $frontend 'layoutHasLang')
    $dirAttr = Convert-ToBool (Get-JsonField $frontend 'layoutHasDir')
    $hasErr = Convert-ToBool (Get-JsonField $frontend 'hasErrorPage')
    $hasNf = Convert-ToBool (Get-JsonField $frontend 'hasNotFoundPage')
    $hasGe = Convert-ToBool (Get-JsonField $frontend 'hasGlobalError')
    $hasLoad = Convert-ToBool (Get-JsonField $frontend 'hasLoading')
    Write-Report ('    Frontend: layout fa/rtl=' + $(if ($langOk -and $dirOk) { 'بله' } else { 'خیر' }) + ' (' + [string]$langAttr + '/' + [string]$dirAttr + ') | error.tsx=' + $(if ($hasErr) { 'دارد' } else { 'ندارد' }) + ' | not-found.tsx=' + $(if ($hasNf) { 'دارد' } else { 'ندارد' }) + ' | global-error.tsx=' + $(if ($hasGe) { 'دارد' } else { 'ندارد' }) + ' | loading.tsx=' + $(if ($hasLoad) { 'دارد' } else { 'ندارد' }) + ' | dangerouslySetInnerHTML=' + $dang.Count)
    if ($dang.Count -gt 0) {
      $dangerSafe = $false
      $layTxt = Read-Text (Join-PathParts $script:Root 'src/app/layout.tsx')
      if ($layTxt -match 'themeScript' -and $dangerFile -match 'layout\.tsx') { $dangerSafe = $true }
      if ($dangerSafe) {
        Add-Issue -Id 'SEC-DANGER-HTML-REVIEW' -Severity 'LOW' -Area 'امنیت' -Title 'استفاده از dangerouslySetInnerHTML در layout برای اسکریپت تم (با محتوای ثابت)' -File $dangerFile -Line $dangerLine -Problem 'در src/app/layout.tsx اسکریپت تم با dangerouslySetInnerHTML تزریق می‌شود (الگوی رایج ضد پرش تم در Next.js). محتوای آن ثابت است و ورودی کاربر در آن قرار نمی‌گیرد.' -Cause 'پیاده‌سازی theme init قبل از hydration.' -Impact 'در وضعیت فعلی ریسک XSS شناسایی نشد، اما هر تغییر آینده که محتوای پویا به این اسکریپت اضافه کند می‌تواند آسیب‌پذیر باشد.' -Fix 'محتوای اسکریپت را کاملاً ثابت نگه دارید (بدون درج دادهٔ کاربر) و در صورت امکان با nonce CSP محدود کنید.'
      } else {
        Add-Issue -Id 'SEC-DANGER-HTML' -Severity 'MEDIUM' -Area 'امنیت' -Title ('dangerouslySetInnerHTML بدون الگوی امن شناخته‌شده: ' + $dang.Count + ' مورد') -File $dangerFile -Line $dangerLine -Problem 'در کد از dangerouslySetInnerHTML استفاده شده و الگوی امن (مثل sanitize) تشخیص داده نشد.' -Cause 'تزریق HTML خام.' -Impact 'احتمال XSS در صورت ورود رشتهٔ کاربر.' -Fix 'از sanitize (مثلاً DOMPurify/isomorphic-dompurify) یا ساختاردهی محتوا بدون HTML خام استفاده کنید.'
      }
    }
    if ($ucmCount -gt 0) {
      Add-Issue -Id 'FE-USE-CLIENT' -Severity 'HIGH' -Area 'فرانت‌اند' -Title ($ucmCount.ToString() + ' کامپوننت دارای hook/رویداد بدون "use client"') -File ([string](Get-JsonField $ucm[0] 'file')) -Line (Convert-ToInt (Get-JsonField $ucm[0] 'line') 0) -Problem ('فایل‌های بدون use client که از useState/useEffect/onClick استفاده می‌کنند: ' + (($ucm | Select-Object -First 5 | ForEach-Object { Get-RelPath ([string](Get-JsonField $_ 'file')) }) -join ' ; ')) -Cause 'فراموشی افزودن use client در بالای فایل.' -Impact 'بیلد Next.js خطا می‌دهد یا کامپوننت در زمان اجرا خطا می‌کند.' -Fix 'در خط اول فایل (قبل از ایمپورت‌ها) "use client" را اضافه کنید یا منطق تعاملی را به کامپوننت کلاینتی منتقل کنید.'
    }
    if (-not $hasErr -or -not $hasNf -or -not $hasGe) {
      Add-Issue -Id 'FE-ERROR-BOUNDARY' -Severity 'MEDIUM' -Area 'فرانت‌اند' -Title 'صفحه/مرز خطای سفارشی ناقص است (error/not-found/global-error)' -File 'src/app' -Problem ('error.tsx=' + $(if ($hasErr) { 'دارد' } else { 'ندارد' }) + ' ، not-found.tsx=' + $(if ($hasNf) { 'دارد' } else { 'ندارد' }) + ' ، global-error.tsx=' + $(if ($hasGe) { 'دارد' } else { 'ندارد' })) -Cause 'فایل‌های خطای سفارشی حذف یا ساخته نشده‌اند.' -Impact 'در صورت بروز خطا کاربر صفحهٔ پیش‌فرض Next.js (غیر فارسی) می‌بیند.' -Fix 'فایل‌های error.tsx/not-found.tsx/global-error.tsx با متن فارسی اضافه کنید.'
    } else {
      Add-Check 'FE-ERROR-PAGES-OK' 'فرانت‌اند' 'صفحات خطای سفارشی (error/not-found/global-error) موجودند' ''
    }
  }

  # ---------- ۲-۸ کد استفاده‌نشده ----------
  Write-Report ''
  Write-Report '۲-۸) توابع/خروجی‌های استفاده‌نشده:'
  if ($null -ne $dead) {
    $deadItems = Get-JsonArray $dead 'items'
    $deadCount = Convert-ToInt (Get-JsonField $dead 'count') $deadItems.Count
    Write-Report ('    خروجی‌های صادرشده اما استفاده‌نشده (در src/lib): ' + $deadCount)
    if ($deadCount -gt 0 -and $deadItems.Count -gt 0) {
      $expList = @()
      foreach ($de in ($deadItems | Select-Object -First 12)) { $expList += ([string](Get-JsonField $de 'name') + ' @ ' + (Get-RelPath ([string](Get-JsonField $de 'file'))) + ':' + (Convert-ToInt (Get-JsonField $de 'line') 0)) }
      Write-Report ('      ' + ($expList -join ' ; '))
      $de0 = $deadItems[0]
      Add-Issue -Id 'CODE-DEAD-EXPORTS' -Severity 'LOW' -Area 'کیفیت کد' -Title ($deadCount.ToString() + ' تابع/خروجی استفاده‌نشده در src/lib وجود دارد') -File ([string](Get-JsonField $de0 'file')) -Line (Convert-ToInt (Get-JsonField $de0 'line') 0) -Problem ('خروجی‌های بدون استفاده: ' + (($deadItems | Select-Object -First 10 | ForEach-Object { [string](Get-JsonField $_ 'name') }) -join ', ')) -Cause 'کدهای قدیمی/برنامه‌ریزی‌شده که هنوز به رابط کاربری وصل نشده‌اند.' -Impact 'حجم کد اضافه و سردرگمی دربارهٔ «واقعی بودن» قابلیت‌ها؛ ممکن است نشانهٔ قابلیت نیمه‌کاره باشد.' -Fix 'هر خروجی را بررسی کنید: اگر قابلیت واقعی پشت آن است به UI/API وصل کنید؛ در غیر این صورت حذف کنید.'
    }
  } else { Write-Report '    اطلاعات در دسترس نیست.' }

  # ---------- ۲-۹ اسرار ----------
  Write-Report ''
  Write-Report '۲-۹) اسکن اسرار و مقادیر حساس در کد (فقط مکان و نوع — هیچ مقداری چاپ/ذخیره نمی‌شود):'
  if ($null -ne $secrets) {
    $secretHits = Get-JsonArray $secrets 'hits'
    $fallback = Get-JsonField $secrets 'fallbackSecret'
    $envExDef = Convert-ToBool (Get-JsonField $secrets 'envExampleDefault')
    $envExAuth = Convert-ToBool (Get-JsonField $secrets 'envExampleHasAuthKey')
    Write-Report ('    الگوهای محرمانه شناسایی‌شده در کد: ' + $secretHits.Count + ' مورد (الگوها: private-key, openai/anthropic/google/github/aws token, jwt-literal, password-literal, seed hash, secret-literal)')
    foreach ($sh in ($secretHits | Select-Object -First 15)) {
      Write-Report ('      - ' + [string](Get-JsonField $sh 'kind') + ' @ ' + (Get-RelPath ([string](Get-JsonField $sh 'file'))) + ':' + (Convert-ToInt (Get-JsonField $sh 'line') 0))
    }
    $realSecretKinds = @('private-key', 'openai-key', 'anthropic-key', 'google-api-key', 'github-token', 'aws-access-key', 'jwt-literal', 'secret-literal')
    $realHits = @($secretHits | Where-Object { $realSecretKinds -contains [string](Get-JsonField $_ 'kind') })
    if ($realHits.Count -gt 0) {
      $rh0 = $realHits[0]
      Add-Issue -Id 'SEC-HARDCODED-KEY' -Severity 'CRITICAL' -Area 'امنیت' -Title ('کلید/توکن واقعی ثابت در کد: ' + $realHits.Count + ' مورد') -File ([string](Get-JsonField $rh0 'file')) -Line (Convert-ToInt (Get-JsonField $rh0 'line') 0) -Problem ('الگوی کلید/توکن واقعی در کد یافت شد (' + (($realHits | Select-Object -First 5 | ForEach-Object { [string](Get-JsonField $_ 'kind') + ' @ ' + (Get-RelPath ([string](Get-JsonField $_ 'file'))) + ':' + (Convert-ToInt (Get-JsonField $_ 'line') 0) }) -join ' ; ') + '). مقدار هرگز چاپ نمی‌شود.') -Cause 'کلید به‌جای متغیر محیطی داخل سورس نوشته شده.' -Impact 'هر کسی با دسترسی به کد/مخزن می‌تواند از کلید استفاده کند و هزینه ایجاد کند.' -Fix 'کلید را فوراً در سرویس ارائه‌دهنده باطل/بچرخانید (rotate) و فقط از طریق متغیر محیطی بخوانید.'
    } else {
      Write-Report '    → هیچ کلید API واقعی (sk-..., AIza..., gh*_..., AKIA..., کلید خصوصی، JWT) در کد پیدا نشد.'
    }
    $loginCreds = @($secretHits | Where-Object { [string](Get-JsonField $_ 'kind') -eq 'password-literal' })
    $seedHashes = @($secretHits | Where-Object { [string](Get-JsonField $_ 'kind') -eq 'seed-hash-call' })
    if ($loginCreds.Count -gt 0) {
      $lc0 = $loginCreds[0]
      Add-Issue -Id 'SEC-DEMO-CREDS-IN-UI' -Severity 'HIGH' -Area 'امنیت' -Title 'اطلاعات ورود نمونه/آزمایشی در کد صفحهٔ ورود' -File ([string](Get-JsonField $lc0 'file')) -Line (Convert-ToInt (Get-JsonField $lc0 'line') 0) -Problem ('در کد صفحهٔ ورود نام کاربری/رمز ورود نمونه به‌صورت ثابت وجود دارد (' + $loginCreds.Count + ' مورد؛ مقادیر نمایش داده نمی‌شوند). این حساب‌ها در دیتابیس نیز فعال‌اند (بخش ۴/۵).') -Cause 'قابلیت «ورود سریع نمونه» برای نمایش/توسعه اضافه شده و حذف/محدود نشده.' -Impact 'هر بازدیدکنندهٔ نسخهٔ عمومی می‌تواند با حساب admin/teacher/student نمونه وارد شود و به داده‌ها و پنل مدیریت دسترسی پیدا کند.' -Fix 'قبل از انتشار عمومی: دکمه‌های ورود نمونه را فقط در محیط توسعه نمایش دهید (NODE_ENV !== production) یا حذف کنید؛ رمز/فعال بودن حساب‌های نمونه را در تولید غیرفعال کنید؛ در راه‌اندازی تولید از seed نمونه استفاده نکنید.'
    }
    if ($seedHashes.Count -gt 0) {
      $sh0 = $seedHashes[0]
      Add-Issue -Id 'SEC-SEED-DEFAULT-PASSWORDS' -Severity 'HIGH' -Area 'امنیت' -Title 'رمزهای پیش‌فرض حساب‌های نمونه در seed تعریف شده است' -File ([string](Get-JsonField $sh0 'file')) -Line (Convert-ToInt (Get-JsonField $sh0 'line') 0) -Problem ('در ' + [string](Get-JsonField $sh0 'file') + ' برای حساب‌های نمونه رمز ثابت هش می‌شود (' + $seedHashes.Count + ' حساب). این رمزها همان رمزهای نمایش‌داده‌شده در دکمه‌های ورود نمونه هستند.') -Cause 'seed نمونه برای محیط توسعه.' -Impact 'اگر seed در محیط عمومی اجرا شود یا این حساب‌ها باقی بمانند، دسترسی مدیریتی با رمزهای عمومی ممکن است.' -Fix 'seed را فقط برای توسعه نگه دارید؛ در تولید رمزهای تصادفی/غیرفعال و در صورت نیاز حذف این حساب‌ها؛ یا رمزها را از متغیر محیطی بخوانید.'
    }
    if ($null -ne $fallback) {
      $fbFile = [string](Get-JsonField $fallback 'file')
      $fbLine = Convert-ToInt (Get-JsonField $fallback 'line') 0
      $fbLen = Convert-ToInt (Get-JsonField $fallback 'length') 0
      Write-Report ('    AUTH_SECRET پیش‌فرض توسعه در کد: ' + $fbFile + ':' + $fbLine + ' (طول: ' + $fbLen + ' کاراکتر؛ مقدار چاپ نمی‌شود) | .env.example شامل AUTH_SECRET: ' + $(if ($envExAuth) { 'بله' } else { 'خیر' }) + $(if ($envExDef) { ' (همان مقدار پیش‌فرض!)' } else { '' }))
      if ($fbLen -gt 0) {
        Add-Issue -Id 'SEC-AUTH-SECRET-FALLBACK' -Severity 'CRITICAL' -Area 'امنیت' -Title 'AUTH_SECRET پیش‌فرض و شناخته‌شده در کد به‌عنوان جایگزین وجود دارد' -File $fbFile -Line $fbLine -Problem ('در کد اگر متغیر محیطی AUTH_SECRET تنظیم نشده باشد، از یک رشتهٔ ثابت شناخته‌شده (طول ' + $fbLen + ' کاراکتر) برای امضای JWT استفاده می‌شود. مقدار در گزارش چاپ نمی‌شود، اما در سورس قابل خواندن است.') -Cause 'راحتی توسعه/نمایش بدون تنظیم env.' -Impact 'اگر برنامه بدون AUTH_SECRET واقعی اجرا/منتشر شود، هر کسی با خواندن سورس می‌تواند توکن JWT معتبر برای هر کاربر (از جمله admin) جعل کند → دسترسی کامل غیرمجاز.' -Fix 'در نبود AUTH_SECRET در محیط تولید، برنامه باید خطا بدهد و بالا نیاید (fail-fast)؛ در کد فقط در NODE_ENV=development مقدار پیش‌فرض باقی بماند. /api/health نیز همین هشدار (auth_secret_default) را می‌دهد — در تولید آن را به خطا تبدیل کنید.'
      }
      if ($envExDef) {
        Add-Issue -Id 'SEC-ENV-EXAMPLE-DEFAULT-SECRET' -Severity 'MEDIUM' -Area 'امنیت' -Title 'مقدار پیش‌فرض AUTH_SECRET در .env.example قرار داده شده' -File '.env.example' -Problem 'مقدار AUTH_SECRET در .env.example همان مقدار پیش‌فرض تعبیه‌شده در کد است (مقدار چاپ نمی‌شود).' -Cause 'نمونه‌سازی از مقدار پیش‌فرض توسعه.' -Impact 'کاربر ممکن است .env.example را کپی کند و بدون تغییر AUTH_SECRET به تولید برود → جعل توکن JWT.' -Fix 'در .env.example مقدار را خالی بگذارید (AUTH_SECRET=) یا توضیح دهید «مقدار تصادفی ۳۲ بایتی قرار دهید».'
      }
    }
  }

  # ---------- ۲-۱۰ SQL و امنیت کد ----------
  Write-Report ''
  Write-Report '۲-۱۰) پرس‌وجوهای دیتابیس و الگوهای امنیتی کد:'
  if ($null -ne $sqlInterp) {
    $sqlItems = Get-JsonArray $sqlInterp 'items'
    $sqlCount = Convert-ToInt (Get-JsonField $sqlInterp 'count') $sqlItems.Count
    Write-Report ('    الگوهای SQL با رشتهٔ قالب (template literal دارای متغیر): ' + $sqlCount + ' مورد')
    if ($sqlItems.Count -gt 0) {
      $sl = @()
      foreach ($qi in ($sqlItems | Select-Object -First 10)) { $sl += ((Get-RelPath ([string](Get-JsonField $qi 'file'))) + ':' + (Convert-ToInt (Get-JsonField $qi 'line') 0)) }
      Write-Report ('      مکان‌ها: ' + ($sl -join ' ; '))
      Write-Report ('      نمونه: ' + (($sqlItems | Select-Object -First 3 | ForEach-Object { [string](Get-JsonField $_ 'snippet') }) -join ' | '))
      $q0 = $sqlItems[0]
      Add-Issue -Id 'SEC-SQL-TEMPLATE-REVIEW' -Severity 'LOW' -Area 'امنیت' -Title ('استفاده از رشتهٔ قالب برای ساخت بخش‌های SQL — نیازمند بازبینی امنیتی: ' + $sqlCount + ' مورد') -File ([string](Get-JsonField $q0 'file')) -Line (Convert-ToInt (Get-JsonField $q0 'line') 0) -Problem ('در ' + $sqlCount + ' جا SQL با template literal ساخته می‌شود (نمونه مکان‌ها: ' + (($sl | Select-Object -First 6) -join ' ; ') + '). الگوها عمدتاً ساخت WHERE/ORDER/COUNT از فهرست‌های داخلی هستند، اما این الگو باید برای پارامترهای ? بررسی شود.') -Cause 'ساخته‌شدن بخش‌های ساختاری کوئری با رشتهٔ پویا در لایهٔ دسترسی به داده.' -Impact 'در بررسی خودکار ورود مستقیم مقدار کاربر تشخیص داده نشد؛ اما هر تغییر آینده می‌تواند این الگو را به تزریق SQL تبدیل کند و امنیت دادهٔ کاربران را تهدید کند.' -Fix 'برای بخش‌های پویا از فهرست سفید ثابت (whitelist) برای نام ستون/جهت مرتب‌سازی استفاده کنید و همهٔ مقادیر را با ? پاس دهید؛ برای این الگوها تست امنیتی اضافه کنید.'
    } else {
      Add-Check 'SEC-SQL-TEMPLATE-OK' 'امنیت' 'هیچ SQL رشته‌قالبی با متغیر در کد یافت نشد' ''
    }
  }
  if ($null -ne $security) {
    $ssDetail = Get-JsonArray $security 'selectStarUsersDetail'
    $ssPlain = Get-JsonArray $security 'selectStarUsers'
    $pwLeak = $false
    foreach ($ss in $ssDetail) { if (Convert-ToBool (Get-JsonField $ss 'passwordHashInResponseBlock')) { $pwLeak = $true } }
    Write-Report ('    SELECT * FROM users: ' + $ssPlain.Count + ' مورد' + $(if ($ssPlain.Count -gt 0) { ' (' + ($ssPlain -join ', ') + ')' } else { '' }) + ' | افشای password_hash در بلوک پاسخ: ' + $(if ($pwLeak) { 'بله!' } else { 'تشخیص داده نشد' }))
    if ($pwLeak) {
      Add-Issue -Id 'SEC-PASSWORD-HASH-LEAK' -Severity 'CRITICAL' -Area 'امنیت' -Title 'احتمال برگشت hash رمز عبور در پاسخ API' -File ([string](Get-JsonField $ssDetail[0] 'file')) -Problem 'پرس‌وجوی SELECT * FROM users و وجود password_hash در بلوک پاسخ همان فایل دیده شد.' -Cause 'برگرداندن مستقیم ردیف users در پاسخ.' -Impact 'افشای hash رمز عبور همهٔ کاربران → شکستن آفلاین رمزها.' -Fix 'فقط ستون‌های لازم را در SELECT بنویسید (بدون password_hash) و تست‌های API را برای نبود این فیلد اضافه کنید.'
    } elseif ($ssPlain.Count -gt 0) {
      Add-Issue -Id 'SEC-SELECT-STAR-USERS' -Severity 'MEDIUM' -Area 'امنیت' -Title 'استفاده از SELECT * FROM users در مسیر مدیریتی' -File ([string]$ssPlain[0]) -Line 14 -Problem ('در ' + [string]$ssPlain[0] + ' کوئری SELECT * FROM users اجرا می‌شود (هرچند بلوک پاسخ فعلی فیلد password_hash را برنمی‌گرداند). این خط برای بازبینی انسانی مشخص شده است.') -Cause 'واکشی ردیف کامل سپس انتخاب دستی فیلدها.' -Impact 'هر تغییر آینده (مثلاً return مستقیم ردیف یا log کردن آن) می‌تواند password_hash را لو دهد؛ اصل کمترین دسترسی رعایت نمی‌شود.' -Fix 'ستون‌های لازم را صریح در SELECT بنویسید و password_hash را از اساس واکشی نکنید.'
    }
    $authSec = Get-JsonField $security 'auth'
    if ($null -ne $authSec) {
      Write-Report ('    کوکی نشست (کد): httpOnly=' + [string](Get-JsonField $authSec 'hasCookieHttpOnly') + ' | SameSite=None=' + [string](Get-JsonField $authSec 'hasSameSiteNone') + ' | SameSite=Lax=' + [string](Get-JsonField $authSec 'hasSameSiteLax') + ' | Secure=' + [string](Get-JsonField $authSec 'hasSecure') + ' | Partitioned=' + [string](Get-JsonField $authSec 'hasPartitioned') + ' | Bearer=' + [string](Get-JsonField $authSec 'hasBearer') + ' | X-Lingua-Token=' + [string](Get-JsonField $authSec 'hasXTokenHeader') + ' | توکن در query=' + [string](Get-JsonField $authSec 'hasQueryToken') + ' | token_version=' + [string](Get-JsonField $authSec 'hasTokenVersion') + ' | bcrypt=' + [string](Get-JsonField $authSec 'hasBcrypt') + ' | طول نشست(روز)=' + [string](Convert-ToInt (Get-JsonField $authSec 'sessionDays') 0))
      if (Convert-ToBool (Get-JsonField $authSec 'hasQueryToken')) {
        Add-Issue -Id 'SEC-TOKEN-IN-QUERY' -Severity 'MEDIUM' -Area 'امنیت' -Title 'پذیرش توکن نشست در پارامتر query (?token=)' -File 'src/lib/auth.ts' -Problem 'کد توکن نشست را علاوه بر هدر/کوکی از پارامتر URL «?token=» هم می‌پذیرد (راهکار جایگزین برای پروکسی‌هایی که هدرها را حذف می‌کنند).' -Cause 'پشتیبانی از سناریوی E2B/پروکسی.' -Impact 'توکن در URL ممکن است در لاگ‌های دسترسی پروکسی/سرور، تاریخچهٔ مرورگر یا Referer ثبت شود و لو برود (طول عمر نشست ۷ روز است).' -Fix 'در صورت امکان این مسیر را فقط برای مسیرهای خاص/پروکسی فعال کنید، توکن‌های query را کوتاه‌عمر کنید و در لاگ‌ها پارامتر token را حذف کنید؛ مهاجرت به فقط هدر/کوکی را در اولویت قرار دهید.'
      }
      if (-not (Convert-ToBool (Get-JsonField $authSec 'hasTokenVersion'))) {
        Add-Issue -Id 'SEC-TOKEN-REVOKE' -Severity 'MEDIUM' -Area 'امنیت' -Title 'امکان ابطال توکن JWT پس از خروج/تغییر رمز وجود ندارد' -File 'src/lib/auth.ts' -Problem 'در کد سازوکار token_version/ابطال توکن شناسایی نشد.' -Cause 'JWT بدون لیست ابطال.' -Impact 'توکن دزدیده‌شده تا پایان عمر (۷ روز) معتبر می‌ماند حتی پس از خروج کاربر.' -Fix 'فیلد token_version در جدول users + بررسی آن در اعتبارسنجی نشست اضافه کنید و پس از خروج/تغییر رمز آن را افزایش دهید.'
      }
      if (-not (Convert-ToBool (Get-JsonField $authSec 'hasBcrypt'))) {
        Add-Issue -Id 'SEC-PASSWORD-HASH' -Severity 'HIGH' -Area 'امنیت' -Title 'هش امن رمز عبور (bcrypt/argon2) در کد تشخیص داده نشد' -File 'src/lib/auth.ts' -Problem 'در src/lib/auth.ts الگوی bcrypt/argon2 دیده نشد.' -Cause 'احتمالاً هش ساده یا پیاده‌سازی دیگر.' -Impact 'در صورت افشای دیتابیس، رمزهای کاربران سریع شکسته می‌شوند.' -Fix 'از bcrypt (هزینه ۱۰-۱۲) یا argon2id استفاده کنید.'
      }
    }
    $mw = Get-JsonField $security 'middleware'
    $apiSec = Get-JsonField $security 'api'
    $nextSec = Get-JsonField $security 'nextConfig'
    if ($null -ne $mw) {
      Write-Report ('    middleware: بررسی JWT=' + [string](Get-JsonField $mw 'hasJwtVerify') + ' | محافظت admin=' + [string](Get-JsonField $mw 'guardsAdmin') + ' | محافظت teacher=' + [string](Get-JsonField $mw 'guardsTeacher') + ' | CORS wildcard(*)= ' + [string](Get-JsonField $mw 'corsWildcard') + ' | allow-credentials=' + [string](Get-JsonField $mw 'allowsCredentials'))
      if ((Convert-ToBool (Get-JsonField $mw 'corsWildcard')) -and (Convert-ToBool (Get-JsonField $mw 'allowsCredentials'))) {
        Add-Issue -Id 'SEC-CORS-CREDS' -Severity 'HIGH' -Area 'امنیت' -Title 'CORS با اجازهٔ همهٔ مبدأها همراه با credentials' -File 'src/middleware.ts' -Problem 'Access-Control-Allow-Origin: * همراه با Access-Control-Allow-Credentials فعال است.' -Cause 'پیکربندی کلی CORS.' -Impact 'هر سایتی می‌تواند با اعتبارنامهٔ کاربر درخواست بزند.' -Fix 'مبدأها را به دامنهٔ خودی محدود کنید یا credentials را غیرفعال کنید.'
      } elseif (Convert-ToBool (Get-JsonField $mw 'corsWildcard')) {
        Write-Report '    نکته: CORS برای همهٔ مبدأها (*) باز است، اما بدون allow-credentials؛ احراز هویت مبتنی بر کوکی httpOnly و توکن صریح است (کوکی بین‌مبدأ ساده ارسال نمی‌شود) — ریسک فعلی محدود است، اما در انتشار عمومی بهتر است به دامنهٔ مشخص محدود شود.'
      }
    }
    if ($null -ne $apiSec) {
      Write-Report ('    لایهٔ API: no-store=' + [string](Get-JsonField $apiSec 'hasNoStore') + ' | محدودیت نرخ=' + [string](Get-JsonField $apiSec 'hasRateLimit') + ' | بررسی مسیر درخواست=' + [string](Get-JsonField $apiSec 'hasGuardRequestPath') + ' | سطل‌های نرخ در حافظه=' + [string](Get-JsonField $apiSec 'rateBucketsInMemory'))
      if (Convert-ToBool (Get-JsonField $apiSec 'rateBucketsInMemory')) {
        Add-Issue -Id 'PERF-RATELIMIT-INMEMORY' -Severity 'MEDIUM' -Area 'کارایی/امنیت' -Title 'محدودیت نرخ درخواست‌ها در حافظهٔ پروسه است (در چند نمونه کار نمی‌کند)' -File 'src/lib/api.ts' -Problem 'محدودیت نرخ (ورود، ثبت‌نام، tutor و ...) با Map درون‌حافظه‌ای پیاده شده است. با چند نمونه/ری‌استارت سرور، شمارنده‌ها از بین می‌روند یا مشترک نیستند.' -Cause 'پیاده‌سازی ساده بدون ذخیره‌ساز مشترک (Redis/DB).' -Impact 'در مقیاس افقی (چند replica) یا پس از هر ری‌استارت، محافظت brute-force قابل دور زدن است.' -Fix 'برای انتشار عمومی چندنمونه‌ای، محدودیت نرخ را به Redis/DB منتقل کنید (یا حداقل در حالت تک‌نمونه مستند کنید).'
      }
    }
    if ($null -ne $nextSec) {
      Write-Report ('    هدرهای امنیتی next.config: frame-ancestors=' + [string](Get-JsonField $nextSec 'frameAncestors') + ' | nosniff=' + [string](Get-JsonField $nextSec 'nosniff') + ' | Referrer-Policy=' + [string](Get-JsonField $nextSec 'referrerPolicy') + ' | Permissions-Policy=' + [string](Get-JsonField $nextSec 'permissionsPolicy') + ' | poweredByHeader=false=' + [string](Get-JsonField $nextSec 'poweredByHeaderFalse') + ' | no-cache HTML=' + [string](Get-JsonField $nextSec 'htmlNoCache'))
      if (-not (Convert-ToBool (Get-JsonField $nextSec 'nosniff')) -or -not (Convert-ToBool (Get-JsonField $nextSec 'frameAncestors'))) {
        Add-Issue -Id 'SEC-HEADERS' -Severity 'MEDIUM' -Area 'امنیت' -Title 'هدرهای امنیتی پایه در next.config کامل نیست' -File 'next.config.ts' -Problem 'X-Content-Type-Options یا CSP frame-ancestors در next.config به‌طور کامل تعریف نشده.' -Cause 'پیکربندی headers ناقص.' -Impact 'افزایش ریسک clickjacking/MIME sniffing.' -Fix 'هدرهای nosniff، Referrer-Policy، X-Frame-Options/frame-ancestors و HSTS (در HTTPS) را در next.config اضافه کنید.'
      }
    }
  }

  # ---------- ۲-۱۱ حافظه و کارایی ----------
  Write-Report ''
  Write-Report '۲-۱۱) ریسک‌های حافظه/کارایی (تحلیل ایستا):'
  if ($null -ne $perf) {
    $syncFs = Get-JsonArray $perf 'syncFsInApi'
    $syncFsCount = Convert-ToInt (Get-JsonField $perf 'syncFsInApiCount') $syncFs.Count
    $prepareFiles = Get-JsonArray $perf 'prepareInLoopFiles'
    $moduleMaps = Get-JsonArray $perf 'moduleMaps'
    $intervals = Get-JsonArray $perf 'setIntervals'
    Write-Report ('    fs همگام در API: ' + $syncFsCount + ' | فایل‌های دارای الگوی prepare در حلقه: ' + $prepareFiles.Count + ' | Map/Set سطح ماژول: ' + $moduleMaps.Count + ' | setInterval: ' + $intervals.Count)
    if ($syncFs.Count -gt 0) {
      $s0 = $syncFs[0]
      Add-Issue -Id 'PERF-SYNC-FS' -Severity 'MEDIUM' -Area 'کارایی' -Title 'خواندن/نوشتن همگام فایل در مسیرهای API (مسدودکننده)' -File ([string](Get-JsonField $s0 'file')) -Line (Convert-ToInt (Get-JsonField $s0 'line') 0) -Problem ('در ' + $syncFsCount + ' نقطه در مسیر API از توابع همگام fs استفاده می‌شود.') -Cause 'سادگی پیاده‌سازی.' -Impact 'هر درخواست، حلقهٔ رویداد Node را مسدود می‌کند و تحت بار هم‌زمان پاسخ‌ها کند می‌شوند.' -Fix 'از fs.promises یا کش‌کردن نتیجه در حافظه (با TTL) استفاده کنید.'
    }
    if ($prepareFiles.Count -gt 0) {
      Write-Report ('    فایل‌های دارای الگوی prepare در حلقه (بررسی دستی): ' + (($prepareFiles | Select-Object -First 12) -join ' ; '))
      Add-Issue -Id 'PERF-PREPARE-IN-LOOP' -Severity 'LOW' -Area 'کارایی' -Title ('الگوی آماده‌سازی statement داخل حلقه در ' + $prepareFiles.Count + ' فایل (بررسی دستی لازم)') -File ([string]$prepareFiles[0]) -Problem ('الگوی .prepare( نزدیک به forEach/map/for در این فایل‌ها دیده شد: ' + (($prepareFiles | Select-Object -First 10) -join ' ; ') + '. بخشی از این موارد ممکن است false positive باشد (prepare بیرون از حلقه اما در محدودهٔ ۸۰۰ کاراکتری).') -Cause 'کامپایل مکرر SQL یا صرفاً نزدیکی متنی.' -Impact 'در صورت واقعی بودن، هر تکرار حلقه یک prepare اضافه انجام می‌دهد و تحت بار زیاد CPU مصرف می‌کند.' -Fix 'statement را یک بار بیرون از حلقه prepare و در حلقه فقط run/get/all با پارامتر صدا بزنید.'
    }
    if ($moduleMaps.Count -gt 0) {
      foreach ($mm in $moduleMaps) {
        $capped = Convert-ToBool (Get-JsonField $mm 'capped')
        Write-Report ('    Map/Set سطح ماژول: ' + [string](Get-JsonField $mm 'name') + ' @ ' + (Get-RelPath ([string](Get-JsonField $mm 'file'))) + ':' + (Convert-ToInt (Get-JsonField $mm 'line') 0) + ' — سقف/پاک‌سازی: ' + $(if ($capped) { 'دارد' } else { 'نامشخص' }))
        if (-not $capped) {
          Add-Issue -Id 'PERF-UNBOUNDED-MAP' -Severity 'MEDIUM' -Area 'کارایی' -Title ('نگهداری داده در ' + [string](Get-JsonField $mm 'name') + ' سطح ماژول بدون سقف/پاک‌سازی مشخص') -File ([string](Get-JsonField $mm 'file')) -Line (Convert-ToInt (Get-JsonField $mm 'line') 0) -Problem 'یک Map/Set در سطح ماژول نگه‌داری می‌شود که الگوی حذف/سقف‌گذاری آن در همان فایل تشخیص داده نشد.' -Cause 'کش/محدودکنندهٔ ساده در حافظه.' -Impact 'در اجرای طولانی‌مدت با کاربران زیاد، رشد حافظه (memory leak) رخ می‌دهد.' -Fix 'سقف اندازه (حذف قدیمی‌ترین‌ها) و پاک‌سازی دوره‌ای (TTL) اضافه کنید؛ برای چند نمونه از Redis استفاده کنید.'
        }
      }
    }
    if ($intervals.Count -gt 0) {
      $intl = @()
      foreach ($iv in $intervals) { $intl += ((Get-RelPath ([string](Get-JsonField $iv 'file'))) + ' — clearInterval: ' + $(if (Convert-ToBool (Get-JsonField $iv 'hasClear')) { 'دارد' } else { 'ندارد!' })) }
      Write-Report ('    setInterval: ' + ($intl -join ' ; '))
      foreach ($iv2 in $intervals) {
        if (-not (Convert-ToBool (Get-JsonField $iv2 'hasClear'))) {
          Add-Issue -Id 'PERF-INTERVAL-NOCLEAR' -Severity 'LOW' -Area 'کارایی' -Title 'setInterval بدون clearInterval متناظر' -File ([string](Get-JsonField $iv2 'file')) -Problem 'یک setInterval در کد هست که clear شدن آن در همان فایل دیده نشد.' -Cause 'فراموشی پاک‌سازی تایمر.' -Impact 'تایمر پس از unmount/پایان کار ادامه می‌یابد (نشت حافظه/کار اضافه).' -Fix 'شناسهٔ تایمر را ذخیره و در cleanup (clearInterval) پاک کنید.'
        }
      }
    }
  }
  if ($null -ne $dbSchema) {
    $migVersions = Get-JsonArray $dbSchema 'migrationVersions'
    $maxMig = Convert-ToInt (Get-JsonField $dbSchema 'maxMigration') 0
    Write-Report ('    طرح دیتابیس در کد (src/lib/db/schema.ts): ' + (Convert-ToInt (Get-JsonField $dbSchema 'schemaTableCount') 0) + ' جدول، نسخه‌های مهاجرت=[' + ($migVersions -join ', ') + '] (آخرین: ' + $maxMig + ')')
    if ($null -ne $script:DbProbe) {
      $dbVer = Convert-ToInt (Get-JsonField $script:DbProbe 'userVersion') -1
      if ($dbVer -ge 0 -and $maxMig -gt 0 -and $dbVer -lt $maxMig) {
        Add-Issue -Id 'DB-MIGRATION-PENDING' -Severity 'HIGH' -Area 'دیتابیس' -Title ('نسخهٔ دیتابیس (' + $dbVer + ') از نسخهٔ کد (' + $maxMig + ') عقب‌تر است') -File '.data/lingua.db' -Problem ('user_version دیتابیس ' + $dbVer + ' است در حالی که کد تا مهاجرت ' + $maxMig + ' را می‌شناسد.') -Cause 'مهاجرت‌های جدید هنوز روی این فایل اجرا نشده‌اند.' -Impact 'کوئری‌ها به جدول/ستون‌های جدید خطا می‌دهند یا قابلیت‌های جدید کار نمی‌کنند.' -Fix 'با راه‌اندازی مجدد برنامه/اجرای مهاجرت‌ها دیتابیس را به‌روز کنید و ابتدا نسخهٔ پشتیبان بگیرید.'
      }
    }
  }
}
