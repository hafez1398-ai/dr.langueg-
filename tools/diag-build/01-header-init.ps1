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
