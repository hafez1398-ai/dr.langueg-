<#
.SYNOPSIS
    LINGUA AI — اسکریپت تشخیصی فقط‌خواندنی (Read-Only) برای خطای «اتصال نشست برقرار نشد. Please try again.»

.DESCRIPTION
    این اسکریپت وضعیت پروژهٔ LINGUA AI روی این ویندوز را در ۱۲ محور بررسی می‌کند:
      ۱) یافتن مسیر پروژه
      ۲) تشخیص پشتهٔ فناوری
      ۳) بررسی فایل‌های env/config بدون افشای مقادیر حساس
      ۴) وضعیت Frontend و Backend
      ۵) پیکربندی احراز هویت و مدیریت نشست
      ۶) اتصال دیتابیس (PostgreSQL یا دیتابیس واقعیِ پروژه)
      ۷) Redis (در صورت استفاده)
      ۸) تنظیمات CORS و کوکی
      ۹) مسیرهای ساخت/بررسی نشست (API)
     ۱۰) اتصال موتور AI
     ۱۱) خطاهای لاگ‌های برنامه
     ۱۲) پورت‌های اشغال‌شده و سرویس‌های متوقف

    گزارش متنی فارسی در مسیر Desktop\LinguaAI-Diagnostic-Report.txt ذخیره می‌شود.

    تضمین‌های این اسکریپت (فقط‌خواندنی):
      - هیچ فایلی از پروژه حذف، بازنویسی یا ایجاد نمی‌شود (تنها خروجی: فایل گزارش).
      - هیچ کلید API / رمز / مقدار حساسی خوانده و چاپ نمی‌شود؛ مقادیر env فقط بر اساس «نام کلید» و به‌صورت پوشانده‌شده گزارش می‌شوند.
      - هیچ کوکی یا توکنی از مرورگر یا پاسخ سرور استخراج نمی‌شود (از Set-Cookie فقط نام ویژگی‌ها خوانده می‌شود، نه مقدار).
      - هیچ ورود واقعی با اعتبارنامه انجام نمی‌شود (فقط یک درخواست ورود با بدنهٔ خالی {} برای بررسی سلامت مسیر، که نشستی نمی‌سازد).
      - هیچ سرویس امنیتی ویندوز یا تنظیمات سیستمی تغییر نمی‌کند و نیاز به دسترسی Administrator نیست.
      - هیچ سرویس/فرآیندی متوقف یا شروع نمی‌شود.
      - هدف فقط تشخیص است؛ هیچ اصلاحی در کد یا داده انجام نمی‌دهد.

.PARAMETER ProjectPath
    مسیر دلخواه پوشهٔ پروژه (اختیاری). اگر داده نشود، اسکریپت مسیر را خودکار پیدا می‌کند.

.PARAMETER BaseUrl
    آدرس پایهٔ برنامه (پیش‌فرض: http://127.0.0.1:3000)

.PARAMETER ReportPath
    مسیر دلخواه برای فایل گزارش (پیش‌فرض: Desktop\LinguaAI-Diagnostic-Report.txt)

.PARAMETER TimeoutMs
    مهلت هر درخواست HTTP به میلی‌ثانیه (پیش‌فرض: 6000)

.PARAMETER SkipExternalProbes
    اگر داده شود، تست اتصال به سرورهای خارجی AI انجام نمی‌شود.

.EXAMPLE
    powershell -NoProfile -ExecutionPolicy Bypass -File .\LinguaAI-Diagnostics.ps1

.EXAMPLE
    powershell -NoProfile -ExecutionPolicy Bypass -File .\LinguaAI-Diagnostics.ps1 -ProjectPath "C:\Projects\dr.langueg-" -BaseUrl "http://127.0.0.1:3000"
#>

[CmdletBinding()]
param(
  [string]$ProjectPath = '',
  [string]$BaseUrl = 'http://127.0.0.1:3000',
  [string]$ReportPath = '',
  [int]$TimeoutMs = 6000,
  [switch]$SkipExternalProbes
)

# ---------------------------------------------------------------------------
#  مقداردهی اولیه — هیچ چیزی روی سیستم تغییر نمی‌کند
# ---------------------------------------------------------------------------
$ErrorActionPreference = 'Continue'
$ProgressPreference = 'SilentlyContinue'
try { [Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false) } catch { }
try {
  if ($PSVersionTable.PSEdition -ne 'Core') {
    # فقط برای خود این پروسه (نه تنظیمات سیستم): اجازهٔ TLS 1.2 در .NET قدیمی
    [System.Net.ServicePointManager]::SecurityProtocol = [System.Net.ServicePointManager]::SecurityProtocol -bor [System.Net.SecurityProtocolType]::Tls12
  }
} catch { }

$script:Version      = '1.0'
$script:StartedAt    = Get-Date
$script:Base         = $BaseUrl.TrimEnd('/')
$script:Root         = ''
$script:BuildId      = ''
$script:Results      = New-Object -TypeName 'System.Collections.Generic.List[object]'
$script:ReportLines  = New-Object -TypeName 'System.Collections.Generic.List[string]'
$script:Causes       = New-Object -TypeName 'System.Collections.Generic.List[object]'
$script:Fixes        = New-Object -TypeName 'System.Collections.Generic.List[string]'
$script:ListenPorts  = @{}
$script:ProcNameCache = @{}
$script:FileTextCache = @{}
$script:EnvProd      = @{}
$script:EnvDev       = @{}
$script:StatusCount  = @{ OK = 0; WARN = 0; FAIL = 0; INFO = 0 }
$script:StatusFa     = @{ OK = 'سالم'; WARN = 'هشدار'; FAIL = 'خطا'; INFO = 'اطلاعات' }
$script:LogErrorRegex = '(?i)(session lookup failed|session verification failed|Unhandled|UnhandledPromiseRejection|ECONNREFUSED|ECONNRESET|ETIMEDOUT|EADDRINUSE|ENOENT|EACCES|EPERM|SQLITE_|better-sqlite3|TypeError|ReferenceError|SyntaxError|RangeError|Error:|FATAL|Internal Server Error|\[auth\]|\[login\]|\[register\])'
$script:DefaultAuthSecret = 'lingua-ai-dev-secret-change-me-in-production-0123456789'
$script:SafeEnvKeys = @('AI_PROVIDER', 'OPENAI_MODEL', 'ANTHROPIC_MODEL', 'NODE_ENV', 'PORT', 'HOST', 'NEXT_TELEMETRY_DISABLED')

$script:Ev = @{
  RootOk = $false
  PortOpen = $false; PortPid = 0; PortProc = ''; WrongProc = $false; OnlyLocal = $false; MultiListen = $false
  NodeMissing = $false; NodeVersion = ''; NextProcFound = $false; NodeCount = 0
  RootPageOk = $false; LoginPageOk = $false; HtmlNoCache = $false; XfoBlocking = $false; FrameCspOk = $false; HtmlStaleChunks = $false
  BuildMissing = $false; StaleBuild = $false; DevMode = $false
  HealthOk = $false; HealthStatus = ''; HealthDb = ''; DbHealthy = $false; CountsOk = $false; Users = -1
  DbFileExists = $false; DbFileOk = $false
  SourceFixMissing = @(); SourceFixChecked = 0
  NoStoreLive = $false; CorsLive = $false; PreflightOk = $false; AllowCreds = $false
  LoginRouteStatus = 0; MeNoAuthStatus = 0; MeBearerStatus = 0; MeHeaderStatus = 0; MeQueryStatus = 0; AdminGuardStatus = 0
  HttpStatusHealthy = $false
  OtherClones = @()
  AuthSecretMissing = $false; AuthSecretDefault = $false
  EnvProvider = ''; HealthProvider = ''; HealthAiConfigured = $false; HealthAiModel = ''
  ClockSkewSec = -1
  CookieHttpOnly = $false; CookieSameSite = ''; CookieSecure = $false; CookiePartitioned = $false
  LogsFound = 0; LogsMatchedLines = 0
}

# ---------------------------------------------------------------------------
#  توابع کمکی
# ---------------------------------------------------------------------------
function Protect-Secrets {
  param([string]$Text)
  if ([string]::IsNullOrEmpty($Text)) { return '' }
  $t = $Text
  $t = [regex]::Replace($t, 'eyJ[A-Za-z0-9_\-]{6,}\.[A-Za-z0-9_\-]{6,}\.[A-Za-z0-9_\-]{6,}', '[JWT-REDACTED]')
  $t = [regex]::Replace($t, '(?i)(bearer\s+)[A-Za-z0-9._\-]{8,}', '${1}[REDACTED]')
  $t = [regex]::Replace($t, '(?i)(lingua_session=)[^;\s"'']+', '${1}[REDACTED]')
  $t = [regex]::Replace($t, '(?i)((?:lingua_token|access_token|refresh_token|auth_secret|api_key|apikey|password|passwd|pwd|secret)\s*[=:]\s*["'']?)[^"''&\s,;}\]]+', '${1}[REDACTED]')
  $t = [regex]::Replace($t, 'sk-(?:proj-|ant-|live-|test-|or-)?[A-Za-z0-9_\-]{10,}', '[API-KEY-REDACTED]')
  return $t
}

function Get-ShortText {
  param([string]$Text, [int]$Max = 200)
  if ([string]::IsNullOrEmpty($Text)) { return '' }
  $t = ($Text -replace '\s+', ' ').Trim()
  if ($t.Length -le $Max) { return $t }
  return $t.Substring(0, $Max) + '...'
}

function Format-Size {
  param([double]$Bytes)
  if ($Bytes -ge 1073741824) { return [string]([math]::Round($Bytes / 1073741824, 2)) + ' GB' }
  if ($Bytes -ge 1048576) { return [string]([math]::Round($Bytes / 1048576, 2)) + ' MB' }
  if ($Bytes -ge 1024) { return [string]([math]::Round($Bytes / 1024, 1)) + ' KB' }
  return [string]([int]$Bytes) + ' B'
}

function Write-Report {
  param([string]$Line = '')
  [void]$script:ReportLines.Add([string]$Line)
}

function Write-ConsoleSection {
  param([string]$Title)
  Write-Host ''
  Write-Host ('--- ' + $Title + ' ---') -ForegroundColor Cyan
}

function Add-Result {
  param(
    [string]$Area,
    [string]$Status,
    [string]$Title,
    [string[]]$Detail = @()
  )
  $detailText = ''
  if ($Detail -and $Detail.Count -gt 0) { $detailText = ($Detail -join "`n") }
  $item = [pscustomobject]@{ Area = $Area; Status = $Status; Title = $Title; Detail = $detailText }
  [void]$script:Results.Add($item)
  if ($script:StatusCount.ContainsKey($Status)) { $script:StatusCount[$Status] = [int]$script:StatusCount[$Status] + 1 }
  $color = 'Gray'
  if ($Status -eq 'OK') { $color = 'Green' }
  elseif ($Status -eq 'WARN') { $color = 'Yellow' }
  elseif ($Status -eq 'FAIL') { $color = 'Red' }
  elseif ($Status -eq 'INFO') { $color = 'DarkGray' }
  Write-Host ('  [' + $Status + '] ' + $Title) -ForegroundColor $color
  if (($Status -eq 'WARN' -or $Status -eq 'FAIL') -and $detailText) {
    foreach ($d in ($detailText -split "`n")) {
      Write-Host ('        ' + $d) -ForegroundColor DarkGray
    }
  }
}

function Add-Cause {
  param([string]$Confidence, [string]$Title, [string]$Evidence = '')
  [void]$script:Causes.Add([pscustomobject]@{ Confidence = $Confidence; Title = $Title; Evidence = $Evidence })
}

function Add-Fix {
  param([string]$Text)
  if ([string]::IsNullOrWhiteSpace($Text)) { return }
  foreach ($f in $script:Fixes) { if ($f -eq $Text) { return } }
  [void]$script:Fixes.Add($Text)
}

function Join-PathParts {
  param([string]$BaseDir, [string]$Parts)
  $p = $BaseDir
  foreach ($seg in ($Parts -split '[\\/]')) {
    if ($seg) { $p = Join-Path $p $seg }
  }
  return $p
}

function Get-JsonField {
  param($Obj, [string]$Name)
  if ($null -eq $Obj) { return $null }
  try {
    $prop = $Obj.PSObject.Properties[$Name]
    if ($null -eq $prop) { return $null }
    return $prop.Value
  } catch { return $null }
}

function Convert-FromJsonSafe {
  param([string]$Text)
  if ([string]::IsNullOrWhiteSpace($Text)) { return $null }
  try { return ($Text | ConvertFrom-Json) } catch { return $null }
}

function Get-HeaderValue {
  param($Resp, [string]$Name)
  if ($null -eq $Resp) { return '' }
  try {
    $k = $Name.ToLowerInvariant()
    if ($Resp.HeaderMap.ContainsKey($k)) { return [string]$Resp.HeaderMap[$k] }
  } catch { }
  return ''
}

function Invoke-HttpProbe {
  param(
    [Parameter(Mandatory = $true)][string]$Url,
    [string]$Method = 'GET',
    [hashtable]$Headers = $null,
    [string]$Body = $null,
    [string]$ContentType = $null,
    [int]$Timeout = 6000
  )
  $out = @{
    Url = $Url; Method = $Method; GotResponse = $false; Status = 0
    HeaderMap = @{}; SetCookies = @(); Body = ''; Error = ''; Ms = 0; HeaderErrors = @()
  }
  $sw = [System.Diagnostics.Stopwatch]::StartNew()
  $respObj = $null
  try {
    $req = [System.Net.WebRequest]::Create($Url)
    $req.Method = $Method
    try { $req.Timeout = $Timeout } catch { }
    try { $req.ReadWriteTimeout = $Timeout } catch { }
    try { $req.AllowAutoRedirect = $false } catch { }
    try { $req.Proxy = $null } catch { }
    try { $req.UserAgent = 'LinguaAI-Diagnostics/1.0 (read-only)' } catch { }
    if ($Headers) {
      foreach ($hk in $Headers.Keys) {
        $hName = [string]$hk
        $hVal = [string]$Headers[$hk]
        $setOk = $false
        try { $req.Headers.Add($hName, $hVal); $setOk = $true } catch { $setOk = $false }
        if (-not $setOk) {
          try { $req.Headers[$hName] = $hVal; $setOk = $true } catch { $setOk = $false }
        }
        if (-not $setOk -and $hName -ieq 'Authorization') {
          # در .NET Framework هدر Authorization ممکن است «محدود» باشد؛ روش جایگزین:
          try { $req.Headers.Authorization = $hVal; $setOk = $true } catch { $setOk = $false }
        }
        if (-not $setOk) { $out.HeaderErrors += ($hName + ': هدر ارسال نشد (' + $_.Exception.Message + ')') }
      }
    }
    if ($ContentType) { try { $req.ContentType = $ContentType } catch { } }
    if ($Body) {
      $bytes = [System.Text.Encoding]::UTF8.GetBytes($Body)
      $req.ContentLength = $bytes.Length
      $rs = $req.GetRequestStream()
      $rs.Write($bytes, 0, $bytes.Length)
      $rs.Close()
    }
    try {
      $respObj = $req.GetResponse()
    } catch [System.Net.WebException] {
      $we = $_.Exception
      if ($we.Response -ne $null) { $respObj = $we.Response }
      else { $out.Error = [string]$we.Message }
    }
    if ($respObj -ne $null) {
      try { $out.Status = [int]$respObj.StatusCode; $out.GotResponse = $true } catch { }
      try {
        $h = $respObj.Headers
        foreach ($hk2 in $h.AllKeys) {
          $vals = $h.GetValues($hk2)
          if ($vals) { $out.HeaderMap[$hk2.ToLowerInvariant()] = ($vals -join ', ') }
        }
      } catch { }
      try {
        $scv = $respObj.Headers.GetValues('Set-Cookie')
        if ($scv) { $out.SetCookies = @($scv) }
      } catch { }
      try {
        $stream = $respObj.GetResponseStream()
        if ($stream -ne $null) {
          $reader = [System.IO.StreamReader]::new($stream, [System.Text.Encoding]::UTF8)
          $out.Body = $reader.ReadToEnd()
          $reader.Close()
        }
        $respObj.Close()
      } catch { }
    }
  } catch {
    if (-not $out.Error) { $out.Error = [string]$_.Exception.Message }
  }
  $sw.Stop()
  $out.Ms = [int]$sw.ElapsedMilliseconds
  return $out
}

function Test-TcpPort {
  param([string]$TargetHost, [int]$Port, [int]$Timeout = 2500)
  $client = New-Object System.Net.Sockets.TcpClient
  try {
    $iar = $client.BeginConnect($TargetHost, $Port, $null, $null)
    $waited = $iar.AsyncWaitHandle.WaitOne($Timeout, $false)
    if (-not $waited) { try { $client.Close() } catch { }; return $false }
    $client.EndConnect($iar)
    try { $client.Close() } catch { }
    return $true
  } catch {
    try { $client.Close() } catch { }
    return $false
  }
}

function Get-FileTextSafe {
  param([string]$Path)
  if (-not $Path) { return '' }
  if ($script:FileTextCache.ContainsKey($Path)) { return [string]$script:FileTextCache[$Path] }
  $t = ''
  try { $t = [System.IO.File]::ReadAllText($Path, [System.Text.Encoding]::UTF8) } catch { $t = '' }
  $script:FileTextCache[$Path] = $t
  return $t
}

function Test-FileContains {
  param([string]$Path, [string]$Needle)
  if (-not $Path) { return $false }
  $text = Get-FileTextSafe $Path
  if (-not $text) { return $false }
  return ($text.IndexOf($Needle, [System.StringComparison]::OrdinalIgnoreCase) -ge 0)
}

function Resolve-AppFile {
  param([string]$RelativePath)
  if (-not $script:Root) { return $null }
  $p1 = Join-PathParts (Join-Path $script:Root 'src') $RelativePath
  if (Test-Path -LiteralPath $p1 -PathType Leaf) { return $p1 }
  $p2 = Join-PathParts $script:Root $RelativePath
  if (Test-Path -LiteralPath $p2 -PathType Leaf) { return $p2 }
  return $null
}

function Get-ProcName {
  param([int]$ProcId)
  if ($ProcId -le 0) { return '' }
  if ($script:ProcNameCache.ContainsKey($ProcId)) { return [string]$script:ProcNameCache[$ProcId] }
  $n = ''
  try {
    $np = Get-Process -Id $ProcId -ErrorAction Stop
    $n = [string]$np.ProcessName
  } catch { $n = '' }
  if (-not $n) {
    # جایگزین: از WMI/CIM بخوان (برای فرآیندهایی که Get-Process نمی‌تواند نامشان را بخواند)
    try {
      $wmi = Get-CimInstance -ClassName Win32_Process -Filter ("ProcessId=" + $ProcId) -ErrorAction Stop
      if ($wmi -and $wmi.Name) { $n = [string]$wmi.Name }
    } catch { }
  }
  $script:ProcNameCache[$ProcId] = $n
  return $n
}

function Get-ExeVersion {
  param([string]$Exe, [string[]]$ExeArgs = @('-v'))
  try {
    $srcPath = ''
    # ترجیح: فایل اجرایی واقعی (npm.cmd روی ویندوز) تا شیم اسکریپتی npm.ps1 که ممکن است توسط ExecutionPolicy مسدود شود
    $cmdApp = Get-Command $Exe -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($cmdApp) { $srcPath = [string]$cmdApp.Source }
    if (-not $srcPath) {
      $cmdAny = Get-Command $Exe -ErrorAction SilentlyContinue | Select-Object -First 1
      if ($cmdAny) { $srcPath = [string]$cmdAny.Source }
    }
    if (-not $srcPath) { return $null }
    $out = & $srcPath @ExeArgs 2>$null | Select-Object -First 1
    if ($null -eq $out) { return $null }
    return ([string]$out).Trim()
  } catch { return $null }
}

# ---------------------------------------------------------------------------
#  شروع
# ---------------------------------------------------------------------------
Write-Host ''
Write-Host '================================================================' -ForegroundColor Cyan
Write-Host '  LINGUA AI — اسکریپت تشخیصی فقط‌خواندنی (Read-Only)   نسخهٔ ' -NoNewline -ForegroundColor Cyan
Write-Host $script:Version -ForegroundColor Cyan
Write-Host '  هدف: ریشه‌یابی خطای «اتصال نشست برقرار نشد»' -ForegroundColor Cyan
Write-Host '================================================================' -ForegroundColor Cyan

# ===========================================================================
#  بررسی ۱ از ۱۲ — یافتن مسیر پروژه
# ===========================================================================
Write-ConsoleSection 'بررسی ۱ از ۱۲ — یافتن مسیر پروژه (Project Root)'

function Get-ProjectScore {
  param([string]$Dir)
  $score = 0
  $notes = New-Object -TypeName 'System.Collections.Generic.List[string]'
  $pkg = Join-PathParts $Dir 'package.json'
  if (Test-Path -LiteralPath $pkg -PathType Leaf) {
    $score += 3
    [void]$notes.Add('package.json')
    $pj = Convert-FromJsonSafe (Get-FileTextSafe $pkg)
    if ($pj -ne $null) {
      $nm = [string](Get-JsonField $pj 'name')
      if ($nm -match '(?i)lingua') { $score += 3; [void]$notes.Add('name=lingua') }
    }
  }
  foreach ($cn in @('next.config.ts', 'next.config.js', 'next.config.mjs')) {
    if (Test-Path -LiteralPath (Join-PathParts $Dir $cn) -PathType Leaf) {
      $score += 3; [void]$notes.Add($cn); break
    }
  }
  if ((Test-Path -LiteralPath (Join-PathParts $Dir 'src/app') -PathType Container) -or (Test-Path -LiteralPath (Join-PathParts $Dir 'app') -PathType Container)) {
    $score += 2; [void]$notes.Add('app-router')
  }
  if ((Test-Path -LiteralPath (Join-PathParts $Dir 'src/middleware.ts') -PathType Leaf) -or (Test-Path -LiteralPath (Join-PathParts $Dir 'middleware.ts') -PathType Leaf)) {
    $score += 2; [void]$notes.Add('middleware.ts')
  }
  if ((Test-Path -LiteralPath (Join-PathParts $Dir 'src/lib/auth.ts') -PathType Leaf) -or (Test-Path -LiteralPath (Join-PathParts $Dir 'lib/auth.ts') -PathType Leaf)) {
    $score += 2; [void]$notes.Add('lib/auth.ts')
  }
  if (Test-Path -LiteralPath (Join-PathParts $Dir '.data/lingua.db') -PathType Leaf) { $score += 2; [void]$notes.Add('.data/lingua.db') }
  if (Test-Path -LiteralPath (Join-PathParts $Dir '.next') -PathType Container) { $score += 1; [void]$notes.Add('.next') }
  if (Test-Path -LiteralPath (Join-PathParts $Dir 'node_modules') -PathType Container) { $score += 1; [void]$notes.Add('node_modules') }
  return [pscustomobject]@{ Score = $score; Notes = [string]::Join(', ', $notes.ToArray()) }
}

function Find-ProjectRoots {
  param([string]$Hint)
  $cand = New-Object -TypeName 'System.Collections.Generic.List[string]'
  if ($Hint) { [void]$cand.Add($Hint) }
  foreach ($start in @($PSScriptRoot, (Get-Location).Path)) {
    if ($start) {
      $p = $start
      for ($i = 0; $i -le 4; $i++) {
        if (-not $p) { break }
        [void]$cand.Add($p)
        $parent = Split-Path -Parent $p
        if ($parent -eq $p) { break }
        $p = $parent
      }
    }
  }
  $prof = ''
  try { $prof = [Environment]::GetFolderPath('UserProfile') } catch { $prof = '' }
  if (-not $prof) { $prof = [string]$env:USERPROFILE }
  if ($prof) {
    foreach ($sub in @('Desktop', 'Documents', 'Downloads', 'source/repos', 'Projects', 'projects', 'dev', 'code', 'Code')) {
      $dir = Join-PathParts $prof $sub
      if (Test-Path -LiteralPath $dir -PathType Container) {
        try {
          $kids = Get-ChildItem -LiteralPath $dir -Directory -Depth 1 -ErrorAction SilentlyContinue
          foreach ($k in $kids) { [void]$cand.Add($k.FullName) }
        } catch {
          try {
            $kids2 = Get-ChildItem -LiteralPath $dir -Directory -ErrorAction SilentlyContinue
            foreach ($k2 in $kids2) { [void]$cand.Add($k2.FullName) }
          } catch { }
        }
      }
    }
  }
  $seen = @{}
  $out = New-Object -TypeName 'System.Collections.Generic.List[object]'
  foreach ($c in $cand) {
    if (-not $c) { continue }
    if (-not (Test-Path -LiteralPath $c -PathType Container)) { continue }
    $full = ''
    try { $full = (Resolve-Path -LiteralPath $c -ErrorAction Stop).Path } catch { continue }
    $key = $full.ToLowerInvariant()
    if ($seen.ContainsKey($key)) { continue }
    $seen[$key] = $true
    $sc = Get-ProjectScore $full
    [void]$out.Add([pscustomobject]@{ Path = $full; Score = [int]$sc.Score; Notes = [string]$sc.Notes })
  }
  $sorted = @($out | Sort-Object -Property Score -Descending)
  return $sorted
}

$roots = @(Find-ProjectRoots -Hint $ProjectPath)
$best = $null
if ($roots.Count -gt 0) { $best = $roots[0] }

if ($best -ne $null -and $best.Score -ge 10) {
  $script:Root = $best.Path
  $script:Ev.RootOk = $true
  Add-Result 'پایه' 'OK' ('مسیر پروژه پیدا شد: ' + $script:Root) @(
    'امتیاز تشخیص پروژه: ' + $best.Score + ' (' + $best.Notes + ')'
  )
} elseif ($best -ne $null -and $best.Score -ge 6) {
  $script:Root = $best.Path
  $script:Ev.RootOk = $true
  Add-Result 'پایه' 'WARN' ('پوشهٔ پیدا شده کاملاً مطابق پروژهٔ LINGUA AI نیست: ' + $script:Root) @(
    'امتیاز تشخیص: ' + $best.Score + ' (' + $best.Notes + ')',
    'اگر مسیر دقیق پروژه جای دیگری است، با پارامتر -ProjectPath اجرا کنید.'
  )
} else {
  Add-Result 'پایه' 'FAIL' 'پروژهٔ LINGUA AI پیدا نشد.' @(
    'پوشه‌های بررسی‌شده: مسیر اسکریپت و والدین آن، پوشهٔ جاری و والدین آن، و پوشه‌های Desktop/Documents/Downloads/Projects در پروفایل کاربر.',
    'اسکریپت را کنار package.json پروژه اجرا کنید یا با پارامتر -ProjectPath مسیر را مشخص کنید.',
    'بررسی‌های وابسته به فایل‌های پروژه (۲ تا ۷ و بخش‌هایی از ۵) با این محدودیت انجام می‌شوند.'
  )
}

if ($roots.Count -gt 1) {
  $others = @()
  foreach ($r in $roots) {
    if ($r.Path -ne $script:Root -and $r.Score -ge 10) { $others += ($r.Path + ' (امتیاز ' + $r.Score + ')') }
  }
  if ($others.Count -gt 0) {
    $script:Ev.OtherClones = $others
    Add-Result 'پایه' 'WARN' 'بیش از یک نسخهٔ کامل پروژه روی این سیستم پیدا شد' $others
  }
}

# ===========================================================================
#  بررسی ۲ از ۱۲ — تشخیص پشتهٔ فناوری
# ===========================================================================
Write-ConsoleSection 'بررسی ۲ از ۱۲ — تشخیص پشتهٔ فناوری (Tech Stack)'

$script:Pkg = $null
$depMap = @{}
$buildIdPath = ''
$buildIdTime = $null

if ($script:Root) {
  $pkgPath = Join-PathParts $script:Root 'package.json'
  if (Test-Path -LiteralPath $pkgPath -PathType Leaf) {
    $script:Pkg = Convert-FromJsonSafe (Get-FileTextSafe $pkgPath)
  }
  if ($script:Pkg -ne $null) {
    $deps = Get-JsonField $script:Pkg 'dependencies'
    if ($deps -ne $null) { foreach ($pr in $deps.PSObject.Properties) { $depMap[$pr.Name] = [string]$pr.Value } }
    $devDeps = Get-JsonField $script:Pkg 'devDependencies'
    if ($devDeps -ne $null) { foreach ($pr2 in $devDeps.PSObject.Properties) { $depMap[$pr2.Name] = [string]$pr2.Value } }
  }
}

if ($script:Pkg -ne $null) {
  $stackLines = @()
  $stackLines += ('نام بسته: ' + [string](Get-JsonField $script:Pkg 'name') + ' — نسخه: ' + [string](Get-JsonField $script:Pkg 'version'))
  foreach ($k in @('next', 'react', 'react-dom', 'typescript', 'better-sqlite3', 'jose', 'bcryptjs', 'zod', 'tailwindcss', 'vitest', 'pg', 'mysql2', 'redis', 'ioredis')) {
    if ($depMap.ContainsKey($k)) { $stackLines += ('  ' + $k + ' = ' + [string]$depMap[$k]) }
  }
  foreach ($lf in @('package-lock.json', 'yarn.lock', 'pnpm-lock.yaml')) {
    if (Test-Path -LiteralPath (Join-PathParts $script:Root $lf) -PathType Leaf) { $stackLines += ('فایل قفل وابستگی‌ها: ' + $lf) }
  }
  if (Test-Path -LiteralPath (Join-PathParts $script:Root 'src/app/layout.tsx') -PathType Leaf) { $stackLines += 'ساختار: Next.js App Router (src/app)' }
  elseif (Test-Path -LiteralPath (Join-PathParts $script:Root 'app/layout.tsx') -PathType Leaf) { $stackLines += 'ساختار: Next.js App Router (app)' }
  Add-Result 'پایه' 'OK' 'پشتهٔ فناوری شناسایی شد' $stackLines
} elseif ($script:Root) {
  Add-Result 'پایه' 'WARN' 'package.json خوانده نشد' @('فایل package.json در مسیر پروژه پیدا نشد یا قابل خواندن نبود.')
}

# دیتابیس و Redis بر اساس وابستگی‌ها
$script:DbEngine = 'نامشخص'
if ($depMap.ContainsKey('better-sqlite3')) { $script:DbEngine = 'SQLite (better-sqlite3)' }
elseif ($depMap.ContainsKey('pg')) { $script:DbEngine = 'PostgreSQL (pg)' }
elseif ($depMap.ContainsKey('mysql2')) { $script:DbEngine = 'MySQL (mysql2)' }
$script:RedisUsed = ($depMap.ContainsKey('redis') -or $depMap.ContainsKey('ioredis') -or $depMap.ContainsKey('bullmq') -or $depMap.ContainsKey('@upstash/redis'))

if ($script:Pkg -ne $null) {
  if ($script:DbEngine -eq 'SQLite (better-sqlite3)') {
    Add-Result 'پایه' 'OK' 'موتور دیتابیس پروژه: SQLite فایل‌محور (better-sqlite3) — PostgreSQL استفاده نمی‌شود' @(
      'این پروژه به سرور PostgreSQL/MySQL نیازی ندارد؛ داده در فایل .data\lingua.db نگهداری می‌شود.',
      'بررسی اتصال دیتابیس در بخش «Database» از مسیر /api/health و فایل دیتابیس انجام می‌شود.'
    )
  } else {
    Add-Result 'پایه' 'INFO' ('موتور دیتابیس تشخیص‌داده‌شده از package.json: ' + $script:DbEngine) @()
  }
  if (-not $script:RedisUsed) {
    Add-Result 'پایه' 'OK' 'Redis در این پروژه استفاده نمی‌شود' @(
      'هیچ‌یک از بسته‌های redis / ioredis / bullmq / @upstash/redis در package.json نیست.',
      'محدودیت نرخ (rate-limit) درون‌حافظه‌ای است و به سرویس خارجی وابسته نیست.'
    )
  }
}

# نسخهٔ Node و npm
$nodeVer = Get-ExeVersion -Exe 'node' -ExeArgs @('-v')
$npmVer = Get-ExeVersion -Exe 'npm' -ExeArgs @('-v')
if ($nodeVer) {
  $script:Ev.NodeVersion = [string]$nodeVer
  $nodeMajor = 0
  try { $nodeMajor = [int]([string]$nodeVer).TrimStart('v').Split('.')[0] } catch { $nodeMajor = 0 }
  $nDetail = @('node: ' + [string]$nodeVer + ' — npm: ' + [string]$npmVer)
  if ($nodeMajor -gt 0 -and $nodeMajor -lt 18) {
    Add-Result 'پایه' 'FAIL' ('نسخهٔ Node قدیمی است: ' + [string]$nodeVer) ($nDetail + @('Next.js 15 حداقل Node 18.18 (توصیه: 20 یا بالاتر) لازم دارد. Node را به‌روزرسانی کنید.'))
  } else {
    Add-Result 'پایه' 'OK' 'Node.js و npm در دسترس هستند' $nDetail
  }
} else {
  $script:Ev.NodeMissing = $true
  Add-Result 'پایه' 'FAIL' 'Node.js در PATH پیدا نشد' @('برای اجرای برنامه باید Node.js نصب باشد (نسخهٔ 18.18 یا بالاتر).')
}

# وضعیت گیت (فقط خواندنی)
if ($script:Root) {
  $gitDir = Join-PathParts $script:Root '.git'
  $gitCmd = Get-Command git -ErrorAction SilentlyContinue
  if (Test-Path -LiteralPath $gitDir) {
    if ($gitCmd) {
      $gLines = @()
      try {
        $head = & git -C $script:Root rev-parse --short HEAD 2>$null
        if ($LASTEXITCODE -eq 0 -and $head) {
          $gLines += ('HEAD: ' + ([string]$head).Trim())
          $subj = & git -C $script:Root log -1 --format='%ad | %s' --date=short 2>$null
          if ($subj) { $gLines += ('آخرین کامیت: ' + ([string]$subj).Trim()) }
          $br = & git -C $script:Root rev-parse --abbrev-ref HEAD 2>$null
          if ($br) { $gLines += ('شاخهٔ فعلی: ' + ([string]$br).Trim()) }
          $patchRef = & git -C $script:Root rev-parse --verify --quiet 'a3627b1^{commit}' 2>$null
          if ($LASTEXITCODE -eq 0 -and $patchRef) {
            & git -C $script:Root merge-base --is-ancestor 'a3627b1^{commit}' HEAD 2>$null
            if ($LASTEXITCODE -eq 0) { $gLines += 'کامیت وصلهٔ نشست (a3627b1): در تاریخچهٔ HEAD شما وجود دارد — بله' }
            else { $gLines += 'کامیت وصلهٔ نشست (a3627b1): در مخزن هست ولی جزء HEAD فعلی نیست — خیر' }
          } else {
            $gLines += 'کامیت وصلهٔ نشست (a3627b1): در مخزن محلی پیدا نشد (مخزن قدیمی است یا هنوز fetch نشده)'
          }
          Add-Result 'پایه' 'INFO' 'وضعیت مخزن گیت (فقط‌خواندنی)' $gLines
        } else {
          Add-Result 'پایه' 'INFO' 'اطلاعات گیت خوانده نشد' @('git نتوانست مخزن را بخواند (احتمالاً مالکیت پوشه یا مخزن ناقص).')
        }
      } catch {
        Add-Result 'پایه' 'INFO' 'اطلاعات گیت خوانده نشد' @([string]$_.Exception.Message)
      }
    } else {
      Add-Result 'پایه' 'INFO' 'پوشهٔ .git وجود دارد ولی دستور git در PATH نیست' @()
    }
  } else {
    Add-Result 'پایه' 'INFO' 'مخزن گیت در پوشهٔ پروژه پیدا نشد' @('فایل‌های پروژه بدون .git کپی شده‌اند؛ برای دریافت وصله‌ها به مخزن اصلی نیاز خواهید داشت.')
  }

  # بیلد production
  $buildIdPath = Join-PathParts $script:Root '.next/BUILD_ID'
  if (Test-Path -LiteralPath $buildIdPath -PathType Leaf) {
    try {
      $script:BuildId = (Get-FileTextSafe $buildIdPath).Trim()
      $buildIdTime = (Get-Item -LiteralPath $buildIdPath).LastWriteTime
      Add-Result 'پایه' 'INFO' ('بیلد production موجود است — BUILD_ID: ' + $script:BuildId) @(
        'زمان ساخت بیلد: ' + $buildIdTime.ToString('yyyy-MM-dd HH:mm:ss')
      )
    } catch { }
  } else {
    $script:Ev.BuildMissing = $true
  }
}

# ===========================================================================
#  بررسی ۳ از ۱۲ — فایل‌های محیطی و پیکربندی (بدون افشای مقادیر)
# ===========================================================================
Write-ConsoleSection 'بررسی ۳ از ۱۲ — فایل‌های محیطی و پیکربندی (مقادیر حساس پوشانده می‌شوند)'

function Read-EnvFile {
  param([string]$Path)
  $map = @{}
  try {
    $lines = [System.IO.File]::ReadAllLines($Path, [System.Text.Encoding]::UTF8)
    foreach ($ln in $lines) {
      $t = [string]$ln
      $t = $t.Trim()
      if (-not $t) { continue }
      if ($t.StartsWith('#')) { continue }
      $t = [regex]::Replace($t, '^export\s+', '', [System.Text.RegularExpressions.RegexOptions]::IgnoreCase)
      $eq = $t.IndexOf('=')
      if ($eq -lt 1) { continue }
      $key = $t.Substring(0, $eq).Trim()
      $val = $t.Substring($eq + 1).Trim()
      if ($val.Length -ge 2) {
        $first = $val.Substring(0, 1)
        $last = $val.Substring($val.Length - 1, 1)
        if (($first -eq '"' -and $last -eq '"') -or ($first -eq "'" -and $last -eq "'")) {
          $val = $val.Substring(1, $val.Length - 2)
        }
      }
      if ($key) { $map[$key] = $val }
    }
  } catch { }
  return $map
}

function Show-EnvValue {
  param([string]$Key, [string]$Value)
  if ($null -eq $Value) { return '[بدون مقدار]' }
  if ($Value.Length -eq 0) { return '[خالی]' }
  $k = $Key.ToUpperInvariant()
  # هر مقداری که شبیه URL دارای اعتبارنامه باشد، در هر حالتی پوشانده می‌شود
  if ($Value -match '://[^/\s]*:[^/\s]*@') { return '[تعریف‌شده — مقدار مخفی (شامل اعتبارنامه در آدرس)]' }
  if ($k -eq 'AUTH_SECRET') {
    if ($Value -eq $script:DefaultAuthSecret) { return '[مقدار پیش‌فرض توسعه — باید تغییر کند] (طول: ' + $Value.Length + ')' }
    return '[تعریف‌شده — مقدار مخفی] (طول: ' + $Value.Length + ')'
  }
  if ($k -eq 'DATABASE_PATH') { return $Value }
  if ($k -eq 'OPENAI_BASE_URL' -or $k -eq 'ANTHROPIC_BASE_URL') {
    if ($Value -match '(?i)(key|token|secret)=') { return '[تعریف‌شده — آدرس حاوی پارامتر حساس: مقدار مخفی]' }
    return $Value
  }
  if ($script:SafeEnvKeys -contains $k) { return $Value }
  return '[تعریف‌شده — مقدار مخفی] (طول: ' + $Value.Length + ')'
}

function Merge-EnvMaps {
  param([string[]]$FilesAscending)
  $merged = @{}
  foreach ($rel in $FilesAscending) {
    $p = Join-PathParts $script:Root $rel
    if (Test-Path -LiteralPath $p -PathType Leaf) {
      $m = Read-EnvFile $p
      foreach ($k in $m.Keys) { $merged[$k] = $m[$k] }
    }
  }
  return $merged
}

$allEnvFiles = @('.env', '.env.local', '.env.development', '.env.production', '.env.development.local', '.env.production.local', '.env.test.local', '.env.example')
$missingEnvFiles = @()

if ($script:Root) {
  foreach ($f in $allEnvFiles) {
    $p = Join-PathParts $script:Root $f
    if (Test-Path -LiteralPath $p -PathType Leaf) {
      $info = Get-Item -LiteralPath $p
      $map = Read-EnvFile $p
      $detail = @('حجم: ' + (Format-Size $info.Length) + ' — آخرین تغییر: ' + $info.LastWriteTime.ToString('yyyy-MM-dd HH:mm'))
      if ($map.Count -eq 0) {
        $detail += 'هیچ کلید فعالی ندارد (یا فقط کامنت است).'
      } else {
        foreach ($k in ($map.Keys | Sort-Object)) {
          $detail += ('  ' + $k + ' = ' + (Show-EnvValue -Key ([string]$k) -Value ([string]$map[$k])))
        }
      }
      Add-Result 'پایه' 'INFO' ('فایل ' + $f + ' موجود است (مقادیر حساس پوشانده شده‌اند)') $detail
    } else {
      $missingEnvFiles += $f
    }
  }
  if ($missingEnvFiles.Count -gt 0) {
    Add-Result 'پایه' 'INFO' ('فایل‌های env موجود نیستند: ' + ($missingEnvFiles -join '، ')) @(
      'نبود این فایل‌ها لزوماً خطا نیست؛ برنامه پیش‌فرض‌های داخلی دارد (AI_PROVIDER=local و SQLite در .data).'
    )
  }

  $script:EnvDev = Merge-EnvMaps -FilesAscending @('.env', '.env.development', '.env.local', '.env.development.local')
  $script:EnvProd = Merge-EnvMaps -FilesAscending @('.env', '.env.production', '.env.local', '.env.production.local')

  # کلیدهای بی‌اثر (مربوط به سرویس‌هایی که این پروژه ندارد)
  $ignoredKeys = @()
  foreach ($srcMap in @($script:EnvProd, $script:EnvDev)) {
    foreach ($k in $srcMap.Keys) {
      if ($k -match '^(?i)(DATABASE_URL|POSTGRES_URL|POSTGRESQL_URL|PGHOST|PGPORT|PGUSER|PGPASSWORD|PGDATABASE|REDIS_URL|REDIS_HOST|MYSQL_URL|MONGODB_URI)$') {
        if ($ignoredKeys -notcontains $k) { $ignoredKeys += $k }
      }
    }
  }
  if ($ignoredKeys.Count -gt 0) {
    Add-Result 'پایه' 'WARN' 'کلیدهای env مربوط به PostgreSQL/Redis/MySQL تنظیم شده‌اند ولی این پروژه آن‌ها را نمی‌خواند' @(
      ('کلیدها: ' + ($ignoredKeys -join '، ')),
      'این برنامه فقط SQLite (کلید DATABASE_PATH) را می‌شناسد؛ این کلیدها بی‌اثرند و اگر انتظار اتصال به Postgres دارید، منشأ اشتباه است.'
    )
  }

  # متغیرهای محیطی همین پنجرهٔ PowerShell (ممکن است روی سرورِ اجراشده از این پنجره اثر بگذارند)
  $shellSet = @()
  foreach ($k2 in @('AUTH_SECRET', 'AI_PROVIDER', 'OPENAI_API_KEY', 'ANTHROPIC_API_KEY', 'DATABASE_PATH', 'NODE_ENV')) {
    $v = [Environment]::GetEnvironmentVariable($k2)
    if ($null -ne $v -and $v.Length -gt 0) { $shellSet += ($k2 + ' = ' + (Show-EnvValue -Key $k2 -Value ([string]$v))) }
  }
  if ($shellSet.Count -gt 0) {
    Add-Result 'پایه' 'INFO' 'متغیرهای محیطی تنظیم‌شده در همین پنجرهٔ PowerShell' ($shellSet + @('توجه: این‌ها فقط مربوط به همین پنجره‌اند؛ سرور ممکن است از پنجرهٔ دیگری اجرا شده باشد. متغیرهای شل بر فایل‌های .env اولویت دارند.'))
  }
}

# ===========================================================================
#  آماده‌سازی: پورت‌های شنونده (برای بررسی‌های ۴ و ۱۲)
# ===========================================================================
function Initialize-ListeningPorts {
  $map = @{}
  $ok = $false
  $cmd = Get-Command Get-NetTCPConnection -ErrorAction SilentlyContinue
  if ($cmd) {
    try {
      $conns = Get-NetTCPConnection -State Listen -ErrorAction Stop
      foreach ($c in $conns) {
        $port = [int]$c.LocalPort
        if (-not $map.ContainsKey($port)) { $map[$port] = New-Object -TypeName 'System.Collections.Generic.List[object]' }
        [void]$map[$port].Add([pscustomobject]@{ Address = [string]$c.LocalAddress; ProcId = [int]$c.OwningProcess })
      }
      $ok = $true
    } catch { $ok = $false }
  }
  if (-not $ok) {
    foreach ($proto in @('tcp', 'tcpv6')) {
      try {
        $lines = & netstat -ano -p $proto 2>$null
        foreach ($ln in $lines) {
          if ([string]$ln -match '^\s*TCP\s+(\S+):(\d+)\s+(\S+):(\d+)\s+(\S+)\s+(\d+)\s*$') {
            $lport = [int]$matches[2]
            $fport = [int]$matches[4]
            $owner = [int]$matches[6]
            $laddr = [string]$matches[1]
            if ($fport -eq 0) {
              if (-not $map.ContainsKey($lport)) { $map[$lport] = New-Object -TypeName 'System.Collections.Generic.List[object]' }
              [void]$map[$lport].Add([pscustomobject]@{ Address = $laddr; ProcId = $owner })
            }
          }
        }
        $ok = $true
      } catch { }
    }
  }
  $script:ListenPorts = $map
  return $ok
}

$portScanOk = Initialize-ListeningPorts
$appPort = 3000
try { $appPort = ([Uri]$script:Base).Port } catch { $appPort = 3000 }
if ($appPort -le 0) { $appPort = 3000 }

# ===========================================================================
#  آماده‌سازی پراب‌ها و نقشه‌های نمایش
# ===========================================================================
$script:Probes = @{}
$script:HealthJson = $null
$script:HealthData = $null
$script:AltHostWorks = ''
$script:PhraseInfo = @{ EnSrc = @(); EnBuild = @(); FaSrc = @() }
$script:NewestSrc = $null
$script:NewestSrcFile = ''
$script:AreaFa = @{
  'Frontend' = 'Frontend'; 'Backend' = 'Backend'; 'Database' = 'Database'; 'Session' = 'Session'
  'Authentication' = 'Authentication'; 'AI' = 'AI'; 'Redis' = 'Redis'
  'Ports' = 'پورت‌ها و سرویس‌ها'; 'Logs' = 'لاگ‌ها'; 'پایه' = 'پایه (پروژه/پشته/env)'
}
$script:NeededInfo = @(
  'متن دقیق پیام خطا روی صفحه (انگلیسی یا فارسی؟ و کد داخل پرانتز مثل «کد 401» یا «خطای شبکه»)',
  'آدرس نوار آدرس مرورگر در لحظهٔ خطا (http://localhost:3000 یا 127.0.0.1 یا دامنهٔ دیگر؟ آیا داخل iframe/پیش‌نمایش است؟)',
  '۲۰ خط آخر پنجرهٔ ترمینالی که سرور در آن اجرا شده، به‌ویژه خطوطی که با [login] یا [auth] یا Error شروع می‌شوند',
  'خطاهای کنسول مرورگر (F12 → Console) در لحظهٔ زدن دکمهٔ ورود و درخواست Network برای /api/auth/me',
  'اینکه آیا از VPN/پروکسی/افزونهٔ مسدودکننده یا حالت ناشناس مرورگر استفاده می‌شود',
  'اینکه برنامه مستقیم باز شده یا داخل صفحهٔ دیگری (iframe) — و آیا در یک تب جدید هم همین خطا رخ می‌دهد'
)

function Get-ProjectSourceFiles {
  param([string]$Dir, [string[]]$Exts, [int]$MaxSize = 500000, [int]$MaxFiles = 900)
  $outList = New-Object 'System.Collections.Generic.List[object]'
  if (-not $Dir) { return $outList }
  if (-not (Test-Path -LiteralPath $Dir -PathType Container)) { return $outList }
  $skipDirs = @('node_modules', '.next', '.git', '.data', 'dist', 'build', 'coverage', 'out', '.turbo', '.vercel')
  $stack = New-Object 'System.Collections.Generic.Stack[string]'
  $stack.Push($Dir)
  while ($stack.Count -gt 0 -and $outList.Count -lt $MaxFiles) {
    $cur = $stack.Pop()
    $files = @(Get-ChildItem -LiteralPath $cur -File -ErrorAction SilentlyContinue)
    foreach ($it in $files) {
      $ext = $it.Extension.ToLowerInvariant()
      if ($Exts -notcontains $ext) { continue }
      if ($it.Length -gt $MaxSize) { continue }
      [void]$outList.Add($it)
      if ($outList.Count -ge $MaxFiles) { break }
    }
    if ($outList.Count -ge $MaxFiles) { break }
    $subDirs = @(Get-ChildItem -LiteralPath $cur -Directory -ErrorAction SilentlyContinue)
    foreach ($sd in $subDirs) {
      if ($skipDirs -contains ([string]$sd.Name).ToLowerInvariant()) { continue }
      $stack.Push([string]$sd.FullName)
    }
  }
  return $outList
}

function Find-PhraseInBuild {
  param([string]$Dir, [string]$Phrase, [int]$MaxFiles = 350)
  $hits = New-Object 'System.Collections.Generic.List[string]'
  if (-not $Dir) { return $hits }
  $stDir = Join-PathParts $Dir '.next\static'
  if (-not (Test-Path -LiteralPath $stDir -PathType Container)) { return $hits }
  $items = @(Get-ChildItem -LiteralPath $stDir -Recurse -File -Filter '*.js' -ErrorAction SilentlyContinue)
  $n = 0
  foreach ($it in $items) {
    $n++
    if ($n -gt $MaxFiles) { break }
    if ($it.Length -gt 4000000) { continue }
    $txt = ''
    try { $txt = [System.IO.File]::ReadAllText($it.FullName, [System.Text.Encoding]::UTF8) } catch { $txt = '' }
    if ($txt -and $txt.IndexOf($Phrase, [System.StringComparison]::OrdinalIgnoreCase) -ge 0) {
      [void]$hits.Add([string]$it.FullName)
      if ($hits.Count -ge 5) { break }
    }
  }
  return $hits
}

# ===========================================================================
#  بررسی ۴ از ۱۲ — وضعیت Frontend و Backend
# ===========================================================================
Write-ConsoleSection 'بررسی ۴ از ۱۲ — وضعیت Frontend و Backend'

# --- پورت و فرآیند شنونده ---
$listenItems = @()
if ($script:ListenPorts.ContainsKey($appPort)) { $listenItems = @($script:ListenPorts[$appPort]) }
$portOpen = ($listenItems.Count -gt 0)
$listenerPids = @()
$listenAddrs = @()
foreach ($li in $listenItems) {
  if ($listenerPids -notcontains $li.ProcId) { $listenerPids += [int]$li.ProcId }
  if ($listenAddrs -notcontains $li.Address) { $listenAddrs += [string]$li.Address }
}
$wildcardBind = $false
foreach ($ad in $listenAddrs) { if ($ad -eq '0.0.0.0' -or $ad -eq '::' -or $ad -eq '*') { $wildcardBind = $true } }
$onlyLocalhost = ($listenAddrs.Count -gt 0 -and -not $wildcardBind)

$listenerProcName = ''
$listenerPidVal = 0
if ($listenerPids.Count -gt 0) { $listenerPidVal = [int]$listenerPids[0]; $listenerProcName = Get-ProcName $listenerPidVal }
$isNodeProc = ($listenerProcName -match '(?i)^(node|next|bun|deno)')
# اگر نام فرآیند خوانده نشد (خطای دسترسی)، فرض «فرآیند اشتباه» نمی‌گذاریم و در ادامه با CommandLine و /api/health نتیجه می‌گیریم
$wrongProc = ($portOpen -and $listenerProcName -and (-not $isNodeProc))

$script:Ev.PortOpen = $portOpen
$script:Ev.PortPid = $listenerPidVal
$script:Ev.PortProc = $listenerProcName
$script:Ev.WrongProc = $wrongProc
$script:Ev.OnlyLocal = $onlyLocalhost
$script:Ev.MultiListen = ($listenerPids.Count -gt 1)

# --- فرآیندهای Node در حال اجرا (فقط خواندن) ---
$nodeProcs = @()
try {
  $ciList = @(Get-CimInstance -ClassName Win32_Process -Filter "Name='node.exe'" -ErrorAction Stop)
  foreach ($ci in $ciList) {
    $nodeProcs += [pscustomobject]@{ ProcId = [int]$ci.ProcessId; Cmd = [string]$ci.CommandLine }
  }
} catch {
  try {
    $gpList = @(Get-Process -Name node -ErrorAction Stop)
    foreach ($gp in $gpList) { $nodeProcs += [pscustomobject]@{ ProcId = [int]$gp.Id; Cmd = '(CommandLine در دسترس نیست)' } }
  } catch { }
}
$nextProcFound = $false
$devMode = $false
$listenerIsNodeProc = $false
foreach ($npx0 in $nodeProcs) {
  if ([int]$npx0.ProcId -eq [int]$script:Ev.PortPid) { $listenerIsNodeProc = $true }
  if ($npx0.Cmd -match '(?i)\bnext\b' -or $npx0.Cmd -match '(?i)next-server') { $nextProcFound = $true }
  if ($npx0.Cmd -match '(?i)\bnext\b.*\bdev\b') { $devMode = $true }
}
$script:Ev.NodeCount = $nodeProcs.Count
$script:Ev.NextProcFound = ($nextProcFound -or $listenerIsNodeProc)
$script:Ev.DevMode = $devMode

# --- پراب صفحهٔ اصلی و صفحهٔ ورود ---
$rootProbe = Invoke-HttpProbe -Url ($script:Base + '/') -Timeout $TimeoutMs
if (-not $rootProbe.GotResponse -and $portOpen) {
  $altUrls = @()
  try {
    $u0 = [Uri]$script:Base
    if ($u0.Host -eq '127.0.0.1') { $altUrls += ('http://localhost:' + $appPort + '/') }
    elseif ($u0.Host -eq 'localhost') { $altUrls += ('http://127.0.0.1:' + $appPort + '/') }
    $altUrls += ('http://[::1]:' + $appPort + '/')
  } catch { }
  foreach ($au in $altUrls) {
    $ap = Invoke-HttpProbe -Url $au -Timeout 3000
    if ($ap.GotResponse) {
      $script:AltHostWorks = $au
      $rootProbe = $ap
      break
    }
  }
}
$script:Probes['root'] = $rootProbe

# --- نتیجهٔ Backend: پورت و فرآیند ---
if (-not $portOpen) {
  if ($rootProbe.GotResponse) {
    Add-Result 'Backend' 'WARN' ('سرور پاسخ می‌دهد ولی پورت ' + $appPort + ' در فهرست پورت‌های گوش‌دهنده دیده نشد') @(
      'ممکن است پورت با روش دیگری (مثلاً یک پروکسی) به برنامه نگاشت شده باشد.',
      ('آدرس پاسخ‌ده: ' + $rootProbe.Url)
    )
  } else {
    $bd = @('هیچ فرآیندی روی پورت ' + $appPort + ' گوش نمی‌دهد (TCP).')
    if ($script:Ev.NodeMissing) { $bd += 'Node.js در PATH نیست؛ بنابراین npm run dev قابل اجرا نیست.' }
    elseif ($script:Ev.NodeCount -eq 0) { $bd += 'هیچ فرآیند node.exe در حال اجرا نیست.' }
    else { $bd += ('فرآیندهای node.exe در حال اجرا: ' + $script:Ev.NodeCount + ' — هیچ‌کدام روی پورت ' + $appPort + ' گوش نمی‌دهند.') }
    Add-Result 'Backend' 'FAIL' ('سرور برنامه روی پورت ' + $appPort + ' اجرا نیست') $bd
    if ($script:Root) {
      Add-Fix 'سرور را اجرا کنید: در پنجرهٔ PowerShell وارد پوشهٔ پروژه شوید و «npm run dev» را اجرا کنید (یا در صورت وجود بیلد: «npm start»).'
    } else {
      Add-Fix 'پوشهٔ پروژه را پیدا کنید و «npm run dev» را در آن اجرا کنید.'
    }
  }
} elseif ($wrongProc) {
  Add-Result 'Backend' 'FAIL' ('پورت ' + $appPort + ' توسط فرآیندی غیر از Node اشغال شده: ' + $listenerProcName + ' (PID ' + $listenerPidVal + ')') @(
    'برنامهٔ LINGUA AI برای اجرا به این پورت نیاز دارد؛ تا آزاد نشود سرور بالا نمی‌آید.',
    'این اسکریپت هیچ فرآیندی را متوقف نمی‌کند؛ بررسی و بستن آن با اجازهٔ شما انجام شود.'
  )
  Add-Fix ('بررسی کنید چه برنامه‌ای پورت ' + $appPort + ' را گرفته است (PID ' + $listenerPidVal + ') و با تأیید خودتان آن را ببندید یا پورت برنامه را تغییر دهید.')
} else {
  $bindLabel = 'روی همهٔ اینترفیس‌ها (0.0.0.0)'
  if ($onlyLocalhost) { $bindLabel = 'فقط روی همین کامپیوتر (127.0.0.1/::1)' }
  $bdet = @(
    ('فرآیند شنونده: ' + $listenerProcName + ' — PID ' + $listenerPidVal),
    ('آدرس گوش‌دهنده: ' + ($listenAddrs -join '، ') + ' — ' + $bindLabel)
  )
  if ($devMode) { $bdet += 'حالت اجرا: توسعه (next dev)' }
  elseif ($script:Ev.NextProcFound) { $bdet += 'حالت اجرا: production (next start / next-server)' }
  Add-Result 'Backend' 'OK' ('سرور روی پورت ' + $appPort + ' در حال گوش دادن است') $bdet
  if ($onlyLocalhost) {
    Add-Result 'Backend' 'WARN' 'سرور فقط روی 127.0.0.1 گوش می‌دهد' @('اگر می‌خواهید از دستگاه دیگری در شبکه به برنامه دسترسی داشته باشید، سرور باید روی 0.0.0.0 گوش دهد (اسکریپت‌های این پروژه همین‌طور هستند).')
  }
  if ($script:Ev.MultiListen) {
    Add-Result 'Backend' 'WARN' 'بیش از یک فرآیند روی پورت برنامه گوش می‌دهد' @('ممکن است نسخهٔ قدیمی و جدید هم‌زمان اجرا شده باشند؛ ناسازگاری نشست را بررسی کنید.')
  }
}

if ($script:AltHostWorks) {
  Add-Result 'Backend' 'WARN' ('آدرس ' + $script:Base + ' پاسخ نداد ولی ' + $script:AltHostWorks + ' پاسخ داد') @('احتمال مشکل نام میزبان (localhost در برابر 127.0.0.1 یا IPv6) وجود دارد؛ مرورگر را با همان آدرسی باز کنید که پاسخ می‌دهد.')
  Add-Fix ('برنامه را مستقیماً با آدرس ' + $script:AltHostWorks + ' باز کنید و ورود را امتحان کنید.')
}

# --- پراب سلامت /api/health ---
$healthProbe = Invoke-HttpProbe -Url ($script:Base + '/api/health') -Timeout $TimeoutMs
$script:Probes['health'] = $healthProbe
if ($healthProbe.GotResponse) {
  $healthJson = Convert-FromJsonSafe $healthProbe.Body
  $healthData = Get-JsonField $healthJson 'data'
  $script:HealthJson = $healthJson
  $script:HealthData = $healthData
  $hStatus = [string](Get-JsonField $healthData 'status')
  $hDbField = [string](Get-JsonField $healthData 'database')
  $script:Ev.HealthStatus = $hStatus
  $script:Ev.HealthDb = $hDbField
  if ($healthProbe.Status -eq 200 -and [bool](Get-JsonField $healthJson 'ok')) {
    $script:Ev.HealthOk = $true
    Add-Result 'Backend' 'OK' 'مسیر سلامت /api/health پاسخ 200 و ok:true داد' @(
      ('status: ' + $hStatus + ' — database: ' + $hDbField),
      ('زمان پاسخ: ' + $healthProbe.Ms + ' میلی‌ثانیه')
    )
    if ($healthProbe.Ms -gt 3000) {
      Add-Result 'Backend' 'WARN' ('پاسخ سرور کند است (' + $healthProbe.Ms + ' میلی‌ثانیه)') @('کندی شدید سرور می‌تواند باعث timeout شدن درخواست بررسی نشست و پیام «خطای شبکه» شود.')
      Add-Fix 'علت کندی سرور را بررسی کنید (بار CPU/دیسک، آنتی‌ویروس، تعداد فرآیندهای Node).'
    }
  } else {
    Add-Result 'Backend' 'FAIL' ('/api/health پاسخ سالم نداد (کد ' + $healthProbe.Status + ')') @(
      ('پاسخ: ' + (Get-ShortText (Protect-Secrets $healthProbe.Body) 200))
    )
  }
} else {
  Add-Result 'Backend' 'FAIL' '/api/health در دسترس نیست' @(('خطا: ' + $healthProbe.Error))
}

# --- اختلاف ساعت سرور با این سیستم (از هدر Date) ---
$dateHdr = Get-HeaderValue $healthProbe 'date'
if ($dateHdr) {
  try {
    $serverDate = [DateTime]::Parse($dateHdr, [System.Globalization.CultureInfo]::InvariantCulture, ([System.Globalization.DateTimeStyles]::AssumeUniversal -bor [System.Globalization.DateTimeStyles]::AdjustToUniversal))
    $skewSec = [math]::Abs(((Get-Date).ToUniversalTime() - $serverDate).TotalSeconds)
    $script:Ev.ClockSkewSec = [int]$skewSec
    if ($skewSec -gt 300) {
      Add-Result 'Backend' 'WARN' ('اختلاف ساعت سرور/پروکسی با این سیستم ' + [int]$skewSec + ' ثانیه است') @('اختلاف ساعت زیاد می‌تواند اعتبار توکن نشست (JWT) را زیر سؤال ببرد.')
    }
  } catch { }
}

# --- هم‌خوانی بیلد production با سورس ---
if ($script:Root) {
  $newestTime = $null
  $newestFile = ''
  $watchPaths = @('src', 'package.json', 'next.config.ts', 'next.config.js', 'next.config.mjs', 'tsconfig.json')
  foreach ($wp in $watchPaths) {
    $fp = Join-PathParts $script:Root $wp
    if (Test-Path -LiteralPath $fp -PathType Leaf) {
      try {
        $itw = Get-Item -LiteralPath $fp
        if ($null -eq $newestTime) { $newestTime = $itw.LastWriteTime; $newestFile = $wp }
        elseif ($itw.LastWriteTime -gt $newestTime) { $newestTime = $itw.LastWriteTime; $newestFile = $wp }
      } catch { }
    } elseif (Test-Path -LiteralPath $fp -PathType Container) {
      try {
        $its = @(Get-ChildItem -LiteralPath $fp -Recurse -File -ErrorAction SilentlyContinue)
        foreach ($it2 in $its) {
          $lt = $it2.LastWriteTime
          if ($null -eq $newestTime) { $newestTime = $lt; $newestFile = [string]$it2.FullName }
          elseif ($lt -gt $newestTime) { $newestTime = $lt; $newestFile = [string]$it2.FullName }
        }
      } catch { }
    }
  }
  $script:NewestSrc = $newestTime
  $script:NewestSrcFile = $newestFile
  if ($devMode) {
    Add-Result 'Backend' 'INFO' 'حالت اجرا توسعه (next dev) است؛ بررسی هم‌خوانی بیلد production لازم نیست' @()
  } elseif ($buildIdTime -ne $null -and $newestTime -ne $null) {
    if ($newestTime -gt $buildIdTime.AddSeconds(2)) {
      $script:Ev.StaleBuild = $true
      $relNewest = [string]$newestFile
      if ($relNewest.StartsWith($script:Root)) { $relNewest = $relNewest.Substring($script:Root.Length).TrimStart([char[]]@('\', '/')) }
      Add-Result 'Backend' 'WARN' 'بیلد production از سورس عقب‌تر است' @(
        ('آخرین تغییر سورس: ' + $newestTime.ToString('yyyy-MM-dd HH:mm:ss') + ' — ' + $relNewest),
        ('زمان ساخت بیلد: ' + $buildIdTime.ToString('yyyy-MM-dd HH:mm:ss')),
        'اگر سرور با npm start اجرا شده باشد، کد قدیمی را اجرا می‌کند؛ باید npm run build و سپس ری‌استارت انجام شود (فقط با تأیید شما).'
      )
      Add-Fix 'پس از تأیید: توقف سرور، اجرای «npm run build» و سپس «npm start» (یا اجرای مجدد «npm run dev»).'
    } else {
      Add-Result 'Backend' 'OK' 'بیلد production با آخرین تغییرات سورس هم‌خوان است' @(('BUILD_ID: ' + $script:BuildId))
    }
  } elseif ($script:Ev.BuildMissing) {
    Add-Result 'Backend' 'WARN' 'بیلد production وجود ندارد (.next\BUILD_ID پیدا نشد)' @('اگر برنامه با «npm start» اجرا می‌شود، ابتدا باید «npm run build» انجام شود. در حالت «npm run dev» این مورد طبیعی است.')
  }
}

# --- وضعیت Frontend ---
$loginProbe = Invoke-HttpProbe -Url ($script:Base + '/login') -Timeout $TimeoutMs
$script:Probes['login'] = $loginProbe
$rootTitle = ''
if ($rootProbe.GotResponse -and $rootProbe.Body -match '(?i)<title>([^<]+)</title>') { $rootTitle = [string]$Matches[1] }

$rootOk = ($rootProbe.GotResponse -and $rootProbe.Status -eq 200 -and ($rootProbe.Body -match '(?i)LINGUA AI'))
$script:Ev.RootPageOk = $rootOk
if ($rootOk) {
  $rd = @(('کد وضعیت: 200 — حجم HTML: ' + (Format-Size $rootProbe.Body.Length)), ('زمان پاسخ: ' + $rootProbe.Ms + ' میلی‌ثانیه'))
  if ($rootTitle) { $rd += ('عنوان صفحه: ' + $rootTitle) }
  if ($rootProbe.Body -match '(?i)dir="rtl"') { $rd += 'جهت صفحه: RTL (فارسی)' }
  Add-Result 'Frontend' 'OK' 'صفحهٔ اصلی (/) از سمت سرور سرو می‌شود' $rd
} elseif ($rootProbe.GotResponse) {
  Add-Result 'Frontend' 'FAIL' ('صفحهٔ اصلی پاسخ غیرمنتظره داد (کد ' + $rootProbe.Status + ')') @(
    ('حجم پاسخ: ' + (Format-Size $rootProbe.Body.Length)),
    ('ابتدای پاسخ: ' + (Get-ShortText (Protect-Secrets $rootProbe.Body) 160))
  )
} else {
  Add-Result 'Frontend' 'FAIL' 'صفحهٔ اصلی (/) بارگذاری نشد' @(('خطا: ' + $rootProbe.Error))
}

$loginPageOk = ($loginProbe.GotResponse -and $loginProbe.Status -eq 200 -and $loginProbe.Body.Length -gt 500)
$script:Ev.LoginPageOk = $loginPageOk
if ($loginPageOk) {
  Add-Result 'Frontend' 'OK' 'صفحهٔ ورود (/login) بارگذاری می‌شود' @(('کد وضعیت: 200 — حجم HTML: ' + (Format-Size $loginProbe.Body.Length)))
} elseif ($loginProbe.GotResponse) {
  Add-Result 'Frontend' 'FAIL' ('صفحهٔ ورود /login پاسخ ' + $loginProbe.Status + ' داد') @(('حجم پاسخ: ' + (Format-Size $loginProbe.Body.Length)))
} else {
  Add-Result 'Frontend' 'FAIL' 'صفحهٔ ورود (/login) بارگذاری نشد' @(('خطا: ' + $loginProbe.Error))
}

# --- هدرهای کش HTML ---
$ccRoot = Get-HeaderValue $rootProbe 'cache-control'
if ($rootProbe.GotResponse) {
  if ($ccRoot -match '(?i)no-store|no-cache|max-age=0') {
    $script:Ev.HtmlNoCache = $true
    Add-Result 'Frontend' 'OK' ('HTML با هدر ضدکش سرو می‌شود: Cache-Control: ' + $ccRoot) @()
  } elseif ($ccRoot -match '(?i)public|s-maxage') {
    Add-Result 'Frontend' 'FAIL' ('HTML صفحات به‌صورت عمومی/کش‌شدنی سرو می‌شود: Cache-Control: ' + $ccRoot) @('پروکسی/CDN می‌تواند صفحهٔ قدیمی را نگه دارد؛ ارجاع به فایل‌های JS قدیمی جریان نشست را خراب می‌کند.')
    Add-Fix 'قاعدهٔ no-cache برای HTML در next.config.ts (وصلهٔ a3627b1) اعمال و پروژه بیلد/ری‌استارت شود.'
  } elseif (-not $ccRoot) {
    Add-Result 'Frontend' 'WARN' 'HTML بدون هدر Cache-Control سرو می‌شود' @('نسخهٔ اصلاح‌شده باید برای صفحات HTML هدر «Cache-Control: no-cache, must-revalidate» بفرستد تا کش صفحهٔ قدیمی مشکل‌ساز نشود.')
  } else {
    Add-Result 'Frontend' 'INFO' ('هدر Cache-Control صفحهٔ اصلی: ' + $ccRoot) @()
  }
}

# --- محدودیت‌های iframe ---
$xfo = Get-HeaderValue $rootProbe 'x-frame-options'
$csp = Get-HeaderValue $rootProbe 'content-security-policy'
if ($xfo -match '(?i)DENY|SAMEORIGIN') {
  $script:Ev.XfoBlocking = $true
  Add-Result 'Frontend' 'WARN' ('هدر X-Frame-Options نمایش برنامه داخل iframe را مسدود می‌کند: ' + $xfo) @('اگر برنامه داخل یک صفحه/پیش‌نمایش جاسازی (iframe) باز می‌شود، مرورگر آن را بلاک می‌کند؛ این پروژه عمداً این هدر را ندارد و به‌جای آن CSP frame-ancestors دارد.')
  Add-Fix 'برای محیط جاسازی‌شده، هدر X-Frame-Options را حذف و CSP frame-ancestors را نگه دارید (طبق next.config.ts نسخهٔ اصلاح‌شده).'
} elseif ($csp -match '(?i)frame-ancestors') {
  if ($csp -match "(?i)frame-ancestors\s+[^;]*'none'") {
    Add-Result 'Frontend' 'WARN' ('CSP frame-ancestors برابر none است: ' + $csp) @('نمایش داخل iframe مسدود است.')
  } else {
    $script:Ev.FrameCspOk = $true
    Add-Result 'Frontend' 'OK' 'نمایش برنامه داخل iframe مجاز است (CSP frame-ancestors)' @(('CSP: ' + $csp))
  }
} elseif ($rootProbe.GotResponse) {
  Add-Result 'Frontend' 'INFO' 'هدر محدودکنندهٔ iframe روی صفحهٔ اصلی نیست' @()
}

# --- انطباق BUILD_ID صفحه با بیلد روی دیسک ---
if ($script:BuildId -and $rootProbe.GotResponse) {
  if ($rootProbe.Body.IndexOf($script:BuildId, [System.StringComparison]::Ordinal) -ge 0) {
    Add-Result 'Frontend' 'OK' 'صفحهٔ سروشده با بیلد فعلی روی دیسک یکی است' @(('BUILD_ID در HTML: ' + $script:BuildId))
  } else {
    $script:Ev.HtmlStaleChunks = $true
    Add-Result 'Frontend' 'WARN' 'HTML سروشده با BUILD_ID روی دیسک مطابقت ندارد' @(
      ('BUILD_ID روی دیسک: ' + $script:BuildId),
      'یعنی سروری که پاسخ می‌دهد از بیلد/نسخهٔ دیگری اجرا شده است (سرور قدیمی، کپی دیگر پروژه، یا پروکسی/CDN که صفحهٔ قدیمی را نگه داشته).',
      'این یکی از علت‌های شناخته‌شدهٔ خطای نشست است: صفحهٔ قدیمی فایل‌های JS قدیمی را صدا می‌زند.'
    )
    Add-Fix 'سرور(های) قدیمی Node را ببندید، مطمئن شوید فقط یک نسخه از پروژه در حال اجراست و دوباره npm run build و npm start (یا npm run dev) را اجرا کنید — فقط پس از تأیید شما.'
  }
}

# ===========================================================================
#  بررسی ۵ از ۱۲ — پیکربندی احراز هویت و مدیریت نشست
# ===========================================================================
Write-ConsoleSection 'بررسی ۵ از ۱۲ — پیکربندی احراز هویت و مدیریت نشست'

$authSpecs = @(
  @{ File = 'lib/auth.ts'; Desc = 'پذیرش سه حامل توکن (Bearer / X-Lingua-Token / lingua_token)'; All = @('x-lingua-token', 'lingua_token', 'bearer') },
  @{ File = 'middleware.ts'; Desc = 'CORS + no-store + حامل‌های توکن در middleware'; All = @('access-control-allow-origin', 'x-lingua-token', 'lingua_token', 'no-store') },
  @{ File = 'lib/api.ts'; Desc = 'هدر no-store روی همهٔ پاسخ‌های API'; All = @('no-store') },
  @{ File = 'lib/auth-client.ts'; Desc = 'ارسال دو هدر توکن و no-store در بررسی نشست کلاینت'; All = @('x-lingua-token', 'no-store', 'lingua_token') },
  @{ File = 'lib/client-api.ts'; Desc = 'apiFetch با no-store و تلاش مجدد با ?lingua_token'; All = @('no-store', 'withtokenquery') },
  @{ File = 'app/(auth)/login/page.tsx'; Desc = 'بررسی نشست پس از ورود با checkSessionDetailed'; All = @('checksessiondetailed') },
  @{ File = 'components/token-redirect.tsx'; Desc = 'TokenRedirect فقط در 401 قطعی توکن را پاک می‌کند'; All = @('checksession') },
  @{ File = 'next.config.ts'; Desc = 'no-cache روی HTML (جلوگیری از کش صفحهٔ کهنه)'; All = @('no-cache, must-revalidate') }
)

$fixMissing = New-Object 'System.Collections.Generic.List[string]'
$fixChecked = 0
$authDetail = New-Object 'System.Collections.Generic.List[string]'
if ($script:Root) {
  foreach ($spec in $authSpecs) {
    $fixChecked++
    $fpSpec = Resolve-AppFile ([string]$spec['File'])
    if (-not $fpSpec) {
      [void]$fixMissing.Add(('فایل ' + [string]$spec['File'] + ' پیدا نشد — ' + [string]$spec['Desc']))
      continue
    }
    $allOk = $true
    foreach ($nd in $spec['All']) {
      if (-not (Test-FileContains -Path $fpSpec -Needle ([string]$nd))) { $allOk = $false }
    }
    if ($allOk) { [void]$authDetail.Add('دارد: ' + [string]$spec['File'] + ' — ' + [string]$spec['Desc']) }
    else { [void]$fixMissing.Add(([string]$spec['File'] + ' — ' + [string]$spec['Desc'])) }
  }
  $script:Ev.SourceFixChecked = $fixChecked
  $script:Ev.SourceFixMissing = @($fixMissing.ToArray())
  if ($fixMissing.Count -eq 0) {
    Add-Result 'Authentication' 'OK' 'کد اصلاح نشست (وصلهٔ a3627b1) در سورس پروژه کامل است' $authDetail.ToArray()
  } else {
    Add-Result 'Authentication' 'WARN' ('بخش‌هایی از وصلهٔ اصلاح نشست در سورس پروژه نیست (' + $fixMissing.Count + ' از ' + $fixChecked + ' مورد)') (@($fixMissing.ToArray()) + @('نتیجه: این نسخه همان رفتار قدیمی را دارد (حذف هدر توکن توسط پروکسی، کش‌شدن پاسخ ۴۰۱، نبود CORS برای API توکن‌محور).'))
    Add-Fix 'کد پروژه را با آخرین نسخه (شامل کامیت a3627b1 «fix(auth): make session verification survive proxy/cache/embed contexts») به‌روزرسانی کنید: git fetch origin و سپس ادغام main؛ سپس npm run build و ری‌استارت — فقط پس از تأیید شما.'
  }
} else {
  Add-Result 'Authentication' 'INFO' 'بررسی کد احراز هویت بدون مسیر پروژه ممکن نیست' @('با پارامتر -ProjectPath مسیر پروژه را بدهید تا این بخش کامل بررسی شود.')
}

# --- جست‌وجوی متن پیام خطا در سورس و بیلد ---
if ($script:Root) {
  $srcFiles = Get-ProjectSourceFiles -Dir $script:Root -Exts @('.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs', '.json', '.md')
  $enSrc = @()
  $faSrc = @()
  foreach ($sf in $srcFiles) {
    $txt = Get-FileTextSafe ([string]$sf.FullName)
    if (-not $txt) { continue }
    $rel = [string]$sf.FullName
    if ($rel.StartsWith($script:Root)) { $rel = $rel.Substring($script:Root.Length).TrimStart([char[]]@('\', '/')) }
    if ($txt.IndexOf('Session connection failed', [System.StringComparison]::OrdinalIgnoreCase) -ge 0) { $enSrc += $rel }
    if ($txt.IndexOf('اتصال نشست برقرار نشد', [System.StringComparison]::Ordinal) -ge 0) { $faSrc += $rel }
  }
  $enBuild = @()
  if ($enSrc.Count -eq 0) {
    $enBuild = @(Find-PhraseInBuild -Dir $script:Root -Phrase 'Session connection failed')
  }
  $script:PhraseInfo = @{ EnSrc = $enSrc; EnBuild = $enBuild; FaSrc = $faSrc }

  if ($enSrc.Count -gt 0) {
    Add-Result 'Authentication' 'INFO' ('پیام انگلیسی «Session connection failed» در سورس پیدا شد (' + $enSrc.Count + ' فایل)') $enSrc
  }
  if ($faSrc.Count -gt 0) {
    Add-Result 'Authentication' 'OK' 'پیام فارسی «اتصال نشست برقرار نشد» در سورس نسخهٔ وصله‌شده وجود دارد' $faSrc
  }
  if ($enSrc.Count -eq 0 -and $enBuild.Count -gt 0) {
    $relB = @()
    foreach ($bf in $enBuild) {
      $r2 = [string]$bf
      if ($r2.StartsWith($script:Root)) { $r2 = $r2.Substring($script:Root.Length).TrimStart([char[]]@('\', '/')) }
      $relB += $r2
    }
    Add-Result 'Authentication' 'WARN' 'بیلد روی دیسک پیام قدیمی انگلیسی «Session connection failed» را دارد ولی سورس فعلی آن را ندارد' (@($relB) + @('یعنی بیلد/.next با سورس هم‌خوان نیست و سرور احتمالاً از کد قدیمی اجرا می‌شود.'))
    Add-Fix 'بیلد را از نو بسازید (npm run build) و سرور را ری‌استارت کنید — پس از تأیید شما.'
  }
  if ($enSrc.Count -eq 0 -and $enBuild.Count -eq 0 -and $faSrc.Count -eq 0) {
    Add-Result 'Authentication' 'INFO' 'متن «Session connection failed. Please try again.» در سورس و بیلد این پروژه پیدا نشد' @('اگر پیام روی صفحه دقیقاً همین متن انگلیسی است، احتمالاً نسخه/برنامهٔ دیگری آن را تولید می‌کند یا متن پیام در نسخهٔ شما متفاوت است. متن دقیق پیام و کد داخل پرانتز آن برای تشخیص لازم است.')
  }
}

# --- AUTH_SECRET (فقط وضعیت و طول؛ مقدار هرگز چاپ نمی‌شود) ---
$authSecretVal = ''
$authSecretSource = ''
if ($script:EnvProd.ContainsKey('AUTH_SECRET')) { $authSecretVal = [string]$script:EnvProd['AUTH_SECRET']; $authSecretSource = 'فایل‌های env محیط production' }
elseif ($script:EnvDev.ContainsKey('AUTH_SECRET')) { $authSecretVal = [string]$script:EnvDev['AUTH_SECRET']; $authSecretSource = 'فایل‌های env محیط development' }
else {
  $envSh = [string][Environment]::GetEnvironmentVariable('AUTH_SECRET')
  if ($envSh) { $authSecretVal = $envSh; $authSecretSource = 'متغیر محیطی همین پنجرهٔ PowerShell' }
}
if ($script:Root -or $authSecretVal) {
  if (-not $authSecretVal) {
    $script:Ev.AuthSecretMissing = $true
    Add-Result 'Authentication' 'WARN' 'AUTH_SECRET در فایل‌های env تنظیم نشده (برنامه از مقدار پیش‌فرض توسعه استفاده می‌کند) — این مورد علت خطای نشست نیست' @(
      'امضا و بررسی توکن هر دو با همان مقدار پیش‌فرض انجام می‌شوند، پس نشست با این مقدار هم کار می‌کند؛ ولی برای محیط واقعی توصیهٔ امنیتی است.',
      'یک رشتهٔ تصادفی بلند در .env.local بگذارید و سرور را ری‌استارت کنید.',
      'توجه: بعد از تغییر AUTH_SECRET، نشست‌های قبلی نامعتبر می‌شوند و کاربران باید دوباره وارد شوند.'
    )
    Add-Fix 'برای محیط واقعی: در .env.local مقدار AUTH_SECRET را به یک رشتهٔ تصادفی حداقل ۳۲ کاراکتری تغییر دهید (مقدار را جایی عمومی نگذارید) و سرور را ری‌استارت کنید.'
  } elseif ($authSecretVal -eq $script:DefaultAuthSecret) {
    $script:Ev.AuthSecretDefault = $true
    Add-Result 'Authentication' 'WARN' 'AUTH_SECRET برابر مقدار پیش‌فرض نمونه است (علت خطای نشست نیست — توصیهٔ امنیتی)' @(
      ('منبع: ' + $authSecretSource),
      'در .env.local یک مقدار تصادفی بلند بگذارید.'
    )
    Add-Fix 'مقدار AUTH_SECRET را در .env.local به یک رشتهٔ تصادفی حداقل ۳۲ کاراکتری تغییر دهید و سرور را ری‌استارت کنید.'
  } else {
    Add-Result 'Authentication' 'OK' ('AUTH_SECRET مقدار اختصاصی دارد (منبع: ' + $authSecretSource + ' — مقدار پوشانده شده، طول: ' + $authSecretVal.Length + ')') @('مقدار این کلید عمداً در گزارش نوشته نمی‌شود.')
  }
}

# --- سیاست کوکی و هش رمز در سورس ---
$authSrc = Resolve-AppFile 'lib/auth.ts'
if ($authSrc) {
  $hasHttpOnly = Test-FileContains -Path $authSrc -Needle 'httpOnly'
  $hasSameSiteNone = Test-FileContains -Path $authSrc -Needle "sameSite: 'none'"
  $hasPartitioned = Test-FileContains -Path $authSrc -Needle 'partitioned'
  $hasSecureFalse = Test-FileContains -Path $authSrc -Needle 'secure: false'
  $hasSecureTrue = Test-FileContains -Path $authSrc -Needle 'secure: true'
  $cd = @()
  if ($hasHttpOnly) { $cd += 'HttpOnly: بله' } else { $cd += 'HttpOnly: خیر' }
  if ($hasSameSiteNone) { $cd += 'روی HTTPS: SameSite=None + Secure (برای iframe/پیش‌نمایش)' }
  if ($hasPartitioned) { $cd += 'Partitioned (CHIPS): بله' }
  if ($hasSecureFalse) { $cd += 'روی HTTP: Secure=false و SameSite=Lax (کوکی روی localhost کار می‌کند)' }
  if ($hasHttpOnly -and $hasSameSiteNone -and $hasSecureFalse) {
    Add-Result 'Authentication' 'OK' 'سیاست کوکی نشست در سورس درست است (هوشمند بر اساس HTTP/HTTPS)' $cd
  } elseif ($hasSecureTrue -and -not $hasSecureFalse) {
    $script:Ev.CookieAlwaysSecure = $true
    Add-Result 'Authentication' 'WARN' 'کوکی نشست همیشه Secure است' (@($cd) + @('روی HTTP (مثل http://127.0.0.1:3000) مرورگر کوکی Secure را ذخیره/ارسال نمی‌کند و نشست از بین می‌رود.'))
    Add-Fix 'سیاست کوکی باید بر اساس HTTPS شرطی باشد (روی HTTP: Secure=false و SameSite=Lax) — طبق src/lib/auth.ts نسخهٔ اصلاح‌شده.'
  } else {
    Add-Result 'Authentication' 'INFO' 'سیاست کوکی نشست در سورس' $cd
  }
  if (Test-FileContains -Path $authSrc -Needle 'bcrypt') {
    Add-Result 'Authentication' 'OK' 'رمزها با bcrypt هش می‌شوند (مقادیر هش هرگز در گزارش نمی‌آیند)' @()
  }
  if (Test-FileContains -Path $authSrc -Needle 'lingua_session') {
    Add-Result 'Authentication' 'INFO' 'نام کوکی نشست: lingua_session (JWT امضاشده HS256 با jose، اعتبار ۷ روز)' @()
  }
} elseif ($script:Root) {
  Add-Result 'Authentication' 'INFO' 'فایل lib/auth.ts پیدا نشد' @('ساختار پروژه با نسخهٔ مورد انتظار فرق دارد.')
}

# ===========================================================================
#  بررسی ۶ از ۱۲ — اتصال دیتابیس
# ===========================================================================
Write-ConsoleSection 'بررسی ۶ از ۱۲ — اتصال دیتابیس (SQLite یا پایگاه‌دادهٔ واقعی پروژه)'

$dbPath = ''
$dbPathSource = ''
if ($script:EnvProd.ContainsKey('DATABASE_PATH') -and [string]$script:EnvProd['DATABASE_PATH']) {
  $dbPath = [string]$script:EnvProd['DATABASE_PATH']; $dbPathSource = 'DATABASE_PATH در env محیط production'
} elseif ($script:EnvDev.ContainsKey('DATABASE_PATH') -and [string]$script:EnvDev['DATABASE_PATH']) {
  $dbPath = [string]$script:EnvDev['DATABASE_PATH']; $dbPathSource = 'DATABASE_PATH در env محیط development'
} elseif ($script:Root) {
  $dbPath = Join-PathParts $script:Root '.data\lingua.db'; $dbPathSource = 'مسیر پیش‌فرض پروژه (.data\lingua.db)'
}
if ($dbPath -and -not [System.IO.Path]::IsPathRooted($dbPath) -and $script:Root) { $dbPath = Join-PathParts $script:Root $dbPath }

if ($dbPath -and (Test-Path -LiteralPath $dbPath -PathType Leaf)) {
  $script:Ev.DbFileExists = $true
  $dbi = Get-Item -LiteralPath $dbPath
  $dbDet = @(('مسیر: ' + $dbPath + ' (' + $dbPathSource + ')'), ('حجم: ' + (Format-Size $dbi.Length) + ' — آخرین تغییر: ' + $dbi.LastWriteTime.ToString('yyyy-MM-dd HH:mm:ss')))
  $sig = ''
  try {
    $fs = [System.IO.FileStream]::new($dbPath, [System.IO.FileMode]::Open, [System.IO.FileAccess]::Read, [System.IO.FileShare]::ReadWrite)
    $buf = New-Object byte[] 16
    $readN = $fs.Read($buf, 0, 16)
    $fs.Close()
    if ($readN -eq 16) { $sig = [System.Text.Encoding]::ASCII.GetString($buf) }
  } catch { $sig = '' }
  if ($sig -eq 'SQLite format 3') {
    $script:Ev.DbFileOk = $true
    $dbDet += 'امضای فایل: SQLite format 3 (فقط ۱۶ بایت اول خوانده شد؛ دیتابیس باز/قفل نشد)'
  } else {
    $dbDet += 'امضای فایل SQLite تشخیص داده نشد (فایل ممکن است خراب یا خالی باشد).'
  }
  foreach ($suf in @('-wal', '-shm')) {
    $jp = $dbPath + $suf
    if (Test-Path -LiteralPath $jp -PathType Leaf) {
      $ji = Get-Item -LiteralPath $jp
      $dbDet += ('فایل جانبی ' + $suf + ': موجود — ' + (Format-Size $ji.Length))
    }
  }
  if ($script:Ev.DbFileOk) { Add-Result 'Database' 'OK' 'فایل دیتابیس SQLite پیدا شد' $dbDet }
  else { Add-Result 'Database' 'WARN' 'فایل دیتابیس پیدا شد ولی امضای SQLite ندارد' $dbDet }
} elseif ($dbPath) {
  Add-Result 'Database' 'WARN' ('فایل دیتابیس پیدا نشد: ' + $dbPath) @(
    'اگر برنامه تازه نصب شده، دیتابیس ساخته/seed نشده است.',
    'روی دیتابیس دارای داده هرگز «npm run db:setup» یا «npm run db:reset» اجرا نکنید (این دستورها داده را ریست می‌کنند)؛ بدون reset و صرفاً برای ساخت اولیه «npm run db:seed» را امتحان کنید.'
  )
  Add-Fix 'اگر نصب تازه است و داده‌ای ندارید: «npm run db:seed» (بدون reset). اگر دیتابیس قبلاً داده داشته، ابتدا از فایل .data پشتیبان بگیرید.'
} else {
  Add-Result 'Database' 'INFO' 'بررسی فایل دیتابیس بدون مسیر پروژه ممکن نیست' @()
}

if ($healthProbe.GotResponse) {
  $hDb = [string]$script:Ev.HealthDb
  $hStat = [string]$script:Ev.HealthStatus
  if ($hDb -eq 'sqlite' -and $hStat -eq 'healthy') {
    $script:Ev.DbHealthy = $true
    $cnt = Get-JsonField $script:HealthData 'counts'
    $cd2 = @('از دید برنامه (/api/health): database=sqlite و status=healthy')
    $lessonsN = -1
    if ($cnt -ne $null) {
      $usersN = 0
      try { $usersN = [int](Get-JsonField $cnt 'users') } catch { $usersN = 0 }
      try { $lessonsN = [int](Get-JsonField $cnt 'lessons') } catch { $lessonsN = -1 }
      $vocabN = 0
      try { $vocabN = [int](Get-JsonField $cnt 'vocabulary') } catch { $vocabN = 0 }
      $qN = 0
      try { $qN = [int](Get-JsonField $cnt 'questions') } catch { $qN = 0 }
      $script:Ev.Users = $usersN
      $script:Ev.CountsOk = $true
      $cd2 += ('تعداد رکوردها → کاربران: ' + $usersN + '، درس‌ها: ' + $lessonsN + '، واژه‌ها: ' + $vocabN + '، پرسش‌ها: ' + $qN)
    }
    Add-Result 'Database' 'OK' 'اتصال دیتابیس از دید برنامه برقرار است' $cd2
    if ($script:Ev.Users -eq 0) {
      Add-Result 'Database' 'WARN' 'هیچ کاربری در دیتابیس وجود ندارد' @('با دیتابیس خالی، ورود با حساب‌های دمو ممکن نیست (پیام «ایمیل یا رمز عبور نادرست است»).', 'اگر انتظار حساب دمو دارید، دیتابیس seed نشده است.')
      Add-Fix 'دادهٔ اولیه را وارد کنید: «npm run db:seed» (بدون reset) — پس از تأیید شما.'
    } elseif ($script:Ev.Users -gt 0 -and $lessonsN -ge 0 -and $lessonsN -lt 5) {
      Add-Result 'Database' 'WARN' 'محتوای درسی در دیتابیس بسیار کم است' @('به نظر می‌رسد دیتابیس به‌طور کامل seed نشده است.')
    }
  } elseif ($hDb -eq '' -or $hDb -eq 'unavailable' -or $hStat -eq 'degraded') {
    Add-Result 'Database' 'FAIL' ('برنامه دیتابیس را سالم نمی‌داند (status=' + $hStat + '، database=' + $hDb + ')') @('در این حالت بررسی توکن نشست (خواندن کاربر از دیتابیس) شکست می‌خورد و /api/auth/me حتی با توکن معتبر ۴۰۱ می‌دهد → همان پیام خطای نشست.')
    Add-Fix 'مسیر و مجوز فایل دیتابیس را بررسی کنید، از دسترس‌پذیری پوشهٔ .data و نبود قفل/خرابی مطمئن شوید. در صورت خرابی فایل، ابتدا از آن نسخهٔ پشتیبان بگیرید.'
  } else {
    Add-Result 'Database' 'INFO' ('وضعیت دیتابیس از /api/health: database=' + $hDb + ' — status=' + $hStat) @()
  }
} else {
  Add-Result 'Database' 'INFO' 'وضعیت دیتابیس از /api/health قابل خواندن نبود (سرور پاسخ نمی‌دهد)' @()
}

# ===========================================================================
#  بررسی ۷ از ۱۲ — Redis (در صورت استفاده)
# ===========================================================================
Write-ConsoleSection 'بررسی ۷ از ۱۲ — Redis (در صورت استفاده)'

if (-not $script:RedisUsed) {
  $redisDet = @('هیچ بستهٔ redis/ioredis/bullmq در package.json نیست و کد برنامه به Redis متصل نمی‌شود.')
  if ($script:ListenPorts.ContainsKey(6379)) {
    $rpName = ''
    try { $r0 = @($script:ListenPorts[6379])[0]; $rpName = Get-ProcName ([int]$r0.ProcId) } catch { $rpName = '' }
    $redisDet += ('پورت 6379 روی این سیستم باز است (فرآیند: ' + $rpName + ') ولی برنامهٔ LINGUA AI از آن استفاده نمی‌کند و بودن/نبودنش روی نشست اثری ندارد.')
  }
  Add-Result 'Redis' 'OK' 'این پروژه به Redis نیاز ندارد — بررسی اتصال لازم نیست' $redisDet
} else {
  $redisHost = '127.0.0.1'
  $redisPort = 6379
  $redisUrl = ''
  if ($script:EnvProd.ContainsKey('REDIS_URL')) { $redisUrl = [string]$script:EnvProd['REDIS_URL'] }
  elseif ($script:EnvDev.ContainsKey('REDIS_URL')) { $redisUrl = [string]$script:EnvDev['REDIS_URL'] }
  if ($redisUrl) {
    try {
      $ru = [Uri]$redisUrl
      if ($ru.Host) { $redisHost = [string]$ru.Host }
      if ($ru.Port -gt 0) { $redisPort = [int]$ru.Port }
    } catch { }
  }
  $rok = Test-TcpPort -TargetHost $redisHost -Port $redisPort -Timeout 2500
  if ($rok) {
    Add-Result 'Redis' 'OK' ('اتصال TCP به Redis برقرار است (' + $redisHost + ':' + $redisPort + ')') @()
  } else {
    Add-Result 'Redis' 'FAIL' ('اتصال به Redis برقرار نشد (' + $redisHost + ':' + $redisPort + ')') @('سرویس Redis اجرا نیست یا آدرس/پورت اشتباه است.')
    Add-Fix 'سرویس Redis را بررسی/اجرا کنید یا REDIS_URL را اصلاح کنید.'
  }
}

# ===========================================================================
#  بررسی ۸ از ۱۲ — تنظیمات CORS و کوکی
# ===========================================================================
Write-ConsoleSection 'بررسی ۸ از ۱۲ — تنظیمات CORS و کوکی'

$corsProbe = Invoke-HttpProbe -Url ($script:Base + '/api/health') -Headers @{ 'Origin' = 'null' } -Timeout $TimeoutMs
$script:Probes['cors'] = $corsProbe
if ($corsProbe.GotResponse) {
  $acao = Get-HeaderValue $corsProbe 'access-control-allow-origin'
  $acac = Get-HeaderValue $corsProbe 'access-control-allow-credentials'
  if ($acao -eq '*') {
    $script:Ev.CorsLive = $true
    Add-Result 'Session' 'OK' 'CORS برای API فعال است: Access-Control-Allow-Origin: *' @('درخواست با هدر Origin: null (مبدأ مبهم، مثل iframe جاسازی‌شده) بررسی شد.')
    if ($acac) {
      $script:Ev.AllowCreds = $true
      Add-Result 'Session' 'FAIL' 'هم‌زمان با Allow-Origin: * هدر Access-Control-Allow-Credentials هم فرستاده می‌شود' @('ترکیب «*» با credentials توسط مرورگر رد می‌شود؛ این پروژه عمداً بدون credentials کار می‌کند (توکن در هدر می‌آید، نه کوکی).')
      Add-Fix 'هدر Access-Control-Allow-Credentials را حذف کنید تا CORS با «*» درست کار کند (src/middleware.ts).'
    }
  } elseif ($acao) {
    Add-Result 'Session' 'WARN' ('CORS فقط برای یک مبدأ مشخص فعال است: ' + $acao) @('اگر برنامه داخل iframe با مبدأ مبهم (Origin: null) یا از دامنهٔ دیگری باز شود، مرورگر درخواست‌های API را بلاک می‌کند. این پروژه با Access-Control-Allow-Origin: * (بدون credentials) برای همهٔ مبدأها باز است.')
  } else {
    Add-Result 'Session' 'FAIL' 'هدر Access-Control-Allow-Origin در پاسخ API وجود ندارد' @('در محیط‌های جاسازی‌شده (iframe/مبدأ مبهم) یا وقتی UI از دامنه/پورت دیگری به API درخواست می‌زند، مرورگر پاسخ را بلاک می‌کند و پیام خطای نشست/شبکه ظاهر می‌شود.', 'نکته: این مورد فقط در حالت جاسازی‌شده یا cross-origin اثر دارد؛ در بازکردن مستقیم http://127.0.0.1:3000 علت خطا نیست.')
    Add-Fix 'CORS را برای API توکن‌محور فعال کنید (Access-Control-Allow-Origin: * بدون Allow-Credentials و پاسخ 204 به OPTIONS) — طبق src/middleware.ts نسخهٔ وصله‌شدهٔ a3627b1.'
  }
  if ($corsProbe.HeaderErrors.Count -gt 0) {
    Add-Result 'Session' 'INFO' 'هشدار فنی در ارسال هدر Origin' $corsProbe.HeaderErrors
  }
} else {
  Add-Result 'Session' 'INFO' 'بررسی CORS ممکن نشد (سرور پاسخ نداد)' @()
}

# --- preflight (OPTIONS) ---
$preflight = Invoke-HttpProbe -Url ($script:Base + '/api/auth/login') -Method 'OPTIONS' -Headers @{ 'Origin' = 'null'; 'Access-Control-Request-Method' = 'POST'; 'Access-Control-Request-Headers' = 'content-type, authorization, x-lingua-token' } -Timeout $TimeoutMs
$script:Probes['preflight'] = $preflight
if ($preflight.GotResponse) {
  $pfAcao = Get-HeaderValue $preflight 'access-control-allow-origin'
  $pfHeaders = Get-HeaderValue $preflight 'access-control-allow-headers'
  $pfMethods = Get-HeaderValue $preflight 'access-control-allow-methods'
  $pfOk = ($preflight.Status -eq 204 -or $preflight.Status -eq 200) -and [bool]$pfAcao -and ($pfHeaders -match '(?i)authorization') -and ($pfHeaders -match '(?i)x-lingua-token')
  if ($pfOk) {
    $script:Ev.PreflightOk = $true
    Add-Result 'Session' 'OK' 'پاسخ preflight (OPTIONS) برای هدرهای توکن درست است' @(('کد وضعیت: ' + $preflight.Status), ('Allow-Headers: ' + $pfHeaders), ('Allow-Methods: ' + $pfMethods))
  } else {
    Add-Result 'Session' 'WARN' ('پاسخ preflight (OPTIONS) ناقص است (کد ' + $preflight.Status + ')') @(('Allow-Origin: ' + $pfAcao), ('Allow-Headers: ' + $pfHeaders), 'اگر هدرهای Authorization/X-Lingua-Token در Allow-Headers نباشند، مرورگر در حالت cross-origin درخواست‌های توکن‌محور را بلاک می‌کند.')
    Add-Fix 'در middleware برای OPTIONS روی /api پاسخ 204 با Allow-Headers شامل Authorization و X-Lingua-Token برگردانید.'
  }
} else {
  Add-Result 'Session' 'WARN' 'درخواست preflight (OPTIONS) به /api/auth/login پاسخ نداد' @(('خطا: ' + $preflight.Error))
}

# --- ویژگی‌های کوکی نشست در عمل (فقط نام ویژگی‌ها؛ مقدار کوکی خوانده/چاپ نمی‌شود) ---
$logoutProbe = Invoke-HttpProbe -Url ($script:Base + '/api/auth/logout') -Method 'POST' -ContentType 'application/json' -Body '{}' -Timeout $TimeoutMs
$script:Probes['logout'] = $logoutProbe
if ($logoutProbe.GotResponse) {
  $attrsAll = New-Object 'System.Collections.Generic.List[string]'
  foreach ($sc in $logoutProbe.SetCookies) {
    $parts = ([string]$sc) -split ';'
    if ($parts.Count -gt 0) {
      $first = ([string]$parts[0]).Trim()
      $eqi = $first.IndexOf('=')
      if ($eqi -gt 0) { [void]$attrsAll.Add('نام کوکی: ' + $first.Substring(0, $eqi) + ' (مقدار عمداً خوانده/چاپ نشد)') }
    }
    for ($pi = 1; $pi -lt $parts.Count; $pi++) {
      $a = ([string]$parts[$pi]).Trim()
      if ($a) { [void]$attrsAll.Add($a) }
    }
  }
  if ($attrsAll.Count -eq 0) {
    Add-Result 'Session' 'WARN' ('پاسخ POST /api/auth/logout کوکی نشست را پاک نمی‌کند (کد ' + $logoutProbe.Status + ')') @('خروج (logout) ممکن است کوکی را نگه دارد؛ این خودش «خطای اتصال نشست» نیست ولی رفتار نشست را نامنظم می‌کند.')
  } else {
    $hasHttpOnlyL = $false
    $sameSiteVal = ''
    $hasSecureL = $false
    $hasPartitionedL = $false
    foreach ($at in $attrsAll) {
      if ($at -match '(?i)^HttpOnly$') { $hasHttpOnlyL = $true }
      elseif ($at -match '(?i)^SameSite=(\S+)$') { $sameSiteVal = [string]$Matches[1] }
      elseif ($at -match '(?i)^Secure$') { $hasSecureL = $true }
      elseif ($at -match '(?i)^Partitioned$') { $hasPartitionedL = $true }
    }
    $script:Ev.CookieHttpOnly = $hasHttpOnlyL
    $script:Ev.CookieSameSite = $sameSiteVal
    $script:Ev.CookieSecure = $hasSecureL
    $script:Ev.CookiePartitioned = $hasPartitionedL
    $scheme = 'http'
    try { $scheme = ([Uri]$script:Base).Scheme.ToLowerInvariant() } catch { $scheme = 'http' }
    $cookieSummary = @(('ویژگی‌های Set-Cookie در پاسخ خروج: ' + ($attrsAll -join ' | ')))
    if ($hasHttpOnlyL) { Add-Result 'Session' 'OK' 'کوکی نشست HttpOnly است' $cookieSummary }
    else { Add-Result 'Session' 'WARN' 'کوکی نشست HttpOnly نیست' $cookieSummary }
    if ($scheme -eq 'http' -and $hasSecureL) {
      Add-Result 'Session' 'FAIL' ('کوکی روی HTTP هدر Secure دارد (SameSite=' + $sameSiteVal + ')') @('مرورگر کوکی Secure را روی http:// نمی‌پذیرد/نمی‌فرستد → نشست ذخیره نمی‌شود و بعد از ورود، بررسی نشست ۴۰۱ می‌شود.', 'این دقیقاً یکی از علت‌های شناخته‌شدهٔ خطای «اتصال نشست برقرار نشد» در نسخه‌های قبلی بود.')
      Add-Fix 'سیاست کوکی هوشمند (روی HTTP بدون Secure و SameSite=Lax؛ روی HTTPS با Secure و SameSite=None و Partitioned) را اعمال کنید — src/lib/auth.ts وصلهٔ a3627b1.'
    } elseif ($scheme -eq 'http') {
      Add-Result 'Session' 'OK' ('سیاست کوکی روی HTTP درست است (SameSite=' + $sameSiteVal + '، بدون Secure)') @()
    } elseif ($sameSiteVal -match '(?i)none' -and -not $hasSecureL) {
      Add-Result 'Session' 'WARN' 'کوکی SameSite=None بدون Secure است' @('مرورگرها این ترکیب را رد می‌کنند.')
    } else {
      Add-Result 'Session' 'INFO' ('سیاست کوکی روی HTTPS: SameSite=' + $sameSiteVal + ' — Secure: ' + [string]$hasSecureL + ' — Partitioned: ' + [string]$hasPartitionedL) @()
    }
  }
} else {
  Add-Result 'Session' 'INFO' 'بررسی ویژگی‌های کوکی ممکن نشد (پاسخ logout دریافت نشد)' @(('خطا: ' + $logoutProbe.Error))
}

# ===========================================================================
#  بررسی ۹ از ۱۲ — مسیرهای ساخت/بررسی نشست (API)
# ===========================================================================
Write-ConsoleSection 'بررسی ۹ از ۱۲ — مسیرهای ساخت/بررسی نشست (API)'

# ۱) وجود مسیر ورود: GET باید 405 بدهد (یعنی مسیر ثبت شده و فقط POST مجاز است)
$getLogin = Invoke-HttpProbe -Url ($script:Base + '/api/auth/login') -Timeout $TimeoutMs
$script:Ev.LoginRouteStatus = $getLogin.Status
if ($getLogin.GotResponse) {
  if ($getLogin.Status -eq 405) {
    Add-Result 'Session' 'OK' 'مسیر /api/auth/login ثبت شده است (GET → 405؛ فقط POST مجاز است)' @()
  } elseif ($getLogin.Status -eq 404) {
    Add-Result 'Session' 'FAIL' 'مسیر /api/auth/login پیدا نشد (404)' @('نسخهٔ اجراشده ممکن است با این پروژه فرق داشته باشد یا سرور دیگری روی این پورت باشد.')
  } else {
    Add-Result 'Session' 'INFO' ('پاسخ GET به /api/auth/login: کد ' + $getLogin.Status) @()
  }
} else {
  Add-Result 'Session' 'FAIL' 'درخواست GET به /api/auth/login ناموفق بود' @(('خطا: ' + $getLogin.Error))
}

# ۲) فعال بودن مسیر ورود با بدنهٔ خالی (هیچ اعتبارنامه‌ای فرستاده نمی‌شود و نشستی ساخته نمی‌شود)
$postLogin = Invoke-HttpProbe -Url ($script:Base + '/api/auth/login') -Method 'POST' -ContentType 'application/json' -Body '{}' -Timeout $TimeoutMs
$script:Probes['postlogin'] = $postLogin
if ($postLogin.GotResponse) {
  $plJson = Convert-FromJsonSafe $postLogin.Body
  $plOk = Get-JsonField $plJson 'ok'
  $plErr = [string](Get-JsonField $plJson 'error')
  $plCc = Get-HeaderValue $postLogin 'cache-control'
  if ($postLogin.Status -eq 400 -or $postLogin.Status -eq 401 -or $postLogin.Status -eq 422) {
    $plDetail = @(('کد وضعیت: ' + $postLogin.Status + ' — بدنهٔ خالی به‌درستی رد شد (نشستی ساخته نشد)'), ('پاسخ ok: ' + [string]$plOk + ' — error: ' + (Get-ShortText (Protect-Secrets $plErr) 120)))
    Add-Result 'Session' 'OK' 'مسیر ساخت نشست (POST /api/auth/login) فعال است' $plDetail
  } elseif ($postLogin.Status -eq 429) {
    Add-Result 'Session' 'WARN' 'محدودیت نرخ (rate limit) روی مسیر ورود فعال شده است (429)' @('بیش از ۲۰ تلاش ورود از این IP در ۶۰ ثانیهٔ اخیر ثبت شده؛ کمی صبر کنید و دوباره امتحان کنید.', 'پیام این حالت «تلاش‌های ورود بیش از حد مجاز است» است، نه پیام خطای نشست.')
  } elseif ($postLogin.Status -ge 500) {
    Add-Result 'Session' 'FAIL' ('مسیر ورود خطای داخلی سرور داد (کد ' + $postLogin.Status + ')') @(('ابتدای پاسخ: ' + (Get-ShortText (Protect-Secrets $postLogin.Body) 200)))
    Add-Fix 'لاگ ترمینال سرور را در لحظهٔ تلاش ورود ببینید؛ خطای ۵۰۰ معمولاً از دیتابیس یا خطای کد می‌آید.'
  } else {
    Add-Result 'Session' 'INFO' ('پاسخ POST /api/auth/login با بدنهٔ خالی: کد ' + $postLogin.Status) @()
  }
  if ($plCc -and ($plCc -match '(?i)no-store')) {
    Add-Result 'Session' 'OK' 'پاسخ مسیر ورود با Cache-Control: no-store برمی‌گردد' @(('Cache-Control: ' + $plCc))
  } elseif ($plCc) {
    Add-Result 'Session' 'WARN' ('پاسخ مسیر ورود هدر no-store ندارد: ' + $plCc) @()
  } else {
    Add-Result 'Session' 'FAIL' 'پاسخ مسیر ورود هیچ هدر Cache-Control ندارد' @('یک پاسخ ۴۰۰/۴۰۱ کش‌شدنی می‌تواند بعد از ورود موفق دوباره از کش تکرار شود و پیام خطای نشست بدهد.')
  }
} else {
  Add-Result 'Session' 'FAIL' 'درخواست به مسیر ورود (POST /api/auth/login) ناموفق بود' @(('خطا: ' + $postLogin.Error))
}

# ۳) مسیر بررسی نشست بدون توکن → باید 401 + no-store باشد
$meNoAuth = Invoke-HttpProbe -Url ($script:Base + '/api/auth/me') -Timeout $TimeoutMs
$script:Probes['me'] = $meNoAuth
if ($meNoAuth.GotResponse) {
  $script:Ev.MeNoAuthStatus = $meNoAuth.Status
  $meCc = Get-HeaderValue $meNoAuth 'cache-control'
  $meJson = Convert-FromJsonSafe $meNoAuth.Body
  if ($meNoAuth.Status -eq 401) {
    Add-Result 'Session' 'OK' 'مسیر بررسی نشست (GET /api/auth/me) بدون توکن، ۴۰۱ برمی‌گرداند' @(('پاسخ: ok=' + [string](Get-JsonField $meJson 'ok') + ' — error: ' + (Get-ShortText (Protect-Secrets ([string](Get-JsonField $meJson 'error'))) 120)))
    if ($meCc -match '(?i)no-store') {
      $script:Ev.NoStoreLive = $true
      Add-Result 'Session' 'OK' 'پاسخ ۴۰۱ مسیر نشست ضدکش است (Cache-Control: no-store)' @(('Cache-Control: ' + $meCc))
    } else {
      $ccDesc = 'بدون هدر Cache-Control'
      if ($meCc) { $ccDesc = 'Cache-Control: ' + $meCc }
      $script:Ev.NoStoreLive = $false
      Add-Result 'Session' 'FAIL' ('پاسخ ۴۰۱ مسیر نشست ضدکش نیست (' + $ccDesc + ')') @('یک ۴۰۱ قدیمی می‌تواند از کش مرورگر/پروکسی دوباره برای /api/auth/me تکرار شود؛ بعد از ورود موفق، همان ۴۰۱ تکرار و پیام «اتصال نشست برقرار نشد» نمایش داده می‌شود.', 'این یکی از علت‌های شناخته‌شده و بازتولیدشدهٔ همین خطا بود (کش‌شدن ۴۰۱).')
      Add-Fix 'هدرهای no-store را روی همهٔ پاسخ‌های API بگذارید (src/lib/api.ts و middleware.ts در وصلهٔ a3627b1) و سپس npm run build و ری‌استارت.'
    }
  } elseif ($meNoAuth.Status -eq 200) {
    Add-Result 'Session' 'FAIL' 'مسیر /api/auth/me بدون توکن پاسخ ۲۰۰ داد (نقص امنیتی/نشست ساختگی)' @('این مسیر باید بدون کوکی یا توکن معتبر ۴۰۱ بدهد.')
  } elseif ($meNoAuth.Status -ge 500) {
    Add-Result 'Session' 'FAIL' ('مسیر /api/auth/me خطای داخلی داد (کد ' + $meNoAuth.Status + ')') @(('ابتدای پاسخ: ' + (Get-ShortText (Protect-Secrets $meNoAuth.Body) 200)))
  } else {
    Add-Result 'Session' 'WARN' ('پاسخ غیرمنتظرهٔ /api/auth/me بدون توکن: کد ' + $meNoAuth.Status) @()
  }
} else {
  Add-Result 'Session' 'FAIL' 'درخواست به مسیر بررسی نشست (/api/auth/me) ناموفق بود' @(('خطا: ' + $meNoAuth.Error))
}

# ۴) هر سه حامل توکن با توکن نامعتبر (هیچ نشستی ساخته نمی‌شود)
$bogus = 'invalid.token.value'
$meBearer = Invoke-HttpProbe -Url ($script:Base + '/api/auth/me') -Headers @{ 'Authorization' = ('Bearer ' + $bogus) } -Timeout $TimeoutMs
$meHeader = Invoke-HttpProbe -Url ($script:Base + '/api/auth/me') -Headers @{ 'X-Lingua-Token' = $bogus } -Timeout $TimeoutMs
$meQuery = Invoke-HttpProbe -Url ($script:Base + '/api/auth/me?lingua_token=' + $bogus) -Timeout $TimeoutMs
$script:Ev.MeBearerStatus = $meBearer.Status
$script:Ev.MeHeaderStatus = $meHeader.Status
$script:Ev.MeQueryStatus = $meQuery.Status
$headerSendProblem = $false
if ($meBearer.HeaderErrors.Count -gt 0 -or $meHeader.HeaderErrors.Count -gt 0) { $headerSendProblem = $true }
if ($meBearer.GotResponse -and $meHeader.GotResponse -and $meQuery.GotResponse) {
  $carrStatuses = @([int]$meBearer.Status, [int]$meHeader.Status, [int]$meQuery.Status)
  $carrDet = @(('Authorization: Bearer (توکن نامعتبر) → کد ' + $meBearer.Status), ('X-Lingua-Token (توکن نامعتبر) → کد ' + $meHeader.Status), ('?lingua_token= (توکن نامعتبر) → کد ' + $meQuery.Status))
  if ($headerSendProblem) { $carrDet += 'توجه: اسکریپت نتوانست یکی از هدرهای آزمایشی را به‌طور کامل ارسال کند؛ نتیجهٔ این بخش ممکن است کامل نباشد: ' + (($meBearer.HeaderErrors + $meHeader.HeaderErrors) -join ' | ') }
  $has200 = ($carrStatuses -contains 200)
  $has5xx = $false
  foreach ($cs in $carrStatuses) { if ($cs -ge 500) { $has5xx = $true } }
  if ($has200) {
    Add-Result 'Session' 'FAIL' 'یک توکن ساختگی پذیرفته شد (نقص امنیتی)' $carrDet
  } elseif ($has5xx) {
    Add-Result 'Session' 'FAIL' 'بررسی توکن نامعتبر با خطای سرور مواجه شد' $carrDet
  } elseif ($meBearer.Status -eq 401 -and $meHeader.Status -eq 401 -and $meQuery.Status -eq 401) {
    Add-Result 'Session' 'OK' 'هر سه حامل توکن (Bearer / X-Lingua-Token / ?lingua_token=) درخواست را بدون خطا پردازش کردند و توکن نامعتبر را ۴۰۱ رد کردند' (@($carrDet) + @('نکته: پذیرش کامل حامل‌ها با توکن معتبر از روی سورس (بخش Authentication) بررسی شد؛ این اسکریپت برای حفظ محرمانگی وارد حساب نمی‌شود.'))
  } else {
    Add-Result 'Session' 'WARN' 'پاسخ حامل‌های مختلف توکن یکسان نیست' $carrDet
  }
} else {
  Add-Result 'Session' 'INFO' 'بررسی حامل‌های توکن کامل نشد (یکی از درخواست‌ها پاسخ نداد)' @()
}

# ۵) محافظت مسیر مدیریتی بدون توکن → باید 401/403 باشد
$adminGuard = Invoke-HttpProbe -Url ($script:Base + '/api/admin/stats') -Timeout $TimeoutMs
$script:Ev.AdminGuardStatus = $adminGuard.Status
if ($adminGuard.GotResponse) {
  if ($adminGuard.Status -eq 401 -or $adminGuard.Status -eq 403) {
    Add-Result 'Session' 'OK' ('مسیر مدیریتی /api/admin/stats بدون توکن بسته است (کد ' + $adminGuard.Status + ')') @()
  } elseif ($adminGuard.Status -eq 200) {
    Add-Result 'Session' 'FAIL' 'مسیر مدیریتی /api/admin/stats بدون توکن پاسخ ۲۰۰ داد' @('نقص امنیتی جدی: دسترسی مدیریتی باید بدون نشست معتبر بسته باشد.')
  } else {
    Add-Result 'Session' 'INFO' ('پاسخ /api/admin/stats بدون توکن: کد ' + $adminGuard.Status) @()
  }
}

# ===========================================================================
#  بررسی ۱۰ از ۱۲ — موتور هوش مصنوعی (AI API)
# ===========================================================================
Write-ConsoleSection 'بررسی ۱۰ از ۱۲ — موتور هوش مصنوعی (AI API)'

$aiProvider = ''
$aiConfigured = $false
$aiModel = ''
if ($script:HealthData -ne $null) {
  $aiObj = Get-JsonField $script:HealthData 'ai'
  $aiProvider = [string](Get-JsonField $aiObj 'provider')
  $aiConfigured = [bool](Get-JsonField $aiObj 'configured')
  $aiModel = [string](Get-JsonField $aiObj 'model')
  $script:Ev.HealthProvider = $aiProvider
  $script:Ev.HealthAiConfigured = $aiConfigured
  $script:Ev.HealthAiModel = $aiModel
}

if (-not $aiProvider) {
  $epEnv0 = ''
  if ($script:EnvProd.ContainsKey('AI_PROVIDER')) { $epEnv0 = [string]$script:EnvProd['AI_PROVIDER'] }
  elseif ($script:EnvDev.ContainsKey('AI_PROVIDER')) { $epEnv0 = [string]$script:EnvDev['AI_PROVIDER'] }
  $script:Ev.EnvProvider = $epEnv0
  Add-Result 'AI' 'INFO' 'وضعیت AI از /api/health قابل خواندن نبود (سرور پاسخ نمی‌دهد)' @()
} elseif ($aiProvider -eq 'local') {
  Add-Result 'AI' 'OK' 'موتور AI محلی فعال است (lingua-rule-engine) — بدون وابستگی به سرویس خارجی' @(
    ('provider: local — configured: ' + [string]$aiConfigured + ' — model: ' + $aiModel),
    'تمام قابلیت‌های آموزشی (معلم، مکالمه، تحلیل خطا) با موتور قوانین داخلی کار می‌کنند.',
    'نتیجه: خطای «اتصال نشست» هیچ ارتباطی با موتور AI ندارد.'
  )
  $epVal = ''
  if ($script:EnvProd.ContainsKey('AI_PROVIDER')) { $epVal = [string]$script:EnvProd['AI_PROVIDER'] }
  elseif ($script:EnvDev.ContainsKey('AI_PROVIDER')) { $epVal = [string]$script:EnvDev['AI_PROVIDER'] }
  if ($epVal -and $epVal.ToLowerInvariant() -ne 'local') {
    Add-Result 'AI' 'WARN' ('AI_PROVIDER در env برابر «' + $epVal + '» است ولی سرور فعلی local گزارش می‌دهد') @('یعنی سرور بعد از تغییر env ری‌استارت نشده است.')
  }
} else {
  $aiDet = @(('provider: ' + $aiProvider + ' — configured: ' + [string]$aiConfigured + ' — model: ' + $aiModel), 'ارائه‌دهندهٔ AI خارجی هیچ نقشی در تأیید نشست کاربران ندارد (نشست با JWT و دیتابیس بررسی می‌شود).')
  Add-Result 'AI' 'OK' ('ارائه‌دهندهٔ AI خارجی تنظیم شده: ' + $aiProvider) $aiDet
  $keyName = 'OPENAI_API_KEY'
  $baseName = 'OPENAI_BASE_URL'
  $defaultBase = 'https://api.openai.com/v1'
  if ($aiProvider -eq 'anthropic') { $keyName = 'ANTHROPIC_API_KEY'; $baseName = 'ANTHROPIC_BASE_URL'; $defaultBase = 'https://api.anthropic.com' }
  $keyVal = ''
  if ($script:EnvProd.ContainsKey($keyName)) { $keyVal = [string]$script:EnvProd[$keyName] }
  elseif ($script:EnvDev.ContainsKey($keyName)) { $keyVal = [string]$script:EnvDev[$keyName] }
  if (-not $keyVal) { $keyVal = [string][Environment]::GetEnvironmentVariable($keyName) }
  if ($keyVal) {
    Add-Result 'AI' 'INFO' ($keyName + ' تنظیم شده است (مقدار پوشانده شده — طول: ' + $keyVal.Length + ')') @()
  } else {
    Add-Result 'AI' 'WARN' ('AI_PROVIDER خارجی است ولی ' + $keyName + ' تنظیم نشده') @('در این حالت برنامه به موتور محلی برمی‌گردد (fallback)؛ قابلیت‌های AI افت می‌کنند ولی نشست کاربران سالم می‌ماند.')
    Add-Fix ('یا ' + $keyName + ' را در .env.local تنظیم کنید یا AI_PROVIDER=local بگذارید و سرور را ری‌استارت کنید.')
  }
  $baseVal = ''
  if ($script:EnvProd.ContainsKey($baseName)) { $baseVal = [string]$script:EnvProd[$baseName] }
  elseif ($script:EnvDev.ContainsKey($baseName)) { $baseVal = [string]$script:EnvDev[$baseName] }
  if (-not $baseVal) { $baseVal = $defaultBase }
  if ($SkipExternalProbes) {
    Add-Result 'AI' 'INFO' 'تست اتصال به سرور خارجی AI طبق پارامتر SkipExternalProbes انجام نشد' @(('آدرس پایه: ' + $baseVal))
  } else {
    $extHost = ''
    $extPort = 443
    try {
      $bu = [Uri]$baseVal
      $extHost = [string]$bu.Host
      if ($bu.Port -gt 0) { $extPort = [int]$bu.Port }
    } catch { $extHost = '' }
    if ($extHost) {
      $reach = Test-TcpPort -TargetHost $extHost -Port $extPort -Timeout 3000
      if ($reach) {
        Add-Result 'AI' 'OK' ('میزبان AI خارجی در دسترس است (' + $extHost + ':' + $extPort + ')') @('این تست فقط اتصال TCP است؛ اعتبار کلید بررسی نمی‌شود (برای حفظ محرمانگی، اسکریپت هیچ کلیدی را ارسال نمی‌کند).')
      } else {
        Add-Result 'AI' 'WARN' ('میزبان AI خارجی در دسترس نیست (' + $extHost + ':' + $extPort + ')') @('اینترنت/پروکسی/فایروال را بررسی کنید. توجه: این مورد باعث خطای نشست نمی‌شود؛ فقط قابلیت‌های AI تا fallback به موتور محلی کند/محدود می‌شوند.')
        Add-Fix 'در صورت نیاز به AI خارجی اتصال به میزبان را بررسی کنید یا AI_PROVIDER=local بگذارید.'
      }
    } else {
      Add-Result 'AI' 'WARN' ('آدرس پایهٔ AI معتبر نیست: ' + $baseVal) @()
    }
  }
}

# ===========================================================================
#  بررسی ۱۱ از ۱۲ — جست‌وجوی خطا در لاگ‌های برنامه
# ===========================================================================
Write-ConsoleSection 'بررسی ۱۱ از ۱۲ — جست‌وجوی خطا در لاگ‌های برنامه'

$logFiles = New-Object 'System.Collections.Generic.List[string]'
if ($script:Root) {
  $lgDirs = @($script:Root, (Join-PathParts $script:Root 'logs'), (Join-PathParts $script:Root '.logs'))
  foreach ($ld in $lgDirs) {
    if (Test-Path -LiteralPath $ld -PathType Container) {
      try {
        $lgI = @(Get-ChildItem -LiteralPath $ld -File -Filter '*.log' -ErrorAction SilentlyContinue)
        foreach ($lf2 in $lgI) {
          if ($logFiles.Count -ge 12) { break }
          if ($logFiles -notcontains [string]$lf2.FullName) { [void]$logFiles.Add([string]$lf2.FullName) }
        }
      } catch { }
    }
  }
}
$profDir = ''
try { $profDir = [Environment]::GetFolderPath('UserProfile') } catch { $profDir = '' }
if (-not $profDir) { $profDir = [string]$env:USERPROFILE }
if ($profDir) {
  $pm2Dir = Join-PathParts $profDir '.pm2\logs'
  if (Test-Path -LiteralPath $pm2Dir -PathType Container) {
    try {
      $pmL = @(Get-ChildItem -LiteralPath $pm2Dir -File -Filter '*.log' -ErrorAction SilentlyContinue | Sort-Object LastWriteTime -Descending | Select-Object -First 3)
      foreach ($pf in $pmL) {
        if ($logFiles -notcontains [string]$pf.FullName) { [void]$logFiles.Add([string]$pf.FullName) }
      }
    } catch { }
  }
}

$script:Ev.LogsFound = $logFiles.Count
$matchedTotal = 0
$logSections = New-Object 'System.Collections.Generic.List[object]'
foreach ($lfp in $logFiles) {
  $linesTail = @()
  try { $linesTail = @(Get-Content -LiteralPath $lfp -Tail 400 -ErrorAction SilentlyContinue) } catch { $linesTail = @() }
  $hits2 = @()
  foreach ($ln in $linesTail) {
    $sLine = [string]$ln
    if ($sLine -match $script:LogErrorRegex) { $hits2 += $sLine }
  }
  if ($hits2.Count -gt 0) {
    $take = @($hits2 | Select-Object -Last 8)
    $matchedTotal += $hits2.Count
    [void]$logSections.Add([pscustomobject]@{ Path = [string]$lfp; Lines = $take })
  }
}
$script:Ev.LogsMatchedLines = $matchedTotal
if ($logFiles.Count -eq 0) {
  Add-Result 'Logs' 'INFO' 'هیچ فایل لاگی در مسیرهای رایج پیدا نشد' @('سرور Next.js معمولاً لاگ خود را فقط در پنجرهٔ ترمینال (جایی که npm run dev یا npm start اجرا شده) نشان می‌دهد و فایلی ذخیره نمی‌کند.', 'برای این بخش، متن خطوط ترمینال در لحظهٔ تلاش ورود را نگه دارید — به‌ویژه خطوطی که با [login] یا [auth] یا Error شروع می‌شوند و خط «session verification failed».')
} elseif ($matchedTotal -eq 0) {
  Add-Result 'Logs' 'OK' ('فایل‌های لاگ بررسی شدند و خطای مرتبطی در آن‌ها نبود (' + $logFiles.Count + ' فایل)') @()
} else {
  foreach ($ls in $logSections) {
    $relL = [string]$ls.Path
    if ($script:Root -and $relL.StartsWith($script:Root)) { $relL = $relL.Substring($script:Root.Length).TrimStart([char[]]@('\', '/')) }
    $detL = New-Object 'System.Collections.Generic.List[string]'
    [void]$detL.Add(('فایل: ' + $relL + ' — ' + @($ls.Lines).Count + ' خط اخیر منطبق'))
    foreach ($ln2 in @($ls.Lines)) { [void]$detL.Add(('  ' + (Get-ShortText (Protect-Secrets ([string]$ln2)) 240))) }
    Add-Result 'Logs' 'WARN' 'خطاهایی در لاگ برنامه پیدا شد' $detL.ToArray()
  }
  Add-Fix 'خطوط لاگ بالا (به‌ویژه [login] session verification failed یا [auth] session lookup failed) را برای بررسی دقیق نگه دارید؛ اصلاح فقط پس از تحلیل گزارش انجام می‌شود.'
}

# ===========================================================================
#  بررسی ۱۲ از ۱۲ — پورت‌های اشغال و سرویس‌های متوقف
# ===========================================================================
Write-ConsoleSection 'بررسی ۱۲ از ۱۲ — پورت‌های اشغال و سرویس‌های متوقف'

$portMatrix = @(
  @{ Port = $appPort; Role = 'برنامهٔ LINGUA AI' },
  @{ Port = 3001; Role = 'Next.js احتمالی دوم' },
  @{ Port = 4000; Role = 'پروکسی/سرویس احتمالی' },
  @{ Port = 8080; Role = 'پروکسی/سرویس احتمالی' },
  @{ Port = 5432; Role = 'PostgreSQL (این پروژه استفاده نمی‌کند)' },
  @{ Port = 3306; Role = 'MySQL (این پروژه استفاده نمی‌کند)' },
  @{ Port = 6379; Role = 'Redis (این پروژه استفاده نمی‌کند)' },
  @{ Port = 27017; Role = 'MongoDB (این پروژه استفاده نمی‌کند)' }
)
$seenPort = @{}
$pdLines = New-Object 'System.Collections.Generic.List[string]'
foreach ($pmx in $portMatrix) {
  $pn = [int]$pmx['Port']
  if ($seenPort.ContainsKey($pn)) { continue }
  $seenPort[$pn] = $true
  if ($script:ListenPorts.ContainsKey($pn)) {
    $pitems = @($script:ListenPorts[$pn])
    $pd = ''
    foreach ($pix in $pitems) {
      $nmx = Get-ProcName ([int]$pix.ProcId)
      if ($pd) { $pd = $pd + '، ' }
      $pd = $pd + ([string]$pix.Address + ' → ' + $nmx + ' PID ' + [int]$pix.ProcId)
    }
    [void]$pdLines.Add(('باز: ' + $pn + ' (' + [string]$pmx['Role'] + ') — ' + $pd))
  } else {
    [void]$pdLines.Add(('بسته: ' + $pn + ' (' + [string]$pmx['Role'] + ')'))
  }
}
Add-Result 'Ports' 'INFO' 'وضعیت پورت‌های مهم' $pdLines.ToArray()

if ($nodeProcs.Count -gt 0) {
  $npLines = New-Object 'System.Collections.Generic.List[string]'
  foreach ($npx in $nodeProcs) {
    $isOur = ''
    if ([int]$npx.ProcId -eq [int]$script:Ev.PortPid) { $isOur = ' [شنونده روی پورت ' + $appPort + ']' }
    $cmdT = Get-ShortText (Protect-Secrets ([string]$npx.Cmd)) 170
    if (-not $cmdT) { $cmdT = '(بدون CommandLine)' }
    [void]$npLines.Add(('PID ' + [int]$npx.ProcId + $isOur + ' — ' + $cmdT))
  }
  Add-Result 'Ports' 'INFO' ('فرآیندهای Node در حال اجرا (' + $nodeProcs.Count + ')') $npLines.ToArray()
} else {
  Add-Result 'Ports' 'WARN' 'هیچ فرآیند Node در حال اجرا نیست' @('یعنی سرور برنامه هم اجرا نیست (مگر اینکه روی سیستم دیگری/کانتینری اجرا شود).')
}

$svcFound = New-Object 'System.Collections.Generic.List[string]'
foreach ($pat in @('postgresql*', 'redis*', 'memurai*', 'mysql*', 'mssql*')) {
  try {
    $sv = @(Get-Service -Name $pat -ErrorAction SilentlyContinue)
    foreach ($s1 in $sv) { [void]$svcFound.Add(([string]$s1.Name + ' — ' + [string]$s1.Status + ' (' + [string]$s1.DisplayName + ')')) }
  } catch { }
}
if ($svcFound.Count -eq 0) {
  Add-Result 'Ports' 'OK' 'هیچ سرویس ویندوزی از نوع پایگاه‌داده/کش روی این سیستم ثبت نشده — و این پروژه هم به هیچ‌کدام نیاز ندارد' @('SQLite فایل‌محور است و محدودیت نرخ درون‌حافظه‌ای است؛ پس «سرویس متوقف‌شده» نمی‌تواند علت این خطا باشد.')
} else {
  Add-Result 'Ports' 'INFO' 'سرویس‌های ویندوزی پایگاه‌داده/کش موجود روی سیستم (فقط اطلاع‌رسانی — این پروژه استفاده نمی‌کند)' $svcFound.ToArray()
}

# ===========================================================================
#  تحلیل نهایی — علت‌های احتمالی و نتیجه‌گیری
# ===========================================================================
Write-ConsoleSection 'تحلیل نهایی'

$evx = $script:Ev
$healthUp = $false
if ($script:Probes.ContainsKey('health')) { if ($script:Probes['health'].GotResponse) { $healthUp = $true } }

if ($evx.NodeMissing) {
  Add-Cause 'قطعیت بالا' 'Node.js روی این سیستم نصب/شناسایی نشده است' 'فرمان node در PATH پیدا نشد؛ بدون آن سرور LINGUA AI اجرا نمی‌شود.'
}

if (-not $evx.PortOpen) {
  if ($evx.WrongProc) {
    Add-Cause 'قطعیت بالا' ('پورت ' + $appPort + ' توسط برنامهٔ دیگری اشغال شده (' + $evx.PortProc + '، PID ' + $evx.PortPid + ')') 'تا آزاد نشود سرور LINGUA AI روی این پورت بالا نمی‌آید.'
  } elseif (-not $healthUp) {
    Add-Cause 'قطعیت بالا' ('سرور برنامه روی پورت ' + $appPort + ' در حال اجرا نیست') ('پورت ' + $appPort + ' بسته است و /api/health پاسخ نمی‌دهد. اگر صفحهٔ ورود باز است، احتمالاً سرور بعد از بارگذاری صفحه متوقف/ری‌استارت شده یا صفحه از کش آمده است.')
  }
}

if ($script:Probes.ContainsKey('me')) {
  $mep = $script:Probes['me']
  if ($mep.GotResponse -and $mep.Status -eq 401 -and -not $evx.NoStoreLive) {
    $ccMep = Get-HeaderValue $mep 'cache-control'
    if (-not $ccMep) { $ccMep = 'بدون هدر' }
    Add-Cause 'قطعیت بالا' 'پاسخ‌های API هدر Cache-Control: no-store ندارند؛ ۴۰۱ قدیمی می‌تواند از کش تکرار شود' ('پاسخ /api/auth/me بدون توکن: کد 401 — Cache-Control: ' + $ccMep)
  }
  if ($mep.GotResponse -and $mep.Status -eq 200) {
    Add-Cause 'قطعیت بالا' 'مسیر /api/auth/me بدون توکن ۲۰۰ برمی‌گرداند (نشست ساختگی/نقص امنیتی)' 'این رفتار باید فوراً بررسی شود.'
  }
  if ($mep.GotResponse -and $mep.Status -ge 500) {
    Add-Cause 'قطعیت بالا' 'مسیر تأیید نشست /api/auth/me خطای داخلی ۵xx می‌دهد' ('کد وضعیت: ' + $mep.Status + ' — توضیح: ' + (Get-ShortText (Protect-Secrets $mep.Body) 160))
  }
}
if ($script:Probes.ContainsKey('cors')) {
  $corsp = $script:Probes['cors']
  if ($corsp.GotResponse -and -not $evx.CorsLive) {
    Add-Cause 'قطعیت متوسط (فقط در محیط جاسازی‌شده/دامنهٔ دیگر)' 'CORS برای API توکن‌محور فعال نیست' 'پاسخ /api/health با Origin: null هدر Access-Control-Allow-Origin نداشت؛ در iframe یا دامنهٔ دیگر، مرورگر درخواست‌های API را بلاک می‌کند.'
  }
}
if ($script:Probes.ContainsKey('preflight')) {
  $pfp = $script:Probes['preflight']
  if ($pfp.GotResponse -and -not $evx.PreflightOk -and $evx.CorsLive) {
    Add-Cause 'قطعیت متوسط (فقط در محیط جاسازی‌شده/دامنهٔ دیگر)' 'پاسخ preflight برای هدرهای توکن کامل نیست' ('کد پاسخ OPTIONS: ' + $pfp.Status)
  }
}
if ($evx.SourceFixChecked -gt 0 -and @($evx.SourceFixMissing).Count -gt 0) {
  Add-Cause 'قطعیت بالا' 'نسخهٔ سورس پروژه فاقد بخش‌هایی از وصلهٔ اصلاح نشست (a3627b1) است' ('موارد غایب: ' + (@($evx.SourceFixMissing) -join ' | '))
}
if ($evx.HtmlStaleChunks) {
  Add-Cause 'قطعیت بالا' 'صفحه/سرور در حال اجرا با بیلد روی دیسک هم‌خوان نیست (سرور قدیمی یا کش صفحه)' ('BUILD_ID روی دیسک: ' + $script:BuildId)
}
if ($evx.StaleBuild) {
  Add-Cause 'قطعیت متوسط' 'بیلد production از آخرین تغییرات سورس عقب‌تر است' 'بعد از تغییر کد، بیلد/ری‌استارت انجام نشده است.'
}
if ($healthUp -and -not $evx.DbHealthy) {
  Add-Cause 'قطعیت بالا' 'دیتابیس از دید برنامه سالم نیست' ('status=' + $evx.HealthStatus + ' — database=' + $evx.HealthDb + ' → بررسی توکن نشست (خواندن کاربر) شکست می‌خورد.')
}
if ($healthUp -and $evx.DbHealthy -and $evx.Users -eq 0) {
  Add-Cause 'قطعیت متوسط (پیام خطای متفاوت خواهد بود)' 'دیتابیس کاربری ندارد (seed نشده)' 'ورود با حساب‌های دمو با پیام «ایمیل یا رمز عبور نادرست است» رد می‌شود.'
}
if ($script:Probes.ContainsKey('postlogin')) {
  $plp = $script:Probes['postlogin']
  if ($plp.GotResponse -and $plp.Status -eq 429) {
    Add-Cause 'قطعیت متوسط' 'محدودیت نرخ ورود فعال شده (بیش از ۲۰ تلاش در دقیقه)' 'پاسخ POST /api/auth/login با بدنهٔ خالی: 429. این حالت پیام «تلاش‌های ورود بیش از حد مجاز است» می‌دهد؛ چند دقیقه صبر و تلاش مجدد.'
  }
}
if ($evx.ClockSkewSec -gt 300) {
  Add-Cause 'قطعیت کم' ('اختلاف ساعت ' + $evx.ClockSkewSec + ' ثانیه بین سرور/پروکسی و این سیستم') 'ساعت سیستم/پروکسی ناهمگام است.'
}
if ($evx.LogsMatchedLines -gt 0) {
  Add-Cause 'قطعیت بالا (شواهد در لاگ)' 'در لاگ برنامه خطاهای مرتبط با نشست/سرور ثبت شده است' ('تعداد خطوط منطبق: ' + $evx.LogsMatchedLines + ' — جزئیات در بخش «خطاهای شناسایی‌شده» (نوع لاگ‌ها).')
}
if ($evx.CookieAlwaysSecure) {
  Add-Cause 'قطعیت بالا' 'کوکی نشست روی HTTP همیشه Secure است و مرورگر آن را ذخیره نمی‌کند' 'در سورس، مقدار secure: false برای حالت HTTP دیده نشد.'
}
if (@($script:PhraseInfo.EnBuild).Count -gt 0 -and @($script:PhraseInfo.EnSrc).Count -eq 0) {
  Add-Cause 'قطعیت متوسط' 'بیلد روی دیسک هنوز پیام قدیمی انگلیسی «Session connection failed» را دارد' 'سورس فعلی پیام فارسی دارد؛ یعنی سرور از بیلد قدیمی اجرا می‌شود.'
}

$highCauses = @()
$medCauses = @()
if ($script:Causes.Count -eq 0 -and $evx.PortOpen -and $evx.HealthOk -and $evx.NoStoreLive -and $evx.CorsLive -and @($evx.SourceFixMissing).Count -eq 0 -and $evx.DbHealthy) {
  Add-Cause 'قطعیت کم' 'عامل سمت مرورگر/شبکه/محیط استفاده (افزونه، پراکسی کش‌کننده، حالت ناشناس با کوکی مسدود، بازکردن از دامنهٔ دیگر یا داخل iframe)' 'همهٔ بررسی‌های سمت سرور سالم است و این عوامل از داخل اسکریپت قابل سنجش نیستند.'
  Add-Fix 'یک بار برنامه را در یک تب کاملاً جدید و مستقیم با آدرس http://127.0.0.1:3000 باز کنید (نه داخل iframe)، افزونه‌ها/پروکسی را موقتاً غیرفعال کنید و ورود را امتحان کنید؛ اگر باز هم خطا داد، متن دقیق پیام و کد داخل پرانتز و خطوط ترمینال/کنسول مرورگر را ثبت کنید.'
}

foreach ($cc2 in $script:Causes) {
  if (([string]$cc2.Confidence).StartsWith('قطعیت بالا')) { $highCauses += $cc2 }
  elseif (([string]$cc2.Confidence).StartsWith('قطعیت متوسط')) { $medCauses += $cc2 }
}

$verdictLine = ''
$needInfo = $true
if ($highCauses.Count -gt 0) {
  $verdictLine = 'علت اصلی (بر اساس شواهد مستقیم): ' + [string]$highCauses[0].Title
  $needInfo = $false
  if ($highCauses.Count -gt 1) { $verdictLine = $verdictLine + ' — همراه با ' + ($highCauses.Count - 1) + ' یافتهٔ قطعی دیگر (پایین‌تر)' }
} elseif ($medCauses.Count -gt 0) {
  $verdictLine = 'اطلاعات برای تعیین علت قطعی کافی نیست؛ محتمل‌ترین علت (شواهد غیرمستقیم): ' + [string]$medCauses[0].Title
} elseif ($script:Causes.Count -gt 0) {
  $verdictLine = 'اطلاعات برای تعیین علت قطعی کافی نیست؛ فقط سرنخ‌های ضعیف وجود دارد: ' + [string]$script:Causes[0].Title
} else {
  $verdictLine = 'اطلاعات کافی برای تعیین علت اصلی نیست؛ هیچ شاهدی از یک علت مشخص در بررسی‌های خودکار پیدا نشد.'
}

# ===========================================================================
#  ساخت متن گزارش
# ===========================================================================
$now = Get-Date
$tzName = ''
try { $tzName = [System.TimeZoneInfo]::Local.Id } catch { $tzName = '' }
$osName = ''
try { $osName = [System.Environment]::OSVersion.VersionString } catch { $osName = '' }
$psVer = 'نامشخص'
try {
  $edName = 'Desktop'
  if ($PSVersionTable.ContainsKey('PSEdition')) { $edName = [string]$PSVersionTable.PSEdition }
  $psVer = $PSVersionTable.PSVersion.ToString() + ' (' + $edName + ')'
} catch { $psVer = 'نامشخص' }

Write-Report ('=' * 72)
Write-Report 'LINGUA AI — گزارش تشخیصی (فقط‌خواندنی / Read-Only)'
Write-Report ('تاریخ و زمان: ' + $now.ToString('yyyy-MM-dd HH:mm:ss') + ' — منطقهٔ زمانی: ' + $tzName)
Write-Report ('کامپیوتر: ' + [string]$env:COMPUTERNAME + ' — کاربر: ' + [string]$env:USERNAME)
Write-Report ('سیستم‌عامل: ' + $osName)
Write-Report ('PowerShell: ' + $psVer)
Write-Report ('نسخهٔ اسکریپت: ' + $script:Version)
if ($script:Root) { Write-Report ('مسیر پروژه: ' + $script:Root) } else { Write-Report 'مسیر پروژه: پیدا نشد' }
Write-Report ('آدرس بررسی‌شده: ' + $script:Base)
Write-Report ''
Write-Report 'محرمانگی و ایمنی:'
Write-Report '  - این اسکریپت فقط‌خواندنی است: هیچ فایلی از پروژه حذف/تغییر/ایجاد نشد و هیچ فرآیند یا سرویسی متوقف/اجرا نشد.'
Write-Report '  - هیچ کلید API، رمز عبور، کوکی یا توکنی خوانده یا چاپ نشده است (مقادیر env فقط با نام و پوشانده‌شده آمده‌اند).'
Write-Report '  - هیچ ورود واقعی انجام نشده است؛ درخواست‌های زنده فقط بررسی‌های بی‌خطر بودند (health، OPTIONS، بدنهٔ خالی).'
Write-Report '  - هیچ تنظیم امنیتی ویندوز یا تنظیمات سیستمی تغییر نکرد.'
Write-Report ('=' * 72)
Write-Report ''

function Add-ReportArea {
  param([string]$Title, [string]$Area)
  Write-Report ('-' * 72)
  Write-Report ('## ' + $Title)
  Write-Report ('-' * 72)
  $items = @($script:Results | Where-Object { $_.Area -eq $Area })
  if ($items.Count -eq 0) {
    Write-Report '  (موردی برای گزارش ثبت نشد)'
    Write-Report ''
    return
  }
  foreach ($it in $items) {
    $stKey = [string]$it.Status
    $sf = $stKey
    if ($script:StatusFa.ContainsKey($stKey)) { $sf = [string]$script:StatusFa[$stKey] }
    Write-Report ('  [' + $sf + '] ' + [string]$it.Title)
    $detStr = [string]$it.Detail
    if ($detStr) {
      foreach ($dl in ($detStr -split "`n")) {
        $dlT = ([string]$dl).TrimEnd()
        if ($dlT) { Write-Report ('      - ' + $dlT) }
      }
    }
  }
  Write-Report ''
}

Add-ReportArea -Title 'وضعیت Frontend' -Area 'Frontend'
Add-ReportArea -Title 'وضعیت Backend' -Area 'Backend'
Add-ReportArea -Title 'وضعیت Database' -Area 'Database'
Add-ReportArea -Title 'وضعیت Session' -Area 'Session'
Add-ReportArea -Title 'وضعیت Authentication' -Area 'Authentication'
Add-ReportArea -Title 'وضعیت AI API' -Area 'AI'

$failList = @($script:Results | Where-Object { $_.Status -eq 'FAIL' })
$warnList = @($script:Results | Where-Object { $_.Status -eq 'WARN' })

Write-Report ('-' * 72)
Write-Report '## خطاهای شناسایی‌شده'
Write-Report ('-' * 72)
if ($failList.Count -eq 0 -and $warnList.Count -eq 0) {
  Write-Report '  هیچ خطا یا هشداری در بررسی‌های خودکار پیدا نشد.'
} else {
  $idxE = 0
  foreach ($fi in $failList) {
    $idxE++
    $areaName = [string]$fi.Area
    if ($script:AreaFa.ContainsKey($areaName)) { $areaName = [string]$script:AreaFa[$areaName] }
    Write-Report ('  ' + $idxE + ') [خطا] (' + $areaName + ') ' + [string]$fi.Title)
    $detF = [string]$fi.Detail
    if ($detF) {
      foreach ($dl2 in ($detF -split "`n")) {
        $dl2T = ([string]$dl2).TrimEnd()
        if ($dl2T) { Write-Report ('       ' + $dl2T) }
      }
    }
  }
  foreach ($wi in $warnList) {
    $idxE++
    $areaName2 = [string]$wi.Area
    if ($script:AreaFa.ContainsKey($areaName2)) { $areaName2 = [string]$script:AreaFa[$areaName2] }
    Write-Report ('  ' + $idxE + ') [هشدار] (' + $areaName2 + ') ' + [string]$wi.Title)
    $detW = [string]$wi.Detail
    if ($detW) {
      foreach ($dl3 in ($detW -split "`n")) {
        $dl3T = ([string]$dl3).TrimEnd()
        if ($dl3T) { Write-Report ('       ' + $dl3T) }
      }
    }
  }
  Write-Report ''
  Write-Report ('  جمع‌بندی: ' + $failList.Count + ' خطا، ' + $warnList.Count + ' هشدار، ' + [string]$script:StatusCount['OK'] + ' مورد سالم، ' + [string]$script:StatusCount['INFO'] + ' مورد اطلاعاتی.')
}
Write-Report ''

Write-Report ('-' * 72)
Write-Report '## علت‌های احتمالی'
Write-Report ('-' * 72)
if ($script:Causes.Count -eq 0) {
  Write-Report '  اطلاعات موجود برای تعیین علت اصلی کافی نیست.'
  Write-Report '  هیچ شاهد مستقیمی از یک علت مشخص در بررسی‌های خودکار پیدا نشد.'
} else {
  $ci = 0
  foreach ($cy in $script:Causes) {
    $ci++
    Write-Report ('  ' + $ci + ') [' + [string]$cy.Confidence + '] ' + [string]$cy.Title)
    if ([string]$cy.Evidence) { Write-Report ('       شواهد: ' + (Get-ShortText ([string]$cy.Evidence) 400)) }
  }
}
Write-Report ''
Write-Report ('  نتیجه‌گیری نهایی: ' + $verdictLine)
Write-Report ''
if ($needInfo) {
  Write-Report '  برای تشخیص قطعی‌تر، این اطلاعات را جمع کنید و همراه گزارش بررسی کنید:'
  foreach ($ni in $script:NeededInfo) { Write-Report ('   - ' + [string]$ni) }
  Write-Report ''
}

Write-Report ('-' * 72)
Write-Report '## پیشنهاد اصلاح'
Write-Report ('-' * 72)
Write-Report '  توجه: این اسکریپت هیچ اصلاحی انجام نمی‌دهد. پیشنهادهای زیر فقط پس از بررسی همین گزارش و با تأیید شما باید اجرا شوند.'
Write-Report ''
if ($script:Fixes.Count -eq 0) {
  Write-Report '  اقدام اصلاحی مشخصی از بررسی‌های خودکار لازم نیست.'
  Write-Report '  اگر خطا در مرورگر ادامه دارد: برنامه را در تب جدید و مستقیم باز کنید، خطاهای کنسول مرورگر (F12) را ببینید و اطلاعات بخش بالا را جمع کنید.'
} else {
  $idxF = 0
  foreach ($fx in $script:Fixes) {
    $idxF++
    Write-Report ('  ' + $idxF + ') ' + [string]$fx)
  }
  Write-Report ''
  Write-Report '  اصول ثابت (طبق دستور کار): بدون خاموش‌کردن احراز هویت، بدون حذف کنترل‌های امنیتی، بدون نشست ساختگی، بدون حذف داده بدون پشتیبان‌گیری، و بدون افزودن قابلیت جدید.'
}
Write-Report ''

Write-Report ('=' * 72)
Write-Report '## جزئیات تکمیلی — سایر بررسی‌ها (پایهٔ پروژه، Redis، پورت‌ها، لاگ‌ها)'
Write-Report ('=' * 72)
Add-ReportArea -Title 'پایهٔ پروژه (مسیر، پشتهٔ فناوری، فایل‌های env)' -Area 'پایه'
Add-ReportArea -Title 'Redis' -Area 'Redis'
Add-ReportArea -Title 'پورت‌ها و سرویس‌های ویندوزی' -Area 'Ports'
Add-ReportArea -Title 'لاگ‌های برنامه' -Area 'Logs'

Write-Report ('=' * 72)
Write-Report '## مبنای مقایسه (رفتار طبیعی این برنامه)'
Write-Report ('=' * 72)
$baseLines = @(
  'GET /api/health → کد 200، بدنه: {"ok":true,"data":{"status":"healthy","database":"sqlite",...}}',
  'GET /api/auth/me بدون توکن → کد 401 + هدر Cache-Control: no-store, no-cache, must-revalidate, max-age=0 + Access-Control-Allow-Origin: *',
  'OPTIONS روی /api/* با هدر Origin → کد 204 + Access-Control-Allow-Origin: * + Allow-Headers شامل Authorization و X-Lingua-Token',
  'POST /api/auth/login با بدنهٔ خالی {} → کد 400 با پیام «ایمیل و رمز عبور را وارد کنید.» (نشستی ساخته نمی‌شود)',
  'GET /api/auth/login → کد 405 (مسیر ثبت شده و فقط POST مجاز است)',
  'صفحات HTML → هدر Cache-Control: no-cache, must-revalidate (فایل‌های /_next/static کش immutable جدا دارند)',
  'پورت 3000 در حالت Listen با فرآیند node روی 0.0.0.0؛ بیلد production دارای فایل .next\BUILD_ID است و BUILD_ID داخل HTML صفحه می‌آید',
  'بدون هیچ سرویس PostgreSQL/Redis — داده در SQLite فایل‌محور .data\lingua.db و محدودیت نرخ درون‌حافظه‌ای است'
)
foreach ($bl in $baseLines) { Write-Report ('  - ' + [string]$bl) }
Write-Report ''
Write-Report ('=' * 72)
Write-Report ('پایان گزارش — تولیدشده توسط LinguaAI-Diagnostics.ps1 v' + $script:Version + ' در ' + $now.ToString('yyyy-MM-dd HH:mm:ss'))
Write-Report ('مدت اجرا: ' + [int](((Get-Date) - $script:StartedAt).TotalSeconds) + ' ثانیه')
Write-Report ('=' * 72)

# ===========================================================================
#  ذخیرهٔ گزارش (تنها نوشتن روی دیسک در کل اسکریپت)
# ===========================================================================
$desktopDir = ''
try { $desktopDir = [Environment]::GetFolderPath('Desktop') } catch { $desktopDir = '' }
if (-not $desktopDir -or -not (Test-Path -LiteralPath $desktopDir -PathType Container)) {
  if ($env:USERPROFILE) {
    $dd = Join-PathParts $env:USERPROFILE 'Desktop'
    if (Test-Path -LiteralPath $dd -PathType Container) { $desktopDir = $dd }
  }
}
if (-not $desktopDir -or -not (Test-Path -LiteralPath $desktopDir -PathType Container)) {
  if ($PSScriptRoot) { $desktopDir = $PSScriptRoot }
  elseif (Test-Path -LiteralPath (Get-Location).Path -PathType Container) { $desktopDir = (Get-Location).Path }
  else { $desktopDir = $env:TEMP }
}
$finalReport = $ReportPath
if (-not $finalReport) { $finalReport = Join-Path $desktopDir 'LinguaAI-Diagnostic-Report.txt' }

$reportText = (($script:ReportLines -join "`r`n") + "`r`n")
$written = $false
try {
  $parentDir = Split-Path -Parent $finalReport
  if ($parentDir -and -not (Test-Path -LiteralPath $parentDir -PathType Container)) {
    [void](New-Item -ItemType Directory -Path $parentDir -Force -ErrorAction Stop)
  }
  $utf8Bom = [System.Text.UTF8Encoding]::new($true)
  [System.IO.File]::WriteAllText($finalReport, $reportText, $utf8Bom)
  $written = $true
} catch {
  $written = $false
}
if (-not $written) {
  try {
    $altReport = Join-Path $desktopDir ('LinguaAI-Diagnostic-Report-' + $now.ToString('yyyyMMdd-HHmmss') + '.txt')
    $utf8Bom2 = [System.Text.UTF8Encoding]::new($true)
    [System.IO.File]::WriteAllText($altReport, $reportText, $utf8Bom2)
    $finalReport = $altReport
    $written = $true
  } catch {
    Write-Host ('خطا در ذخیرهٔ گزارش: ' + $_.Exception.Message) -ForegroundColor Red
  }
}

# ===========================================================================
#  خلاصهٔ پایانی روی صفحه
# ===========================================================================
Write-Host ''
Write-Host '================= خلاصهٔ نتیجه =================' -ForegroundColor Cyan
Write-Host ('  سالم: ' + [string]$script:StatusCount['OK'] + ' | هشدار: ' + [string]$script:StatusCount['WARN'] + ' | خطا: ' + [string]$script:StatusCount['FAIL'] + ' | اطلاعاتی: ' + [string]$script:StatusCount['INFO'])
Write-Host ('  ' + $verdictLine) -ForegroundColor Yellow
if ($written) {
  Write-Host ('  گزارش ذخیره شد: ' + $finalReport) -ForegroundColor Green
  Write-Host '  برای دیدن گزارش، آن را با Notepad باز کنید (مسیر بالا).' -ForegroundColor DarkGray
} else {
  Write-Host '  گزارش ذخیره نشد؛ مسیر Desktop قابل نوشتن نبود. با پارامتر -ReportPath مسیر دیگری بدهید.' -ForegroundColor Red
}
Write-Host '  این اسکریپت فقط‌خواندنی بود: هیچ تغییری در سیستم یا پروژه انجام نشد.' -ForegroundColor DarkGray
Write-Host ''
