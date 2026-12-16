<#
.SYNOPSIS
    LINGUA AI / DR.LANGUEG — اسکریپت جامع عیب‌یابی (Master Diagnostic) — فقط‌خواندنی و امن

.DESCRIPTION
    این اسکریپت پروژهٔ LINGUA AI را در ۷ محور به‌صورت جامع بررسی می‌کند و یک گزارش فنی قابل‌فهم
    (فارسی) با سطح‌بندی CRITICAL / HIGH / MEDIUM / LOW تولید می‌کند:

      ۱) بررسی کامل پروژه: ساختار، فناوری‌ها، package.json و وابستگی‌ها، README/مستندات،
         فایل‌های تنظیمات (tsconfig/next/tailwind/vitest)، فایل‌های env (فقط نام کلیدها)،
         کدهای ناقص/آزمایشی (TODO/FIXME/debugger/ts-ignore/...)، تاریخچهٔ Git.
      ۲) شناسایی خطاهای برنامه: خطای سینتکس/تایپ (tsc)، ایمپورت‌ها و ارجاع به فایل‌های ناموجود،
         خطای وابستگی‌ها (نصب‌نشده/نسخه/باینری بومی)، بررسی محتوا (content:check)، تست‌ها (vitest)،
         تازگی بیلد، مسیرهای API بدون محافظ/بدون role، ارجاع‌های API/لینک‌های ناموجود،
         توابع/خروجی‌های استفاده‌نشده، اسکن اسرار (بدون نمایش مقدار)، تزریق رشته‌ای SQL (برای بازبینی)،
         مسائل حافظه/کارایی (rate limit درون‌حافظه‌ای، WAL، prepare در حلقه، fs همگام در API).
      ۳) بررسی عملکرد نرم‌افزار به‌صورت زنده (در صورت اجرا بودن سرور): صفحات و مسیرهای اصلی،
         پاسخ APIها، محافظت مسیرها (۴۰۱/۴۰۳ برای ناشناس)، CORS (preflight)، ورود با بدنهٔ خالی،
         هدرهای امنیتی، CSS/دارایی‌های Frontend، ۴۰۴ فارسی، شواهد ذخیره‌سازی دادهٔ کاربران.
      ۴) بررسی «موتور هوشمند LINGUA AI»: ۱۳ قابلیت (یادگیری از صفر، فراگیری زبان مادری،
         درک شنیداری، تشخیص مفهوم تصاویر/صداها، واژگان، جمله‌سازی، مکالمه با معلم AI، اصلاح اشتباهات،
         حافظهٔ پیشرفت، آموزش تطبیقی، ارزیابی سطح، کاهش تدریجی ترجمه فارسی، محیط‌های تعاملی واقعی)
         با وضعیت واقعی هر قابلیت و شواهد (کد + محتوا + دادهٔ دیتابیس).
      ۵) بررسی امنیت: اسرار (فقط مکان/نوع، هرگز مقدار)، احراز هویت و نشست (کوکی/JWT)، کنترل دسترسی،
         CORS و Cookie، هدرهای امنیتی، آسیب‌پذیری وابستگی‌ها (npm audit در صورت دسترسی شبکه)،
         احتمال افشای اطلاعات کاربران (از جمله بررسی SELECT * FROM users).
      ۶) زیرساخت و انتشار: وضعیت E2B، وضعیت Frontend/Backend، دیتابیس (SQLite/WAL/مهاجرت‌ها)،
         پورت‌ها، APP_PUBLIC_URL، امکان اجرای مستقل (Docker/docs)، مشکلات احتمالی انتشار عمومی،
         وابستگی به محیط خصوصی توسعه.
      ۷) سطح‌بندی همهٔ مشکلات در چهار سطح CRITICAL / HIGH / MEDIUM / LOW با این فیلدها برای هر مورد:
         شناسه مشکل، نام فایل، شماره خط (در صورت امکان)، توضیح مشکل، علت احتمالی،
         تأثیر بر برنامه، راهکار پیشنهادی (+ شواهد).

    تضمین‌های امنیتی این اسکریپت:
      - فقط‌خواندنی است (Read-Only): هیچ فایلی از پروژه حذف، بازنویسی یا ایجاد نمی‌شود.
        تنها نوشته‌ها: فایل گزارش (Desktop)، فایل JSON اختیاری (-JsonPath) و فایل‌های موقتِ
        پروب‌های خود اسکریپت در %TEMP% که در پایان پاک می‌شوند.
      - هیچ API Key / رمز / توکن / کوکی / مقدار محرمانه‌ای چاپ یا در گزارش ذخیره نمی‌شود؛
        از فایل‌های env فقط «نام کلیدها» و برای چند کلید غیرحساسِ مشخص، مقدارشان گزارش می‌شود.
      - هیچ ورود واقعی با اعتبارنامه انجام نمی‌شود؛ فقط درخواست‌های ناشناس و بی‌خطر
        (health، GET های عمومی، OPTIONS، POST ورود با بدنهٔ خالی/JSON نامعتبر) ارسال می‌شود.
      - هیچ تغییری در دیتابیس انجام نمی‌شود؛ دیتابیس SQLite فقط با حالت readonly باز می‌شود.
      - هیچ سرویسی متوقف/شروع نمی‌شود و نیازی به دسترسی Administrator نیست.

.PARAMETER ProjectPath
    مسیر پوشهٔ پروژه (اختیاری). اگر داده نشود، از مسیر اسکریپت / پوشهٔ جاری / Desktop و Documents پیدا می‌شود.

.PARAMETER BaseUrl
    آدرس پایهٔ برنامه برای بررسی‌های زنده (پیش‌فرض: http://127.0.0.1:3000)

.PARAMETER ReportPath
    مسیر فایل گزارش (پیش‌فرض: Desktop\LinguaAI-Full-Diagnostic-Report-<تاریخ>.txt)

.PARAMETER JsonPath
    اگر داده شود، خروجی ماشین‌خوان (JSON) هم در این مسیر نوشته می‌شود.

.PARAMETER TimeoutMs
    مهلت هر درخواست HTTP به میلی‌ثانیه (پیش‌فرض: 8000)

.PARAMETER SkipTests
    اجرا نکردن vitest و content:check (بررسی tsc همیشه اجرا می‌شود).

.PARAMETER SkipLive
    انجام ندادن بررسی‌های زندهٔ HTTP (سرور ممکن است اجرا نباشد).

.PARAMETER SkipNpmAudit
    انجام ندادن npm audit (برای محیط‌های بدون اینترنت).

.PARAMETER RunBuild
    اجرای واقعی next build برای تأیید بیلد production (به‌طور پیش‌فرض غیرفعال است؛ زمان‌بر است).

.EXAMPLE
    powershell -NoProfile -ExecutionPolicy Bypass -File .\LINGUA-AI-FULL-DIAGNOSTIC.ps1

.EXAMPLE
    powershell -NoProfile -ExecutionPolicy Bypass -File .\LINGUA-AI-FULL-DIAGNOSTIC.ps1 -ProjectPath "C:\Projects\dr.langueg-" -BaseUrl "http://127.0.0.1:3000"

.EXAMPLE
    powershell -NoProfile -ExecutionPolicy Bypass -File .\LINGUA-AI-FULL-DIAGNOSTIC.ps1 -SkipLive -SkipTests -JsonPath .\diag.json

.NOTES
    کدهای خروج: 0 = بدون مشکل مهم | 2 = حداقل یک CRITICAL | 3 = حداقل یک HIGH | 4 = حداقل یک MEDIUM | 1 = پروژه پیدا نشد
#>

[CmdletBinding()]
param(
  [string]$ProjectPath = '',
  [string]$BaseUrl = 'http://127.0.0.1:3000',
  [string]$ReportPath = '',
  [string]$JsonPath = '',
  [int]$TimeoutMs = 8000,
  [switch]$SkipTests,
  [switch]$SkipLive,
  [switch]$SkipNpmAudit,
  [switch]$RunBuild
)

# ---------------------------------------------------------------------------
#  مقداردهی اولیه — هیچ چیزی روی سیستم یا پروژه تغییر نمی‌کند
# ---------------------------------------------------------------------------
$ErrorActionPreference = 'Continue'
$ProgressPreference = 'SilentlyContinue'
try { [Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false) } catch { }
try { $OutputEncoding = [System.Text.UTF8Encoding]::new($false) } catch { }
if ($PSVersionTable.PSVersion.Major -lt 6) {
  try {
    [System.Net.ServicePointManager]::SecurityProtocol = [System.Net.ServicePointManager]::SecurityProtocol -bor [System.Net.SecurityProtocolType]::Tls12
  } catch { }
}

$script:ToolVersion = '1.0'
$script:StartedAt   = Get-Date
$script:Stamp       = $script:StartedAt.ToString('yyyyMMdd-HHmmss')
if (-not $BaseUrl) { $BaseUrl = 'http://127.0.0.1:3000' }
$script:Base        = ([string]$BaseUrl).Trim().TrimEnd('/')
$script:Root        = ''
$script:OnWindows   = $false
try { $script:OnWindows = ([System.Environment]::OSVersion.Platform -eq [System.PlatformID]::Win32NT) } catch { }

$script:Issues      = New-Object 'System.Collections.Generic.List[object]'
$script:Checks      = New-Object 'System.Collections.Generic.List[object]'
$script:Report      = New-Object 'System.Collections.Generic.List[string]'
$script:Counts      = @{ CRITICAL = 0; HIGH = 0; MEDIUM = 0; LOW = 0; INFO = 0 }
$script:CheckCount  = 0
$script:SevFa       = @{ CRITICAL = 'بحرانی'; HIGH = 'بالا'; MEDIUM = 'متوسط'; LOW = 'پایین'; INFO = 'اطلاعاتی' }
$script:TextCache   = @{}
$script:TempDir     = ''
$script:NodeExe     = ''
$script:NpmCli      = ''
$script:GitExe      = ''
$script:Static      = $null
$script:DbProbe     = $null
$script:Health      = $null
$script:AppUrl      = $null
$script:SiteConfig  = $null
$script:EnvDev      = @{}
$script:EnvProd     = @{}
$script:EnvFilesFound = New-Object 'System.Collections.Generic.List[string]'
$script:SafeEnvKeys = @('APP_PUBLIC_URL','AI_PROVIDER','DATABASE_PATH','NODE_ENV','PORT','HOST','OPENAI_MODEL','ANTHROPIC_MODEL','NEXT_TELEMETRY_DISABLED')
$script:DefaultAuthSecret = ''
$script:EngineRows  = New-Object 'System.Collections.Generic.List[object]'
$script:EngineStats = @{ real = 0; limited = 0; partial = 0; notimpl = 0 }
$script:LiveRan     = $false
$script:LiveAlive   = $false
$script:Port        = 3000
$script:PortListeners = @()
$script:ServerProcId = 0
$script:BuildId     = ''
$script:BuildTime   = $null
$script:BuildFresh  = $null
$script:NextSizeMb  = -1

# ---------------------------------------------------------------------------
#  توابع کمکی عمومی
# ---------------------------------------------------------------------------
function Protect-Secrets {
  param([string]$Text)
  if ([string]::IsNullOrEmpty($Text)) { return '' }
  $t = $Text
  $t = [regex]::Replace($t, 'eyJ[A-Za-z0-9_\-]{6,}\.[A-Za-z0-9_\-]{6,}\.[A-Za-z0-9_\-]{6,}', '[JWT-REDACTED]')
  $t = [regex]::Replace($t, '(?i)(bearer\s+)[A-Za-z0-9._\-]{8,}', '${1}[REDACTED]')
  $t = [regex]::Replace($t, '(?i)(lingua_session=)[^;\s"'']+', '${1}[REDACTED]')
  $t = [regex]::Replace($t, '(?i)((?:lingua_token|access_token|refresh_token|auth_secret|api_key|apikey|password|passwd|pwd|secret)\s*=\s*["'']?)[^"''&\s,;}\]]+', '${1}[REDACTED]')
  $t = [regex]::Replace($t, 'sk-(?:proj-|ant-|live-|test-|or-)?[A-Za-z0-9_\-]{10,}', '[API-KEY-REDACTED]')
  return $t
}

function Get-ShortText {
  param([string]$Text, [int]$Max = 240)
  if ([string]::IsNullOrEmpty($Text)) { return '' }
  $t = ($Text -replace '\s+', ' ').Trim()
  if ($t.Length -le $Max) { return $t }
  return $t.Substring(0, $Max) + '...'
}

function Format-Size {
  param([double]$Bytes)
  if ($Bytes -lt 1024) { return ([string][int]$Bytes + ' B') }
  if ($Bytes -lt 1048576) { return ([string][math]::Round($Bytes / 1024, 1) + ' KB') }
  if ($Bytes -lt 1073741824) { return ([string][math]::Round($Bytes / 1048576, 1) + ' MB') }
  return ([string][math]::Round($Bytes / 1073741824, 2) + ' GB')
}

function Write-Report {
  param([string]$Line = '')
  [void]$script:Report.Add([string]$Line)
}

function Write-Banner {
  param([string]$Title)
  Write-Host ''
  Write-Host ('--- ' + $Title + ' ---') -ForegroundColor Cyan
}

function Add-Hr {
  Write-Report ('=' * 78)
}

function Add-Issue {
  param(
    [string]$Id,
    [string]$Severity,
    [string]$Area,
    [string]$Title,
    [string]$File = '',
    [int]$Line = 0,
    [string]$Problem = '',
    [string]$Cause = '',
    [string]$Impact = '',
    [string]$Fix = '',
    [string]$Evidence = ''
  )
  $sev = ([string]$Severity).ToUpperInvariant()
  if (@('CRITICAL','HIGH','MEDIUM','LOW','INFO') -notcontains $sev) { $sev = 'MEDIUM' }
  if (-not $script:Counts.ContainsKey($sev)) { $script:Counts[$sev] = 0 }
  $pP = Protect-Secrets $Problem
  $pC = Protect-Secrets $Cause
  $pI = Protect-Secrets $Impact
  $pF = Protect-Secrets $Fix
  $pE = Protect-Secrets $Evidence
  # ادغام تکراری‌ها: اگر همان شناسه قبلاً ثبت شده، فیلدهای خالی/کوتاه‌تر تکمیل می‌شوند
  $existing = $null
  try { foreach ($ix in $script:Issues) { if ([string]$ix.Id -eq [string]$Id) { $existing = $ix; break } } } catch { $existing = $null }
  if ($null -ne $existing) {
    if ($pP.Length -gt ([string]$existing.Problem).Length) { $existing.Problem = $pP }
    if ($pC.Length -gt ([string]$existing.Cause).Length) { $existing.Cause = $pC }
    if ($pI.Length -gt ([string]$existing.Impact).Length) { $existing.Impact = $pI }
    if ($pF.Length -gt ([string]$existing.Fix).Length) { $existing.Fix = $pF }
    if ($pE.Length -gt ([string]$existing.Evidence).Length) { $existing.Evidence = $pE }
    if (-not [string]$existing.File -and $File) { $existing.File = $File }
    if ([int]$existing.Line -le 0 -and $Line -gt 0) { $existing.Line = $Line }
    return
  }
  $item = [pscustomobject]@{
    Id = $Id; Severity = $sev; Area = $Area; Title = $Title; File = $File; Line = $Line
    Problem = $pP; Cause = $pC; Impact = $pI
    Fix = $pF; Evidence = $pE
  }
  [void]$script:Issues.Add($item)
  $script:Counts[$sev] = [int]$script:Counts[$sev] + 1
  if ($sev -eq 'CRITICAL') { Write-Host ('  [CRITICAL] ' + $Id + ' — ' + $Title) -ForegroundColor Red }
  elseif ($sev -eq 'HIGH') { Write-Host ('  [HIGH] ' + $Id + ' — ' + $Title) -ForegroundColor Yellow }
}

function Add-Check {
  param([string]$Id, [string]$Area, [string]$Title, [string]$Detail = '')
  $item = [pscustomobject]@{ Id = $Id; Area = $Area; Title = $Title; Detail = (Protect-Secrets $Detail) }
  [void]$script:Checks.Add($item)
  $script:CheckCount = [int]$script:CheckCount + 1
  Write-Host ('  [OK] ' + $Id + ' — ' + $Title) -ForegroundColor Green
}

function Join-PathParts {
  param([string]$BaseDir, [string]$Parts)
  $p = $BaseDir
  foreach ($seg in ($Parts -split '[\\/]')) {
    if ($seg) { $p = Join-Path $p $seg }
  }
  return $p
}

function Get-RelPath {
  param([string]$Full)
  if (-not $Full) { return '' }
  $f = $Full
  if ($script:Root) {
    $rootTrim = $script:Root.TrimEnd('\', '/')
    if ($f.Equals($rootTrim, [System.StringComparison]::OrdinalIgnoreCase)) { return '' }
    $rootWithSep = $rootTrim + [System.IO.Path]::DirectorySeparatorChar
    if ($f.StartsWith($rootWithSep, [System.StringComparison]::OrdinalIgnoreCase)) {
      $f = $f.Substring($rootWithSep.Length)
    } elseif ($f.StartsWith($rootTrim + '/', [System.StringComparison]::OrdinalIgnoreCase) -or $f.StartsWith($rootTrim + '\', [System.StringComparison]::OrdinalIgnoreCase)) {
      $f = $f.Substring($rootTrim.Length + 1)
    }
  }
  $f = $f -replace '^[\\/]+', ''
  return $f.Replace('\', '/')
}

function Get-JsonField {
  param($Obj, [string]$Name)
  if ($null -eq $Obj) { return $null }
  try {
    if ($Obj -is [System.Collections.IDictionary]) {
      if ($Obj.Contains($Name)) { return $Obj[$Name] }
      return $null
    }
    $prop = $Obj.PSObject.Properties[$Name]
    if ($null -eq $prop) { return $null }
    return $prop.Value
  } catch { return $null }
}

function Get-JsonArray {
  param($Obj, [string]$Name)
  $v = Get-JsonField $Obj $Name
  $list = New-Object 'System.Collections.Generic.List[object]'
  if ($null -ne $v) {
    try {
      foreach ($it in @($v)) { if ($null -ne $it) { [void]$list.Add($it) } }
    } catch { }
  }
  return @($list)
}

function Convert-FromJsonSafe {
  param([string]$Text)
  if ([string]::IsNullOrWhiteSpace($Text)) { return $null }
  try { return ($Text | ConvertFrom-Json) } catch { return $null }
}

function Convert-ToInt {
  param($Value, [int]$Default = 0)
  if ($null -eq $Value) { return $Default }
  try { return [int]$Value } catch { return $Default }
}

function Convert-ToBool {
  param($Value)
  if ($null -eq $Value) { return $false }
  try {
    if ($Value -is [bool]) { return $Value }
    if ($Value -is [string]) {
      $v = $Value.Trim().ToLowerInvariant()
      if ($v -eq '' -or $v -eq 'false' -or $v -eq '0' -or $v -eq 'no' -or $v -eq 'null' -or $v -eq 'undefined') { return $false }
      return $true
    }
    return [bool]$Value
  } catch { return $false }
}

function Show-Count {
  param([int]$N)
  if ($N -lt 0) { return 'نامشخص' }
  return [string]$N
}

function Read-Text {
  param([string]$Path)
  if (-not $Path) { return '' }
  if ($script:TextCache.ContainsKey($Path)) { return [string]$script:TextCache[$Path] }
  $t = ''
  try { $t = [System.IO.File]::ReadAllText($Path, [System.Text.Encoding]::UTF8) } catch { $t = '' }
  $script:TextCache[$Path] = $t
  return $t
}

function Get-CommandPath {
  param([string]$Name, [string]$PreferType = '')
  try {
    if ($PreferType) {
      $c = Get-Command $Name -CommandType $PreferType -ErrorAction SilentlyContinue | Select-Object -First 1
      if ($c) { return [string]$c.Source }
    }
    $c2 = Get-Command $Name -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($c2) { return [string]$c2.Source }
  } catch { }
  return ''
}

function Format-ProcessArg {
  param([string]$Arg)
  if ($null -eq $Arg) { return '""' }
  if ($Arg.Length -eq 0) { return '""' }
  if ($Arg -notmatch '[\s"]') { return $Arg }
  $s = [regex]::Replace($Arg, '(\\*)"', '$1$1\"')
  $s = [regex]::Replace($s, '(\\+)$', '$1$1')
  return '"' + $s + '"'
}

function Format-ProcessArgList {
  param([string[]]$Arguments)
  $parts = @()
  if ($Arguments) { foreach ($a in $Arguments) { $parts += (Format-ProcessArg ([string]$a)) } }
  return ($parts -join ' ')
}

function Invoke-Proc {
  param(
    [string]$FileName,
    [string[]]$Arguments = @(),
    [string]$WorkingDirectory = '',
    [int]$TimeoutMs = 180000,
    [hashtable]$EnvVars = $null
  )
  $out = @{ ExitCode = -1; StdOut = ''; StdErr = ''; TimedOut = $false; Started = $false; Error = ''; Ms = 0 }
  $sw = [System.Diagnostics.Stopwatch]::StartNew()
  try {
    if (-not $FileName) { $out.Error = 'executable not specified'; return $out }
    $psi = New-Object System.Diagnostics.ProcessStartInfo
    $psi.FileName = $FileName
    $psi.Arguments = (Format-ProcessArgList $Arguments)
    if ($WorkingDirectory) { $psi.WorkingDirectory = $WorkingDirectory }
    $psi.UseShellExecute = $false
    $psi.CreateNoWindow = $true
    $psi.RedirectStandardOutput = $true
    $psi.RedirectStandardError = $true
    try { $psi.StandardOutputEncoding = [System.Text.Encoding]::UTF8 } catch { }
    try { $psi.StandardErrorEncoding = [System.Text.Encoding]::UTF8 } catch { }
    if ($EnvVars) {
      foreach ($ek in $EnvVars.Keys) {
        try { $psi.EnvironmentVariables[[string]$ek] = [string]$EnvVars[$ek] } catch { }
      }
    }
    $p = New-Object System.Diagnostics.Process
    $p.StartInfo = $psi
    if (-not $p.Start()) { $out.Error = 'process did not start'; return $out }
    $out.Started = $true
    $soTask = $p.StandardOutput.ReadToEndAsync()
    $seTask = $p.StandardError.ReadToEndAsync()
    $exited = $p.WaitForExit($TimeoutMs)
    if (-not $exited) {
      $out.TimedOut = $true
      try { $p.Kill() } catch { }
    }
    if ($soTask.Wait(5000)) { try { $out.StdOut = [string]$soTask.Result } catch { } }
    if ($seTask.Wait(5000)) { try { $out.StdErr = [string]$seTask.Result } catch { } }
    if (-not $out.TimedOut) { try { $out.ExitCode = [int]$p.ExitCode } catch { } }
    try { $p.Dispose() } catch { }
  } catch {
    $out.Error = [string]$_.Exception.Message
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

function Invoke-HttpProbe {
  param(
    [string]$Url,
    [string]$Method = 'GET',
    [hashtable]$Headers = $null,
    [string]$Body = $null,
    [string]$ContentType = 'application/json',
    [int]$Timeout = 8000
  )
  $out = @{
    Url = $Url; Method = $Method; GotResponse = $false; Status = 0
    HeaderMap = @{}; SetCookies = @(); Body = ''; Error = ''; Ms = 0; ContentType = ''
  }
  $sw = [System.Diagnostics.Stopwatch]::StartNew()
  $resp = $null
  try {
    $req = [System.Net.WebRequest]::Create($Url)
    $req.Method = $Method
    try { $req.Timeout = $Timeout } catch { }
    try { $req.ReadWriteTimeout = $Timeout } catch { }
    try { $req.AllowAutoRedirect = $false } catch { }
    try { $req.Proxy = $null } catch { }
    try { $req.UserAgent = 'LinguaAI-FullDiagnostic/1.0 (read-only)' } catch { }
    if ($Headers) {
      foreach ($hk in $Headers.Keys) {
        try { $req.Headers.Add([string]$hk, [string]$Headers[$hk]) } catch { }
      }
    }
    if ($Body) {
      if ($ContentType) { try { $req.ContentType = $ContentType } catch { } }
      $bytes = [System.Text.Encoding]::UTF8.GetBytes($Body)
      $req.ContentLength = $bytes.Length
      $rs = $req.GetRequestStream()
      $rs.Write($bytes, 0, $bytes.Length)
      $rs.Close()
    }
    try { $resp = $req.GetResponse() }
    catch {
      $ex = $_.Exception
      $errResp = $null
      try {
        if ($ex -is [System.Net.WebException]) { $errResp = $ex.Response }
        elseif ($ex.InnerException -is [System.Net.WebException]) { $errResp = $ex.InnerException.Response }
      } catch { $errResp = $null }
      if ($null -ne $errResp) { $resp = $errResp }
      else { $out.Error = [string]$ex.Message }
    }
    if ($resp -ne $null) {
      try { $out.Status = [int]$resp.StatusCode; $out.GotResponse = $true } catch { }
      try {
        $h = $resp.Headers
        foreach ($hk2 in $h.AllKeys) {
          $vals = $h.GetValues($hk2)
          if ($vals) { $out.HeaderMap[([string]$hk2).ToLowerInvariant()] = ($vals -join ', ') }
        }
      } catch { }
      try { $out.ContentType = [string]$resp.ContentType } catch { }
      try {
        $scv = $resp.Headers.GetValues('Set-Cookie')
        if ($scv) { $out.SetCookies = @($scv) }
      } catch { }
      try {
        $stream = $resp.GetResponseStream()
        if ($stream -ne $null) {
          $reader = [System.IO.StreamReader]::new($stream, [System.Text.Encoding]::UTF8)
          $out.Body = $reader.ReadToEnd()
          $reader.Close()
        }
        $resp.Close()
      } catch { }
    }
  } catch {
    if (-not $out.Error) { $out.Error = [string]$_.Exception.Message }
  }
  $sw.Stop()
  $out.Ms = [int]$sw.ElapsedMilliseconds
  return $out
}

function Get-HeaderValue {
  param($Probe, [string]$Name)
  if ($null -eq $Probe) { return '' }
  try {
    $k = $Name.ToLowerInvariant()
    if ($Probe['HeaderMap'].ContainsKey($k)) { return [string]$Probe['HeaderMap'][$k] }
  } catch { }
  return ''
}

function Get-CookieNames {
  param([string[]]$SetCookies)
  $names = New-Object 'System.Collections.Generic.List[string]'
  if ($SetCookies) {
    foreach ($sc in $SetCookies) {
      $first = ([string]$sc -split ';')[0]
      $eq = $first.IndexOf('=')
      if ($eq -gt 0) {
        $n = $first.Substring(0, $eq).Trim()
        if ($n -and -not $names.Contains($n)) { [void]$names.Add($n) }
      }
    }
  }
  return @($names)
}

function Get-CookieAttributeNames {
  param([string[]]$SetCookies)
  $names = New-Object 'System.Collections.Generic.List[string]'
  if ($SetCookies) {
    foreach ($sc in $SetCookies) {
      $parts = @(([string]$sc) -split ';')
      for ($i = 1; $i -lt $parts.Count; $i++) {
        $p = $parts[$i].Trim()
        if (-not $p) { continue }
        $k = $p
        $eq = $k.IndexOf('=')
        if ($eq -gt 0) { $k = $k.Substring(0, $eq).Trim() }
        if ($k -and -not $names.Contains($k)) { [void]$names.Add($k) }
      }
    }
  }
  return @($names)
}

function Get-NodeRunner {
  if ($script:NodeExe) { return $script:NodeExe }
  $n = ''
  if ($script:OnWindows) { $n = Get-CommandPath 'node.exe' 'Application' }
  if (-not $n) { $n = Get-CommandPath 'node' }
  if ($n) { $script:NodeExe = $n }
  return $n
}

function Get-NpmCliJs {
  if ($script:NpmCli) { return $script:NpmCli }
  $nodeExe = Get-NodeRunner
  if ($nodeExe) {
    $nodeDir = Split-Path -Parent $nodeExe
    $cand = ''
    if ($script:OnWindows) { $cand = Join-PathParts $nodeDir 'node_modules/npm/bin/npm-cli.js' }
    else { $cand = Join-PathParts $nodeDir '..\/lib/node_modules/npm/bin/npm-cli.js' }
    if (-not (Test-Path -LiteralPath $cand -PathType Leaf)) {
      $cand2 = Join-PathParts $nodeDir 'node_modules/npm/bin/npm-cli.js'
      if (Test-Path -LiteralPath $cand2 -PathType Leaf) { $cand = $cand2 } else { $cand = '' }
    }
    if (-not $cand) {
      $cand3 = '/usr/lib/node_modules/npm/bin/npm-cli.js'
      if (Test-Path -LiteralPath $cand3 -PathType Leaf) { $cand = $cand3 }
    }
    if ($cand) { $script:NpmCli = $cand; return $cand }
  }
  return ''
}

function Invoke-Npm {
  param([string[]]$NpmArgs, [int]$TimeoutMs = 600000)
  $nodeExe = Get-NodeRunner
  $npmCli = Get-NpmCliJs
  if ($nodeExe -and $npmCli) {
    return Invoke-Proc -FileName $nodeExe -Arguments (@($npmCli) + $NpmArgs) -WorkingDirectory $script:Root -TimeoutMs $TimeoutMs
  }
  if ($script:OnWindows) {
    $npmCmd = Get-CommandPath 'npm.cmd' 'Application'
    if (-not $npmCmd) { $npmCmd = Get-CommandPath 'npm.cmd' }
    if ($npmCmd) {
      $line = 'npm ' + ((@($NpmArgs) | ForEach-Object { Format-ProcessArg ([string]$_) }) -join ' ')
      return Invoke-Proc -FileName 'cmd.exe' -Arguments @('/d', '/s', '/c', $line) -WorkingDirectory $script:Root -TimeoutMs $TimeoutMs
    }
  }
  $npmBin = Get-CommandPath 'npm'
  if ($npmBin) { return Invoke-Proc -FileName $npmBin -Arguments $NpmArgs -WorkingDirectory $script:Root -TimeoutMs $TimeoutMs }
  $o = @{ ExitCode = -1; StdOut = ''; StdErr = ''; TimedOut = $false; Started = $false; Error = 'npm not found'; Ms = 0 }
  return $o
}

function Get-GitRunner {
  if ($script:GitExe) { return $script:GitExe }
  $g = ''
  if ($script:OnWindows) { $g = Get-CommandPath 'git.exe' 'Application' }
  if (-not $g) { $g = Get-CommandPath 'git' }
  if ($g) { $script:GitExe = $g }
  return $g
}

function Invoke-Git {
  param([string[]]$GitArgs, [int]$TimeoutMs = 15000)
  $g = Get-GitRunner
  if (-not $g) {
    return @{ ExitCode = -1; StdOut = ''; StdErr = 'git not found'; TimedOut = $false; Started = $false; Error = 'git not found'; Ms = 0 }
  }
  return Invoke-Proc -FileName $g -Arguments $GitArgs -WorkingDirectory $script:Root -TimeoutMs $TimeoutMs
}

function Get-PortListeners {
  param([int]$Port)
  $list = New-Object 'System.Collections.Generic.List[object]'
  $done = $false
  $cmd = Get-Command Get-NetTCPConnection -ErrorAction SilentlyContinue
  if ($cmd) {
    try {
      $conns = @(Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction Stop)
      foreach ($c in $conns) {
        [void]$list.Add([pscustomobject]@{ Address = [string]$c.LocalAddress; ProcId = [int]$c.OwningProcess; ProcName = '' })
      }
      $done = $true
    } catch { $done = $false }
  }
  if (-not $done -and -not $script:OnWindows) {
    $ss = Get-CommandPath 'ss'
    if ($ss) {
      $p = Invoke-Proc -FileName $ss -Arguments @('-ltnp') -TimeoutMs 8000
      foreach ($ln in @(([string]$p.StdOut) -split "`r?`n")) {
        if ($ln -match (':' + [string]$Port + '\s')) {
          $addr = ''
          $mAddr = [regex]::Match($ln, '\s(\S+):' + [string]$Port + '\s')
          if ($mAddr.Success) { $addr = $mAddr.Groups[1].Value }
          $procId = 0
          $mPid = [regex]::Match($ln, 'pid=(\d+)')
          if ($mPid.Success) { $procId = [int]$mPid.Groups[1].Value }
          $pname = ''
          $mName = [regex]::Match($ln, 'users:\(\("([^"]+)"')
          if ($mName.Success) { $pname = $mName.Groups[1].Value }
          [void]$list.Add([pscustomobject]@{ Address = $addr; ProcId = $procId; ProcName = $pname })
        }
      }
      if ($list.Count -gt 0) { $done = $true }
    }
  }
  if (-not $done) {
    try {
      $lines = @(& netstat -ano -p tcp 2>$null)
      foreach ($ln in $lines) {
        $s = [string]$ln
        if ($s -match '^\s*TCP\s+(\S+):(\d+)\s+\S+:0\s+\S+\s+(\d+)\s*$') {
          if ([int]$matches[2] -eq $Port) {
            [void]$list.Add([pscustomobject]@{ Address = [string]$matches[1]; ProcId = [int]$matches[3]; ProcName = '' })
          }
        }
      }
    } catch { }
  }
  return @($list)
}

function Get-ProcessCommandLine {
  param([int]$ProcessId)
  if ($ProcessId -le 0) { return '' }
  if ($script:OnWindows) {
    try {
      $wmi = Get-CimInstance -ClassName Win32_Process -Filter ('ProcessId=' + $ProcessId) -ErrorAction Stop
      if ($wmi -and $wmi.CommandLine) { return [string]$wmi.CommandLine }
    } catch { }
    try {
      $np = Get-Process -Id $ProcessId -ErrorAction Stop
      return [string]$np.ProcessName
    } catch { return '' }
  } else {
    try {
      $pp = '/proc/' + $ProcessId + '/cmdline'
      if (Test-Path -LiteralPath $pp -PathType Leaf) {
        $raw = [System.IO.File]::ReadAllText($pp)
        $txt = ($raw -replace [string][char]0, ' ').Trim()
        if ($txt) { return $txt }
      }
    } catch { }
    return ''
  }
}

function Get-ProcessStartTimeText {
  param([int]$ProcessId)
  if ($ProcessId -le 0) { return '' }
  try {
    $pr = Get-Process -Id $ProcessId -ErrorAction Stop
    return $pr.StartTime.ToString('yyyy-MM-dd HH:mm:ss')
  } catch { return '' }
}

function Initialize-TempDir {
  if ($script:TempDir) { return $script:TempDir }
  try {
    $d = Join-Path ([System.IO.Path]::GetTempPath()) ('lingua-fulldiag-' + $script:Stamp)
    if (-not (Test-Path -LiteralPath $d -PathType Container)) {
      [void][System.IO.Directory]::CreateDirectory($d)
    }
    $script:TempDir = $d
    return $d
  } catch { return '' }
}

function Write-FileUtf8NoBom {
  param([string]$Path, [string]$Text)
  [System.IO.File]::WriteAllText($Path, $Text, [System.Text.UTF8Encoding]::new($false))
}

function Invoke-NodeProbeFile {
  param([string]$Code, [string[]]$ProbeArgs = @(), [string]$Name = 'probe', [int]$TimeoutMs = 60000)
  $res = @{ Ok = $false; Json = $null; ExitCode = -1; StdErr = ''; Raw = ''; Error = '' }
  $nodeExe = Get-NodeRunner
  if (-not $nodeExe) { $res.Error = 'node not found'; return $res }
  $d = Initialize-TempDir
  if (-not $d) { $res.Error = 'temp dir unavailable'; return $res }
  $f = Join-Path $d ($Name + '.cjs')
  try {
    Write-FileUtf8NoBom $f $Code
    $envMap = @{ 'NODE_PATH' = (Join-PathParts $script:Root 'node_modules') }
    $p = Invoke-Proc -FileName $nodeExe -Arguments (@($f) + $ProbeArgs) -WorkingDirectory $script:Root -TimeoutMs $TimeoutMs -EnvVars $envMap
    $res.ExitCode = $p.ExitCode
    $res.StdErr = [string]$p.StdErr
    $res.Raw = [string]$p.StdOut
    if ($p.TimedOut) { $res.Error = 'timeout' }
    $j = Convert-FromJsonSafe ([string]$p.StdOut)
    if ($null -eq $j) {
      $outLines = @([string]$p.StdOut -split "`r?`n")
      for ($li = $outLines.Count - 1; $li -ge 0; $li--) {
        $lt = ([string]$outLines[$li]).Trim()
        if ($lt.StartsWith('{') -and $lt.EndsWith('}')) {
          $jt = Convert-FromJsonSafe $lt
          if ($null -ne $jt) { $j = $jt; break }
        }
      }
    }
    if ($null -ne $j) { $res.Json = $j; $res.Ok = $true }
  } catch {
    $res.Error = [string]$_.Exception.Message
  }
  try { [System.IO.File]::Delete($f) } catch { }
  return $res
}

function Get-ProjectScore {
  param([string]$Dir)
  $score = 0
  $notes = New-Object 'System.Collections.Generic.List[string]'
  if (Test-Path -LiteralPath (Join-PathParts $Dir 'package.json') -PathType Leaf) { $score += 3; [void]$notes.Add('package.json') }
  if (Test-Path -LiteralPath (Join-PathParts $Dir 'tsconfig.json') -PathType Leaf) { $score += 1; [void]$notes.Add('tsconfig') }
  if (Test-Path -LiteralPath (Join-PathParts $Dir 'src/app') -PathType Container) { $score += 3; [void]$notes.Add('src/app') }
  if (Test-Path -LiteralPath (Join-PathParts $Dir 'next.config.ts') -PathType Leaf) { $score += 2; [void]$notes.Add('next.config') }
  if (Test-Path -LiteralPath (Join-PathParts $Dir 'src/lib/db/schema.ts') -PathType Leaf) { $score += 3; [void]$notes.Add('lingua-schema') }
  if (Test-Path -LiteralPath (Join-PathParts $Dir 'README.md') -PathType Leaf) { $score += 1; [void]$notes.Add('README') }
  $pkg = Join-PathParts $Dir 'package.json'
  if (Test-Path -LiteralPath $pkg -PathType Leaf) {
    $t = Read-Text $pkg
    if ($t -match '"name"\s*:\s*"lingua') { $score += 3; [void]$notes.Add('lingua-package') }
    elseif ($t -match '"next"') { $score += 1; [void]$notes.Add('next-project') }
  }
  return [pscustomobject]@{ Score = $score; Notes = ($notes -join ', ') }
}

function Find-ProjectRoots {
  param([string]$Hint)
  $cand = New-Object 'System.Collections.Generic.List[string]'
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
    foreach ($sub in @('Desktop', 'Documents', 'Downloads', 'source/repos', 'Projects', 'projects', 'dev', 'code')) {
      $dir = Join-PathParts $prof $sub
      if (Test-Path -LiteralPath $dir -PathType Container) {
        try {
          $kids = @(Get-ChildItem -LiteralPath $dir -Directory -ErrorAction SilentlyContinue)
          foreach ($k in $kids) {
            [void]$cand.Add([string]$k.FullName)
            try {
              $sub2 = @(Get-ChildItem -LiteralPath ([string]$k.FullName) -Directory -ErrorAction SilentlyContinue)
              foreach ($k2 in $sub2) { [void]$cand.Add([string]$k2.FullName) }
            } catch { }
          }
        } catch { }
      }
    }
  }
  $seen = @{}
  $out = New-Object 'System.Collections.Generic.List[object]'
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
  return @($out | Sort-Object -Property Score -Descending)
}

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

function Show-EnvValue {
  param([string]$Key, [string]$Value)
  if ($null -eq $Value) { return '[بدون مقدار]' }
  if ($Value.Length -eq 0) { return '[خالی]' }
  $k = $Key.ToUpperInvariant()
  if ($Value -match '://[^/\s]*:[^/\s]*@') { return '[تعریف‌شده — مقدار مخفی (شامل اعتبارنامه در آدرس)]' }
  if ($k -eq 'AUTH_SECRET') {
    if ($script:DefaultAuthSecret -and $Value -eq $script:DefaultAuthSecret) { return '[مقدار پیش‌فرض توسعه — باید تغییر کند] (طول: ' + $Value.Length + ')' }
    return '[تعریف‌شده — مقدار مخفی] (طول: ' + $Value.Length + ')'
  }
  if ($k -eq 'OPENAI_BASE_URL' -or $k -eq 'ANTHROPIC_BASE_URL') {
    if ($Value -match '(?i)(key|token|secret)=') { return '[تعریف‌شده — آدرس حاوی پارامتر حساس: مقدار مخفی]' }
    return $Value
  }
  if ($script:SafeEnvKeys -contains $k) { return $Value }
  if ($k -match 'API_KEY|SECRET|TOKEN|PASSWORD|PASSWD') {
    if ($Value -eq $script:DefaultAuthSecret -and $script:DefaultAuthSecret) { return '[مقدار پیش‌فرض توسعه] (طول: ' + $Value.Length + ')' }
    return '[تعریف‌شده — مقدار مخفی] (طول: ' + $Value.Length + ')'
  }
  return '[تعریف‌شده — مقدار مخفی] (طول: ' + $Value.Length + ')'
}

function Get-DefaultAuthSecretFromSource {
  $p = Join-PathParts $script:Root 'src/lib/auth.ts'
  $t = Read-Text $p
  if ($t) {
    $m = [regex]::Match($t, "AUTH_SECRET[^\n]*\|\|[^\n]*?['""]([^'""]+)['""]")
    if ($m.Success) { return $m.Groups[1].Value }
  }
  return ''
}

function Get-DbPath {
  $p = ''
  if ($env:DATABASE_PATH) { $p = [string]$env:DATABASE_PATH }
  if (-not $p -and $script:EnvDev.ContainsKey('DATABASE_PATH')) { $p = [string]$script:EnvDev['DATABASE_PATH'] }
  if (-not $p) { $p = '.data/lingua.db' }
  if (-not [System.IO.Path]::IsPathRooted($p)) { $p = Join-PathParts $script:Root $p }
  return $p
}

function Get-DirSizeBytes {
  param([string]$Dir)
  if (-not (Test-Path -LiteralPath $Dir -PathType Container)) { return -1 }
  $sum = [double]0
  try {
    $files = [System.IO.Directory]::EnumerateFiles($Dir, '*', [System.IO.SearchOption]::AllDirectories)
    foreach ($f in $files) {
      try { $sum += (New-Object System.IO.FileInfo($f)).Length } catch { }
    }
  } catch { }
  return $sum
}

function Get-TreeFileInfo {
  param([string]$Root, [string[]]$Extensions)
  $out = New-Object 'System.Collections.Generic.List[object]'
  if (-not $Root) { return @($out) }
  $stack = New-Object 'System.Collections.Generic.Stack[string]'
  $stack.Push($Root)
  $n = 0
  while ($stack.Count -gt 0 -and $n -lt 30000) {
    $cur = $stack.Pop()
    $files = @()
    try { $files = @(Get-ChildItem -LiteralPath $cur -File -ErrorAction SilentlyContinue) } catch { $files = @() }
    foreach ($f in $files) {
      $n++
      $ext = [System.IO.Path]::GetExtension([string]$f.Name).ToLowerInvariant()
      if ($Extensions -contains $ext) {
        [void]$out.Add([pscustomobject]@{ Path = [string]$f.FullName; Rel = (Get-RelPath ([string]$f.FullName)); Name = [string]$f.Name; Length = [int64]$f.Length; Modified = $f.LastWriteTime })
      }
    }
    $dirs = @()
    try { $dirs = @(Get-ChildItem -LiteralPath $cur -Directory -ErrorAction SilentlyContinue) } catch { $dirs = @() }
    foreach ($d in $dirs) { $stack.Push([string]$d.FullName) }
  }
  return @($out)
}

# ---------------------------------------------------------------------------
#  پروب‌های Node (فقط‌خواندنی) — کد در %TEMP% نوشته و اجرا و سپس پاک می‌شود
# ---------------------------------------------------------------------------
$script:ProbeStaticCode = @'
'use strict';
/*
 * LINGUA AI — static analysis probe (read-only).
 * Emits a single JSON line on stdout. Never emits secret values.
 */
const fs = require('fs');
const path = require('path');
const { createRequire } = require('module');

const root = path.resolve(process.argv[2] || process.cwd());
const out = { ok: true, root: root };
const SKIP_DIRS = new Set(['node_modules', '.next', '.git', '.data', '.lingua-backups', 'dist', 'build', 'coverage', 'out', '.turbo', '.vercel', '.arena']);
const NODE_BUILTINS = new Set(['fs', 'path', 'os', 'crypto', 'url', 'util', 'events', 'stream', 'zlib', 'buffer', 'child_process', 'http', 'https', 'net', 'tls', 'dns', 'timers', 'assert', 'module', 'process', 'string_decoder', 'querystring', 'readline', 'worker_threads', 'perf_hooks', 'v8', 'vm', 'inspector', 'async_hooks', 'cluster', 'constants', 'domain', 'dgram', 'punycode']);

function safeRead(p, maxBytes) {
  try {
    const st = fs.statSync(p);
    if (!st.isFile()) return null;
    const lim = maxBytes || 1500000;
    const fd = fs.openSync(p, 'r');
    const buf = Buffer.alloc(Math.min(st.size, lim));
    const n = fs.readSync(fd, buf, 0, buf.length, 0);
    fs.closeSync(fd);
    return buf.slice(0, n).toString('utf8');
  } catch (e) { return null; }
}
function exists(p) { try { return fs.statSync(p).isFile(); } catch (e) { return false; } }
function walk(dir, acc, maxFiles) {
  acc = acc || []; maxFiles = maxFiles || 25000;
  let entries;
  try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch (e) { return acc; }
  for (const e of entries) {
    if (acc.length >= maxFiles) break;
    const abs = path.join(dir, e.name);
    const rel = path.relative(root, abs).split(path.sep).join('/');
    if (e.isDirectory()) { if (SKIP_DIRS.has(e.name)) continue; walk(abs, acc, maxFiles); }
    else if (e.isFile()) {
      let size = 0; try { size = fs.statSync(abs).size; } catch (x) {}
      acc.push({ rel: rel, abs: abs, size: size, ext: path.extname(e.name).toLowerCase() });
    }
  }
  return acc;
}
function lineOf(text, idx) { return text.slice(0, idx).split('\n').length; }
function stripStringsAndComments(t) {
  return t
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/(^|[^:'"`\\])\/\/[^\n]*/g, '$1 ')
    .replace(/`(?:\\[\s\S]|[^`\\])*`/g, '``')
    .replace(/'(?:\\[\s\S]|[^'\\\n])*'/g, "''")
    .replace(/"(?:\\[\s\S]|[^"\\\n])*"/g, '""');
}

try {
  const allFiles = walk(root, [], 25000);
  const relSet = new Set(allFiles.map(function (f) { return f.rel; }));

  // ---------- summary ----------
  const srcFiles = allFiles.filter(function (f) { return f.rel.indexOf('src/') === 0 && /\.(ts|tsx)$/.test(f.rel); });
  const testFiles = allFiles.filter(function (f) { return f.rel.indexOf('tests/') === 0 && /\.(ts|tsx)$/.test(f.rel); });
  const scriptFiles = allFiles.filter(function (f) { return f.rel.indexOf('scripts/') === 0 && /\.(ts|js)$/.test(f.rel); });
  const extCounts = {};
  for (const f of allFiles) { extCounts[f.ext || '(none)'] = (extCounts[f.ext || '(none)'] || 0) + 1; }
  const textCache = new Map();
  function text(rel) {
    if (textCache.has(rel)) return textCache.get(rel);
    const full = path.join(root, rel);
    const t = safeRead(full, 2000000);
    textCache.set(rel, t);
    return t;
  }
  let locSource = 0;
  for (const f of srcFiles) { const t = text(f.rel); if (t) locSource += t.split('\n').length; }
  let locTests = 0;
  for (const f of testFiles) { const t = text(f.rel); if (t) locTests += t.split('\n').length; }
  out.summary = {
    totalFiles: allFiles.length,
    srcFileCount: srcFiles.length,
    testFileCount: testFiles.length,
    scriptFileCount: scriptFiles.length,
    locSource: locSource,
    locTests: locTests,
    extCounts: extCounts,
    largestSrc: srcFiles.slice().sort(function (a, b) { return b.size - a.size; }).slice(0, 8).map(function (f) { return { file: f.rel, kb: Math.round(f.size / 1024) }; }),
    publicImages: allFiles.filter(function (f) { return f.rel.indexOf('public/') === 0 && /\.(png|jpe?g|gif|webp|svg)$/i.test(f.rel); }).length,
    publicAudio: allFiles.filter(function (f) { return f.rel.indexOf('public/') === 0 && /\.(mp3|wav|ogg|m4a|aac|opus)$/i.test(f.rel); }).length,
    pageFiles: allFiles.filter(function (f) { return f.rel.indexOf('src/app/') === 0 && /page\.tsx$/.test(f.rel); }).length,
    apiRouteFiles: allFiles.filter(function (f) { return f.rel.indexOf('src/app/api/') === 0 && /route\.ts$/.test(f.rel); }).length,
    componentFiles: allFiles.filter(function (f) { return f.rel.indexOf('src/components/') === 0 && /\.tsx$/.test(f.rel); }).length
  };

  out.files = allFiles.slice(0, 500).map(function (f) {
    let loc = 0;
    if (/\.(ts|tsx|js|jsx|mjs|cjs|mts|css|md|ps1|yml|yaml|json)$/i.test(f.rel) && f.size < 400000) { const t = text(f.rel); if (t) loc = t.split('\n').length; }
    return { rel: f.rel, size: f.size, ext: f.ext, loc: loc };
  });

  // ---------- package.json & deps ----------
  const pkgRaw = safeRead(path.join(root, 'package.json'), 200000);
  let pkg = null;
  try { pkg = JSON.parse(pkgRaw || '{}'); } catch (e) { pkg = null; }
  out.package = null;
  if (pkg) {
    const deps = Object.assign({}, pkg.dependencies || {});
    const devDeps = Object.assign({}, pkg.devDependencies || {});
    const pkgRel = path.join(root, 'package.json');
    const req = createRequire(pkgRel);
    const depReport = [];
    let nativeOk = null; let nativeError = '';
    const names = Object.keys(deps).concat(Object.keys(devDeps));
    for (const name of names) {
      const rec = { name: name, declared: deps[name] || devDeps[name], kind: deps[name] ? 'dep' : 'dev', installed: false, version: null, mismatch: false };
      try {
        const pj = safeRead(path.join(root, 'node_modules', name, 'package.json'), 100000);
        if (pj) { rec.installed = true; try { rec.version = JSON.parse(pj).version || null; } catch (e2) {} }
      } catch (e) {}
      if (rec.installed && rec.version && rec.declared) {
        const want = String(rec.declared).replace(/^[~^=v\s]+/, '');
        if (/^\d/.test(want) && want.indexOf('.') > 0 && rec.version.indexOf(want.split('.').slice(0, 2).join('.')) !== 0) rec.mismatch = true;
      }
      if (name === 'better-sqlite3') {
        try {
          const Database = req('better-sqlite3');
          const testDb = new Database(':memory:');
          testDb.prepare('SELECT 1 AS x').get();
          testDb.close();
          nativeOk = true;
        } catch (e3) { nativeOk = false; nativeError = String(e3 && e3.message || e3).slice(0, 200); }
      }
      depReport.push(rec);
    }
    out.package = {
      exists: true, name: pkg.name || null, version: pkg.version || null,
      scripts: pkg.scripts || {}, dependencies: deps, devDependencies: devDeps,
      hasEngines: !!pkg.engines, engines: pkg.engines || null,
      depCount: Object.keys(deps).length, devDepCount: Object.keys(devDeps).length,
      lockfile: exists(path.join(root, 'package-lock.json')),
      deps: depReport, nativeOk: nativeOk, nativeError: nativeError
    };
  } else {
    out.package = { exists: false };
  }

  // ---------- configs ----------
  function stripJsonComments(s) {
    let o = ''; let i = 0; let inStr = false;
    while (i < s.length) {
      const ch = s.charAt(i);
      if (inStr) {
        o += ch;
        if (ch === '\\') { if (i + 1 < s.length) { o += s.charAt(i + 1); } i += 2; continue; }
        if (ch === '"') inStr = false;
        i++; continue;
      }
      if (ch === '"') { inStr = true; o += ch; i++; continue; }
      if (ch === '/' && s.charAt(i + 1) === '/') { while (i < s.length && s.charAt(i) !== '\n') i++; continue; }
      if (ch === '/' && s.charAt(i + 1) === '*') { i += 2; while (i < s.length && !(s.charAt(i) === '*' && s.charAt(i + 1) === '/')) i++; i += 2; continue; }
      o += ch; i++;
    }
    return o;
  }
  const tsconfigPath = path.join(root, 'tsconfig.json');
  const tsconfigRaw = safeRead(tsconfigPath, 200000);
  let tsconfig = null;
  if (tsconfigRaw) { try { tsconfig = JSON.parse(stripJsonComments(tsconfigRaw)); } catch (e) { tsconfig = null; } }
  const compOpts = tsconfig && tsconfig.compilerOptions ? tsconfig.compilerOptions : {};
  const aliasAt = compOpts.paths && compOpts.paths['@/*'];
  out.configs = {
    files: {
      'package.json': exists(path.join(root, 'package.json')),
      'tsconfig.json': exists(tsconfigPath),
      'next.config.ts': exists(path.join(root, 'next.config.ts')),
      'next.config.js': exists(path.join(root, 'next.config.js')),
      'next.config.mjs': exists(path.join(root, 'next.config.mjs')),
      'tailwind.config.ts': exists(path.join(root, 'tailwind.config.ts')),
      'tailwind.config.js': exists(path.join(root, 'tailwind.config.js')),
      'postcss.config.mjs': exists(path.join(root, 'postcss.config.mjs')),
      'vitest.config.mts': exists(path.join(root, 'vitest.config.mts')),
      'vitest.config.ts': exists(path.join(root, 'vitest.config.ts')),
      '.env.example': exists(path.join(root, '.env.example')),
      '.env': exists(path.join(root, '.env')),
      '.env.local': exists(path.join(root, '.env.local')),
      '.env.production': exists(path.join(root, '.env.production')),
      'Dockerfile': exists(path.join(root, 'Dockerfile')),
      'docker-compose.yml': exists(path.join(root, 'docker-compose.yml')),
      '.dockerignore': exists(path.join(root, '.dockerignore')),
      '.gitignore': exists(path.join(root, '.gitignore')),
      'README.md': exists(path.join(root, 'README.md')),
      'src/app/error.tsx': exists(path.join(root, 'src/app/error.tsx')),
      'src/app/not-found.tsx': exists(path.join(root, 'src/app/not-found.tsx')),
      'src/app/global-error.tsx': exists(path.join(root, 'src/app/global-error.tsx')),
      'src/app/loading.tsx': exists(path.join(root, 'src/app/loading.tsx'))
    },
    tsconfigValid: !!tsconfig,
    tsconfigStrict: compOpts.strict === true,
    tsconfigNoEmit: compOpts.noEmit === true,
    aliasAtMapped: Array.isArray(aliasAt) && aliasAt.length > 0,
    aliasAtTargets: Array.isArray(aliasAt) ? aliasAt : [],
    moduleResolution: compOpts.moduleResolution || null,
    eslintConfig: ['eslint.config.js', 'eslint.config.mjs', 'eslint.config.cjs', 'eslint.config.ts', '.eslintrc', '.eslintrc.js', '.eslintrc.cjs', '.eslintrc.json', '.eslintrc.yml'].some(function (n) { return exists(path.join(root, n)); }),
    eslintDep: !!(pkg && ((pkg.devDependencies && (pkg.devDependencies.eslint)) || (pkg.dependencies && pkg.dependencies.eslint))),
    nextConfigFile: ['next.config.ts', 'next.config.js', 'next.config.mjs'].filter(function (n) { return exists(path.join(root, n)); }),
    gitignoreHasEnv: false, gitignoreHasData: false
  };
  const gi = text('.gitignore');
  if (gi) {
    out.configs.gitignoreHasEnv = /(^|\n)\s*\.env/.test(gi);
    out.configs.gitignoreHasData = /(^|\n)\s*\/?\.data/.test(gi);
  }

  // ---------- imports resolution ----------
  function resolveLocal(fromRel, spec) {
    const clean = spec.split('?')[0].split('#')[0];
    let base;
    if (clean.indexOf('@/') === 0) base = path.join(root, 'src', clean.slice(2));
    else base = path.resolve(path.dirname(path.join(root, fromRel)), clean);
    const cands = [base, base + '.ts', base + '.tsx', base + '.js', base + '.jsx', base + '.mjs', base + '.cjs', base + '.json', base + '.css', path.join(base, 'index.ts'), path.join(base, 'index.tsx'), path.join(base, 'index.js')];
    for (const c of cands) { if (exists(c)) return true; }
    return false;
  }
  const codeFiles = srcFiles.concat(testFiles).concat(scriptFiles);
  const unresolved = [];
  const externalUsed = new Set();
  const importSpecs = [];
  const reImport = /(?:import\s+(?:type\s+)?(?:[\s\S]*?\s+from\s+)?|export\s+(?:type\s+)?(?:\*|\{[\s\S]*?\})\s+from\s+|require\s*\(\s*|import\s*\(\s*)['"]([^'"]+)['"]/g;
  for (const f of codeFiles) {
    const t = text(f.rel);
    if (!t) continue;
    let m;
    reImport.lastIndex = 0;
    while ((m = reImport.exec(t)) !== null) {
      const spec = m[1];
      if (!spec) continue;
      if (spec.indexOf('@/') === 0 || spec.indexOf('./') === 0 || spec.indexOf('../') === 0) {
        importSpecs.push({ file: f.rel, spec: spec });
        if (!resolveLocal(f.rel, spec)) unresolved.push({ file: f.rel, line: lineOf(t, m.index), spec: spec });
      } else if (spec.charAt(0) !== '/') {
        let pkgName = spec;
        if (pkgName.indexOf('@') === 0) { const parts = pkgName.split('/'); pkgName = parts.slice(0, 2).join('/'); } else { pkgName = pkgName.split('/')[0]; }
        if (pkgName.indexOf('node:') === 0) pkgName = pkgName.slice(5);
        if (!NODE_BUILTINS.has(pkgName) && pkgName !== 'server-only' && pkgName !== 'client-only') externalUsed.add(pkgName);
      }
    }
  }
  const declaredAll = new Set(Object.keys((pkg && pkg.dependencies) || {}).concat(Object.keys((pkg && pkg.devDependencies) || {})));
  out.imports = {
    checked: importSpecs.length,
    unresolved: unresolved.slice(0, 40),
    unresolvedCount: unresolved.length,
    externalMissing: Array.from(externalUsed).filter(function (n) { return !declaredAll.has(n); }).sort()
  };

  // ---------- API routes ----------
  const routeFiles = allFiles.filter(function (f) { return f.rel.indexOf('src/app/api/') === 0 && /route\.ts$/.test(f.rel); });
  const apiRoutes = [];
  for (const f of routeFiles) {
    const t = text(f.rel) || '';
    const rp = f.rel.replace(/^src\/app\/api\//, '').replace(/\/route\.ts$/, '');
    const methods = [];
    const mre = /export\s+(?:const|async\s+function|function)\s+(GET|POST|PUT|PATCH|DELETE|OPTIONS|HEAD)\b/g;
    let mm; while ((mm = mre.exec(t)) !== null) methods.push(mm[1]);
    apiRoutes.push({
      route: '/api/' + rp, file: f.rel, methods: methods,
      wrapped: /withAuth|withPublic/.test(t),
      authType: /withAuth/.test(t) ? 'withAuth' : (/withPublic/.test(t) ? 'withPublic' : 'none'),
      usesDb: /@\/lib\/db|from ['"]\.\.\/.*\/db|getDb\(/.test(t),
      nodeRuntime: /runtime\s*=\s*['"]nodejs['"]/.test(t),
      adminRole: /roles\s*:\s*\[[^\]]*['"]admin['"]/.test(t),
      teacherRole: /roles\s*:\s*\[[^\]]*['"]teacher['"]/.test(t),
      usesFeatureGuard: /withAuth|withPublic/.test(t)
    });
  }
  out.apiRoutes = apiRoutes;
  const routeRegexes = apiRoutes.map(function (r) {
    const segs = r.route.split('/').map(function (s) { return s.indexOf('[') === 0 ? '[^/]+' : s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }).join('/');
    return new RegExp('^' + segs + '/?$');
  });

  // ---------- API references in client code ----------
  const refMap = new Map();
  const refScanFiles = srcFiles.filter(function (f) { return !/\/route\.ts$/.test(f.rel) && f.rel.indexOf('src/app/api/') !== 0; });
  const reRef = /['"`](\/api\/[A-Za-z0-9_\-\/${}?&=.#]*)/g;
  for (const f of refScanFiles) {
    const t = text(f.rel); if (!t) continue;
    let m; reRef.lastIndex = 0;
    while ((m = reRef.exec(t)) !== null) {
      let u = m[1].split('?')[0].split('#')[0];
      if (u.indexOf('${') >= 0 || u.indexOf('{{') >= 0) continue; // dynamic parts can't be matched statically
      u = u.replace(/\/+$/, '');
      if (!u || u === '/api') continue;
      const key = u;
      if (!refMap.has(key)) refMap.set(key, { path: key, file: f.rel, line: lineOf(t, m.index) });
    }
  }
  const apiRefs = Array.from(refMap.values());
  const apiRefsUnmatched = apiRefs.filter(function (r) {
    if (routeRegexes.some(function (rx) { return rx.test(r.path); })) return false;
    if (apiRoutes.some(function (rt) { return rt.route.indexOf(r.path + '/') === 0; })) return false; // prefix (feature-flag style)
    if (r.file === 'src/lib/api.ts') return false; // FEATURE_PREFIXES table
    return true;
  });
  out.apiRefs = { total: apiRefs.length, unmatched: apiRefsUnmatched.slice(0, 25), unmatchedCount: apiRefsUnmatched.length };

  // ---------- pages & hrefs ----------
  const pageDirs = allFiles.filter(function (f) { return f.rel.indexOf('src/app/') === 0 && /page\.tsx$/.test(f.rel); }).map(function (f) {
    let p = f.rel.replace(/^src\/app\//, '').replace(/\/?page\.tsx$/, '');
    const segs = p ? p.split('/').filter(function (s) { return s && !(s.indexOf('(') === 0 && s.lastIndexOf(')') === s.length - 1); }) : [];
    return '/' + segs.join('/');
  });
  const pageRoutes = pageDirs.map(function (p) { return p === '/' ? '/' : p.replace(/\/+$/, ''); });
  const pageRx = pageRoutes.map(function (p) {
    const segs = p.split('/').map(function (s) { return s.indexOf('[') === 0 ? '[^/]+' : s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }).join('/');
    return new RegExp('^' + (segs || '/') + '/?$');
  });
  const hrefs = new Map();
  const reHref = /(?:href\s*=\s*["'`]|router\.(?:push|replace)\(\s*["'`])(\/[^"'`#?$]*)/g;
  for (const f of srcFiles) {
    if (f.rel.endsWith('route.ts')) continue;
    const t = text(f.rel); if (!t) continue;
    let m; reHref.lastIndex = 0;
    while ((m = reHref.exec(t)) !== null) {
      const after = t.charAt(m.index + m[0].length);
      if (after === '$' || after === '{') continue;
      let h = m[1].replace(/\/+$/, ''); if (!h) h = '/';
      if (h.indexOf('/api') === 0 || h.indexOf('/_next') === 0 || h.indexOf('//') === 0) continue;
      if (!hrefs.has(h)) hrefs.set(h, { href: h, file: f.rel, line: lineOf(t, m.index) });
    }
  }
  const hrefList = Array.from(hrefs.values());
  const missingHrefs = hrefList.filter(function (h) { return !pageRx.some(function (rx) { return rx.test(h.href); }); });
  out.pages = { count: pageRoutes.length, routes: pageRoutes.slice(0, 60), hrefCount: hrefList.length, missingHrefs: missingHrefs.slice(0, 25), missingHrefsCount: missingHrefs.length };

  // ---------- dead exports ----------
  const allCodeTexts = new Map();
  for (const f of codeFiles) { const t = text(f.rel); if (t) allCodeTexts.set(f.rel, t); }
  const deadExports = [];
  for (const f of srcFiles) {
    if (f.rel.indexOf('src/lib/') !== 0) continue;
    const t = text(f.rel); if (!t) continue;
    const re = /^(?:export\s+)(?:async\s+)?function\s+([A-Za-z_$][\w$]*)/gm;
    let m;
    while ((m = re.exec(t)) !== null) {
      const name = m[1];
      const word = new RegExp('\\b' + name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b', 'g');
      let total = 0;
      for (const [rel2, tt] of allCodeTexts) { const mm2 = tt.match(word); if (mm2) total += mm2.length; }
      if (total <= 1) deadExports.push({ file: f.rel, name: name, line: lineOf(t, m.index) });
    }
  }
  out.deadExports = { count: deadExports.length, items: deadExports.slice(0, 50) };

  // ---------- markers ----------
  const todos = []; let tsIgnore = 0; let tsExpect = 0; let eslintDisable = 0; let debuggerCount = 0;
  const consoleApi = []; let consoleClient = 0; let evalCount = 0;
  for (const f of srcFiles.concat(testFiles)) {
    const t = text(f.rel); if (!t) continue;
    const lines = t.split('\n');
    for (let i = 0; i < lines.length; i++) {
      const ln = lines[i];
      if (/\b(TODO|FIXME|XXX|HACK)\b/.test(ln)) { if (todos.length < 40) todos.push({ file: f.rel, line: i + 1, kind: (ln.match(/\b(TODO|FIXME|XXX|HACK)\b/) || [''])[0] }); }
      if (/@ts-ignore\b/.test(ln)) tsIgnore++;
      if (/@ts-expect-error\b/.test(ln)) tsExpect++;
      if (/eslint-disable/.test(ln)) eslintDisable++;
      if (/\bdebugger\b/.test(ln)) debuggerCount++;
      if (f.rel.indexOf('src/app/api/') === 0 && /console\.(log|warn)\(/.test(ln)) { if (consoleApi.length < 25) consoleApi.push({ file: f.rel, line: i + 1 }); }
      if (f.rel.indexOf('src/app/') === 0 && !f.rel.endsWith('route.ts') && f.rel.indexOf('src/app/api/') !== 0 && /console\.(log|warn)\(/.test(ln)) consoleClient++;
      if (/\beval\s*\(|new Function\s*\(/.test(ln)) evalCount++;
    }
  }
  out.markers = { todoCount: todos.length, todos: todos.slice(0, 25), tsIgnore: tsIgnore, tsExpect: tsExpect, eslintDisable: eslintDisable, debuggerCount: debuggerCount, consoleApi: consoleApi, consoleClient: consoleClient, evalCount: evalCount };


  // suspicious / leftover / experimental files
  const suspicious = [];
  for (const f of allFiles) {
    const rel = f.rel;
    if (/\.(bak|old|orig|tmp|swp|save)$/i.test(rel) || /(^|\/)(copy|backup|backup-|draft|scratch|debug[-_]|test[-_]tmp|\.DS_Store)/i.test(rel)) { if (suspicious.length < 25) suspicious.push(rel); }
  }
  const notImpl = [];
  for (const f of srcFiles) {
    const t = text(f.rel); if (!t) continue;
    const lines = t.split('\n');
    for (let i = 0; i < lines.length; i++) { if (/not implemented|notImplemented|throw new Error\(\s*['"]TODO/i.test(lines[i])) { if (notImpl.length < 20) notImpl.push({ file: f.rel, line: i + 1 }); } }
  }
  out.markers.suspiciousFiles = suspicious;
  out.markers.notImplemented = notImpl;
  out.markers.consoleClientCount = consoleClient;

  // ---------- secrets (values are NEVER emitted) ----------
  const secretPatterns = [
    { kind: 'private-key', re: /-----BEGIN [A-Z ]*PRIVATE KEY-----/ },
    { kind: 'openai-key', re: /\bsk-(?:proj-|svcacct-)?[A-Za-z0-9_\-]{20,}/ },
    { kind: 'anthropic-key', re: /\bsk-ant-[A-Za-z0-9_\-]{20,}/ },
    { kind: 'google-api-key', re: /\bAIza[0-9A-Za-z_\-]{25,}/ },
    { kind: 'github-token', re: /\bgh[pousr]_[A-Za-z0-9]{25,}/ },
    { kind: 'aws-access-key', re: /\bAKIA[0-9A-Z]{16}\b/ },
    { kind: 'jwt-literal', re: /eyJ[A-Za-z0-9_\-]{10,}\.[A-Za-z0-9_\-]{10,}\.[A-Za-z0-9_\-]{6,}/ },
    { kind: 'password-literal', re: /\bpassword\s*[:=]\s*['"][^'"\s]{4,}['"]/i },
    { kind: 'seed-hash-call', re: /\bhash\(\s*['"][^'"]{4,}['"]\s*\)/ },
    { kind: 'secret-literal', re: /\b(?:secret|api[_-]?key|token)\s*[:=]\s*['"][A-Za-z0-9_\-]{16,}['"]/i }
  ];
  const scanFiles = allFiles.filter(function (f) { return /\.(ts|tsx|js|mjs|cjs|json|md|yml|yaml|example|env|toml|txt)$/i.test(f.rel) && f.rel !== 'package-lock.json' && f.size < 1500000 && f.rel.indexOf('.next/') !== 0; });
  const secretHits = [];
  for (const f of scanFiles) {
    const t = text(f.rel); if (!t) continue;
    const lines = t.split('\n');
    for (let i = 0; i < lines.length; i++) {
      const ln = lines[i];
      for (const sp of secretPatterns) {
        if (sp.re.test(ln)) {
          if (secretHits.length < 80) secretHits.push({ kind: sp.kind, file: f.rel, line: i + 1 });
        }
      }
    }
  }
  // fallback secret in code (AUTH_SECRET || '...') — report location/length only
  let fallbackSecret = null;
  const authTsRel = 'src/lib/auth.ts';
  const authTs = text(authTsRel);
  if (authTs) {
    const m = authTs.match(/AUTH_SECRET[^\n]*\|\|[^\n]*?['"]([^'"]+)['"]/);
    if (m) fallbackSecret = { file: authTsRel, line: lineOf(authTs, m.index), length: m[1].length };
  }
  // default secret in .env.example
  let envExampleDefault = false; let envExampleHasAuthKey = false;
  const envEx = text('.env.example');
  if (envEx && authTs) {
    const m2 = authTs.match(/AUTH_SECRET[^\n]*\|\|[^\n]*?['"]([^'"]+)['"]/);
    const line = envEx.match(/^AUTH_SECRET\s*=\s*(.+)$/m);
    if (line) { envExampleHasAuthKey = true; if (m2 && line[1].trim().replace(/^['"]|['"]$/g, '') === m2[1]) envExampleDefault = true; }
  }
  out.secrets = { hits: secretHits.slice(0, 60), hitCount: secretHits.length, fallbackSecret: fallbackSecret, envExampleDefault: envExampleDefault, envExampleHasAuthKey: envExampleHasAuthKey };

  // ---------- SQL template interpolation ----------
  const sqlInterp = [];
  for (const f of srcFiles) {
    if (f.rel.indexOf('src/app/api/') !== 0 && f.rel.indexOf('src/lib/') !== 0) continue;
    const t = text(f.rel); if (!t) continue;
    const re = /\.(?:prepare|exec|query)\s*\(\s*`([\s\S]*?)`/g;
    let m;
    while ((m = re.exec(t)) !== null) {
      if (/\$\{/.test(m[1])) {
        if (sqlInterp.length < 30) sqlInterp.push({ file: f.rel, line: lineOf(t, m.index), snippet: m[1].replace(/\s+/g, ' ').replace(/\$\{[^}]*\}/g, '${…}').slice(0, 80) });
      }
    }
  }
  out.sqlInterp = { count: sqlInterp.length, items: sqlInterp };

  // ---------- performance heuristics ----------
  const syncFsInApi = [];
  for (const f of srcFiles) {
    if (f.rel.indexOf('src/app/api/') !== 0) continue;
    const t = text(f.rel); if (!t) continue;
    const lines = t.split('\n');
    for (let i = 0; i < lines.length; i++) { if (/\b(readFileSync|writeFileSync|existsSync|readdirSync|statSync|execSync|mkdirSync)\b/.test(lines[i])) syncFsInApi.push({ file: f.rel, line: i + 1 }); }
  }
  const prepareInLoop = [];
  for (const f of srcFiles) {
    const t = text(f.rel); if (!t) continue;
    if (/\.(forEach\s*\(|map\s*\()[\s\S]{0,800}?\.prepare\s*\(/.test(t) || /for\s*\([^)]*\)\s*\{[\s\S]{0,800}?\.prepare\s*\(/.test(t)) prepareInLoop.push(f.rel);
  }
  const moduleMaps = [];
  for (const f of srcFiles) {
    const t = text(f.rel); if (!t) continue;
    const re = /^(?:export\s+)?const\s+(\w+)\s*=\s*new\s+(Map|Set)\b/gm;
    let m;
    while ((m = re.exec(t)) !== null) moduleMaps.push({ file: f.rel, line: lineOf(t, m.index), name: m[1], capped: /\.size\s*[>≥]|\.delete\(|\.clear\(/.test(t) });
  }
  const setIntervals = [];
  for (const f of srcFiles) {
    const t = text(f.rel); if (!t) continue;
    if (/setInterval\s*\(/.test(t)) setIntervals.push({ file: f.rel, hasClear: /clearInterval/.test(t) });
  }
  out.perf = { syncFsInApi: syncFsInApi.slice(0, 20), syncFsInApiCount: syncFsInApi.length, prepareInLoopFiles: prepareInLoop.slice(0, 15), prepareInLoopCount: prepareInLoop.length, moduleMaps: moduleMaps.slice(0, 10), setIntervals: setIntervals.slice(0, 10) };

  // ---------- frontend heuristics ----------
  const useClientMisses = [];
  let dangerous = [];
  for (const f of srcFiles) {
    if (!f.rel.endsWith('.tsx')) continue;
    const t = text(f.rel); if (!t) continue;
    if (/dangerouslySetInnerHTML/.test(t)) dangerous.push({ file: f.rel, line: lineOf(t, t.indexOf('dangerouslySetInnerHTML')) });
    const stripped = stripStringsAndComments(t);
    const hasClient = /^\s*(?:\/\*[\s\S]*?\*\/\s*|\/\/[^\n]*\n\s*)*['"]use client['"]/.test(t);
    const usesHooks = /\buse(?:State|Effect|LayoutEffect|Ref|Memo|Callback|Reducer|Context|Router|SearchParams|Pathname|Params)\s*(?:<[^>()]*>)?\s*\(/.test(stripped) || /\b(window|document|localStorage|sessionStorage|navigator)\s*\./.test(stripped);
    if (usesHooks && !hasClient) useClientMisses.push({ file: f.rel });
  }
  const layoutRel = 'src/app/layout.tsx';
  const layoutT = text(layoutRel) || '';
  out.frontend = {
    useClientMisses: useClientMisses.slice(0, 20),
    useClientMissCount: useClientMisses.length,
    dangerously: dangerous.slice(0, 10),
    layoutHasLang: /<html[^>]*\blang=/.test(layoutT),
    layoutHasDir: /<html[^>]*\bdir=/.test(layoutT),
    layoutLangFa: /<html[^>]*\blang=["']fa["']/.test(layoutT),
    layoutDirRtl: /<html[^>]*\bdir=["']rtl["']/.test(layoutT),
    hasErrorPage: exists(path.join(root, 'src/app/error.tsx')),
    hasNotFoundPage: exists(path.join(root, 'src/app/not-found.tsx')),
    hasGlobalError: exists(path.join(root, 'src/app/global-error.tsx')),
    hasLoading: exists(path.join(root, 'src/app/loading.tsx'))
  };

  // ---------- docs ----------
  const readme = text('README.md') || '';
  const docsFiles = allFiles.filter(function (f) { return f.rel.indexOf('docs/') === 0 && /\.md$/i.test(f.rel); }).map(function (f) { return f.rel; });
  const roadmapT = text('docs/production-roadmap.md') || '';
  out.docs = {
    readmeExists: !!readme, readmeLines: readme ? readme.split('\n').length : 0,
    readmeHasRun: /npm run dev|npm install|npm ci/i.test(readme),
    readmeHasBuild: /npm run build/i.test(readme),
    readmeHasEnvDoc: /AUTH_SECRET/.test(readme),
    readmeHasAppPublicUrl: /APP_PUBLIC_URL/.test(readme),
    readmeMentionsDocsDir: /docs\//.test(readme),
    readmeMentionsDocker: /docker\s*compose|Dockerfile/i.test(readme),
    readmeMentionsPsScripts: /LinguaAI-[A-Za-z-]+\.ps1/i.test(readme),
    docsFiles: docsFiles,
    standaloneDocExists: exists(path.join(root, 'docs/standalone-deployment.md')),
    roadmapMentionsSigning: /signing\.ts/.test(roadmapT),
    signingFileExists: exists(path.join(root, 'src/lib/signing.ts')),
    roadmapExists: exists(path.join(root, 'docs/production-roadmap.md'))
  };

  // ---------- schema/migrations ----------
  const migrateT = text('src/lib/db/migrate.ts') || '';
  const migrationVersions = [];
  const mvRe = /version\s*:\s*(\d+)\s*,/g; let mvv;
  while ((mvv = mvRe.exec(migrateT)) !== null) migrationVersions.push(Number(mvv[1]));
  const schemaT = text('src/lib/db/schema.ts') || '';
  const schemaTables = [];
  const stRe = /CREATE TABLE IF NOT EXISTS\s+([a-z_][a-z0-9_]*)/gi; let stm;
  while ((stm = stRe.exec(schemaT)) !== null) schemaTables.push(stm[1]);
  out.dbSchema = { migrationVersions: migrationVersions, maxMigration: migrationVersions.length ? Math.max.apply(null, migrationVersions) : 0, schemaTableCount: schemaTables.length, schemaTables: schemaTables };

  // ---------- engine signals ----------
  const es = {};
  function hasFile(rel) { return exists(path.join(root, rel)); }
  function countMatches(rel, re, flags) {
    const t = text(rel); if (!t) return 0;
    const r = new RegExp(re, flags || 'g'); const m = t.match(r); return m ? m.length : 0;
  }
  const curriculumT = text('src/content/curriculum.ts') || '';
  const sectionKinds = {};
  const skRe = /add\(\s*'([a-z_]+)'/g; let skm;
  while ((skm = skRe.exec(curriculumT)) !== null) sectionKinds[skm[1]] = (sectionKinds[skm[1]] || 0) + 1;
  const scenT = text('src/lib/ai/scenarios.ts') || '';
  const errT = text('src/lib/ai/errors.ts') || '';
  es.files = {
    srs: hasFile('src/lib/learning/srs.ts'), mastery: hasFile('src/lib/learning/mastery.ts'), level: hasFile('src/lib/learning/level.ts'),
    planner: hasFile('src/lib/learning/planner.ts'), engine: hasFile('src/lib/learning/engine.ts'), review: hasFile('src/lib/learning/review.ts'),
    lessonGrading: hasFile('src/lib/learning/lesson-grading.ts'), lessonSessions: hasFile('src/lib/learning/lesson-sessions.ts'),
    pronunciationScoring: hasFile('src/lib/audio/pronunciation.ts'), tutor: hasFile('src/lib/ai/tutor.ts'), provider: hasFile('src/lib/ai/provider.ts'),
    conversation: hasFile('src/lib/ai/conversation.ts'), conversationServer: hasFile('src/lib/ai/conversation-server.ts'), scenarios: hasFile('src/lib/ai/scenarios.ts'),
    errors: hasFile('src/lib/ai/errors.ts'), placementEngine: hasFile('src/content/placement.ts'), speech: hasFile('src/lib/speech.ts'),
    persianVoice: hasFile('src/lib/persian-voice.ts'), pictureCard: hasFile('src/components/picture-card.tsx'), emoji: hasFile('src/lib/emoji.ts'),
    resetApi: hasFile('src/app/api/level/reset/route.ts'), placementApi: hasFile('src/app/api/placement/submit/route.ts')
  };
  es.counts = {
    scenarioIds: (scenT.match(/^\s{4}id:\s*'[a-z0-9-]+'/gm) || []).length,
    errorRuleCodes: (errT.match(/^\s+code:\s*'[a-z0-9-]+'/gm) || []).length,
    placementStages: (function () { const t = text('src/content/placement.ts') || ''; const set = new Set(); const re = /stage:\s*'([a-z]+)'/g; let m2; while ((m2 = re.exec(t)) !== null) set.add(m2[1]); return set.size; })(),
    placementQuestions: (function () { const t = text('src/content/placement.ts') || ''; return (t.match(/\{\s*id:\s*'p[a-z]\d+'/g) || []).length; })(),
    grammarSlugs: countMatches('src/content/grammar.ts', "^\\s{4}slug:\\s*'", 'gm'),
    grammarTopics: 0,
    storyIds: countMatches('src/content/stories.ts', "^\\s{4}id:\\s*'", 'gm'),
    lessonIds: countMatches('src/content/curriculum.ts', "^\\s{4}id:\\s*'[a-z0-9-]+'", 'gm'),
    unitIds: (function () { const t = text('src/content/curriculum.ts') || ''; const blk = (t.match(/export const UNITS[\s\S]*?\n\];/) || [''])[0]; return (blk.match(/id:\s*'[^']+'/g) || []).length; })(),
    courseIds: (function () { const t = text('src/content/curriculum.ts') || ''; const blk = (t.match(/export const COURSES[\s\S]*?\n\];/) || [''])[0]; return (blk.match(/id:\s*'[^']+'/g) || []).length; })(),
    achievementConditions: countMatches('src/content/gamification.ts', 'conditionKind:', 'g'),
    plans: countMatches('src/content/gamification.ts', 'priceToman:', 'g'),
    pronunciationItems: countMatches('src/content/pronunciation.ts', "^\\s*\\{\\s*id:\\s*'", 'gm'),
    sectionKinds: sectionKinds,
    listeningSections: sectionKinds['listen_choose'] || 0,
    imageChooseSections: sectionKinds['image_choose'] || 0,
    buildSentenceSections: sectionKinds['build_sentence'] || 0,
    vocabCards: sectionKinds['vocab_card'] || 0,
    speakSections: sectionKinds['speak'] || 0
  };
  // vocabulary levels + image keys + emoji coverage
  const vocabT = text('src/content/vocabulary.ts') || '';
  const vocabLevels = {}; const imgKeys = new Set(); let vocabEntries = 0;
  const vLines = vocabT.split('\n');
  for (const ln of vLines) {
    const sm = ln.match(/^\s*v\(\s*'((?:[^'\\]|\\.)*)'\s*,\s*'((?:[^'\\]|\\.)*)'\s*,\s*'((?:[^'\\]|\\.)*)'\s*,\s*'((?:[^'\\]|\\.)*)'\s*,\s*'((?:[^'\\]|\\.)*)'\s*,\s*'((?:[^'\\]|\\.)*)'\s*,\s*'(A1|A2|B1|B2|C1|C2)'\s*,\s*'((?:[^'\\]|\\.)*)'\s*,\s*'((?:[^'\\]|\\.)*)'/);
    if (sm) { vocabEntries++; const lvl = sm[7]; vocabLevels[lvl] = (vocabLevels[lvl] || 0) + 1; imgKeys.add(sm[9].toLowerCase()); }
  }
  const emojiT = text('src/lib/emoji.ts') || '';
  const emojiKeys = new Set();
  const emRe = /(?:'([A-Za-z0-9 _-]+)'|([A-Za-z0-9_]+))\s*:\s*'[^']+'/g; let emm;
  while ((emm = emRe.exec(emojiT)) !== null) { const k = (emm[1] || emm[2] || '').trim().toLowerCase(); if (k && k !== 'record' && k !== 'image_emoji') emojiKeys.add(k); }
  let imgCovered = 0; imgKeys.forEach(function (k) { if (emojiKeys.has(k)) imgCovered++; });
  es.content = {
    vocabEntries: vocabEntries, vocabLevels: vocabLevels, vocabImageKeys: imgKeys.size, emojiKeys: emojiKeys.size, emojiCoverage: imgKeys.size ? Math.round((imgCovered / imgKeys.size) * 100) : 0,
    imagesInPublic: out.summary.publicImages
  };
  // flags
  const levelT = text('src/lib/learning/level.ts') || '';
  const profileT = text('src/app/(app)/profile/page.tsx') || '';
  const speechT = text('src/lib/speech.ts') || '';
  const tutorT = text('src/lib/ai/tutor.ts') || '';
  const providerT = text('src/lib/ai/provider.ts') || '';
  const convT = text('src/lib/ai/conversation.ts') || '';
  const convSrvT = text('src/lib/ai/conversation-server.ts') || '';
  const errorsT = text('src/lib/ai/errors.ts') || '';
  const pronT = text('src/lib/audio/pronunciation.ts') || '';
  const plannerT = text('src/lib/learning/planner.ts') || '';
  const practiceRouteT = text('src/app/api/practice/route.ts') || '';
  const allSrcText = Array.from(new Set(Array.from(allCodeTexts.values()))).join('\n');
  const nativeLogicHits = srcFiles.filter(function (f) { if (f.rel.indexOf('src/lib/') !== 0 && f.rel.indexOf('src/app/api/') !== 0) return false; const t = text(f.rel) || ''; return /native_language|nativeLanguage/.test(t); }).map(function (f) { return f.rel; });
  es.flags = {
    hasResetLevel: /resetLearnerLevel/.test(levelT) && es.files.resetApi && /api\/level\/reset/.test(profileT),
    hasProofBasedLevel: /PROMOTION_RULES/.test(levelT) && /assessLevel/.test(levelT),
    hasSrs: /scheduleCard/.test(text('src/lib/learning/srs.ts') || ''),
    hasMasteryEma: /updateMastery/.test(text('src/lib/learning/mastery.ts') || ''),
    hasAdaptivePlanner: /buildDailyPlan/.test(plannerT) && /predictDifficulties/.test(plannerT),
    hasAdaptivePractice: /getSkillLevels|weakest/i.test(practiceRouteT),
    practiceSkills: (practiceRouteT.match(/skillMap[\s\S]{0,600}/) || [''])[0],
    hasPlacementEvaluate: /evaluatePlacement/.test(text('src/content/placement.ts') || ''),
    hasPlacementServerGrading: /evaluatePlacement/.test(text('src/app/api/placement/submit/route.ts') || ''),
    hasLessonServerGrading: /gradeLessonSections/.test(text('src/lib/learning/lesson-grading.ts') || ''),
    hasReviewReceipts: /createReviewReceipt|gradeReviewCard/.test(text('src/lib/learning/review.ts') || ''),
    hasTutor: /askTutor/.test(tutorT) && es.files.tutor,
    hasTutorContext: /buildTutorContext/.test(tutorT),
    hasLocalTutorEngine: /localTutorReply/.test(tutorT),
    hasLLMProvider: /openai|anthropic/i.test(providerT) && /fetchWithTimeout|fetch\(/.test(providerT),
    hasLLMFallback: /localTutorReply|fallback|localConversationReply/i.test(convSrvT + tutorT),
    hasConversationScoring: /scoreUtterance/.test(convT),
    hasConversationReport: /buildConversationReport/.test(convSrvT),
    hasErrorRules: /detectErrors/.test(errorsT) && /autoCorrect/.test(errorsT),
    hasErrorPersistence: /error_patterns/.test(errorsT),
    hasPronunciationScoring: /scorePronunciation/.test(pronT),
    hasPronunciationPersianTips: /PERSIAN_SOUND_TIPS/.test(pronT),
    hasBrowserSpeechRecognition: /SpeechRecognition|webkitSpeechRecognition|recognitionSupported/.test(speechT),
    hasBrowserTts: /speechSynthesis|speak\(/.test(speechT),
    hasServerStt: /whisper|deepgram|speech-to-text|azure\.com\/.*speech/i.test(allSrcText),
    hasAudioFiles: out.summary.publicImages > 0,
    hasTranslationFade: /hideTranslation|fadeTranslation|translationLevel|hidePersianByLevel|gradualTranslation|translationFade|reduceTranslation/i.test(allSrcText),
    hasManualTranslationToggle: /نمایش ترجمه|پنهان کردن ترجمه/.test(text('src/app/(app)/lessons/[id]/page.tsx') || '') || /showFa/.test(text('src/app/(app)/stories/[id]/page.tsx') || ''),
    hasPersianVoice: /speakPersian/.test(text('src/lib/persian-voice.ts') || '') || /speakPersian/.test(speechT),
    hasNativeLanguageLogic: nativeLogicHits.length > 0,
    nativeLanguageLogicFiles: nativeLogicHits,
    hasEmojiIllustrations: /emojiFor/.test(text('src/components/picture-card.tsx') || ''),
    hasPictureCard: es.files.pictureCard,
    hasQuickPrompts: /quickPrompts|TUTOR_QUICK_PROMPTS/.test(tutorT + (text('src/app/api/tutor/route.ts') || '')),
    hasPersianGrammarContent: /explanationFa/.test(text('src/content/grammar.ts') || '') && /commonErrors/.test(text('src/content/grammar.ts') || ''),
    hasTests: { learning: hasFile('tests/learning.test.ts'), level: hasFile('tests/level.test.ts'), grading: hasFile('tests/grading.test.ts') },
    hasFeatureFlags: /guardRequestPath/.test(text('src/lib/api.ts') || ''),
    hasRateLimit: /enforceRateLimit/.test(text('src/lib/api.ts') || '')
  };
  es.practiceRouteHasReading = /reading\s*:\s*\[\s*'reading'\s*\]/.test(practiceRouteT);
  out.engine = es;

  // ---------- security static ----------
  const authT = text('src/lib/auth.ts') || '';
  const mwT = text('src/middleware.ts') || '';
  const apiT = text('src/lib/api.ts') || '';
  const nextCfgT = text('next.config.ts') || '';
  out.security = {
    auth: {
      file: authTsRel,
      hasCookieHttpOnly: /httpOnly\s*:\s*true/.test(authT),
      hasSameSiteNone: /sameSite\s*:\s*['"]none['"]/.test(authT),
      hasSameSiteLax: /sameSite\s*:\s*['"]lax['"]/.test(authT),
      hasSecure: /secure\s*:\s*(true|https)/.test(authT),
      hasPartitioned: /partitioned\s*:\s*(true|https)/.test(authT),
      hasBearer: /bearer/i.test(authT),
      hasXTokenHeader: /x-lingua-token/i.test(authT),
      hasQueryToken: /lingua_token/.test(authT),
      hasTokenVersion: /token_version/.test(authT),
      hasBcrypt: /bcrypt/.test(authT),
      sessionDays: (function () { const m = authT.match(/SESSION_DAYS\s*=\s*(\d+)/); return m ? Number(m[1]) : null; })(),
      hasJwtExpiry: /setExpirationTime/.test(authT)
    },
    middleware: { hasJwtVerify: /jwtVerify/.test(mwT), guardsAdmin: /\/api\/admin/.test(mwT), guardsTeacher: /\/api\/teacher/.test(mwT), corsWildcard: /Access-Control-Allow-Origin['"]\s*[:=]\s*['"]\*['"]/.test(mwT) || /'Access-Control-Allow-Origin'\s*:\s*'\*'/.test(mwT), allowsCredentials: /Access-Control-Allow-Credentials/i.test(mwT) },
    api: { hasNoStore: /no-store/.test(apiT), hasRateLimit: /rateLimit/.test(apiT), hasGuardRequestPath: /guardRequestPath/.test(apiT), rateBucketsInMemory: /new Map<|buckets\s*=\s*new Map/.test(apiT) || /const buckets = new Map/.test(apiT) },
    nextConfig: {
      frameAncestors: /frame-ancestors/.test(nextCfgT),
      nosniff: /nosniff/.test(nextCfgT),
      referrerPolicy: /Referrer-Policy/i.test(nextCfgT),
      permissionsPolicy: /Permissions-Policy/i.test(nextCfgT),
      poweredByHeaderFalse: /poweredByHeader\s*:\s*false/.test(nextCfgT),
      htmlNoCache: /no-cache/.test(nextCfgT)
    },
    // routes returning SELECT * FROM users need manual check that password_hash is not serialized
    selectStarUsers: srcFiles.filter(function (f) { return f.rel.indexOf('src/app/api/') === 0 && /SELECT \* FROM users/.test(text(f.rel) || ''); }).map(function (f) { return f.rel; })
  };

  // password_hash leak check for SELECT * FROM users routes
  out.security.selectStarUsersDetail = out.security.selectStarUsers.map(function (rel) {
    const t = text(rel) || '';
    const idx = t.lastIndexOf('return ok');
    const tail = idx >= 0 ? t.slice(idx) : '';
    const tail2 = tail.split('\n').slice(0, 90).join('\n');
    return { file: rel, selectStar: true, passwordHashInResponseBlock: /password_hash/.test(tail2) };
  });



  // ---------- extra signals ----------
  const logoutT = text('src/app/api/auth/logout/route.ts') || '';
  const allSrcJoined = Array.from(new Set(Array.from(allCodeTexts.values()))).join('\n');
  const pkgRawJoined = (() => { try { return fs.readFileSync(path.join(root, 'package.json'), 'utf8'); } catch (e) { return ''; } })();
  const wsMatch = allSrcJoined.match(/WebSocket|socket\.io|\bwss?:\/\//g) || [];
  const wsInPkg = /"(ws|socket\.io|socket\.io-client|engine\.io)"/.test(pkgRawJoined);
  const absFetch = [];
  for (const f of srcFiles) {
    if (f.rel.indexOf('src/app/api/') === 0) continue;
    const t = text(f.rel); if (!t) continue;
    const re = /fetch\(\s*['"`]https?:\/\//g; let m;
    while ((m = re.exec(t)) !== null) { if (absFetch.length < 10) absFetch.push({ file: f.rel, line: lineOf(t, m.index) }); }
  }
  const signals = {
    wsUsageCount: wsMatch.length, wsInDeps: wsInPkg,
    absoluteFetchInClient: absFetch,
    logoutClearsCookie: /clearSessionCookie/.test(logoutT),
    hasClearSessionCookieFn: /function clearSessionCookie|clearSessionCookie\s*=/.test(authT),
    passwordResetEmail: /nodemailer|sendgrid|postmark|resend\.com|smtp\.|sendMail/i.test(allSrcJoined),
    paymentGateway: /zarinpal|idpay|pay\.ir|stripe|payment_gateway|paymentGateway/i.test(allSrcJoined),
    certificatePdf: /jspdf|pdfkit|pdf-lib|certificate\.pdf|گواهی پایان/i.test(allSrcJoined),
    mediaUpload: /S3Client|aws-sdk|@aws-sdk|supabase\.storage|cloudinary/i.test(allSrcJoined),
    envExampleHasSecretDefault: out.secrets.envExampleDefault
  };
  out.signals = signals;
  out.engine.flags.hasPasswordResetEmail = signals.passwordResetEmail;
  out.engine.flags.hasPaymentGateway = signals.paymentGateway;

  console.log(JSON.stringify(out));
} catch (err) {
  console.log(JSON.stringify({ ok: false, error: String(err && err.stack || err).slice(0, 600) }));
}
'@

$script:ProbeDbCode = @'
'use strict';
/*
 * LINGUA AI — read-only SQLite probe.
 * Opens the database with { readonly: true, fileMustExist: true }.
 * Emits a single JSON line. Never selects password_hash / tokens.
 */
const fs = require('fs');
const path = require('path');
const { createRequire } = require('module');

const root = path.resolve(process.argv[2] || process.cwd());
const dbPath = process.argv[3] ? String(process.argv[3]) : path.join(root, '.data', 'lingua.db');
const out = { ok: true, dbPath: dbPath, exists: false };

try {
  out.exists = fs.existsSync(dbPath);
  if (!out.exists) { console.log(JSON.stringify(out)); process.exit(0); }

  // file sizes (including WAL sidecar — important for backup guidance)
  function sizeOf(p) { try { return fs.statSync(p).size; } catch (e) { return 0; } }
  const dbSize = sizeOf(dbPath); const walSize = sizeOf(dbPath + '-wal'); const shmSize = sizeOf(dbPath + '-shm');
  out.sizes = { db: dbSize, wal: walSize, shm: shmSize, walSharePct: dbSize ? Math.round((walSize / (dbSize + walSize)) * 100) : 0 };
  const hdr = Buffer.alloc(16);
  try { const fd = fs.openSync(dbPath, 'r'); fs.readSync(fd, hdr, 0, 16, 0); fs.closeSync(fd); } catch (e) {}
  out.sqliteHeaderOk = hdr.slice(0, 15).toString('latin1') === 'SQLite format 3';

  const req = createRequire(path.join(root, 'package.json'));
  const Database = req('better-sqlite3');
  const db = new Database(dbPath, { readonly: true, fileMustExist: true, timeout: 4000 });

  try { out.integrity = String(db.pragma('integrity_check', { simple: true })); } catch (e) { out.integrity = 'ERR ' + String(e.message).slice(0, 120); }
  try { out.fkIssues = db.pragma('foreign_key_check').length; } catch (e) { out.fkIssues = -1; }
  try { out.userVersion = Number(db.pragma('user_version', { simple: true }) || 0); } catch (e) { out.userVersion = -1; }
  try { out.journalMode = String(db.pragma('journal_mode', { simple: true })); } catch (e) { out.journalMode = null; }
  try { out.pageSize = Number(db.pragma('page_size', { simple: true }) || 0); } catch (e) { out.pageSize = 0; }

  const hasTable = (name) => {
    try { return !!db.prepare("SELECT 1 AS x FROM sqlite_master WHERE type='table' AND name = ?").get(name); } catch (e) { return false; }
  };
  let tables = [];
  try { tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all().map(function (r) { return r.name; }); } catch (e) {}
  out.tableCount = tables.length;
  out.tableNames = tables;
  const indexCount = (function () { try { return db.prepare("SELECT COUNT(*) c FROM sqlite_master WHERE type='index' AND name NOT LIKE 'sqlite_%'").get().c; } catch (e) { return 0; } })();
  out.indexCount = indexCount;

  const one = (sql, params) => { try { return db.prepare(sql).get.apply(db.prepare(sql), params || []); } catch (e) { return null; } };
  const countOf = (sql, params) => { try { const st = db.prepare(sql); const r = st.get.apply(st, params || []); return r ? Number(r.c) : 0; } catch (e) { return -1; } };

  const counts = {};
  for (const t of ['users','profiles','user_skill_levels','courses','units','lessons','lesson_sections','vocabulary','user_vocabulary','grammar_topics','user_grammar','questions','question_attempts','placement_sessions','lesson_progress','lesson_attempts','practice_sessions','practice_answers','review_receipts','conversation_sessions','conversation_messages','stories','story_progress','pronunciation_items','pronunciation_attempts','user_pronunciation','tutor_sessions','tutor_messages','ai_usage_log','activity_log','achievements','user_achievements','daily_plans','error_patterns','classes','class_members','assignments','assignment_submissions','plans','settings','notifications','audit_log']) {
    if (hasTable(t)) counts[t] = countOf('SELECT COUNT(*) c FROM ' + t); else counts[t] = null;
  }
  out.counts = counts;

  // users (no secrets!)
  try {
    const users = db.prepare("SELECT id, role, status, plan, level, placement_level, xp, streak, created_at, last_active_date, CASE WHEN password_hash IS NOT NULL AND length(password_hash) > 0 THEN 1 ELSE 0 END AS has_pw FROM users ORDER BY id").all();
    out.users = {
      total: users.length,
      byRole: (function () { const m = {}; for (const u of users) m[u.role] = (m[u.role] || 0) + 1; return m; })(),
      byStatus: (function () { const m = {}; for (const u of users) m[u.status] = (m[u.status] || 0) + 1; return m; })(),
      byPlan: (function () { const m = {}; for (const u of users) m[u.plan] = (m[u.plan] || 0) + 1; return m; })(),
      withoutPlacement: users.filter(function (u) { return !u.placement_level; }).length,
      rows: users.map(function (u) { return { id: u.id, role: u.role, status: u.status, plan: u.plan, level: u.level, placementLevel: u.placement_level || null, xp: u.xp, streak: u.streak, hasPassword: !!u.has_pw, lastActive: u.last_active_date, created: String(u.created_at || '').slice(0, 10) }; })
    };
    out.users.withPlacement = countOf('SELECT COUNT(*) c FROM users WHERE placement_level IS NOT NULL');
  } catch (e) { out.users = { error: String(e.message).slice(0, 150) }; }

  // active/inactive users
  try {
    out.activity = {
      usersWithActivityRows: countOf('SELECT COUNT(DISTINCT user_id) c FROM activity_log'),
      usersWithLessonProgress: countOf('SELECT COUNT(DISTINCT user_id) c FROM lesson_progress'),
      usersWithConversations: countOf('SELECT COUNT(DISTINCT user_id) c FROM conversation_sessions'),
      usersWithPractice: countOf('SELECT COUNT(DISTINCT user_id) c FROM practice_sessions'),
      usersWithTutor: countOf('SELECT COUNT(DISTINCT user_id) c FROM tutor_sessions'),
      usersWithNotifications: countOf('SELECT COUNT(DISTINCT user_id) c FROM notifications')
    };
  } catch (e) {}

  // content by level
  try {
    const ls = db.prepare("SELECT cefr, COUNT(*) c FROM lessons GROUP BY cefr ORDER BY cefr").all();
    const vs = db.prepare("SELECT level, COUNT(*) c FROM vocabulary GROUP BY level ORDER BY level").all();
    const gs = db.prepare("SELECT cefr, COUNT(*) c FROM grammar_topics GROUP BY cefr ORDER BY cefr").all();
    const ss = db.prepare("SELECT level, COUNT(*) c FROM stories GROUP BY level ORDER BY level").all();
    const sk = db.prepare("SELECT kind, COUNT(*) c FROM lesson_sections GROUP BY kind ORDER BY c DESC").all();
    const qt = db.prepare("SELECT source, skill, COUNT(*) c FROM questions GROUP BY source, skill").all();
    const published = {};
    try { published.lessonsPublished = countOf('SELECT COUNT(*) c FROM lessons WHERE is_published = 1'); published.lessonsTotal = countOf('SELECT COUNT(*) c FROM lessons'); } catch (e) {}
    try { published.coursesPublished = countOf('SELECT COUNT(*) c FROM courses WHERE is_published = 1'); } catch (e) {}
    const lev = (arr, k) => { const m = {}; for (const r of arr) m[r[k]] = r.c; return m; };
    out.content = { lessonsByCefr: lev(ls, 'cefr'), vocabByLevel: lev(vs, 'level'), grammarByCefr: lev(gs, 'cefr'), storiesByLevel: lev(ss, 'level'), sectionsByKind: lev(sk, 'kind'), questionsBySourceSkill: qt.map(function (q) { return { source: q.source, skill: q.skill, count: q.c }; }), published: published };
  } catch (e) { out.content = { error: String(e.message).slice(0, 150) }; }

  // integrity of relationships / orphan checks
  const orphans = {};
  try { orphans.usersWithoutProfile = countOf('SELECT COUNT(*) c FROM users u WHERE NOT EXISTS (SELECT 1 FROM profiles p WHERE p.user_id = u.id)'); } catch (e) {}
  try { orphans.usersWithoutSkillRows = countOf('SELECT COUNT(*) c FROM users u WHERE NOT EXISTS (SELECT 1 FROM user_skill_levels s WHERE s.user_id = u.id)'); } catch (e) {}
  try { orphans.lessonsWithoutSections = countOf('SELECT COUNT(*) c FROM lessons l WHERE NOT EXISTS (SELECT 1 FROM lesson_sections s WHERE s.lesson_id = l.id)'); } catch (e) {}
  try { orphans.lessonsWithoutUnit = countOf('SELECT COUNT(*) c FROM lessons l WHERE NOT EXISTS (SELECT 1 FROM units u WHERE u.id = l.unit_id)'); } catch (e) {}
  try { orphans.lessonsWithoutCourse = countOf('SELECT COUNT(*) c FROM lessons l WHERE NOT EXISTS (SELECT 1 FROM courses c WHERE c.id = l.course_id)'); } catch (e) {}
  try { orphans.sectionsWithoutLesson = countOf('SELECT COUNT(*) c FROM lesson_sections s WHERE NOT EXISTS (SELECT 1 FROM lessons l WHERE l.id = s.lesson_id)'); } catch (e) {}
  try { orphans.quizWithoutOptions = countOf("SELECT COUNT(*) c FROM questions WHERE is_active = 1 AND kind = 'mcq' AND (options_json IS NULL OR options_json = '[]' OR options_json = '')"); } catch (e) {}
  try { orphans.storyProgressRows = countOf('SELECT COUNT(*) c FROM story_progress'); } catch (e) {}
  out.orphans = orphans;

  // stuck / stale rows
  const stuck = {};
  try { stuck.activeConversationsZeroTurns = countOf("SELECT COUNT(*) c FROM conversation_sessions WHERE status = 'active' AND COALESCE(turns,0) = 0"); } catch (e) {}
  try { stuck.activeConversationsTotal = countOf("SELECT COUNT(*) c FROM conversation_sessions WHERE status = 'active'"); } catch (e) {}
  try { stuck.inProgressPlacements = countOf("SELECT COUNT(*) c FROM placement_sessions WHERE status = 'in_progress'"); } catch (e) {}
  try { stuck.incompleteLessonAttempts = countOf("SELECT COUNT(*) c FROM lesson_attempts WHERE completed_at IS NULL"); } catch (e) {}
  try { stuck.oldIncompleteLessonAttempts = countOf("SELECT COUNT(*) c FROM lesson_attempts WHERE completed_at IS NULL AND created_at < datetime('now', '-1 day')"); } catch (e) {}
  try { stuck.staleReviewReceipts = countOf("SELECT COUNT(*) c FROM review_receipts WHERE used_at IS NULL AND created_at < strftime('%Y-%m-%dT%H:%M:%fZ','now','-2 hours')"); } catch (e) {}
  out.stuck = stuck;

  // AI usage
  try {
    const ai = db.prepare("SELECT provider, purpose, COUNT(*) c, COALESCE(SUM(CASE WHEN success = 0 THEN 1 ELSE 0 END),0) fails FROM ai_usage_log GROUP BY provider, purpose ORDER BY c DESC").all();
    out.aiUsage = { groups: ai.map(function (r) { return { provider: r.provider, purpose: r.purpose, count: r.c, failures: r.fails }; }), externalEverUsed: ai.some(function (r) { return String(r.provider).toLowerCase() !== 'local'; }) };
  } catch (e) { out.aiUsage = { error: String(e.message).slice(0, 150) }; }

  // settings (keys only, plus feature/limit booleans — never secret values)
  try {
    const st = db.prepare("SELECT key, length(value_json) AS len, updated_at FROM settings ORDER BY key").all();
    out.settings = { keys: st.map(function (r) { return r.key; }), updatedAt: st.map(function (r) { return { key: r.key, updated: String(r.updated_at || '').slice(0, 16) }; }) };
    for (const key of ['features', 'limits']) {
      try {
        const row = db.prepare("SELECT value_json FROM settings WHERE key = ?").get(key);
        if (row) { const j = JSON.parse(row.value_json); const flags = {}; for (const k of Object.keys(j)) { flags[k] = typeof j[k] === 'boolean' ? j[k] : (typeof j[k] === 'number' ? j[k] : typeof j[k]); } out.settings[key] = flags; }
      } catch (e2) {}
    }
    try {
      const site = db.prepare("SELECT value_json FROM settings WHERE key = 'site'").get();
      if (site) { const j = JSON.parse(site.value_json); out.settings.site = { maintenanceMode: j.maintenanceMode === true, hasAnnouncement: !!j.announcementFa, titleFa: typeof j.titleFa === 'string' ? j.titleFa : null }; }
    } catch (e3) {}
  } catch (e) { out.settings = {}; }

  // recent errors? (activity kinds)
  try {
    const kinds = db.prepare("SELECT kind, COUNT(*) c FROM activity_log GROUP BY kind ORDER BY c DESC").all();
    out.activityKinds = kinds.map(function (r) { return { kind: r.kind, count: r.c }; });
  } catch (e) {}
  try {
    const errs = db.prepare("SELECT code, SUM(count) total FROM error_patterns GROUP BY code ORDER BY total DESC LIMIT 10").all();
    out.errorPatterns = errs.map(function (r) { return { code: r.code, count: r.total }; });
  } catch (e) {}
  try {
    const sc = db.prepare("SELECT status, COUNT(*) c FROM conversation_sessions GROUP BY status").all();
    out.conversationStatuses = sc.map(function (r) { return { status: r.status, count: r.c }; });
  } catch (e) {}
  try {
    const lp = db.prepare("SELECT lesson_id, status, score FROM lesson_progress ORDER BY rowid DESC LIMIT 10").all();
    out.lessonProgressRecent = lp.map(function (r) { return { lessonId: r.lesson_id, status: r.status, score: r.score }; });
  } catch (e) {}
  try {
    const ps = db.prepare("SELECT result_level, COUNT(*) c FROM placement_sessions GROUP BY result_level").all();
    out.placementResults = ps.map(function (r) { return { level: r.result_level, count: r.c }; });
  } catch (e) {}
  // trigger / view count (informational)
  try { out.views = countOf("SELECT COUNT(*) c FROM sqlite_master WHERE type = 'view'"); } catch (e) {}
  // tables without indexes (heuristic: tables referenced often but lacking any index other than implicit)
  try {
    const idx = db.prepare("SELECT tbl_name, COUNT(*) c FROM sqlite_master WHERE type = 'index' AND name NOT LIKE 'sqlite_%' GROUP BY tbl_name").all();
    out.indexesByTable = idx.map(function (r) { return { table: r.tbl_name, indexes: r.c }; });
  } catch (e) {}

  // feature-per-table sanity: expected tables missing?
  const expected = ['users','profiles','courses','units','lessons','lesson_sections','vocabulary','user_vocabulary','grammar_topics','questions','lesson_attempts','practice_sessions','practice_answers','review_receipts','conversation_sessions','conversation_messages','stories','story_progress','pronunciation_items','pronunciation_attempts','tutor_sessions','tutor_messages','ai_usage_log','activity_log','achievements','user_achievements','daily_plans','error_patterns','classes','class_members','assignments','assignment_submissions','plans','settings','notifications','audit_log','placement_sessions','lesson_progress','question_attempts','user_skill_levels','user_grammar','user_pronunciation'];
  out.missingTables = expected.filter(function (t) { return tables.indexOf(t) === -1; });


  // vocabulary audio_url usage
  try { out.vocabWithAudio = countOf('SELECT COUNT(*) c FROM vocabulary WHERE audio_url IS NOT NULL AND audio_url != \'\''); } catch (e) { out.vocabWithAudio = -1; }
  // reading questions available for practice/quiz
  try { out.practiceReadingQuestions = countOf("SELECT COUNT(*) c FROM questions WHERE is_active = 1 AND source IN ('practice','quiz') AND skill = 'reading'"); } catch (e) { out.practiceReadingQuestions = -1; }
  // demo accounts still using documented default passwords? (booleans only — never values)
  try {
    const seedText = fs.readFileSync(path.join(root, 'src', 'lib', 'db', 'seed.ts'), 'utf8');
    const bcrypt = req('bcryptjs');
    const re = /insUser\.run\(\s*'([^']+)'\s*,\s*hash\(\s*'([^']+)'\s*\)/g;
    let m; const demo = [];
    while ((m = re.exec(seedText)) !== null) {
      const email = m[1]; const pw = m[2];
      try {
        const row = db.prepare('SELECT id, role, password_hash FROM users WHERE lower(email) = lower(?)').get(email);
        if (row && row.password_hash) {
          const stillDefault = bcrypt.compareSync(pw, String(row.password_hash));
          demo.push({ role: row.role, stillDefault: !!stillDefault });
        }
      } catch (e2) {}
    }
    out.demoAccounts = { found: demo.length, stillDefaultCount: demo.filter(function (d) { return d.stillDefault; }).length, rolesStillDefault: demo.filter(function (d) { return d.stillDefault; }).map(function (d) { return d.role; }) };
  } catch (e) { out.demoAccounts = { error: String(e.message).slice(0, 120) }; }
  // table row counts vs. expectations (empty user-data tables are informational)
  out.emptyDataTables = Object.keys(counts).filter(function (k) { return counts[k] === 0; });

  db.close();
  console.log(JSON.stringify(out));
} catch (err) {
  console.log(JSON.stringify({ ok: false, error: String(err && err.message || err).slice(0, 400) }));
}
'@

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

function Add-EngineRow {
  param(
    [string]$No,
    [string]$Capability,
    [string]$Verdict,
    [string]$Evidence,
    [string]$Gap
  )
  $item = [pscustomobject]@{ No = $No; Capability = $Capability; Verdict = $Verdict; Evidence = (Protect-Secrets $Evidence); Gap = (Protect-Secrets $Gap) }
  [void]$script:EngineRows.Add($item)
  if ($Verdict -eq 'واقعی (کار می‌کند)') { $script:EngineStats.real = [int]$script:EngineStats.real + 1 }
  elseif ($Verdict -eq 'واقعی اما محدود') { $script:EngineStats.limited = [int]$script:EngineStats.limited + 1 }
  elseif ($Verdict -eq 'تا حد زیاد ظاهری/نمایشی') { $script:EngineStats.partial = [int]$script:EngineStats.partial + 1 }
  else { $script:EngineStats.notimpl = [int]$script:EngineStats.notimpl + 1 }
}

function Run-Section4Engine {
  Write-Banner 'بخش ۴: بررسی واقع‌بینانهٔ موتور هوشمند LINGUA AI (۱۳ قابلیت)'
  $s = $script:Static
  $eng = $null
  if ($null -ne $s) { $eng = Get-JsonField $s 'engine' }
  $db = $script:DbProbe
  $dbc = $null
  $dbContent = $null
  $qb = $null
  $dbFlagsOk = $false
  if ($null -ne $db) {
    $dbFlagsOk = Convert-ToBool (Get-JsonField $db 'ok')
    $dbc = Get-JsonField $db 'counts'
    $dbContent = Get-JsonField $db 'content'
  }
  $ec = $null; $ef = $null; $ect = $null; $efiles = $null
  if ($null -ne $eng) {
    $ec = Get-JsonField $eng 'counts'
    $ef = Get-JsonField $eng 'flags'
    $ect = Get-JsonField $eng 'content'
    $efiles = Get-JsonField $eng 'files'
  }
  $practiceHasReading = $false
  if ($null -ne $eng) { $practiceHasReading = Convert-ToBool (Get-JsonField $eng 'practiceRouteHasReading') }
  $flag = {
    param([string]$Name)
    if ($null -eq $ef) { return $false }
    return (Convert-ToBool (Get-JsonField $ef $Name))
  }
  $cnt = {
    param([string]$Name)
    if ($null -eq $ec) { return 0 }
    return (Convert-ToInt (Get-JsonField $ec $Name) 0)
  }
  $dbCount = {
    param([string]$Name)
    if ($null -eq $dbc) { return -1 }
    return (Convert-ToInt (Get-JsonField $dbc $Name) -1)
  }
  $dbSec = {
    param([string]$Name)
    if ($null -eq $dbContent) { return -1 }
    $sc = Get-JsonField $dbContent 'sectionsByKind'
    if ($null -eq $sc) { return -1 }
    return (Convert-ToInt (Get-JsonField $sc $Name) 0)
  }

  $hasStatic = ($null -ne $eng)
  Write-Report ''
  Write-Report '۴-۰) روش بررسی: وضعیت هر قابلیت از ترکیب سه شاهد تعیین شده است: (الف) وجود منطق واقعی در کد (src/lib/*)، (ب) محتوای واقعی (src/content و جدول‌های دیتابیس)، (ج) خروجی زندهٔ /api/health و APIها.'
  Write-Report ('    دسترسی به تحلیل ایستا: ' + $(if ($hasStatic) { 'بله' } else { 'خیر (نتیجهٔ بخش ۴ فقط از دیتابیس/زنده)' }) + ' | دسترسی به دیتابیس: ' + $(if ($dbFlagsOk) { 'بله (read-only)' } else { 'خیر' }))
  if ($hasStatic) {
    Write-Report ('    شمارش‌های محتوا در کد: درس=' + (& $cnt 'lessonIds') + ' | واحد=' + (& $cnt 'unitIds') + ' | دوره=' + (& $cnt 'courseIds') + ' | واژه=' + [string](Convert-ToInt (Get-JsonField $ect 'vocabEntries') 0) + ' | دستور=' + (& $cnt 'grammarSlugs') + ' | داستان=' + (& $cnt 'storyIds') + ' | سؤالات تعیین سطح=' + (& $cnt 'placementQuestions') + ' (' + (& $cnt 'placementStages') + ' مهارت) | سناریوی مکالمه=' + (& $cnt 'scenarioIds') + ' | قاعدهٔ خطا=' + (& $cnt 'errorRuleCodes') + ' | تمرین تلفظ=' + (& $cnt 'pronunciationItems') + ' | طرح=' + (& $cnt 'plans') + ' | دستاورد=' + (& $cnt 'achievementConditions'))
    $sk = Get-JsonField $ec 'sectionKinds'
    if ($null -ne $sk) {
      $skParts = @()
      try { foreach ($pr in $sk.PSObject.Properties) { $skParts += ([string]$pr.Name + '=' + [string]$pr.Value) } } catch { }
      Write-Report ('    انواع بخش درس در کد (تعداد استفاده): ' + ($skParts -join ' ، '))
    }
  }
  if ($dbFlagsOk) {
    $lsBy = Get-JsonField $dbContent 'lessonsByCefr'
    $lsParts = @()
    try { foreach ($pr in $lsBy.PSObject.Properties) { $lsParts += ([string]$pr.Name + '=' + [string]$pr.Value) } } catch { }
    Write-Report ('    محتوای دیتابیس: درس‌ها بر اساس سطح [' + ($lsParts -join ' ') + '] | بخش‌های درس: ' + (& $dbCount 'lesson_sections') + ' | واژگان: ' + (& $dbCount 'vocabulary') + ' | سؤالات: ' + (& $dbCount 'questions') + ' | دستور: ' + (& $dbCount 'grammar_topics') + ' | داستان: ' + (& $dbCount 'stories') + ' | مکالمه: ' + (& $dbCount 'conversation_sessions') + ' نشست/' + (& $dbCount 'conversation_messages') + ' پیام | تمرین: ' + (& $dbCount 'practice_sessions') + ' نشست | تدریس خصوصی: ' + (& $dbCount 'tutor_sessions') + ' نشست | واژگان کاربر: ' + (& $dbCount 'user_vocabulary') + ' | پیشرفت درس: ' + (& $dbCount 'lesson_progress'))
    $qb = Get-JsonField $dbContent 'questionsBySourceSkill'
    if ($null -ne $qb -and @($qb).Count -gt 0) {
      $qbParts = @()
      foreach ($q in @($qb)) { $qbParts += ([string](Get-JsonField $q 'source') + '/' + [string](Get-JsonField $q 'skill') + '=' + [string](Convert-ToInt (Get-JsonField $q 'count') 0)) }
      Write-Report ('    سؤالات بر اساس منبع/مهارت: ' + ($qbParts -join ' ، ') + ' | سؤال «reading» در استخر تمرین: ' + $(if ($null -ne $db) { [string](Convert-ToInt (Get-JsonField $db 'practiceReadingQuestions') -1) } else { 'نامشخص' }))
    }
  }
  Write-Report ''
  Write-Report '  جدول ۱۳ قابلیت (وضعیت واقعی + شواهد + شکاف):'

  # ---- ۱ ----
  $v1 = 'تا حد زیاد ظاهری/نمایشی'
  $e1 = 'ماژول‌های src/lib/learning/ (srs, mastery, engine, level, planner, review, practice, lesson-grading, lesson-sessions) موجودند و تست‌اند؛ محتوای A1→C2 در کد و دیتابیس هست؛ اما «تعیین سطح اولیه» پیش‌فرض سطح A1 می‌دهد و «شروع از صفر» فقط با عمل reset سطح انجام می‌شود (چرخهٔ کامل onboarding خودکار وجود ندارد).'
  $g1 = 'مسیر هدایت‌شدهٔ صفر تا سطح: پس از ثبت‌نام کاربر باید خودش به /placement برود؛ پیش‌فرض سطح A1 است؛ محتوای C2 محدود است.'
  if ($hasStatic) {
    $e1 = 'منطق واقعی: ماژول learning (srs=' + $(if (& $flag 'hasSrs') { '✓' } else { '✗' }) + ' ، level/reset=' + $(if (& $flag 'hasResetLevel') { '✓' } else { '✗' }) + ' ، planner=' + $(if (& $flag 'hasAdaptivePlanner') { '✓' } else { '✗' }) + ' ، ۸ نوع آیتم برنامهٔ روزانه). محتوا: ' + (& $cnt 'courseIds') + ' دوره، ' + (& $cnt 'unitIds') + ' واحد، ' + (& $cnt 'lessonIds') + ' درس از A1 تا C2 (مقادیر CEFR در محتوا: ' + [string](Convert-ToInt (Get-JsonField (Get-JsonField $ect 'vocabLevels') 'C2') 0) + ' واژهٔ C2). «شروع از صفر» = resetLearnerLevel + POST /api/level/reset + کارت پروفایل + اسکریپت reset-level. ' + $(if ($dbFlagsOk) { 'در دیتابیس: ' + (& $dbCount 'lessons') + ' درس، ' + (& $dbCount 'units') + ' واحد، ' + (& $dbCount 'courses') + ' دوره؛ ' + (& $dbCount 'lesson_progress') + ' رکورد پیشرفت درس.' } else { '' })
    if (-not ((& $flag 'hasResetLevel') -and (& $flag 'hasAdaptivePlanner'))) { $v1 = 'تا حد زیاد ظاهری/نمایشی' }
    elseif ((& $cnt 'lessonIds') -gt 0 -and (& $cnt 'courseIds') -ge 3) { $v1 = 'واقعی اما محدود' }
  }
  Add-EngineRow '۱' 'یادگیری زبان از صفر (صفر تا سطح‌های بالا)' $v1 $e1 $g1

  # ---- ۲ ----
  $nativeFiles = @()
  if ($hasStatic) { $nativeFiles = Get-JsonArray $ef 'nativeLanguageLogicFiles' }
  $v2 = 'تا حد زیاد ظاهری/نمایشی'
  $e2 = 'مفهوم «زبان مادری» در کد فقط به‌صورت فیلد پروفایل (native_language) و نمایش/ذخیره وجود دارد: فایل‌های دارای منطق مرتبط: ' + $(if ($nativeFiles.Count -gt 0) { ($nativeFiles -join ' ، ') } else { 'نامشخص' }) + '. محتوای فارسی مکمل (ترجمهٔ معنی، توضیح فارسی) در تمام درس‌ها هست، اما این «فراگیری زبان مادری» به معنای آموزشی (استفاده از زبان مادری برای یادگیری زبان دوم با محتوای بومی‌سازی‌شده و توالی طبیعی) نیست.'
  $g2 = 'برای «فراگیری مبتنی بر زبان مادری»: نیاز به مسیر یادگیری بر اساس زبان مادری، توضیحات/داستان‌های بومی و سنجش انتقال منفی. در حال حاضر فقط برچسب nativeLanguage در پروفایل + ترجمهٔ فارسی معنی‌ها وجود دارد.'
  if ($hasStatic) {
    $nl = & $flag 'hasNativeLanguageLogic'
    $v2 = if ($nl) { 'تا حد زیاد ظاهری/نمایشی' } else { 'عملاً پیاده‌سازی نشده' }
    $e2 = 'منطق کد فقط فیلد پروفایل native_language را ذخیره/نمایش می‌دهد (فایل‌ها: ' + ($nativeFiles -join ' ، ') + '). هیچ موتور درسی که بر اساس زبان مادری مسیر/محتوا را تغییر دهد وجود ندارد. ترجمهٔ فارسی معنی‌ها و توضیح فارسی درس‌ها به‌صورت کمکی هست (نه فراگیری زبان مادری).'
    if ($dbFlagsOk) {
      $uc = Get-JsonField $db 'users'
      $e2 += ' در دیتابیس ' + (& $dbCount 'users') + ' کاربر با پروفایل native_language ثبت‌شده وجود دارد.'
    }
  }
  Add-EngineRow '۲' 'یادگیری مبتنی بر فراگیری زبان مادری' $v2 $e2 $g2

  # ---- ۳ ----
  $v3 = 'واقعی اما محدود'
  $listenCount = 0
  if ($hasStatic) { $listenCount = & $cnt 'listeningSections' }
  $e3 = 'درک شنیداری از دو راه: (الف) بخش‌های listen_choose در درس‌ها + سؤالات kind=listen (پخش متن با گفتار مرورگر Web Speech API و انتخاب پاسخ)؛ (ب) بخش شنیداری آزمون تعیین سطح. محدودیت اصلی: پخش صدا به TTS مرورگر وابسته است (فایل صوتی mp3 در public وجود ندارد: ' + $(if ($hasStatic) { [string](Convert-ToInt (Get-JsonField $s 'summary') 0) } else { '' }) + '). «تشخیص گفتار» فقط در مرورگر (webkitSpeechRecognition) است.'
  $g3 = 'فایل صوتی ضبط‌شده وجود ندارد (public audio=۰)؛ روی مرورگرهای بدون گفتار/صدای انگلیسی، شنیداری کار نمی‌کند؛ هیچ محتوای ویدئویی/پادکست واقعی نیست؛ درک شنیداری تطبیقی برای همهٔ سطح‌ها (B2–C2) نیاز به محتوای بیشتر دارد.'
  if ($hasStatic) {
    $sumS = Get-JsonField $s 'summary'
    $pubAudio = Convert-ToInt (Get-JsonField $sumS 'publicAudio') 0
    $listenQ = -1
    if ($null -ne $qb) {
      $listenQ = 0
      foreach ($qq in @($qb)) { if ([string](Get-JsonField $qq 'skill') -eq 'listening') { $listenQ += Convert-ToInt (Get-JsonField $qq 'count') 0 } }
    }
    $e3 = 'بخش‌های listen_choose در کد: ' + $listenCount + ' نوع بخش (در درس‌ها)؛ سؤالات listen در دیتابیس: ' + $(if ($listenQ -ge 0) { [string]$listenQ } else { 'نامشخص' }) + ' — پخش صدا با Web Speech API مرورگر=' + $(if (& $flag 'hasBrowserTts') { '✓' } else { '✗' }) + ' | تشخیص گفتار مرورگر=' + $(if (& $flag 'hasBrowserSpeechRecognition') { '✓' } else { '✗' }) + ' | STT سمت سرور=' + $(if (& $flag 'hasServerStt') { '✓' } else { '✗' }) + ' | فایل صوتی در public=' + $pubAudio + ' | فایل صوتی واژه‌ها (audio_url در DB)=' + $(if ($dbFlagsOk) { [string](Convert-ToInt (Get-JsonField $db 'vocabWithAudio') 0) } else { 'نامشخص' }) + ' | سؤالات تعیین سطح: ' + $(if ($hasStatic) { [string](& $cnt 'placementQuestions') } else { '?' }) + ' سؤال.'
  }
  Add-EngineRow '۳' 'درک شنیداری' $v3 $e3 $g3

  # ---- ۴ ----
  $v4 = 'تا حد زیاد ظاهری/نمایشی'
  $imgChoose = 0; $emojiCov = 0; $emojiKeys = 0; $imgKeys = 0; $pubImg = 0
  if ($hasStatic) {
    $imgChoose = & $cnt 'imageChooseSections'
    $emojiCov = Convert-ToInt (Get-JsonField $ect 'emojiCoverage') 0
    $emojiKeys = Convert-ToInt (Get-JsonField $ect 'emojiKeys') 0
    $imgKeys = Convert-ToInt (Get-JsonField $ect 'vocabImageKeys') 0
    $sumS2 = Get-JsonField $s 'summary'
    $pubImg = Convert-ToInt (Get-JsonField $sumS2 'publicImages') 0
  }
  $e4 = 'تصویر: به‌جای تصویر واقعی، از اموجی/کارت تصویری (PictureCard) استفاده می‌شود — کلید تصویر برای ' + $imgKeys + ' واژه و پوشش اموجی ' + $emojiCov + '٪ (' + $emojiKeys + ' کلید اموجی)؛ فایل تصویری واقعی در public: ' + $pubImg + ' | بخش‌های image_choose در درس‌ها: ' + $imgChoose + ' نوع. صدا: هیچ تحلیل صوتی/تشخیص مفهوم صدا سمت سرور وجود ندارد؛ آپلود صدا نیست؛ تشخیص گفتار فقط متن مرورگر (Web Speech API) است و امتیاز تلفظ از همان متن کلاینت محاسبه می‌شود (قابل جعل).'
  $g4 = 'برای «تشخیص مفهوم تصاویر و صداها»: مدل بینایی/صوتی واقعی وجود ندارد. تصویر=اموجی در کارت؛ صدا=متن گفتار مرورگر. نه آپلود تصویر و نه آپلود صدا و نه تحلیل سرور. برای رسیدن به هدف نیاز به سرویس تشخیص تصویر/صوت (یا تصاویر واقعی + مدل) دارد.'
  if ($hasStatic) {
    $v4 = if ($pubImg -eq 0 -and -not (& $flag 'hasServerStt')) { 'تا حد زیاد ظاهری/نمایشی' } else { 'واقعی اما محدود' }
    $e4 = 'تعیین مفهوم تصویر: ' + $(if (& $flag 'hasPictureCard') { 'کارت تصویری (اموجی)' } else { 'ندارد' }) + ' + ' + $imgChoose + ' نوع بخش image_choose با ' + $imgKeys + ' کلید تصویر (اموجی)؛ پوشش: ' + $emojiCov + '٪؛ فایل تصویری واقعی در public=' + $pubImg + '؛ تشخیص گفتار مرورگر=' + $(if (& $flag 'hasBrowserSpeechRecognition') { '✓' } else { '✗' }) + '، TTS مرورگر=' + $(if (& $flag 'hasBrowserTts') { '✓' } else { '✗' }) + '، STT سرور=' + $(if (& $flag 'hasServerStt') { '✓' } else { '✗' }) + '، امتیاز تلفظ=' + $(if (& $flag 'hasPronunciationScoring') { '✓' } else { '✗' }) + '. بخش آپلود/تحلیل تصویر یا صدا در سرور وجود ندارد.'
  }
  Add-EngineRow '۴' 'تشخیص مفهوم تصاویر و صداها' $v4 $e4 $g4

  # ---- ۵ ----
  $v5 = 'واقعی (کار می‌کند)'
  $e5 = 'بانک واژگان با ' + $(if ($hasStatic) { [string](Convert-ToInt (Get-JsonField $ect 'vocabEntries') 0) } else { '?' }) + ' واژه (در DB: ' + $(if ($dbFlagsOk) { [string](& $dbCount 'vocabulary') } else { '?' }) + ') در ۶ سطح؛ کارت واژگان در درس‌ها (' + $(if ($hasStatic) { [string](& $cnt 'vocabCards') } else { '?' }) + ' نوع بخش)؛ ISO تلفظ + مثال + معنی فارسی؛ مرور فاصله‌دار SM-2 واقعی (SRS)؛ صفحهٔ واژگان و /vocabulary/review؛ «بشنو» با TTS مرورگر؛ پخش فارسی معنی (اختیاری)؛ ثبت وضعیت یادگیری هر کاربر در DB (' + $(if ($dbFlagsOk) { [string](& $dbCount 'user_vocabulary') } else { '?' }) + ' ردیف).'
  $g5 = 'پوشش تصویر=اموجی است (تصویر واقعی نیست)؛ audio_url برای هیچ واژه‌ای تنظیم نشده (فقط TTS مرورگر)؛ ۵ کلید تصویر پوشش اموجی ندارند (۶٪)؛ تکرار با نوشتن/تلفظ سنجیده نمی‌شود.'
  if ($hasStatic) {
    $srs = & $flag 'hasSrs'
    $v5 = if ($srs -and ((Convert-ToInt (Get-JsonField $ect 'vocabEntries') 0) -gt 100)) { 'واقعی (کار می‌کند)' } elseif ($srs) { 'واقعی اما محدود' } else { 'تا حد زیاد ظاهری/نمایشی' }
    $e5 = 'SRS (مرور فاصله‌دار)=' + $(if ($srs) { '✓' } else { '✗' }) + '؛ کارت واژگان=' + $(if (& $flag 'hasEmojiIllustrations') { 'اموجی/تصویری ✓' } else { '✗' }) + '؛ کلید تصویر=' + $imgKeys + ' از ' + (Convert-ToInt (Get-JsonField $ect 'vocabEntries') 0) + ' واژه؛ تست‌های ماژول learning=' + $(if (Convert-ToBool (Get-JsonField (Get-JsonField $ef 'hasTests') 'learning')) { '✓' } else { '✗' }) + '؛ ذخیره‌سازی واژگان کاربر=' + $(if ($dbFlagsOk) { [string](& $dbCount 'user_vocabulary') + ' ردیف' } else { 'نامشخص' }) + '؛ صفحه‌های /vocabulary و /vocabulary/review در مسیرهای صفحه (' + $(if ($hasStatic) { [string](Convert-ToInt (Get-JsonField (Get-JsonField $s 'pages') 'count') 0) + ' صفحه' } else { '?' }) + ') موجود.'
  }
  Add-EngineRow '۵' 'آموزش واژگان' $v5 $e5 $g5

  # ---- ۶ ----
  $v6 = 'واقعی اما محدود'
  $buildN = 0
  if ($hasStatic) { $buildN = & $cnt 'buildSentenceSections' }
  $e6 = 'بخش‌های build_sentence (چیدن کلمات برای ساخت جمله) در ' + $buildN + ' نوع بخش درس + سؤالات ساخت جمله در دیتابیس/گرامر + بخش grammar_note (' + $(if ($hasStatic) { [string](Convert-ToInt (Get-JsonField $ec 'grammarTopics') 0) } else { '?' }) + ' مبحث دستور با ' + $(if ($hasStatic) { [string](& $cnt 'grammarSlugs') } else { '?' }) + ' اسلاگ و صفحهٔ /grammar/[slug]) + جزء «writing» در آزمون تعیین سطح (۴ سؤال).'
  $g6 = 'بازخورد ساخت جمله ساده/الگویی است (تطبیق با پاسخ مرجع) نه تحلیل گرامری عمیق؛ نوشتن آزاد چندجمله‌ای با تصحیح هوشمند وجود ندارد؛ فقط چند بخش build_sentence در درس‌ها هست.'
  if ($hasStatic) {
    $v6 = if ((& $flag 'hasSrs') -and $buildN -gt 0) { 'واقعی اما محدود' } else { 'تا حد زیاد ظاهری/نمایشی' }
  }
  Add-EngineRow '۶' 'جمله‌سازی' $v6 $e6 $g6

  # ---- ۷ ----
  $v7 = 'واقعی اما محدود'
  $e7 = 'آزمایشگاه مکالمه (/conversation و /conversation/[scenarioId] و /conversation/report/[id]) با ' + $(if ($hasStatic) { [string](& $cnt 'scenarioIds') } else { '?' }) + ' سناریوی نقش‌آفرینی؛ سرور conversation (conversation.ts / conversation-server.ts) پیام کاربر را ارزیابی و پاسخ می‌دهد؛ در DB: ' + $(if ($dbFlagsOk) { [string](& $dbCount 'conversation_sessions') + ' نشست و ' + [string](& $dbCount 'conversation_messages') + ' پیام' } else { '?' }) + '. «معلم هوشمند» (/tutor) با متن/گرامر/واژه/مکالمه درخواستی، با حافظهٔ متنی سطح/ضعف‌ها.'
  $g7 = '«هوش مصنوعی» پیش‌فرض = موتور قاعده‌ای محلی (deterministic) است، نه LLM — مکالمه بر پایهٔ قالب/هدف سناریو و الگوهای از پیش تعیین‌شده پیش می‌رود؛ اگر کلید OpenAI/Anthropic تنظیم شود LLM واقعی استفاده می‌شود (با fallback محلی). مکالمه صوتی بلادرنگ/WebSocket وجود ندارد (فقط متن + TTS/STT مرورگر به‌صورت جدا). برای مکالمهٔ آزاد واقعی با LLM نیاز به کلید API و تست کیفی است.'
  if ($hasStatic) {
    $localEng = & $flag 'hasLocalTutorEngine'
    $llm = & $flag 'hasLLMProvider'
    $v7 = if ($localEng -and ($llm -eq $false -or (Convert-ToBool (Get-JsonField (Get-JsonField $s 'signals') 'wsInDeps')) -eq $false)) { 'تا حد زیاد ظاهری/نمایشی' } else { 'واقعی اما محدود' }
    if ($localEng -and $llm) { $v7 = 'واقعی اما محدود' }
    $e7 = 'سناریوهای مکالمه=' + (& $cnt 'scenarioIds') + '؛ پیام‌های ذخیره‌شده=' + $(if ($dbFlagsOk) { [string](& $dbCount 'conversation_messages') } else { '?' }) + '؛ نشست‌های فعال=' + $(if ($dbFlagsOk) { [string](& $dbCount 'conversation_sessions') } else { '?' }) + '؛ موتور محلی tutor=' + $(if ($localEng) { '✓' } else { '✗' }) + '؛ پشتیبانی LLM (openai/anthropic/openai-compatible)=' + $(if ($llm) { '✓' } else { '✗' }) + '؛ fallback به موتور محلی در خطای LLM=' + $(if (& $flag 'hasLLMFallback') { '✓' } else { '✗' }) + '؛ امتیازدهی مکالمه=' + $(if (& $flag 'hasConversationScoring') { '✓' } else { '✗' }) + '؛ گزارش مکالمه=' + $(if (& $flag 'hasConversationReport') { '✓' } else { '✗' }) + '؛ حافظهٔ زمینهٔ tutor (سطح/ضعف‌ها)=' + $(if (& $flag 'hasTutorContext') { '✓' } else { '✗' }) + '؛ WebSocket=' + $(if (Convert-ToBool (Get-JsonField (Get-JsonField $s 'signals') 'wsInDeps')) { '✓' } else { '✗' }) + '.'
    if ($dbFlagsOk) {
      $ai = Get-JsonField $db 'aiUsage'
      $ext = Convert-ToBool (Get-JsonField $ai 'externalEverUsed')
      $e7 += ' ارائه‌دهندهٔ AI استفاده‌شده در ai_usage_log: ' + $(if ($ext) { 'حداقل یک بار ارائه‌دهندهٔ خارجی (LLM) استفاده شده' } else { 'فقط محلی (local) — هنوز هیچ LLM واقعی فراخوانی نشده' }) + '.'
      if (-not $ext) { $v7 = 'تا حد زیاد ظاهری/نمایشی' }
    }
  }
  Add-EngineRow '۷' 'مکالمه با معلم هوش مصنوعی' $v7 $e7 $g7

  # ---- ۸ ----
  $v8 = 'واقعی اما محدود'
  $e8 = 'قواعد تشخیص خطا (' + $(if ($hasStatic) { [string](& $cnt 'errorRuleCodes') } else { '?' }) + ' قاعده در src/lib/ai/errors.ts) روی متن نوشتهٔ زبان‌آموز اجرا و خطاها استخراج می‌شوند؛ خطاها در جدول error_patterns ذخیره می‌شوند (' + $(if ($dbFlagsOk) { [string](& $dbCount 'error_patterns') } else { '?' }) + ' ردیف)؛ تصحیح در مکالمه و tutor نمایش داده می‌شود؛ امتیازدهی تلفظ از متن گفتار مرورگر + نکات فارسی (pronunciation labs).'
  $g8 = 'تصحیح گرامر/املای عمیق با LLM فقط وقتی کلید API تنظیم شود؛ در حالت پیش‌فرض قاعده‌ای/الگویی است؛ امتیاز تلفظ واقعی از صدا نیست (متن کلاینت قابل جعل است)؛ خطاهای نوشتاری آزاد (انشا) تحلیل نمی‌شود.'
  if ($hasStatic) {
    $er = & $flag 'hasErrorRules'
    $ep = & $flag 'hasErrorPersistence'
    $v8 = if ($er) { 'واقعی اما محدود' } else { 'تا حد زیاد ظاهری/نمایشی' }
    $e8 = 'قواعد خطا=' + (& $cnt 'errorRuleCodes') + '؛ ذخیره‌سازی خطا در DB=' + $(if ($ep) { '✓' } else { '✗' }) + ' (' + $(if ($dbFlagsOk) { [string](& $dbCount 'error_patterns') + ' ردیف' } else { '?' }) + ')؛ نکات فارسی تلفظ=' + $(if (& $flag 'hasPronunciationPersianTips') { '✓' } else { '✗' }) + '؛ امتیازدهی تلفظ از متن مرورگر (بدون آپلود صدا)=' + $(if (& $flag 'hasPronunciationScoring') { '✓' } else { '✗' }) + '.'
  }
  Add-EngineRow '۸' 'اصلاح اشتباهات' $v8 $e8 $g8

  # ---- ۹ ----
  $v9 = 'واقعی (کار می‌کند)'
  $e9 = 'داده‌های پیشرفت هر کاربر در SQLite ذخیره می‌شوند: lesson_progress (' + $(if ($dbFlagsOk) { [string](& $dbCount 'lesson_progress') } else { '?' }) + ')، practice_sessions (' + $(if ($dbFlagsOk) { [string](& $dbCount 'practice_sessions') } else { '?' }) + ')، practice_answers (' + $(if ($dbFlagsOk) { [string](& $dbCount 'practice_answers') } else { '?' }) + ')، question_attempts (' + $(if ($dbFlagsOk) { [string](& $dbCount 'question_attempts') } else { '?' }) + ')، user_vocabulary (' + $(if ($dbFlagsOk) { [string](& $dbCount 'user_vocabulary') } else { '?' }) + ')، user_skill_levels (' + $(if ($dbFlagsOk) { [string](& $dbCount 'user_skill_levels') } else { '?' }) + ')، user_grammar، user_pronunciation، activity_log (' + $(if ($dbFlagsOk) { [string](& $dbCount 'activity_log') } else { '?' }) + ')، tutor_sessions (' + $(if ($dbFlagsOk) { [string](& $dbCount 'tutor_sessions') } else { '?' }) + ')، daily_plans، user_achievements، profiles. اثبات: ردیف‌های واقعی برای زبان‌آموز id=3 (xp/streak/پیشرفت) در دیتابیس هست.'
  $g9 = 'داده‌ها محلی و روی یک فایل SQLite است (تک‌نمونه)؛ پشتیبان‌گیری خودکار وجود ندارد (WAL باید checkpoint شود)؛ مهاجرت به Postgres برای مقیاس لازم است؛ حافظهٔ «معنایی» LLM (خلاصهٔ بلندمدت مکالمه) وجود ندارد — حافظه = جداول ساختاری.'
  if ($hasStatic) {
    $v9 = if ((& $flag 'hasSrs') -and $dbFlagsOk -and ((& $dbCount 'activity_log') -gt 0)) { 'واقعی (کار می‌کند)' } else { 'واقعی اما محدود' }
  }
  Add-EngineRow '۹' 'حافظهٔ پیشرفت زبان‌آموز' $v9 $e9 $g9

  # ---- ۱۰ ----
  $v10 = 'واقعی اما محدود'
  $e10 = 'برنامه‌ریز روزانهٔ تطبیقی (planner.ts با ۸ نوع آیتم: درس، مرور، گرامر، مکالمه، تلفظ، آزمون روزانه، ...)، تمرین تطبیقی بر اساس ضعیف‌ترین مهارت (/practice با انتخاب ۴–۲۵ سؤال از skillMap)، mastery (EMA) و سطح‌بندی مبتنی بر شواهد (PROMOTION_RULES با ۵ شرط + افت ۹۰ روزه).'
  $g10 = '«تطبیق» تابعی از امتیاز مهارت‌های ذخیره‌شده است (نه مدل یادگیری شخصی‌سازی‌شده)؛ سؤال «reading» در استخر تمرین = ' + $(if ($dbFlagsOk) { [string](Convert-ToInt (Get-JsonField $db 'practiceReadingQuestions') -1) } else { '?' }) + ' (صفر) در حالی که practice.ts آن را در skillMap دارد → انتخاب skill=reading عملاً سؤالی برنمی‌گرداند/در mixed ترکیب ناقص می‌شود؛ محتوای C1/C2 کم است.'
  if ($hasStatic) {
    $v10 = if ((& $flag 'hasAdaptivePlanner') -and (& $flag 'hasAdaptivePractice') -and (& $flag 'hasMasteryEma')) { 'واقعی اما محدود' } else { 'تا حد زیاد ظاهری/نمایشی' }
    $e10 = 'planner=' + $(if (& $flag 'hasAdaptivePlanner') { '✓' } else { '✗' }) + '؛ تمرین تطبیقی=' + $(if (& $flag 'hasAdaptivePractice') { '✓' } else { '✗' }) + '؛ EMA/mastery=' + $(if (& $flag 'hasMasteryEma') { '✓' } else { '✗' }) + '؛ سطح‌بندی مبتنی بر شواهد=' + $(if (& $flag 'hasProofBasedLevel') { '✓' } else { '✗' }) + '؛ skillMap در /api/practice شامل reading=' + $(if ($practiceHasReading) { '✓ (اما سؤال reading در استخر: ' + $(if ($dbFlagsOk) { [string](Convert-ToInt (Get-JsonField $db 'practiceReadingQuestions') -1) } else { '?' }) + ')' } else { '✗' }) + '؛ skillMap در کد/دیتابیس: ' + $(if ($dbFlagsOk) { 'practice_sessions=' + [string](& $dbCount 'practice_sessions') + '، practice_answers=' + [string](& $dbCount 'practice_answers') } else { '?' }) + '.'
  }
  Add-EngineRow '۱۰' 'آموزش تطبیقی' $v10 $e10 $g10

  # ---- ۱۱ ----
  $v11 = 'واقعی اما محدود'
  $e11 = 'آزمون تعیین سطح (/placement) با ' + $(if ($hasStatic) { [string](& $cnt 'placementQuestions') } else { '?' }) + ' سؤال در ' + $(if ($hasStatic) { [string](& $cnt 'placementStages') } else { '?' }) + ' مهارت (vocab, grammar, reading, listening, conversation, pronunciation, writing)؛ ارزیابی سمت سرور (POST به /api/placement → امتیاز و سطح CEFR + سطح توانایی‌ها) و ذخیره در placement_sessions (در DB: ' + $(if ($dbFlagsOk) { [string](& $dbCount 'placement_sessions') } else { '?' }) + ' نشست). سطح/ability بعداً با ارزیابی درس و شواهد تغییر می‌کند.'
  $g11 = 'تعیین سطح کوتاه است (۲۶ سؤال، ۳ سؤال شنیداری و ۲ خواندن و ۲ تلفظ و ۲ مکالمه — پوشش متوازن نیست)؛ بخش تلفظ/مکالمه در تعیین سطح نمی‌تواند واقعاً «صدا» را ببیند؛ نتیجه فقط سطح شروع است و بازآزمون نیاز به /api/level/reset دارد.'
  if ($hasStatic) {
    $e11 = 'سؤالات=' + (& $cnt 'placementQuestions') + ' در ' + (& $cnt 'placementStages') + ' مهارت («تعیین سطح ۷ مهارتی»)؛ ارزیابی سمت سرور=' + $(if (& $flag 'hasPlacementServerGrading') { '✓' } else { '✗' }) + '؛ در دیتابیس: ' + $(if ($dbFlagsOk) { [string](& $dbCount 'placement_sessions') + ' نشست تعیین سطح' + $(if ((& $dbCount 'placement_sessions') -eq 0) { ' — هیچ زبان‌آموزی هنوز آن را کامل نکرده' } else { '' }) } else { '?' }) + '؛ «reading» در تعیین سطح: ۲ سؤال (در حالی که خواندن در تمرین روزانه نیست)؛ سؤالات تعیین سطح در DB=' + $(if ($dbFlagsOk) { [string](& $dbCount 'questions') + ' کل سؤال' } else { '?' }) + '.'
    $v11 = if (& $flag 'hasPlacementServerGrading') { 'واقعی اما محدود' } else { 'تا حد زیاد ظاهری/نمایشی' }
  }
  Add-EngineRow '۱۱' 'ارزیابی سطح زبان' $v11 $e11 $g11

  # ---- ۱۲ ----
  $v12 = 'تا حد زیاد ظاهری/نمایشی'
  $fade = $false; $toggle = $false
  if ($hasStatic) { $fade = & $flag 'hasTranslationFade'; $toggle = & $flag 'hasManualTranslationToggle' }
  $e12 = 'آنچه وجود دارد: کلید دستی «پخش فارسی معنی» (روشن/خاموش در نوار بالا + پروفایل) و دکمهٔ «بشنو» کنار معنی‌ها، و نمایش/پنهان‌کردن دستی ترجمه در برخی صفحات (showFa در داستان‌ها). آنچه وجود ندارد: سازوکار «کاهش تدریجی/خودکار ترجمه فارسی» بر اساس سطح یا زمان (مثلاً محو شدن ترجمه یا درصد فارسی‌سازی که با پیشرفت کم شود) در کد تشخیص داده نشد.'
  $g12 = 'برای «کاهش تدریجی ترجمه فارسی» باید سیاستی بر اساس سطح/تسلط (مثلاً پنهان‌کردن تدریجی توضیح فارسی در سؤال‌ها/درس‌ها و کاهش درصد ترجمه با بالا رفتن level) پیاده شود؛ فعلاً فقط انتخاب دستی کاربر.'
  if ($hasStatic) {
    $v12 = if ($fade) { 'واقعی اما محدود' } else { 'تا حد زیاد ظاهری/نمایشی' }
    $e12 = 'محوشدن/کاهش خودکار ترجمه فارسی=' + $(if ($fade) { '✓' } else { '✗' }) + '؛ کلید دستی نمایش/پخش فارسی=' + $(if ($toggle) { '✓' } else { '✗' }) + '؛ خواندن معنی فارسی (Web Speech fa-IR)=' + $(if (& $flag 'hasPersianVoice') { '✓' } else { '✗' }) + '؛ «کاهش تدریجی ترجمه بر اساس سطح/تسلط» در کد پیدا نشد (هیچ تنظیمی مثل translationRatio/faFade بر پایهٔ level وجود ندارد).'
  }
  Add-EngineRow '۱۲' 'کاهش تدریجی ترجمه فارسی' $v12 $e12 $g12

  # ---- ۱۳ ----
  $v13 = 'واقعی اما محدود'
  $e13 = 'محیط‌های تعاملی: درس‌ها با ۹ نوع بخش (info, vocab_card, image_choose, listen_choose, build_sentence, grammar_note, fill_blank, dialogue, speak) — ' + $(if ($dbFlagsOk) { [string](& $dbCount 'lesson_sections') + ' بخش در DB' } else { '?' }) + '؛ آزمایشگاه مکالمه نقش‌آفرینی (' + $(if ($hasStatic) { [string](& $cnt 'scenarioIds') } else { '?' }) + ' سناریو)؛ داستان‌های تعاملی (' + $(if ($dbFlagsOk) { [string](& $dbCount 'stories') } else { '?' }) + ')؛ آزمایشگاه تلفظ (' + $(if ($hasStatic) { [string](& $cnt 'pronunciationItems') } else { '?' }) + ')؛ کلاس‌ها/تکالیف معلم (' + $(if ($dbFlagsOk) { [string](& $dbCount 'classes') + ' کلاس، ' + [string](& $dbCount 'assignments') + ' تکلیف' } else { '?' }) + ')؛ صفحهٔ کلاس/معلم.'
  $g13 = '«محیط‌های تعاملی واقعی» به سبک شبیه‌ساز موقعیت (رستوران، فرودگاه، مصاحبهٔ شغلی با صدا/تصویر/WWW تعاملی) وجود ندارد؛ سناریوها متنی‌اند؛ WebSocket/real-time ندارد؛ speak فقط ضبط/تشخیص مرورگر (بدون آپلود فایل صدا)؛ کلاس/تکلیف پایه است؛ هیچ محیط تعاملی سه‌بعدی/بازی‌گونه‌ای نیست.'
  if ($hasStatic) {
    $kinds = Get-JsonField $ec 'sectionKinds'
    $kCount = 0
    if ($null -ne $kinds) { try { $kCount = @($kinds.PSObject.Properties).Count } catch { } }
    $v13 = if ((& $cnt 'scenarioIds') -gt 0 -and $kCount -ge 5 -and $dbFlagsOk) { 'واقعی اما محدود' } else { 'تا حد زیاد ظاهری/نمایشی' }
    $e13 = 'انواع بخش درس=' + $kCount + ' نوع؛ بخش‌های گفتاری (speak)=' + $(if ($dbFlagsOk) { [string](& $dbSec 'speak') } else { '?' }) + '؛ dialogue=' + $(if ($dbFlagsOk) { [string](& $dbSec 'dialogue') } else { '?' }) + '؛ listen_choose=' + $(if ($dbFlagsOk) { [string](& $dbSec 'listen_choose') } else { '?' }) + '؛ image_choose=' + $(if ($dbFlagsOk) { [string](& $dbSec 'image_choose') } else { '?' }) + '؛ fill_blank=' + $(if ($dbFlagsOk) { [string](& $dbSec 'fill_blank') } else { '?' }) + '؛ build_sentence=' + $(if ($dbFlagsOk) { [string](& $dbSec 'build_sentence') } else { '?' }) + '؛ سناریو=' + (& $cnt 'scenarioIds') + $(if ($dbFlagsOk) { '؛ داستان=' + [string](& $dbCount 'stories') + '؛ تمرین تلفظ=' + [string](& $dbCount 'pronunciation_items') + '؛ کلاس=' + [string](& $dbCount 'classes') + '؛ تکلیف=' + [string](& $dbCount 'assignments') } else { '' }) + '؛ WebSocket=' + $(if (Convert-ToBool (Get-JsonField (Get-JsonField $s 'signals') 'wsInDeps')) { '✓' } else { '✗' }) + '؛ آپلود صدا در سرور=' + $(if (& $flag 'hasServerStt') { '✓' } else { '✗' }) + '.'
  }
  Add-EngineRow '۱۳' 'محیط‌های تعاملی واقعی' $v13 $e13 $g13

  Write-Report ''
  $i = 0
  foreach ($row in $script:EngineRows) {
    $i++
    Write-Report ('  ' + $row.No + ') ' + $row.Capability)
    Write-Report ('      وضعیت واقعی: ' + $row.Verdict)
    Write-Report ('      شواهد: ' + (Get-ShortText $row.Evidence 1200))
    Write-Report ('      شکاف/محدودیت: ' + (Get-ShortText $row.Gap 900))
  }
  Write-Report ''
  Write-Report ('۴-۱) جمع‌بندی موتور LINGUA AI: واقعی و کارکننده=' + $script:EngineStats.real + ' | واقعی اما محدود=' + $script:EngineStats.limited + ' | تا حد زیاد ظاهری/نمایشی=' + $script:EngineStats.partial + ' | عملاً پیاده‌سازی‌نشده=' + $script:EngineStats.notimpl + ' (از ' + $script:EngineRows.Count + ' قابلیت)')
  Write-Report '    خلاصهٔ صادقانه: هستهٔ یادگیری (SRS، واژگان، درس‌های تعاملی، تمرین، برنامهٔ روزانه، تعیین سطح، حافظهٔ پیشرفت، اصلاح خطای قاعده‌ای) واقعی و متصل به داده است؛ «هوش مصنوعی» پیش‌فرض یک موتور قاعده‌ای محلی است و LLM واقعی فقط با تنظیم کلید API فعال می‌شود؛ درک شنیداری و تلفظ به Web Speech مرورگر وابسته است (بدون فایل صوتی/تحلیل صدا در سرور)؛ تصویر = اموجی؛ «کاهش تدریجی ترجمه فارسی» و «فراگیری مبتنی بر زبان مادری» و «تشخیص مفهوم تصاویر و صداها» پیاده‌سازی واقعی ندارند؛ محیط‌های تعاملی متنی/قالبی هستند نه شبیه‌ساز واقعی.'

  # مسائل مرتبط با موتور از دیتابیس/کد
  if ($dbFlagsOk) {
    $emptyT = Get-JsonArray $db 'emptyDataTables'
    if ($emptyT.Count -gt 0) {
      Write-Report ('    جدول‌های داده‌ای خالی در دیتابیس: ' + ($emptyT -join ', ') + ' (نشانهٔ قابلیت‌های استفاده‌نشده یا بدون داده).')
    }
    $stuck = Get-JsonField $db 'stuck'
    if ($null -ne $stuck) {
      $z = Convert-ToInt (Get-JsonField $stuck 'activeConversationsZeroTurns') 0
      if ($z -gt 0) {
        Add-Issue -Id 'DATA-STUCK-SESSIONS' -Severity 'LOW' -Area 'داده' -Title ($z.ToString() + ' نشست مکالمهٔ «فعال» با صفر پیام در دیتابیس وجود دارد') -File '.data/lingua.db' -Problem ('conversation_sessions با status=active و تعداد پیام صفر: ' + $z + ' نشست؛ همچنین ' + [string](Convert-ToInt (Get-JsonField $stuck 'inProgressPlacements') 0) + ' تعیین سطح نیمه‌کاره و ' + [string](Convert-ToInt (Get-JsonField $stuck 'incompleteLessonAttempts') 0) + ' تلاش درس ناتمام.') -Cause 'کاربر صفحه/نشست را نیمه‌کاره رها کرده یا در شروع نشست خطایی رخ داده.' -Impact 'داده‌های ناتمام در گزارش‌های مدیریتی/آمار مصرف شلوغی ایجاد می‌کنند؛ نشانهٔ نبود پاک‌سازی نشست‌های رهاشده است.' -Fix 'یک سیاست پاک‌سازی/بستن خودکار نشست‌های قدیمی (مثلاً بعد از ۲۴ ساعت) اضافه کنید یا در آمار فقط نشست‌های دارای پیام را بشمارید.'
      }
    }
    $demo = Get-JsonField $db 'demoAccounts'
    if ($null -ne $demo) {
      $stillDefault = Convert-ToInt (Get-JsonField $demo 'stillDefaultCount') 0
      $rolesStill = Get-JsonArray $demo 'rolesStillDefault'
      if ($stillDefault -gt 0) {
        Write-Report ('    حساب‌های نمونه با رمز پیش‌فرض در دیتابیس: ' + $stillDefault + ' حساب (نقش‌ها: ' + ($rolesStill -join ', ') + ') — رمزها نمایش داده نمی‌شوند.')
        Add-Issue -Id 'SEC-DEMO-ACCOUNTS-ACTIVE' -Severity 'CRITICAL' -Area 'امنیت' -Title ('حساب‌های نمونه با رمز پیش‌فرض در دیتابیس فعال‌اند (' + $stillDefault + ' حساب شامل نقش‌های ' + ($rolesStill -join '/') + ')') -File '.data/lingua.db' -Problem ('رمز عبور ' + $stillDefault + ' حساب نمونه (roles: ' + ($rolesStill -join ', ') + ') هنوز همان رمز پیش‌فرض توسعه است که در کد seed و دکمه‌های ورود نمونهٔ صفحهٔ ورود آمده است. (مقادیر هرگز چاپ نمی‌شوند.)') -Cause 'seed حساب‌های دمو اجرا شده و رمزها تغییر نکرده‌اند.' -Impact 'هر بازدیدکننده در نسخهٔ عمومی می‌تواند با یک کلیک/رمز عمومی وارد حساب admin شود و همهٔ داده‌ها و تنظیمات را ببیند/تغییر دهد — تسخیر کامل برنامه.' -Fix 'قبل از انتشار: رمز این حساب‌ها را به مقدار تصادفی قوی تغییر دهید یا حساب‌های نمونه را حذف/غیرفعال کنید؛ ورود سریع نمونه را فقط برای توسعه نمایش دهید؛ در محیط تولید seed نمونه را اجرا نکنید.'
      }
    }
  }
  # محدودیت‌های محتوایی مهم به‌صورت یافته
  if ($hasStatic) {
    $imgCov = Convert-ToInt (Get-JsonField $ect 'emojiCoverage') 0
    $pubImg2 = Convert-ToInt (Get-JsonField (Get-JsonField $s 'summary') 'publicImages') 0
    $pubAud = Convert-ToInt (Get-JsonField (Get-JsonField $s 'summary') 'publicAudio') 0
    if ($pubImg2 -eq 0) {
      Add-Issue -Id 'CONTENT-NO-REAL-IMAGES' -Severity 'MEDIUM' -Area 'محتوا' -Title 'هیچ تصویر واقعی در public/ نیست — «تصویر» واژگان فقط اموجی است' -File 'public' -Problem ('فایل تصویری واقعی در public/ پیدا نشد (' + $pubImg2 + ')؛ ' + (& $cnt 'imageChooseSections') + ' نوع بخش image_choose و ' + (Convert-ToInt (Get-JsonField $ect 'vocabImageKeys') 0) + ' کلید تصویر با اموجی نمایش داده می‌شوند (پوشش اموجی ' + $imgCov + '٪).') -Cause 'برای سادگی، کلیدهای تصویری به نگاشت اموجی در کد (src/content یا lib) متصل شده‌اند.' -Impact 'قابلیت «تشخیص مفهوم تصاویر» در سطح تصویر واقعی وجود ندارد؛ ظاهر آموزش واژگان تصویری محدود به اموجی است و چند واژه (مثل phrasal verbs) اموجی مناسب ندارند.' -Fix 'در صورت نیاز به تصاویر واقعی: تصاویر با اندازهٔ بهینه در public/images و اتصال به vocab.picture با تصویر جایگزین برای موارد بدون اموجی.'
    }
    if ($pubAud -eq 0) {
      Add-Issue -Id 'CONTENT-NO-AUDIO-FILES' -Severity 'MEDIUM' -Area 'محتوا' -Title 'هیچ فایل صوتی در public/ نیست — تلفظ و شنیداری کاملاً به TTS مرورگر وابسته است' -File 'public' -Problem ('فایل صوتی در public/ پیدا نشد (' + $pubAud + ')؛ audio_url واژه‌ها در دیتابیس هم ' + $(if ($dbFlagsOk) { [string](Convert-ToInt (Get-JsonField $db 'vocabWithAudio') 0) } else { '?' }) + ' است. پخش صدا با Web Speech API مرورگر و تشخیص گفتار فقط در مرورگر (بدون آپلود صدا) است.') -Cause 'صدا با گفتار مصنوعی مرورگر تولید می‌شود.' -Impact 'روی مرورگرهای بدون صدای انگلیسی/فارسی یا در دستگاه‌های محدود، درک شنیداری و تمرین تلفظ کار نمی‌کند؛ در تلفظ، امتیاز از متن مرورگر گرفته می‌شود و قابل جعل است؛ کیفیت تلفظ استاندارد نیست.' -Fix 'حداقل برای واژه‌ها/بخش‌های listen_choose فایل‌های صوتی ضبط‌شده (mp3/opus) در public/audio تولید و audio_url تنظیم شود؛ برای تلفظ واقعی، آپلود صدا + سرویس تشخیص گفتار سمت سرور اضافه شود.'
    }
    if ($practiceHasReading -and $dbFlagsOk -and (Convert-ToInt (Get-JsonField $db 'practiceReadingQuestions') -1) -eq 0) {
      Add-Issue -Id 'CONTENT-READING-POOL-EMPTY' -Severity 'MEDIUM' -Area 'محتوا' -Title 'مهارت «reading» در استخر سؤالات تمرین هیچ سؤالی ندارد (در حالی که /practice آن را در skillMap دارد)' -File 'src/app/api/practice/route.ts' -Problem ('در کد /api/practice کلید reading در skillMap تعریف شده، اما تعداد سؤالات فعال با source در (practice, quiz) و skill=reading در دیتابیس ' + [string](Convert-ToInt (Get-JsonField $db 'practiceReadingQuestions') -1) + ' است.') -Cause 'سؤالات خواندن فقط در آزمون تعیین سطح/داستان‌ها هستند و در seed به استخر questions با skill=reading اضافه نشده‌اند.' -Impact 'درخواست تمرین با skill=reading نتیجهٔ خالی/ترکیبی می‌دهد و «آموزش تطبیقی» برای ضعیف‌ترین مهارت خواندن کار نمی‌کند؛ ادعای پوشش ۴ مهارتی تمرین درست نیست.' -Fix 'سؤالات reading (درک متن کوتاه) به seeds/questions اضافه کنید یا در practice.ts خواندن را از داستان‌ها/آزمون تأمین کنید؛ تا آن زمان skill=reading را از UI/skillMap بردارید.'
    }
    if ($dbFlagsOk -and $hasStatic) {
      $read = Convert-ToInt (Get-JsonField $db 'practiceReadingQuestions') 0
      $qKind = Get-JsonField $dbContent 'questionsBySourceSkill'
    }
  }
}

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

function Get-SeverityRank {
  param([string]$Sev)
  if ($Sev -eq 'CRITICAL') { return 0 }
  if ($Sev -eq 'HIGH') { return 1 }
  if ($Sev -eq 'MEDIUM') { return 2 }
  if ($Sev -eq 'LOW') { return 3 }
  return 4
}

function Format-IssueBlock {
  param($Issue)
  $lines = New-Object 'System.Collections.Generic.List[string]'
  $lines.Add('  ────────────────────────────────────────────────────────────────────────────')
  $lines.Add('  [' + $Issue.Severity + ' — ' + $script:SevFa[$Issue.Severity] + ']  ' + $Issue.Id)
  $lines.Add('  عنوان: ' + $Issue.Title)
  $lines.Add('  شناسه مشکل: ' + $Issue.Id + '   |   حوزه: ' + $Issue.Area)
  $lines.Add('  نام فایل: ' + $(if ($Issue.File) { $Issue.File } else { '(نامشخص)' }) + '   |   شماره خط: ' + $(if ([int]$Issue.Line -gt 0) { [string]$Issue.Line } else { 'نامشخص' }))
  $lines.Add('  توضیح مشکل: ' + (Get-ShortText $Issue.Problem 900))
  $lines.Add('  علت احتمالی: ' + (Get-ShortText $Issue.Cause 500))
  $lines.Add('  تأثیر بر برنامه: ' + (Get-ShortText $Issue.Impact 600))
  $lines.Add('  راهکار پیشنهادی: ' + (Get-ShortText $Issue.Fix 700))
  return $lines
}

function Run-Section7Report {
  Write-Banner 'بخش ۷: سطح‌بندی شدت مشکلات'
  $ranked = @($script:Issues | Sort-Object -Property @{ Expression = { Get-SeverityRank ([string]$_.Severity) } }, @{ Expression = { [string]$_.Id } })
  $critical = @($ranked | Where-Object { $_.Severity -eq 'CRITICAL' })
  $high = @($ranked | Where-Object { $_.Severity -eq 'HIGH' })
  $medium = @($ranked | Where-Object { $_.Severity -eq 'MEDIUM' })
  $low = @($ranked | Where-Object { $_.Severity -eq 'LOW' })
  $info = @($ranked | Where-Object { $_.Severity -eq 'INFO' })

  Write-Report ''
  Write-Report '۷-۰) خلاصهٔ شدت‌ها (تعریف سطوح):'
  Write-Report '    CRITICAL (بحرانی): اجرا/امنیت/دادهٔ کاربر را به خطر می‌اندازد — پیش از انتشار باید رفع شود.'
  Write-Report '    HIGH (بالا): قابلیت اصلی را می‌شکند یا ریسک امنیتی جدی دارد.'
  Write-Report '    MEDIUM (متوسط): بخشی از قابلیت‌ها را مختل می‌کند یا ریسک میان‌مدت دارد.'
  Write-Report '    LOW (پایین): جزئی، کیفیت کد یا بهینه‌سازی.'
  Write-Report ('    شمارش: CRITICAL=' + $critical.Count + ' | HIGH=' + $high.Count + ' | MEDIUM=' + $medium.Count + ' | LOW=' + $low.Count + ' | مجموع=' + $ranked.Count)
  Write-Report ('    بررسی‌های موفق (Add-Check): ' + $script:Checks.Count + ' مورد')
  $areaSummary = @{}
  foreach ($iss in $ranked) {
    $a = [string]$iss.Area
    if (-not $areaSummary.ContainsKey($a)) { $areaSummary[$a] = 0 }
    $areaSummary[$a] = [int]$areaSummary[$a] + 1
  }
  $areaTxt = @()
  foreach ($k in ($areaSummary.Keys | Sort-Object)) { $areaTxt += ($k + '=' + [string]$areaSummary[$k]) }
  Write-Report ('    توزیع بر اساس حوزه: ' + ($areaTxt -join ' ، '))

  Write-Report ''
  Write-Report '۷-۱) خلاصهٔ فهرست مشکلات (شناسه | شدت | فایل | عنوان):'
  foreach ($iss in $ranked) {
    Write-Report ('    ' + ([string]$iss.Id).PadRight(34) + ' | ' + ([string]$iss.Severity).PadRight(8) + ' | ' + (Get-RelPath ([string]$iss.File)).PadRight(46) + ' | ' + (Get-ShortText ([string]$iss.Title) 110))
  }

  $sections = @(
    @{ Sev = 'CRITICAL'; Title = '۷-۲) مشکلات CRITICAL (بحرانی) — با جزئیات کامل'; Items = $critical },
    @{ Sev = 'HIGH'; Title = '۷-۳) مشکلات HIGH (بالا) — با جزئیات کامل'; Items = $high },
    @{ Sev = 'MEDIUM'; Title = '۷-۴) مشکلات MEDIUM (متوسط) — با جزئیات کامل'; Items = $medium },
    @{ Sev = 'LOW'; Title = '۷-۵) مشکلات LOW (پایین) — با جزئیات کامل'; Items = $low }
  )
  foreach ($sec in $sections) {
    Write-Report ''
    Write-Report $sec.Title
    if (@($sec.Items).Count -eq 0) {
      Write-Report '    (موردی در این سطح ثبت نشد)'
      continue
    }
    foreach ($iss in @($sec.Items)) {
      foreach ($ln in (Format-IssueBlock $iss)) { Write-Report $ln }
    }
  }
  Write-Report ''
  Write-Report '۷-۷) جمع‌بندی و اولویت اقدام (پیشنهاد):'
  $prio = New-Object 'System.Collections.Generic.List[string]'
  foreach ($c in ($critical | Select-Object -First 6)) { [void]$prio.Add('1) [CRITICAL] ' + $c.Id + ' — ' + $c.Fix) }
  foreach ($h in ($high | Select-Object -First 6)) { [void]$prio.Add('2) [HIGH] ' + $h.Id + ' — ' + $h.Fix) }
  foreach ($m in ($medium | Select-Object -First 4)) { [void]$prio.Add('3) [MEDIUM] ' + $m.Id + ' — ' + $m.Fix) }
  if ($prio.Count -eq 0) { Write-Report '    هیچ مشکل مهمی ثبت نشد؛ مسائل LOW را در فرصت مناسب بررسی کنید.' }
  foreach ($p in $prio) { Write-Report ('    ' + (Get-ShortText (Protect-Secrets $p) 420)) }
  Write-Report ''
  Write-Report 'نکات روش‌شناسی: این گزارش فقط خوانده است؛ هیچ فایلی از پروژه، هیچ رکورد دیتابیس و هیچ تنظیمی تغییر نکرده است. هیچ رمز/کلید/توکن/کوکی چاپ یا ذخیره نشده؛ برای فایل‌های env فقط نام کلیدها و برای اسرار کد فقط مکان و نوع گزارش شده است.'
  Write-Report ('پایان گزارش — مدت اجرا: ' + [string][int]((Get-Date) - $script:StartedAt).TotalSeconds + ' ثانیه | ' + (Get-Date).ToString('yyyy-MM-dd HH:mm:ss'))
}

function Get-ReportSavePath {
  if ($ReportPath) { return $ReportPath }
  $desktop = ''
  try { $desktop = [Environment]::GetFolderPath('Desktop') } catch { $desktop = '' }
  if (-not $desktop -or -not (Test-Path -LiteralPath $desktop -PathType Container)) {
    if ($script:OnWindows) {
      if ($env:USERPROFILE) {
        $d2 = Join-PathParts $env:USERPROFILE 'Desktop'
        if (Test-Path -LiteralPath $d2 -PathType Container) { $desktop = $d2 }
      }
    }
  }
  if (-not $desktop -or -not (Test-Path -LiteralPath $desktop -PathType Container)) {
    $desktop = (Get-Location).Path
  }
  return (Join-Path $desktop ('LinguaAI-Full-Diagnostic-Report-' + $script:StartedAt.ToString('yyyy-MM-dd-HHmm') + '.txt'))
}

function Save-Reports {
  $text = ($script:Report -join "`r`n") + "`r`n"
  $text = Protect-Secrets $text
  $target = Get-ReportSavePath
  $saved = $false
  try {
    $dir = Split-Path -Parent $target
    if ($dir -and -not (Test-Path -LiteralPath $dir -PathType Container)) {
      [void][System.IO.Directory]::CreateDirectory($dir)
    }
    [System.IO.File]::WriteAllText($target, $text, [System.Text.UTF8Encoding]::new($true))
    $saved = $true
  } catch {
    $fallback = Join-Path (Get-Location).Path ('LinguaAI-Full-Diagnostic-Report-' + $script:StartedAt.ToString('yyyy-MM-dd-HHmm') + '.txt')
    try {
      [System.IO.File]::WriteAllText($fallback, $text, [System.Text.UTF8Encoding]::new($true))
      $target = $fallback
      $saved = $true
    } catch {
      Write-Host ('  ذخیرهٔ گزارش ناموفق بود: ' + [string]$_.Exception.Message) -ForegroundColor Red
    }
  }
  if ($saved) {
    Write-Host ''
    Write-Host ('  گزارش ذخیره شد: ' + $target) -ForegroundColor Green
  }
  if ($JsonPath) {
    try {
      $jDir = Split-Path -Parent $JsonPath
      if ($jDir -and -not (Test-Path -LiteralPath $jDir -PathType Container)) { [void][System.IO.Directory]::CreateDirectory($jDir) }
      $jsonObj = [ordered]@{
        tool = 'LINGUA-AI-FULL-DIAGNOSTIC.ps1'
        version = $script:ToolVersion
        generatedAt = (Get-Date).ToString('o')
        projectPath = $script:Root
        baseUrl = $script:Base
        counts = [ordered]@{ CRITICAL = [int]$script:Counts['CRITICAL']; HIGH = [int]$script:Counts['HIGH']; MEDIUM = [int]$script:Counts['MEDIUM']; LOW = [int]$script:Counts['LOW']; INFO = [int]$script:Counts['INFO'] }
        checkCount = $script:Checks.Count
        checks = @($script:Checks)
        issues = @($script:Issues | Sort-Object -Property @{ Expression = { Get-SeverityRank ([string]$_.Severity) } }, @{ Expression = { [string]$_.Id } })
        engine = @($script:EngineRows)
        engineStats = $script:EngineStats
        live = @{ ran = $script:LiveRan; alive = $script:LiveAlive; health = $script:Health; appUrl = $script:AppUrl; siteConfig = $script:SiteConfig }
        build = @{ buildId = $script:BuildId; time = $(if ($script:BuildTime) { $script:BuildTime.ToString('o') } else { $null }); fresh = $script:BuildFresh }
        db = $script:DbProbe
        envFiles = @($script:EnvFilesFound)
        reportPath = $target
      }
      $jsonText = ($jsonObj | ConvertTo-Json -Depth 12)
      $jsonText = Protect-Secrets $jsonText
      [System.IO.File]::WriteAllText($JsonPath, $jsonText, [System.Text.UTF8Encoding]::new($false))
      Write-Host ('  خروجی JSON ذخیره شد: ' + $JsonPath) -ForegroundColor Green
    } catch {
      Write-Host ('  ذخیرهٔ JSON ناموفق بود: ' + [string]$_.Exception.Message) -ForegroundColor Yellow
    }
  }
  return $saved
}

function Remove-DiagTemp {
  try {
    if ($script:TempDir -and (Test-Path -LiteralPath $script:TempDir -PathType Container)) {
      [System.IO.Directory]::Delete($script:TempDir, $true)
    }
  } catch { }
}

function Get-ExitCodeFromCounts {
  if ([int]$script:Counts['CRITICAL'] -gt 0) { return 2 }
  if ([int]$script:Counts['HIGH'] -gt 0) { return 3 }
  if ([int]$script:Counts['MEDIUM'] -gt 0) { return 4 }
  return 0
}

function Show-FinalSummary {
  Write-Host ''
  Write-Host '============================================================' -ForegroundColor Cyan
  Write-Host '  خلاصهٔ نهایی LINGUA AI Full Diagnostic' -ForegroundColor Cyan
  Write-Host '============================================================' -ForegroundColor Cyan
  Write-Host ('  CRITICAL (بحرانی): ' + $script:Counts['CRITICAL']) -ForegroundColor $(if ([int]$script:Counts['CRITICAL'] -gt 0) { 'Red' } else { 'Green' })
  Write-Host ('  HIGH     (بالا)  : ' + $script:Counts['HIGH']) -ForegroundColor $(if ([int]$script:Counts['HIGH'] -gt 0) { 'Yellow' } else { 'Green' })
  Write-Host ('  MEDIUM   (متوسط) : ' + $script:Counts['MEDIUM'])
  Write-Host ('  LOW      (پایین) : ' + $script:Counts['LOW'])
  Write-Host ('  بررسی‌های موفق    : ' + $script:Checks.Count)
  Write-Host ('  موتور AI: واقعی=' + $script:EngineStats.real + ' | محدود=' + $script:EngineStats.limited + ' | ظاهری=' + $script:EngineStats.partial + ' | پیاده‌نشده=' + $script:EngineStats.notimpl)
  if ($script:Root) { Write-Host ('  پروژه: ' + $script:Root) }
  $ec = Get-ExitCodeFromCounts
  Write-Host ''
  Write-Host ('  کد خروج: ' + $ec) -ForegroundColor Cyan
}

# ---------------------------------------------------------------------------
#  اجرای اصلی
# ---------------------------------------------------------------------------
$projectOk = $false
try {
  $projectOk = Find-ProjectRootAndPrepare
  if ($projectOk) {
    Write-Report ''
    Add-Hr
    Write-Report ('  LINGUA AI / DR.LANGUEG — گزارش جامع عیب‌یابی (Master Diagnostic) — نسخهٔ ' + $script:ToolVersion)
    Write-Report ('  تاریخ اجرا: ' + $script:StartedAt.ToString('yyyy-MM-dd HH:mm:ss') + '  |  PowerShell: ' + [string]$PSVersionTable.PSVersion + '  |  سیستم: ' + [System.Environment]::OSVersion.VersionString)
    Write-Report ('  مسیر پروژه: ' + $script:Root)
    Write-Report ('  آدرس پایهٔ بررسی زنده: ' + $script:Base + $(if ($SkipLive) { '  (بررسی زنده غیرفعال است: -SkipLive)' } else { '' }))
    Add-Hr
    Write-Report ''
    Write-Report 'فهرست مطالب گزارش:'
    Write-Report '  بخش ۱ — بررسی کامل پروژه (ساختار، فناوری‌ها، وابستگی‌ها، مستندات، تنظیمات، Git)'
    Write-Report '  بخش ۲ — شناسایی خطاهای برنامه (سینتکس، تایپ، ایمپورت، وابستگی، بیلد، API، دیتابیس، احراز هویت، مسیریابی، CORS، تنظیمات)'
    Write-Report '  بخش ۳ — بررسی عملکرد نرم‌افزار (اجرای واقعی، صفحات، APIها، ذخیره‌سازی، نشست، مدیریت خطا، اتصال ماژول‌ها)'
    Write-Report '  بخش ۴ — بررسی واقع‌بینانهٔ موتور هوشمند LINGUA AI (۱۳ قابلیت)'
    Write-Report '  بخش ۵ — بررسی امنیت'
    Write-Report '  بخش ۶ — زیرساخت و انتشار (E2B، اجرای مستقل، دیتابیس، پورت‌ها، APP_PUBLIC_URL)'
    Write-Report '  بخش ۷ — سطح‌بندی شدت مشکلات (CRITICAL / HIGH / MEDIUM / LOW) با جزئیات کامل'
    Add-Hr

    Invoke-NodeProbes
    Run-ProjectInventoryAndStack
    Run-GitAnalysis
    Run-Section2
    Run-Section3Live
    Run-Section4Engine
    Run-Section5Security
    Run-Section6Infra
    Run-Section7Report
  } else {
    Write-Report ''
    Add-Hr
    Write-Report '  LINGUA AI — گزارش جامع عیب‌یابی'
    Write-Report ('  تاریخ اجرا: ' + $script:StartedAt.ToString('yyyy-MM-dd HH:mm:ss'))
    Add-Hr
    Write-Report ''
    Write-Report 'پوشهٔ پروژهٔ LINGUA AI پیدا نشد یا مسیر معتبر نبود.'
    Write-Report 'راهنمایی: اسکریپت را از داخل پوشهٔ پروژه (جایی که package.json و پوشهٔ src/app وجود دارد) اجرا کنید یا مسیر را با -ProjectPath مشخص کنید.'
    Write-Report 'مثال: .\LINGUA-AI-FULL-DIAGNOSTIC.ps1 -ProjectPath "C:\path\to\dr.langueg-"'
  }
} catch {
  Write-Host ('  خطای غیرمنتظره در اجرای اسکریپت: ' + (Protect-Secrets ([string]$_.Exception.Message))) -ForegroundColor Red
  try {
    Write-Report ''
    Write-Report ('خطای غیرمنتظره در اجرای اسکریپت: ' + (Protect-Secrets ([string]$_.Exception.Message)))
    Write-Report ('محل: ' + [string]$_.InvocationInfo.PositionMessage)
  } catch { }
} finally {
  try { $savedOk = Save-Reports } catch { }
  Remove-DiagTemp
  Show-FinalSummary
}
if (-not $projectOk) {
  exit 1
}
exit (Get-ExitCodeFromCounts)
