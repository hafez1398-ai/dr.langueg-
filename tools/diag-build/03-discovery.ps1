
# ---------------------------------------------------------------------------
#  فاز ۰ — پیدا کردن پروژه، ابزارها و اجرای پروب‌های Node
# ---------------------------------------------------------------------------
function Find-ProjectRootAndPrepare {
  Write-Banner 'فاز ۰: پیدا کردن پروژه، ابزارها و پروب‌های Node'
  $found = Find-ProjectRoots $ProjectPath
  if ($ProjectPath -and -not (Test-Path -LiteralPath $ProjectPath -PathType Container)) {
    Write-Host ('  مسیر داده‌شده وجود ندارد: ' + $ProjectPath) -ForegroundColor Yellow
  }
  if ($found.Count -eq 0) {
    Write-Host '  هیچ پوشهٔ پروژه‌ای پیدا نشد.' -ForegroundColor Red
    return $false
  }
  $best = $found[0]
  if ($ProjectPath -and (Test-Path -LiteralPath $ProjectPath -PathType Container)) {
    foreach ($c in $found) {
      if ($c.Path.Equals((Resolve-Path -LiteralPath $ProjectPath).Path, [System.StringComparison]::OrdinalIgnoreCase)) { $best = $c; break }
    }
  }
  if ($best.Score -lt 4) {
    Write-Host ('  پوشهٔ مشکوک به پروژه: ' + $best.Path + ' (امتیاز: ' + $best.Score + ')') -ForegroundColor Yellow
    return $false
  }
  $script:Root = $best.Path
  # بارگذاری زودهنگام envها تا Get-DbPath (برای پروب دیتابیس) DATABASE_PATH را ببیند
  try {
    $script:EnvDev = Merge-EnvMaps @('.env', '.env.local', '.env.development', '.env.development.local', '.env.example')
    $script:EnvProd = Merge-EnvMaps @('.env', '.env.local', '.env.production', '.env.production.local', '.env.example')
    $script:DefaultAuthSecret = Get-DefaultAuthSecretFromSource
  } catch { }
  Write-Host ('  پروژه: ' + $script:Root + '  (امتیاز تشخیص: ' + $best.Score + ' — ' + $best.Notes + ')') -ForegroundColor Cyan
  $other = @($found | Where-Object { $_.Path -ne $script:Root -and $_.Score -ge 5 } | Select-Object -First 5)
  if ($other.Count -gt 0) {
    Write-Host '  سایر پوشه‌های مشکوک به پروژه (نادیده گرفته شدند):' -ForegroundColor DarkGray
    foreach ($o in $other) { Write-Host ('    - ' + $o.Path + ' (امتیاز ' + $o.Score + ')') -ForegroundColor DarkGray }
  }
  return $true
}

function Invoke-NodeProbes {
  $nodeExe = Get-NodeRunner
  if (-not $nodeExe) {
    Add-Issue -Id 'DIAG-NODE-MISSING' -Severity 'MEDIUM' -Area 'ابزار' -Title 'Node.js در PATH پیدا نشد' -File 'package.json' -Problem 'اسکریپت برای تحلیل ایستای کد و بررسی دیتابیس به Node.js نیاز دارد و این ابزار پیدا نشد.' -Cause 'Node.js نصب نیست یا در PATH نیست.' -Impact 'بخش‌هایی از تحلیل (اسکن کد، دیتابیس SQLite) اجرا نشد؛ فقط بررسی‌های سادهٔ متنی و HTTP انجام شد.' -Fix 'Node.js 22 LTS را نصب کنید و پنجرهٔ PowerShell را دوباره باز کنید، سپس اسکریپت را دوباره اجرا کنید.'
    return
  }
  $v = Invoke-Proc -FileName $nodeExe -Arguments @('-v') -TimeoutMs 10000
  $nodeVer = ([string]$v.StdOut).Trim()
  Write-Host ('  Node: ' + $nodeVer + '  (' + $nodeExe + ')') -ForegroundColor DarkGray
  if (-not (Test-Path -LiteralPath (Join-PathParts $script:Root 'node_modules/better-sqlite3') -PathType Container)) {
    Write-Host '  توجه: node_modules/better-sqlite3 پیدا نشد — پروب دیتابیس احتمالاً ناموفق خواهد بود.' -ForegroundColor Yellow
  }
  Write-Host '  اجرای پروب تحلیل ایستای کد (فقط‌خواندنی) ...' -ForegroundColor DarkGray
  $r1 = Invoke-NodeProbeFile -Code $script:ProbeStaticCode -ProbeArgs @($script:Root) -Name 'lingua-static-probe' -TimeoutMs 90000
  if ($r1.Ok) { $script:Static = $r1.Json }
  else {
    Write-Host ('  پروب ایستا ناموفق: ' + (Get-ShortText (Protect-Secrets ($r1.Error + ' ' + $r1.StdErr)) 200)) -ForegroundColor Yellow
    $t = $null
    if ($r1.Raw) {
      $idx = ([string]$r1.Raw).IndexOf('{')
      if ($idx -ge 0) { $t = Convert-FromJsonSafe ((([string]$r1.Raw).Substring($idx) -split "`r?`n") | Where-Object { $_ -match '^\{.*\}$' } | Select-Object -First 1) }
    }
    if ($null -ne $t) { $script:Static = $t }
  }
  if ($null -ne $script:Static) {
    $ok = Get-JsonField $script:Static 'ok'
    Write-Host ('  پروب ایستا: ' + $(if (Convert-ToBool $ok) { 'موفق' } else { 'ناقص' })) -ForegroundColor DarkGray
  }
  $dbPath = Get-DbPath
  Write-Host ('  اجرای پروب دیتابیس (read-only): ' + (Get-RelPath $dbPath)) -ForegroundColor DarkGray
  $r2 = Invoke-NodeProbeFile -Code $script:ProbeDbCode -ProbeArgs @($script:Root, $dbPath) -Name 'lingua-db-probe' -TimeoutMs 90000
  if ($r2.Ok) { $script:DbProbe = $r2.Json }
  else { Write-Host ('  پروب دیتابیس ناموفق: ' + (Get-ShortText (Protect-Secrets ($r2.Error + ' ' + $r2.StdErr)) 200)) -ForegroundColor Yellow }
}

function Test-NodeModulesInstalled {
  $nm = Join-PathParts $script:Root 'node_modules'
  if (-not (Test-Path -LiteralPath $nm -PathType Container)) { return $false }
  $pkg = Join-PathParts $script:Root 'package.json'
  $pkgJson = Convert-FromJsonSafe (Read-Text $pkg)
  if ($null -eq $pkgJson) { return $true }
  $deps = Get-JsonField $pkgJson 'dependencies'
  $missing = New-Object 'System.Collections.Generic.List[string]'
  if ($null -ne $deps) {
    $names = @()
    try { $names = @($deps.PSObject.Properties | ForEach-Object { [string]$_.Name }) } catch { $names = @() }
    foreach ($d in $names) {
      if (-not $d) { continue }
      if (-not (Test-Path -LiteralPath (Join-PathParts $nm $d) -PathType Container)) { [void]$missing.Add($d) }
    }
  }
  if ($missing.Count -gt 0) { return $false }
  return $true
}

function Run-ProjectInventoryAndStack {
  Write-Banner 'بخش ۱: بررسی کامل پروژه'

  # ---- ۱-۱ ساختار پوشه‌ها و فایل‌ها ----
  $rootItems = @()
  try {
    $ri = @(Get-ChildItem -LiteralPath $script:Root -Force -ErrorAction SilentlyContinue)
    $ri = @($ri | Sort-Object -Property Name)
    $ri = @($ri | Sort-Object -Property @{ Expression = { -not $_.PSIsContainer } })
    $rootItems = $ri
  } catch { $rootItems = @() }
  $rootFolders = @($rootItems | Where-Object { $_.PSIsContainer })
  $rootFiles = @($rootItems | Where-Object { -not $_.PSIsContainer })
  $topDirs = @('src', 'public', 'docs', 'scripts', 'tests', '.data', '.next', '.git', 'node_modules', '.arena', '.github', '.vscode', '.husky', '.claude', '.cursor')
  Write-Report ''
  Write-Report '۱-۱) ساختار ریشهٔ پروژه:'
  Write-Report ('  پوشه‌های ریشه (' + $rootFolders.Count + '): ' + (($rootFolders | ForEach-Object { [string]$_.Name + '/' }) -join '  '))
  $srcNames = @()
  try { $srcNames = @(Get-ChildItem -LiteralPath (Join-PathParts $script:Root 'src') -Force -ErrorAction SilentlyContinue | ForEach-Object { [string]$_.Name }) } catch { }
  Write-Report ('  محتویات src/: ' + (($srcNames | Sort-Object) -join '  '))
  Write-Report '  فایل‌های ریشه (به‌جز پوشه‌ها):'
  foreach ($rf in $rootFiles) {
    $rel = [string]$rf.Name
    $isIgnored = $false
    if ($rel -match '^(\.env|\.env\.local|\.env\.development\.local|\.env\.production\.local)$') { $isIgnored = $true }
    if ($isIgnored) {
      $envMapTmp = Read-EnvFile ([string]$rf.FullName)
      $keyNames = @($envMapTmp.Keys | Sort-Object)
      Write-Report ('    - ' + $rel + '  (' + (Format-Size ([double]$rf.Length)) + ') — فایل env؛ فقط نام کلیدها: ' + ($keyNames -join ', ') + ' [مقادیر هرگز چاپ نمی‌شوند]')
    } else {
      Write-Report ('    - ' + $rel + '  (' + (Format-Size ([double]$rf.Length)) + ')')
    }
  }
  $srcFiles = @()
  if ($script:Static -and (Get-JsonField $script:Static 'summary')) {
    $sum = Get-JsonField $script:Static 'summary'
    $srcFiles = Get-JsonArray $script:Static 'files'
  }
  $countsByArea = @{}
  $locTotal = 0
  $srcTop = @{}
  foreach ($f in $srcFiles) {
    $rel = [string](Get-JsonField $f 'rel')
    $loc = Convert-ToInt (Get-JsonField $f 'loc') 0
    $locTotal += $loc
    if ($rel -match '^(src|tests|scripts|docs|public)/([^/]+)') { $area = [string]$matches[1]; $sub = [string]$matches[2] }
    elseif ($rel -match '^([^/]+)/([^/]+)') { $area = [string]$matches[1]; $sub = [string]$matches[2] }
    else { $area = '(ریشه)'; $sub = '' }
    if (-not $countsByArea.ContainsKey($area)) { $countsByArea[$area] = 0 }
    $countsByArea[$area] = [int]$countsByArea[$area] + 1
    if ($area -eq 'src') {
      $k2 = 'src/' + $sub
      if (-not $srcTop.ContainsKey($k2)) { $srcTop[$k2] = 0 }
      $srcTop[$k2] = [int]$srcTop[$k2] + 1
    }
  }
  Write-Report ''
  Write-Report '۱-۱-ب) شمارش فایل‌ها (فایل‌های کد/متن پروژه — بدون node_modules و .next و .git):'
  foreach ($k in ($countsByArea.Keys | Sort-Object)) {
    Write-Report ('    ' + $k + ': ' + $countsByArea[$k] + ' فایل')
  }
  Write-Report ('    جمع خطوط کد/متن: ' + $locTotal.ToString('N0') + ' خط')
  $topStr = @()
  foreach ($k in ($srcTop.Keys | Sort-Object)) { $topStr += ($k + '=' + $srcTop[$k]) }
  if ($topStr.Count -gt 0) { Write-Report ('    تفکیک src/: ' + ($topStr -join '  ')) }
  $dirsTop = @('src/app', 'src/components', 'src/lib', 'src/content', 'src/app/api', 'docs', 'scripts', 'tests', 'public')
  $dirLine = @()
  foreach ($d in $dirsTop) {
    $cc = 0
    $p = Join-PathParts $script:Root $d
    if (Test-Path -LiteralPath $p -PathType Container) {
      try { $cc = @(Get-ChildItem -LiteralPath $p -Recurse -File -ErrorAction SilentlyContinue).Count } catch { $cc = 0 }
    }
    $dirLine += ($d + '=' + $cc)
  }
  Write-Report ('    شمارش فایل واقعی در مسیرها (شامل هر پسوند): ' + ($dirLine -join '  '))

  # ---- ۱-۲ فناوری‌ها و فریم‌ورک‌ها ----
  Write-Report ''
  Write-Report '۱-۲) فناوری‌ها و فریم‌ورک‌ها (بر اساس package.json و فایل‌های تنظیمات):'
  $pkgPath = Join-PathParts $script:Root 'package.json'
  $pkg = Convert-FromJsonSafe (Read-Text $pkgPath)
  if ($null -eq $pkg) {
    Add-Issue -Id 'PKG-MISSING' -Severity 'CRITICAL' -Area 'پروژه' -Title 'package.json یافت نشد یا نامعتبر است' -File 'package.json' -Problem 'فایل package.json در ریشهٔ پروژه پیدا نشد یا قابل تجزیه نیست.' -Cause 'پروژه ناقص است یا مسیر اشتباه انتخاب شده.' -Impact 'نمی‌توان وابستگی‌ها، اسکریپت‌ها و نسخهٔ فریم‌ورک را بررسی کرد.' -Fix 'از صحیح بودن مسیر پروژه مطمئن شوید و package.json را بازیابی کنید.'
  } else {
    $pkgName = [string](Get-JsonField $pkg 'name')
    $pkgVer = [string](Get-JsonField $pkg 'version')
    Write-Report ('    نام بسته: ' + $pkgName + '  |  نسخه: ' + $pkgVer + '  |  type: ' + [string](Get-JsonField $pkg 'type') + '  |  private: ' + [string](Get-JsonField $pkg 'private') + '  |  packageManager: ' + [string](Get-JsonField $pkg 'packageManager'))
    $scripts = Get-JsonField $pkg 'scripts'
    if ($null -ne $scripts) {
      Write-Report '    اسکریپت‌های package.json:'
      try {
        foreach ($pr in $scripts.PSObject.Properties) {
          Write-Report ('      ' + [string]$pr.Name + ' => ' + [string]$pr.Value)
        }
      } catch { }
    }
    $deps = Get-JsonField $pkg 'dependencies'
    $devDeps = Get-JsonField $pkg 'devDependencies'
    $keyDeps = @('next', 'react', 'react-dom', 'typescript', 'better-sqlite3', 'jose', 'bcryptjs', 'zod', 'tailwindcss', 'vitest', 'tsx', 'framer-motion', 'recharts', 'lucide-react', 'eslint', 'postcss', 'autoprefixer')
    $installed = @{}
    $lock = Read-Text (Join-PathParts $script:Root 'package-lock.json')
    foreach ($kd in $keyDeps) {
      $decl = ''
      if ($null -ne $deps) { $p1 = $deps.PSObject.Properties[$kd]; if ($p1) { $decl = [string]$p1.Value } }
      if (-not $decl -and $null -ne $devDeps) { $p2 = $devDeps.PSObject.Properties[$kd]; if ($p2) { $decl = [string]$p2.Value } }
      if (-not $decl) { continue }
      $ip = Join-PathParts $script:Root ('node_modules/' + $kd + '/package.json')
      $iv = ''
      if (Test-Path -LiteralPath $ip -PathType Leaf) {
        $ij = Convert-FromJsonSafe (Read-Text $ip)
        if ($null -ne $ij) { $iv = [string](Get-JsonField $ij 'version') }
      } else { $iv = '(نصب نشده)' }
      $lv = ''
      if ($lock) {
        $mp = [regex]::Match($lock, '"node_modules/' + [regex]::Escape($kd) + '"\s*:\s*\{[^}]*?"version"\s*:\s*"([^"]+)"')
        if ($mp.Success) { $lv = $mp.Groups[1].Value }
      }
      Write-Report ('      ' + $kd.PadRight(16) + ' اعلام‌شده: ' + $decl.PadRight(12) + ' | نصب‌شده: ' + $iv.PadRight(14) + $(if ($lv) { ' | lock: ' + $lv } else { '' }))
    }
    $hasEngines = $null -ne (Get-JsonField $pkg 'engines')
    Write-Report ('    فیلد engines: ' + $(if ($hasEngines) { 'دارد' } else { 'ندارد (نسخهٔ Node مشخص نشده)' }))
    if (-not $hasEngines) {
      Add-Issue -Id 'CFG-NO-ENGINES' -Severity 'LOW' -Area 'تنظیمات' -Title 'محدودهٔ نسخهٔ Node در package.json تعریف نشده (engines)' -File 'package.json' -Problem 'فیلد engines وجود ندارد، پس نسخهٔ سازگار Node اعلام نشده است.' -Cause 'در زمان ساخت پروژه تعیین نشده است.' -Impact 'روی سیستم‌های دیگر ممکن است Node ناسازگار استفاده شود و خطاهای بیلد/اجرا رخ دهد.' -Fix 'در package.json اضافه شود: "engines": { "node": ">=22 <23" } (بر اساس Dockerfile که node:22 را استفاده می‌کند).'
    }
  }

  # ---- ۱-۳ وابستگی‌ها نصب‌شده؟ ----
  Write-Report ''
  Write-Report '۱-۳) وضعیت وابستگی‌ها:'
  $nmPath = Join-PathParts $script:Root 'node_modules'
  if (Test-Path -LiteralPath $nmPath -PathType Container) {
    $nmCount = 0
    try { $nmCount = @(Get-ChildItem -LiteralPath $nmPath -Directory -ErrorAction SilentlyContinue).Count } catch { $nmCount = 0 }
    $firstLevel = 0
    try { $firstLevel = @(Get-ChildItem -LiteralPath $nmPath -Directory -ErrorAction SilentlyContinue | Where-Object { $_.Name -notlike '.*' }).Count } catch { $firstLevel = 0 }
    Write-Report ('    node_modules موجود است (' + $firstLevel + ' پوشهٔ سطح اول).')
  } else {
    Write-Report '    node_modules وجود ندارد — وابستگی‌ها نصب نشده‌اند.'
    Add-Issue -Id 'DEP-NOT-INSTALLED' -Severity 'HIGH' -Area 'وابستگی' -Title 'وابستگی‌ها نصب نشده‌اند (node_modules وجود ندارد)' -File 'package.json' -Problem 'پوشهٔ node_modules در پروژه پیدا نشد.' -Cause 'هنوز npm install اجرا نشده یا node_modules حذف شده است.' -Impact 'برنامه اجرا نمی‌شود، بیلد و تست‌ها ممکن نیستند.' -Fix 'در ریشهٔ پروژه اجرا کنید: npm ci (یا npm install).'
  }
  $binsNeeded = @(
    @{ Name = 'tsc'; Path = 'node_modules/typescript/bin/tsc' },
    @{ Name = 'vitest'; Path = 'node_modules/vitest/vitest.mjs' },
    @{ Name = 'tsx'; Path = 'node_modules/tsx/dist/cli.mjs' },
    @{ Name = 'next'; Path = 'node_modules/next/dist/bin/next' }
  )
  $binsFound = @()
  $binsMissing = @()
  foreach ($b in $binsNeeded) {
    $bp = Join-PathParts $script:Root $b.Path
    if (Test-Path -LiteralPath $bp -PathType Leaf) { $binsFound += $b.Name } else { $binsMissing += $b.Name }
  }
  Write-Report ('    باینری‌های ابزار: موجود=[' + ($binsFound -join ', ') + ']  ناموجود=[' + ($binsMissing -join ', ') + ']')
  $nativeOk = $false
  if ($nodeExeForNative = Get-NodeRunner) {
    $nmCheck = Invoke-NodeProbeFile -Code "try{const p=require('path');const r=require('module').createRequire(p.join(process.argv[2],'package.json'));const D=r('better-sqlite3');const db=new D(':memory:');db.prepare('select 1 as x').get();db.close();console.log(JSON.stringify({ok:true}));}catch(e){console.log(JSON.stringify({ok:false,error:String(e.message).slice(0,200)}));}" -ProbeArgs @($script:Root) -Name 'lingua-native-check' -TimeoutMs 30000
    if ($nmCheck.Ok) {
      $nj = $nmCheck.Json
      $nativeOk = Convert-ToBool (Get-JsonField $nj 'ok')
      if (-not $nativeOk) {
        Add-Issue -Id 'DEP-NATIVE-BROKEN' -Severity 'HIGH' -Area 'وابستگی' -Title 'ماژول بومی better-sqlite3 بارگذاری نمی‌شود' -File 'node_modules/better-sqlite3' -Problem ('بارگذاری better-sqlite3 در Node شکست خورد: ' + [string](Get-JsonField $nj 'error')) -Cause 'نسخهٔ Node با ماژول بومی کامپایل‌شده هم‌خوان نیست یا نصب ناقص است (npm rebuild لازم است).' -Impact 'همهٔ بخش‌های دیتابیس برنامه از کار می‌افتند.' -Fix 'با همان نسخهٔ Node پروژه اجرا کنید: npm rebuild better-sqlite3 (یا npm ci)؛ روی Docker نسخهٔ node:22bookworm-slim استفاده می‌شود.'
      }
    }
  }
  Write-Report ('    بارگذاری ماژول بومی better-sqlite3 با Node فعلی: ' + $(if ($nativeOk) { 'موفق (تست in-memory)' } else { 'ناموفق یا بررسی‌نشده' }))

  # package-lock هم‌خوانی
  $lockText = Read-Text (Join-PathParts $script:Root 'package-lock.json')
  if ($lockText) { Write-Report ('    package-lock.json موجود است (' + (Format-Size ([double]$lockText.Length)) + ').') }
  else {
    Write-Report '    package-lock.json موجود نیست.'
    Add-Issue -Id 'DEP-NO-LOCK' -Severity 'MEDIUM' -Area 'وابستگی' -Title 'فایل package-lock.json وجود ندارد' -File 'package-lock.json' -Problem 'نسخهٔ دقیق وابستگی‌ها قفل نشده است.' -Cause 'فایل حذف شده یا هرگز ساخته نشده.' -Impact 'نصب‌ها روی سیستم‌های مختلف نسخه‌های متفاوتی می‌گیرند و بیلد تکرارپذیر نیست.' -Fix 'فایل package-lock.json را کامیت و نگه‌داری کنید و در استقرار از npm ci استفاده کنید.'
  }
  $lockMismatch = @()
  if ($lockText -and $null -ne $pkg) {
    try {
      $pj = $pkg
      $lockJson = Convert-FromJsonSafe $lockText
      if ($null -ne $lockJson) {
        $rootPkg = Get-JsonField $lockJson 'packages'
        $lockRoot = $null
        if ($null -ne $rootPkg) { $lockRoot = Get-JsonField $rootPkg '' }
        $depsDeclared = @{}
        foreach ($dn in @('dependencies', 'devDependencies')) {
          $dd = Get-JsonField $pj $dn
          if ($null -ne $dd) { try { foreach ($pr in $dd.PSObject.Properties) { $depsDeclared[[string]$pr.Name] = [string]$pr.Value } } catch { } }
        }
        if ($null -ne $lockRoot) {
          foreach ($dn2 in @('dependencies', 'devDependencies')) {
            $ld = Get-JsonField $lockRoot $dn2
            if ($null -ne $ld) {
              try {
                foreach ($pr2 in $ld.PSObject.Properties) {
                  $nm2 = [string]$pr2.Name
                  if ($depsDeclared.ContainsKey($nm2) -and [string]$depsDeclared[$nm2] -ne [string]$pr2.Value) { $lockMismatch += ($nm2 + ': package.json=' + $depsDeclared[$nm2] + ' / lock=' + [string]$pr2.Value) }
                }
              } catch { }
            }
          }
        }
      }
    } catch { }
  }
  if ($lockMismatch.Count -gt 0) {
    Write-Report ('    ناهمسانی نسخهٔ اعلام‌شده و lock: ' + ($lockMismatch -join ' ; '))
    Add-Issue -Id 'DEP-LOCK-MISMATCH' -Severity 'LOW' -Area 'وابستگی' -Title 'نسخه‌های package.json با package-lock.json هم‌خوان نیستند' -File 'package-lock.json' -Problem ('عدم تطابق نسخه در ' + $lockMismatch.Count + ' بسته: ' + (($lockMismatch | Select-Object -First 5) -join ' ; ')) -Cause 'package.json ویرایش شده ولی lockfile به‌روزرسانی نشده.' -Impact 'رفتار npm ci و npm install متفاوت می‌شود؛ بیلد تکرارپذیر نیست.' -Fix 'اجرا کنید: npm install (برای به‌روزرسانی lockfile) و تغییرات را کامیت کنید.'
  } else {
    Write-Report '    هم‌خوانی نسخه‌های اعلام‌شده با package-lock.json: بدون ناهمسانی شناسایی‌شده.'
  }
  if ($null -eq $pkg) { Write-Report '    (package.json در دسترس نبود؛ بررسی lock کامل نشد)' }

  # ---- ۱-۴ README و مستندات ----
  Write-Report ''
  Write-Report '۱-۴) README و مستندات:'
  $readmePath = Join-PathParts $script:Root 'README.md'
  if (Test-Path -LiteralPath $readmePath -PathType Leaf) {
    $rt = Read-Text $readmePath
    $rl = @($rt -split "`n").Count
    $hdrs = @([regex]::Matches($rt, '(?m)^#{1,3}\s+(.+)$') | ForEach-Object { $_.Groups[1].Value.Trim() })
    Write-Report ('    README.md: ' + $rl + ' خط، ' + (Format-Size ([double]$rt.Length)) + '، ' + $hdrs.Count + ' عنوان.')
    Write-Report ('    عناوین اصلی README: ' + (($hdrs | Select-Object -First 14) -join ' | '))
    if ($rt -notmatch '(?i)docker') {
      Write-Report '    نکته: README به Docker/Dockerfile اشاره‌ای ندارد.'
      Add-Issue -Id 'DOC-README-NO-DOCKER' -Severity 'LOW' -Area 'مستندات' -Title 'README به Docker / استقرار مستقل اشاره نکرده است' -File 'README.md' -Problem 'فایل Dockerfile و docker-compose.yml در ریشهٔ پروژه هستند اما README هیچ بخشی دربارهٔ آن‌ها یا پوشهٔ docs ندارد.' -Cause 'مستندات استقرار جداگانه در docs/ نوشته شده و به README پیوند داده نشده.' -Impact 'کاربر جدید برای اجرا/استقرار مسیر روشنی در README نمی‌یابد؛ مستندات مهم دیده نمی‌شوند.' -Fix 'در README بخش «اجرا / استقرار» اضافه شود و به docs/standalone-deployment.md و docs/production-roadmap.md و اسکریپت‌های PowerShell پیوند داده شود.'
    }
    if ($rt -notmatch 'APP_PUBLIC_URL') {
      Add-Issue -Id 'DOC-README-NO-APPURL' -Severity 'LOW' -Area 'مستندات' -Title 'README متغیر APP_PUBLIC_URL را توضیح نداده' -File 'README.md' -Problem 'APP_PUBLIC_URL در کد برای ساخت آدرس عمومی استفاده می‌شود ولی README آن را توضیح نداده.' -Cause 'مستندات در docs/standalone-deployment.md است.' -Impact 'در استقرار روی دامنهٔ اختصاصی ممکن است این متغیر تنظیم نشود و لینک‌های خروجی اشتباه باشند.' -Fix 'توضیح کوتاه APP_PUBLIC_URL و نمونهٔ .env.example را به README اضافه کنید.'
    }
    if ($rt -match '۸۷ تست|87 تست|87 test') { Write-Report '    توجه: README عدد قدیمی تست (۸۷) را ذکر می‌کند؛ تعداد تست‌های فعلی از خروجی vitest در بخش ۲ خوانده می‌شود.' }
  } else {
    Write-Report '    README.md وجود ندارد.'
    Add-Issue -Id 'DOC-README-MISSING' -Severity 'MEDIUM' -Area 'مستندات' -Title 'فایل README.md وجود ندارد' -File 'README.md' -Problem 'README در ریشهٔ پروژه نیست.' -Cause 'حذف شده یا هرگز ساخته نشده.' -Impact 'راه‌اندازی و شناخت پروژه برای دیگران دشوار است.' -Fix 'README کامل با نحوهٔ اجرا، envها، معماری و استقرار اضافه کنید.'
  }
  $docsDir = Join-PathParts $script:Root 'docs'
  if (Test-Path -LiteralPath $docsDir -PathType Container) {
    $docFiles = @(Get-ChildItem -LiteralPath $docsDir -File -ErrorAction SilentlyContinue | Sort-Object Name)
    Write-Report ('    پوشهٔ docs/ — ' + $docFiles.Count + ' فایل:')
    foreach ($df in $docFiles) {
      $dt = Read-Text ([string]$df.FullName)
      Write-Report ('      - ' + [string]$df.Name + ' (' + (Format-Size ([double]$df.Length)) + '، ' + @($dt -split "`n").Count + ' خط)')
    }
    if (@($docFiles | Where-Object { [string]$_.Name -match 'deployment|standalone' }).Count -eq 0) {
      Write-Report '    نکته: سند استقرار مستقل در docs/ پیدا نشد.'
    }
  } else {
    Write-Report '    پوشهٔ docs/ وجود ندارد.'
  }
  foreach ($df2 in @('docs/standalone-deployment.md', 'docs/production-roadmap.md', 'docs/DEPLOYMENT.md', 'docs/ARCHITECTURE.md')) {
    $p2 = Join-PathParts $script:Root $df2
    if (Test-Path -LiteralPath $p2 -PathType Leaf) {
      $t2 = Read-Text $p2
      if ($t2 -match '202[3-5]' -and $t2 -notmatch '2026') { Write-Report ('    یادآوری: ' + $df2 + ' تاریخ‌های قدیمی‌تر از 2026 دارد؛ ممکن است بخشی از آن به‌روز نباشد.') }
    }
  }
  foreach ($rf2 in @('CHANGELOG.md', 'LICENSE', 'LICENSE.md', 'CONTRIBUTING.md', 'SECURITY.md', 'AGENTS.md')) {
    $p3 = Join-PathParts $script:Root $rf2
    if (-not (Test-Path -LiteralPath $p3 -PathType Leaf)) { Write-Report ('    فایل ' + $rf2 + ': وجود ندارد') }
    else { Write-Report ('    فایل ' + $rf2 + ': موجود است') }
  }
  $docMentionsPowerShell = $false
  foreach ($relDoc in @('README.md', 'docs/standalone-deployment.md', 'docs/production-roadmap.md')) {
    $t3 = Read-Text (Join-PathParts $script:Root $relDoc)
    if ($t3 -match 'LinguaAI-(Repair|Diagnostics)|LINGUA-AI-FULL-DIAGNOSTIC') { $docMentionsPowerShell = $true }
  }
  $psScripts = @(Get-ChildItem -LiteralPath $script:Root -File -Filter '*.ps1' -ErrorAction SilentlyContinue | Sort-Object Name)
  Write-Report ('    اسکریپت‌های PowerShell در ریشه: ' + $(if ($psScripts.Count -gt 0) { (($psScripts | ForEach-Object { [string]$_.Name }) -join ', ') } else { 'هیچ' }))
  if ($psScripts.Count -gt 0 -and -not $docMentionsPowerShell) {
    Add-Issue -Id 'DOC-PS-NOT-LINKED' -Severity 'LOW' -Area 'مستندات' -Title 'اسکریپت‌های PowerShell در مستندات معرفی نشده‌اند' -File $psScripts[0].Name -Problem ('در ریشه ' + $psScripts.Count + ' اسکریپت PowerShell برای عیب‌یابی/تعمیر هست ولی README/docs به آن‌ها اشاره نمی‌کند.') -Cause 'اسکریپت‌ها بعد از مستندات اضافه شده‌اند.' -Impact 'کاربر از وجود ابزار عیب‌یابی باخبر نمی‌شود.' -Fix 'بخش کوتاهی در README دربارهٔ اسکریپت‌ها و نحوهٔ اجرای آن‌ها اضافه کنید.'
  }

  # ---- ۱-۵ فایل‌های تنظیمات ----
  Write-Report ''
  Write-Report '۱-۵) فایل‌های تنظیمات پروژه:'
  $cfgFiles = @('package.json', 'tsconfig.json', 'next.config.ts', 'next.config.mjs', 'next.config.js', 'tailwind.config.ts', 'tailwind.config.js', 'postcss.config.mjs', 'postcss.config.js', 'vitest.config.mts', 'vitest.config.ts', 'eslint.config.mjs', 'eslint.config.js', '.eslintrc.json', '.eslintrc.cjs', '.prettierrc', '.prettierrc.json', 'middleware.ts', 'src/middleware.ts', 'components.json', 'Dockerfile', 'docker-compose.yml', '.dockerignore', '.gitignore', '.env.example', '.env.local.example', '.nvmrc', '.node-version', '.editorconfig')
  foreach ($cf in $cfgFiles) {
    $p4 = Join-PathParts $script:Root $cf
    if (Test-Path -LiteralPath $p4 -PathType Leaf) {
      $ct = Read-Text $p4
      Write-Report ('    [موجود]  ' + $cf.PadRight(24) + ' (' + (Format-Size ([double]$ct.Length)) + '، ' + @($ct -split "`n").Count + ' خط)')
    } else {
      Write-Report ('    [نیست]  ' + $cf)
    }
  }
  $eslintCfg = @('eslint.config.mjs', 'eslint.config.js', 'eslint.config.cjs', '.eslintrc.json', '.eslintrc.cjs', '.eslintrc.js', '.eslintrc') | Where-Object { Test-Path -LiteralPath (Join-PathParts $script:Root $_) -PathType Leaf }
  if (@($eslintCfg).Count -eq 0) {
    Add-Issue -Id 'CFG-NO-ESLINT' -Severity 'LOW' -Area 'تنظیمات' -Title 'پیکربندی ESLint وجود ندارد' -File 'package.json' -Problem 'هیچ فایل تنظیمات ESLint در ریشه پیدا نشد (eslint.config.* یا .eslintrc*).' -Cause 'در پروژه تعریف نشده یا حذف شده است.' -Impact 'خطاهای رایج کد (متغیر بی‌استفاده، وابستگی نادرست hookها، ...) پیش از اجرا گرفته نمی‌شود؛ اسکریپت lint عملی نیست.' -Fix 'یک eslint.config.mjs با پریست next/core-web-vitals (یا next lint در نسخه‌های قبلی) اضافه کنید.'
  }
  $tsconfig = Convert-FromJsonSafe (Read-Text (Join-PathParts $script:Root 'tsconfig.json'))
  if ($null -ne $tsconfig) {
    $tco = Get-JsonField $tsconfig 'compilerOptions'
    if ($null -ne $tco) {
      $strict = [string](Get-JsonField $tco 'strict')
      $incr = [string](Get-JsonField $tco 'incremental')
      $paths = Get-JsonField $tco 'paths'
      $pathsTxt = @()
      if ($null -ne $paths) { try { foreach ($pr in $paths.PSObject.Properties) { $pathsTxt += ([string]$pr.Name + ' -> ' + (@($pr.Value) -join ',')) } } catch { } }
      Write-Report ('    tsconfig: strict=' + $strict + ' | incremental=' + $incr + ' | noEmit=' + [string](Get-JsonField $tco 'noEmit') + ' | moduleResolution=' + [string](Get-JsonField $tco 'moduleResolution') + ' | jsx=' + [string](Get-JsonField $tco 'jsx'))
      if ($pathsTxt.Count -gt 0) { Write-Report ('    tsconfig paths: ' + ($pathsTxt -join ' ; ')) }
      $tsEx = @()
      $tsInc = @()
      try { $tsEx = @(Get-JsonField $tsconfig 'exclude') } catch { }
      try { $tsInc = @(Get-JsonField $tsconfig 'include') } catch { }
      Write-Report ('    tsconfig include=[' + ($tsInc -join ', ') + '] exclude=[' + ($tsEx -join ', ') + ']')
      if ($strict -eq 'false') {
        Add-Issue -Id 'CFG-TS-NOT-STRICT' -Severity 'LOW' -Area 'تنظیمات' -Title 'حالت strict در TypeScript غیرفعال است' -File 'tsconfig.json' -Problem 'compilerOptions.strict برابر false است.' -Cause 'تصمیم اولیهٔ پروژه.' -Impact 'خطاهای null/undefined و نوع‌ها دیرتر (در زمان اجرا) آشکار می‌شوند.' -Fix 'در صورت امکان strict را true کنید و خطاهای حاصل را رفع کنید.'
      }
    }
  } else {
    Write-Report '    tsconfig.json قابل خواندن نبود.'
  }
  $nextCfgText = ''
  foreach ($ncf in @('next.config.ts', 'next.config.mjs', 'next.config.js')) {
    $np2 = Join-PathParts $script:Root $ncf
    if (Test-Path -LiteralPath $np2 -PathType Leaf) { $nextCfgText = Read-Text $np2; Write-Report ('    next config: ' + $ncf); break }
  }
  if ($nextCfgText) {
    $hasSec = $nextCfgText -match 'headers\s*\(' -or $nextCfgText -match 'Content-Security-Policy'
    $hasCsp = $nextCfgText -match 'Content-Security-Policy'
    $hasPic = $nextCfgText -match 'images\s*:' -and $nextCfgText -match 'remotePatterns|domains'
    $hasTsIgnores = $nextCfgText -match 'ignoreBuildErrors|ignoreDuringBuilds'
    $hasOutput = [regex]::Match($nextCfgText, "output\s*:\s*['""]([^'""]+)['""]")
    Write-Report ('    next config: هدرهای امنیتی=' + $(if ($hasSec) { 'دارد' } else { 'ندارد' }) + ' | CSP=' + $(if ($hasCsp) { 'دارد' } else { 'ندارد' }) + ' | remotePatterns تصاویر=' + $(if ($hasPic) { 'دارد' } else { 'ندارد' }) + ' | output=' + $(if ($hasOutput.Success) { $hasOutput.Groups[1].Value } else { '(پیش‌فرض)' }))
    if ($hasTsIgnores) {
      Add-Issue -Id 'CFG-NEXT-IGNORE-ERRORS' -Severity 'HIGH' -Area 'تنظیمات' -Title 'نادیده‌گرفتن خطاهای TypeScript/ESLint در بیلد Next.js' -File 'next.config.ts' -Problem 'در تنظیمات next گزینهٔ ignoreBuildErrors یا ignoreDuringBuilds فعال است.' -Cause 'برای رد کردن موقت خطاهای بیلد اضافه شده.' -Impact 'بیلد production می‌تواند با خطاهای نوعی/لینتی موفق شود و خطا در زمان اجرا ظاهر شود.' -Fix 'این گزینه‌ها را حذف کنید و خطاهای tsc/eslint را رفع کنید.'
    }
  }
  $postCss = Read-Text (Join-PathParts $script:Root 'postcss.config.mjs')
  $tailCfg = Read-Text (Join-PathParts $script:Root 'tailwind.config.ts')
  $tailVer = ''
  $tp = Join-PathParts $script:Root 'node_modules/tailwindcss/package.json'
  if (Test-Path -LiteralPath $tp -PathType Leaf) { $tj = Convert-FromJsonSafe (Read-Text $tp); if ($null -ne $tj) { $tailVer = [string](Get-JsonField $tj 'version') } }
  Write-Report ('    Tailwind: نسخهٔ نصب‌شده=' + $(if ($tailVer) { $tailVer } else { 'نامشخص' }) + ' | tailwind.config=' + $(if ($tailCfg) { 'دارد' } else { 'ندارد' }) + ' | postcss.config=' + $(if ($postCss) { 'دارد' } else { 'ندارد' }))
  if ($tailVer -and $tailVer.StartsWith('4.') -and $postCss -notmatch '@tailwindcss/postcss') {
    Add-Issue -Id 'CFG-TAILWIND4-POSTCSS' -Severity 'HIGH' -Area 'تنظیمات' -Title 'Tailwind نسخهٔ ۴ نصب است اما postcss با پلاگین نسخهٔ ۴ تنظیم نشده' -File 'postcss.config.mjs' -Problem 'tailwindcss نسخهٔ 4.x است ولی postcss.config از @tailwindcss/postcss استفاده نمی‌کند.' -Cause 'ارتقای ناقص Tailwind.' -Impact 'استایل‌های Tailwind در بیلد تولید نمی‌شوند.' -Fix 'طبق راهنمای Tailwind v4، پلاگین @tailwindcss/postcss را نصب و در postcss.config ثبت کنید (یا به v3 پایدار برگردید).'
  }
  $vitestCfgPath = @('vitest.config.mts', 'vitest.config.ts', 'vitest.config.mjs') | ForEach-Object { Join-PathParts $script:Root $_ } | Where-Object { Test-Path -LiteralPath $_ -PathType Leaf } | Select-Object -First 1
  if ($vitestCfgPath) { Write-Report ('    vitest config: ' + (Get-RelPath $vitestCfgPath)) } else { Write-Report '    vitest config: ندارد' }

  # ---- ۱-۶ فایل‌های env و متغیرهای محیطی ----
  Write-Report ''
  Write-Report '۱-۶) فایل‌های env و متغیرهای محیطی (مقادیر محرمانه هرگز چاپ/ذخیره نمی‌شوند):'
  $envCandidates = @('.env', '.env.local', '.env.development', '.env.development.local', '.env.production', '.env.production.local', '.env.example', '.env.sample', '.env.example.local')
  $envFound = @()
  foreach ($ef in $envCandidates) {
    $ep = Join-PathParts $script:Root $ef
    if (Test-Path -LiteralPath $ep -PathType Leaf) {
      [void]$script:EnvFilesFound.Add($ef)
      $em = Read-EnvFile $ep
      $keys = @($em.Keys | Sort-Object)
      $envFound += $ef
      Write-Report ('    ' + $ef.PadRight(24) + ' (' + (Format-Size ([double](New-Object System.IO.FileInfo($ep)).Length)) + ') — ' + $keys.Count + ' کلید: ' + ($keys -join ', '))
      foreach ($ek2 in $keys) {
        if ($ek2 -match '^(APP_PUBLIC_URL|AI_PROVIDER|DATABASE_PATH|NODE_ENV|PORT|HOST|OPENAI_MODEL|ANTHROPIC_MODEL)$') {
          Write-Report ('        ' + $ek2 + ' = ' + (Show-EnvValue $ek2 ([string]$em[$ek2])))
        }
      }
    }
  }
  $script:EnvDev = Merge-EnvMaps @('.env', '.env.local', '.env.development', '.env.development.local', '.env.example')
  $script:EnvProd = Merge-EnvMaps @('.env', '.env.local', '.env.production', '.env.production.local', '.env.example')
  $script:DefaultAuthSecret = Get-DefaultAuthSecretFromSource
  if ($envFound.Count -eq 0) {
    Write-Report '    هیچ فایل env پیدا نشد (حتی .env.example).'
    Add-Issue -Id 'CFG-NO-ENV-EXAMPLE' -Severity 'MEDIUM' -Area 'تنظیمات' -Title 'هیچ فایل env یا .env.example وجود ندارد' -File '.env.example' -Problem 'در ریشهٔ پروژه نه فایل .env و نه .env.example پیدا شد.' -Cause 'حذف شده یا ساخته نشده.' -Impact 'کاربر جدید نمی‌داند چه متغیرهایی لازم است؛ استقرار مستعد خطا می‌شود.' -Fix 'فایل .env.example با AUTH_SECRET، AI_PROVIDER، APP_PUBLIC_URL، DATABASE_PATH (بدون مقدار واقعی) اضافه کنید.'
  } else {
    Write-Report ('    فایل‌های env موجود: ' + ($envFound -join ', '))
    if (($envFound -notcontains '.env') -and ($envFound -notcontains '.env.local') -and ($envFound -notcontains '.env.production') -and ($envFound -notcontains '.env.production.local')) {
      Write-Report '    نکته: هیچ فایل .env/.env.local واقعی موجود نیست — محیط اجرا فقط از متغیرهای محیطی سیستم استفاده می‌کند (یا مقدار پیش‌فرض کد).'
      Add-Issue -Id 'CFG-NO-LIVE-ENV' -Severity 'HIGH' -Area 'تنظیمات' -Title 'فایل .env/.env.local واقعی وجود ندارد — AUTH_SECRET پیش‌فرض استفاده می‌شود' -File '.env.example' -Problem 'تنها فایل env موجود .env.example است؛ در نبود AUTH_SECRET در متغیرهای محیطی، کد از مقدار پیش‌فرض توسعه استفاده می‌کند.' -Cause 'فایل env محلی ساخته نشده (در gitignore هم هست).' -Impact 'امضای JWT با یک کل شناخته‌شده در کد انجام می‌شود؛ هر کسی می‌تواند توکن جعل کند (در صورت انتشار عمومی فاجعه‌بار است).' -Fix 'یک فایل .env.local از روی .env.example بسازید و AUTH_SECRET تصادفی قوی (حداقل ۳۲ بایت تصادفی) قرار دهید: node -e "console.log(require(\"crypto\").randomBytes(32).toString(\"hex\"))"'
    }
  }
  $envExampleText = Read-Text (Join-PathParts $script:Root '.env.example')
  if ($envExampleText) {
    Write-Report '    محتوای کلیدهای .env.example:'
    $eem = Read-EnvFile (Join-PathParts $script:Root '.env.example')
    foreach ($k3 in ($eem.Keys | Sort-Object)) {
      Write-Report ('      ' + $k3 + ' = ' + (Show-EnvValue $k3 ([string]$eem[$k3])))
    }
  }
  $shellManaged = @('AUTH_SECRET', 'APP_PUBLIC_URL', 'OPENAI_API_KEY', 'ANTHROPIC_API_KEY', 'AI_PROVIDER', 'DATABASE_PATH', 'OPENAI_BASE_URL', 'ANTHROPIC_BASE_URL', 'E2B_SANDBOX_ID', 'E2B_TRAFFIC_TOKEN')
  Write-Report '    متغیرهای محیطی فعلی PowerShell (فقط همین نام‌های شناخته‌شده):'
  foreach ($sk in $shellManaged) {
    $sv = [string][Environment]::GetEnvironmentVariable($sk)
    if ($sv) { Write-Report ('      ' + $sk + ' = ' + (Show-EnvValue $sk $sv)) }
    else { Write-Report ('      ' + $sk + ' = [تنظیم نشده در این پنجره]') }
  }
  $envRestartWarn = $false
  if (-not [string][Environment]::GetEnvironmentVariable('AUTH_SECRET')) {
    $envRestartWarn = $true
    Write-Report '    هشدار: در این پنجرهٔ PowerShell متغیر AUTH_SECRET تنظیم نشده؛ اگر سرور در حال اجرا هم آن را نداشته باشد، از مقدار پیش‌فرض کد استفاده می‌کند (هشدار auth_secret_default در /api/health).'
  }
  $authSecretDefaultLen = 0
  if ($script:DefaultAuthSecret) { $authSecretDefaultLen = $script:DefaultAuthSecret.Length }
  if ($authSecretDefaultLen -gt 0) {
    $exHasIt = $false
    if ($envExampleText) { $eem2 = Read-EnvFile (Join-PathParts $script:Root '.env.example'); if ($eem2.ContainsKey('AUTH_SECRET') -and [string]$eem2['AUTH_SECRET'] -eq $script:DefaultAuthSecret) { $exHasIt = $true } }
    Write-Report ('    AUTH_SECRET: مقدار پیش‌فرض توسعه در کد src/lib/auth.ts تعبیه شده (طول: ' + $authSecretDefaultLen + ' کاراکتر) — مقدار آن هرگز چاپ نمی‌شود.' + $(if ($exHasIt) { ' همین مقدار در .env.example هم هست (مناسب نمونه، اما نباید در تولید استفاده شود).' } else { '' }))
    if ($exHasIt) {
      Add-Issue -Id 'SEC-ENV-EXAMPLE-DEFAULT-SECRET' -Severity 'MEDIUM' -Area 'امنیت' -Title 'مقدار پیش‌فرض AUTH_SECRET در .env.example قرار داده شده' -File '.env.example' -Line 0 -Problem 'مقدار AUTH_SECRET در .env.example همان مقدار پیش‌فرض تعبیه‌شده در کد است (مقدار چاپ نمی‌شود).' -Cause 'نمونه‌سازی از مقدار پیش‌فرض توسعه.' -Impact 'کاربر ممکن است .env.example را کپی کند و بدون تغییر AUTH_SECRET به تولید برود → جعل توکن JWT.' -Fix 'در .env.example مقدار را خالی بگذارید (AUTH_SECRET=) یا بنویسید «مقدار تصادفی ۳۲ بایتی قرار دهید». در تولید اسکریپت/راه‌اندازی باید نبود AUTH_SECRET یا مقدار پیش‌فرض را رد کند.'
    }
  }
  # env مقایسهٔ کلیدها بین example و dev
  if ($envExampleText -and ($script:EnvFilesFound -contains '.env')) {
    $eem3 = Read-EnvFile (Join-PathParts $script:Root '.env.example')
    $devm = Read-EnvFile (Join-PathParts $script:Root '.env')
    $missInDev = @()
    foreach ($k4 in $eem3.Keys) { if (-not $devm.ContainsKey($k4)) { $missInDev += $k4 } }
    if ($missInDev.Count -gt 0) { Write-Report ('    کلیدهای .env.example که در .env نیستند: ' + ($missInDev -join ', ')) }
  }
}
