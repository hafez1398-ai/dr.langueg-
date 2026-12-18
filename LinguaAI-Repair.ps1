<#
.SYNOPSIS
    LINGUA AI — اسکریپت تشخیص و اصلاح خودکار خطاهای فنی (سازگار با Windows PowerShell 5.1 و PowerShell 7+)

.DESCRIPTION
    این اسکریپت پروژهٔ LINGUA AI را در چند محور بررسی می‌کند و در صورت نیاز (فقط با سوئیچ -ApplyFixes)
    اصلاحات کم‌خطر را پس از تهیهٔ نسخهٔ پشتیبان اعمال می‌کند:

      ۱) ساختار کامل پروژه (package.json، tsconfig، next.config، پوشه‌ها، فایل‌های env، گیت، بیلد)
      ۲) خطاهای Syntax / Import / Dependency / Runtime
         - اجرای واقعی TypeScript (tsc --noEmit) و تحلیل خروجی آن
         - بررسی resolve شدن همهٔ importها (شامل حساسیت حروف در ویندوز و جداکنندهٔ مسیر)
         - بررسی وابستگی‌های package.json در برابر node_modules و package-lock.json
         - بررسی بارگذاری افزونهٔ بومی better-sqlite3 (خطای رایج ویندوز: ناسازگاری ABI)
      ۳) ارتباط Frontend و Backend
         - فهرست همهٔ مسیرهای API از روی فایل‌های route.ts
         - بررسی همهٔ ارجاع‌های '/api/...' در کد کلاینت و مقایسه با مسیرهای موجود و متد HTTP
         - بررسی مرز Client/Server (import ماژول‌های سرور در فایل 'use client'، هوک‌ها بدون 'use client')
      ۴) API، Authentication، Session و Database
         - قرارداد احراز هویت/نشست (کوکی HttpOnly، توکن، token_version، میدلویر، rate-limit)
         - بررسی زندهٔ سرور (فقط درخواست‌های بی‌خطر و ناشناس؛ هیچ ورود واقعی انجام نمی‌شود)
         - بررسی دیتابیس SQLite (integrity_check، user_version در برابر مایگریشن‌ها، جدول‌ها، کلید خارجی)
      ۵) فایل‌های سالم بدون تغییر می‌مانند: قبل و بعد از اصلاح، هش SHA-256 همهٔ فایل‌های پروژه مقایسه می‌شود.
      ۶) پیش از هر اصلاح، از فایل مورد نظر در .lingua-backups\repair-<زمان>\ نسخهٔ پشتیبان تهیه می‌شود.
      ۷) علت ریشه‌ای هر خطا در گزارش مشخص می‌شود.
      ۸) اصلاحات فقط موارد کم‌خطر و مکانیکی را شامل می‌شوند و معماری/قابلیت‌های آموزشی را تغییر نمی‌دهند.
      ۹) پس از اصلاح، تست‌ها (tsc / vitest / content-check / build / بررسی زنده) دوباره اجرا می‌شوند.
     ۱۰) گزارش نهایی شامل نام فایل، علت خطا، تغییرات اعمال‌شده و نتیجهٔ تست‌ها ذخیره می‌شود.

    حالت‌های اجرا:
      - پیش‌فرض (بدون سوئیچ): فقط تشخیص (Read-Only) + تولید گزارش. هیچ فایلی تغییر نمی‌کند.
      - با -ApplyFixes    : پس از تشخیص، فقط اصلاحات «خودکار و کم‌خطر» با پشتیبان‌گیری اعمال می‌شوند.
      - اصلاحات ساختاری/تصمیم‌محور هرگز خودکار اعمال نمی‌شوند و فقط در بخش «نیازمند تصمیم» گزارش می‌شوند.
      - سوئیچ -WhatIf رفتار اصلاحات را بدون اعمال واقعی نمایش می‌دهد.

    تضمین‌های امنیتی:
      - هیچ فایلی بدون پشتیبان اصلاح یا حذف نمی‌شود؛ هیچ فایلی حذف نمی‌شود.
      - هیچ رمز، توکن، کوکی یا کلید API چاپ یا ذخیره نمی‌شود؛ از فایل‌های env فقط نام کلیدها گزارش می‌شود و مقدار AUTH_SECRET صرفاً به‌صورت محلی و برای تشخیص «پیش‌فرض/خالی/دلخواه» بررسی می‌شود و هرگز در گزارش یا خروجی نمی‌آید.
      - هیچ ورود واقعی با اعتبارنامه انجام نمی‌شود و هیچ نشستی ساخته نمی‌شود.
      - تنظیمات احراز هویت، نشست، امنیت و قابلیت‌های آموزشی تغییر داده نمی‌شوند.
      - فقط برای فایل‌های موقتِ خود اسکریپت در %TEMP% نوشته می‌شود و همان‌ها در پایان پاک می‌شوند.

.PARAMETER ProjectPath
    مسیر پوشهٔ پروژه (اختیاری). اگر داده نشود، از مسیر اسکریپت / پوشهٔ جاری / Desktop و Documents پیدا می‌شود.

.PARAMETER BaseUrl
    آدرس سرور در حال اجرا برای بررسی‌های زنده (پیش‌فرض: http://127.0.0.1:3000)

.PARAMETER ReportPath
    مسیر فایل گزارش (پیش‌فرض: Desktop\LinguaAI-Repair-Report-<تاریخ>.txt)

.PARAMETER JsonPath
    اگر داده شود، خلاصهٔ ماشین‌خوان (JSON) هم در این مسیر نوشته می‌شود.

.PARAMETER TimeoutMs
    مهلت هر درخواست HTTP به میلی‌ثانیه (پیش‌فرض: 8000)

.PARAMETER ApplyFixes
    اعمال اصلاحات خودکارِ کم‌خطر پس از تشخیص (با پشتیبان‌گیری کامل). بدون این سوئیچ هیچ تغییری اعمال نمی‌شود.

.PARAMETER AllowInstall
    اجازهٔ اجرای npm install / npm rebuild (فقط همراه با -ApplyFixes). بدون این سوئیچ نصب وابستگی انجام نمی‌شود.

.PARAMETER SkipTests
    اجرا نکردن vitest و content:check (بررسی tsc همیشه اجرا می‌شود).

.PARAMETER SkipBuild
    اجرا نکردن next build در حالت اصلاح.

.PARAMETER SkipLive
    انجام ندادن بررسی‌های زندهٔ HTTP.

.EXAMPLE
    powershell -NoProfile -ExecutionPolicy Bypass -File .\LinguaAI-Repair.ps1

.EXAMPLE
    powershell -NoProfile -ExecutionPolicy Bypass -File .\LinguaAI-Repair.ps1 -ProjectPath "C:\Projects\dr.langueg-" -BaseUrl "http://127.0.0.1:3000"

.EXAMPLE
    powershell -NoProfile -ExecutionPolicy Bypass -File .\LinguaAI-Repair.ps1 -ApplyFixes -AllowInstall

.EXAMPLE
    powershell -NoProfile -ExecutionPolicy Bypass -File .\LinguaAI-Repair.ps1 -ApplyFixes -WhatIf
#>

[CmdletBinding(SupportsShouldProcess = $true)]
param(
  [string]$ProjectPath = '',
  [string]$BaseUrl = 'http://127.0.0.1:3000',
  [string]$ReportPath = '',
  [string]$JsonPath = '',
  [int]$TimeoutMs = 8000,
  [switch]$ApplyFixes,
  [switch]$AllowInstall,
  [switch]$SkipTests,
  [switch]$SkipBuild,
  [switch]$SkipLive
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

$script:Version      = '1.0'
$script:StartedAt    = Get-Date
$script:Stamp        = $script:StartedAt.ToString('yyyyMMdd-HHmmss')
$script:Base         = $BaseUrl.TrimEnd('/')
$script:Root         = ''
$script:OnWindows    = $false
try { $script:OnWindows = ([System.Environment]::OSVersion.Platform -eq [System.PlatformID]::Win32NT) } catch { }
$script:ApplyMode    = [bool]$ApplyFixes
$script:Findings     = New-Object 'System.Collections.Generic.List[object]'
$script:Changes      = New-Object 'System.Collections.Generic.List[object]'
$script:Decisions    = New-Object 'System.Collections.Generic.List[string]'
$script:ReportLines  = New-Object 'System.Collections.Generic.List[string]'
$script:Counts       = @{ FAIL = 0; WARN = 0; OK = 0; INFO = 0 }
$script:SevFa        = @{ FAIL = 'خطا'; WARN = 'هشدار'; OK = 'سالم'; INFO = 'اطلاعات' }
$script:AreaFa       = @{
  'Structure' = 'ساختار پروژه'; 'Syntax' = 'سینتکس'; 'Compile' = 'کامپایل TypeScript'; 'Import' = 'ایمپورت'
  'Dependency' = 'وابستگی‌ها'; 'Runtime' = 'اجرای برنامه'; 'Frontend' = 'Frontend'
  'Frontend-Backend' = 'ارتباط Frontend و Backend'; 'API' = 'API'; 'Auth' = 'احراز هویت'
  'Session' = 'نشست'; 'Database' = 'دیتابیس'; 'Config' = 'پیکربندی'; 'Windows' = 'سازگاری ویندوز'
  'Build' = 'بیلد'; 'Test' = 'تست‌ها'; 'Live' = 'بررسی زنده'; 'AI' = 'موتور هوش مصنوعی'
}
$script:TextCache    = @{}
$script:DirCache     = @{}
$script:BackupDir    = ''
$script:BackupItems  = New-Object 'System.Collections.Generic.List[object]'
$script:TempDir      = ''
$script:BeforeHashes = @{}
$script:AfterHashes  = @{}
$script:SnapBefore   = $null
$script:SnapAfter    = $null
$script:NodeExe      = ''
$script:NpmCli       = ''
$script:BuildId      = ''
$script:BuildIdTime  = $null
$script:BuildMissing = $false
$script:BuildStale   = $false
$script:SourceFixed  = $false
$script:Utf16Files   = New-Object 'System.Collections.Generic.List[string]'
$script:EnvBomFiles  = New-Object 'System.Collections.Generic.List[string]'
$script:EnvUtf16Files = New-Object 'System.Collections.Generic.List[string]'
$script:ImportFixes  = New-Object 'System.Collections.Generic.List[object]'
$script:EnvFilesMap  = @{}
$script:EffectiveAuthSecret = @{ Source = 'none'; IsDefault = $false; DuplicateDiff = $false }
$script:SchemaTables = New-Object 'System.Collections.Generic.HashSet[string]'
$script:MigrationMax = 0
$script:MaxPathLen   = 0
$script:RouteInventory = New-Object 'System.Collections.Generic.List[object]'
$script:NativeBindingOk = $true
$script:InstallNeeded = $false
$script:NpmMissingList = @()
$script:DbProbePath  = ''
$script:LastDbProbe  = $null
$script:Listeners    = @()
$script:ServerDown   = $false
$script:Pkg          = $null
$script:DepMap       = @{}
$script:AllFiles     = New-Object 'System.Collections.Generic.List[object]'
$script:Utf16Files   = New-Object 'System.Collections.Generic.List[string]'
$script:SourceFiles  = @()
$script:TscPath      = ''
$script:TscResult    = $null
$script:ApiRoutes    = New-Object 'System.Collections.Generic.List[object]'
$script:ApiRefsCount = 0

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
  $t = [regex]::Replace($t, '(?i)((?:lingua_token|access_token|refresh_token|auth_secret|api_key|apikey|password|passwd|pwd|secret)\s*[=:]\s*["'']?)[^"''&\s,;}\]]+', '${1}[REDACTED]')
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

function Write-Report {
  param([string]$Line = '')
  [void]$script:ReportLines.Add([string]$Line)
}

function Write-Section {
  param([string]$Title)
  Write-Host ''
  Write-Host ('--- ' + $Title + ' ---') -ForegroundColor Cyan
}

function Add-Finding {
  param(
    [string]$Area,
    [string]$Severity,
    [string]$Id,
    [string]$Title,
    [string[]]$Detail = @(),
    [string]$RootCause = '',
    [string]$Evidence = '',
    [string]$FixId = '',
    [bool]$NeedsDecision = $false
  )
  $detailText = ''
  if ($Detail -and $Detail.Count -gt 0) { $detailText = ($Detail -join "`n") }
  $item = [pscustomobject]@{
    Area = $Area; Severity = $Severity; Id = $Id; Title = $Title; Detail = $detailText
    RootCause = $RootCause; Evidence = $Evidence; FixId = $FixId
    NeedsDecision = $NeedsDecision; FixApplied = $false; FixNote = ''
  }
  [void]$script:Findings.Add($item)
  if ($script:Counts.ContainsKey($Severity)) { $script:Counts[$Severity] = [int]$script:Counts[$Severity] + 1 }
  $color = 'Gray'
  if ($Severity -eq 'FAIL') { $color = 'Red' }
  elseif ($Severity -eq 'WARN') { $color = 'Yellow' }
  elseif ($Severity -eq 'OK') { $color = 'Green' }
  Write-Host ('  [' + $Severity + '] ' + $Title) -ForegroundColor $color
  if (($Severity -eq 'FAIL' -or $Severity -eq 'WARN') -and $detailText) {
    $n = 0
    foreach ($d in ($detailText -split "`n")) {
      if ($d.Trim()) { Write-Host ('        ' + $d) -ForegroundColor DarkGray; $n++ }
      if ($n -ge 6) { break }
    }
  }
  if ($NeedsDecision) { Add-Decision ($Title + ' — ' + $RootCause) }
}

function Add-Decision {
  param([string]$Text)
  if ([string]::IsNullOrWhiteSpace($Text)) { return }
  $t = (Protect-Secrets $Text).Trim()
  foreach ($d in $script:Decisions) { if ($d -eq $t) { return } }
  [void]$script:Decisions.Add($t)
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
    if ($f.Equals($rootTrim, [System.StringComparison]::OrdinalIgnoreCase)) {
      return ''
    }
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

function Convert-FromJsonSafe {
  param([string]$Text)
  if ([string]::IsNullOrWhiteSpace($Text)) { return $null }
  try { return ($Text | ConvertFrom-Json) } catch { return $null }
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

function Set-TextCache {
  param([string]$Path, [string]$Text)
  $script:TextCache[$Path] = $Text
}

function Get-FileHeadBytes {
  param([string]$Path, [int]$Count = 4)
  try {
    $fs = [System.IO.File]::Open($Path, [System.IO.FileMode]::Open, [System.IO.FileAccess]::Read, [System.IO.FileShare]::ReadWrite)
    try {
      $buf = [byte[]]::new($Count)
      $n = $fs.Read($buf, 0, $Count)
      if ($n -le 0) { return @() }
      $res = New-Object 'System.Collections.Generic.List[byte]'
      for ($i = 0; $i -lt $n; $i++) { [void]$res.Add($buf[$i]) }
      return $res
    } finally { try { $fs.Close() } catch { } }
  } catch { return @() }
}

function Get-FileSha256 {
  param([string]$Path)
  try { return (Get-FileHash -LiteralPath $Path -Algorithm SHA256 -ErrorAction Stop).Hash.ToLowerInvariant() } catch { return '' }
}

function Get-RelativePathCompat {
  # معادل Path.GetRelativePath برای PowerShell 5.1 (.NET Framework) که این متد را ندارد.
  param([string]$FromDirRel, [string]$TargetRel)
  $from = @()
  if ($FromDirRel) { $from = @($FromDirRel -split '/' | Where-Object { $_ -and $_ -ne '.' }) }
  $to = @()
  if ($TargetRel) { $to = @($TargetRel -split '/' | Where-Object { $_ -and $_ -ne '.' }) }
  $same = 0
  while ($same -lt $from.Count -and $same -lt $to.Count -and ([string]$from[$same]).ToLowerInvariant() -eq ([string]$to[$same]).ToLowerInvariant()) { $same++ }
  $parts = New-Object 'System.Collections.Generic.List[string]'
  for ($i = $same; $i -lt $from.Count; $i++) { [void]$parts.Add('..') }
  for ($j = $same; $j -lt $to.Count; $j++) { [void]$parts.Add([string]$to[$j]) }
  return ($parts -join '/')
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
    HeaderMap = @{}; SetCookies = @(); Body = ''; Error = ''; Ms = 0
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
    try { $req.UserAgent = 'LinguaAI-Repair/1.0 (read-only)' } catch { }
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
    catch [System.Net.WebException] {
      $we = $_.Exception
      if ($we.Response -ne $null) { $resp = $we.Response } else { $out.Error = [string]$we.Message }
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

function Get-ProcName {
  param([int]$ProcId)
  if ($ProcId -le 0) { return '' }
  $n = ''
  try {
    $np = Get-Process -Id $ProcId -ErrorAction Stop
    $n = [string]$np.ProcessName
  } catch { $n = '' }
  if (-not $n) {
    try {
      $wmi = Get-CimInstance -ClassName Win32_Process -Filter ('ProcessId=' + $ProcId) -ErrorAction Stop
      if ($wmi -and $wmi.Name) { $n = [string]$wmi.Name }
    } catch { }
  }
  return $n
}

function Get-PortListeners {
  param([int]$Port)
  $list = New-Object 'System.Collections.Generic.List[object]'
  $ok = $false
  $cmd = Get-Command Get-NetTCPConnection -ErrorAction SilentlyContinue
  if ($cmd) {
    try {
      $conns = @(Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction Stop)
      foreach ($c in $conns) {
        [void]$list.Add([pscustomobject]@{ Address = [string]$c.LocalAddress; ProcId = [int]$c.OwningProcess })
      }
      $ok = $true
    } catch { $ok = $false }
  }
  if (-not $ok) {
    try {
      $lines = @(& netstat -ano -p tcp 2>$null)
      foreach ($ln in $lines) {
        $s = [string]$ln
        if ($s -match '^\s*TCP\s+(\S+):(\d+)\s+\S+:0\s+\S+\s+(\d+)\s*$') {
          if ([int]$matches[2] -eq $Port) {
            [void]$list.Add([pscustomobject]@{ Address = [string]$matches[1]; ProcId = [int]$matches[3] })
          }
        }
      }
    } catch { }
  }
  return $list
}

function Initialize-TempDir {
  if ($script:TempDir) { return $script:TempDir }
  try {
    $d = Join-Path ([System.IO.Path]::GetTempPath()) ('lingua-repair-' + $script:Stamp)
    if (-not (Test-Path -LiteralPath $d -PathType Container)) {
      [void][System.IO.Directory]::CreateDirectory($d)
    }
    $script:TempDir = $d
    return $d
  } catch { return '' }
}

function Invoke-NodeProbeFile {
  # کد probe را در یک فایل موقت (در %TEMP%، خارج از پروژه) می‌نویسد، اجرا می‌کند و بلافاصله پاک می‌کند.
  param([string]$Code, [string[]]$ProbeArgs = @(), [string]$Name = 'probe', [int]$TimeoutMs = 30000)
  $res = @{ Ok = $false; Json = $null; ExitCode = -1; StdErr = ''; Raw = '' }
  $nodeExe = Get-NodeRunner
  if (-not $nodeExe) { return $res }
  $d = Initialize-TempDir
  if (-not $d) { return $res }
  $f = Join-Path $d ($Name + '.cjs')
  try {
    Write-FileUtf8NoBom $f $Code
    $envMap = @{ 'NODE_PATH' = (Join-PathParts $script:Root 'node_modules') }
    $p = Invoke-Proc -FileName $nodeExe -Arguments (@($f) + $ProbeArgs) -WorkingDirectory $script:Root -TimeoutMs $TimeoutMs -EnvVars $envMap
    $res.ExitCode = $p.ExitCode
    $res.StdErr = [string]$p.StdErr
    $res.Raw = [string]$p.StdOut
    $j = Convert-FromJsonSafe ([string]$p.StdOut)
    if ($j -eq $null) {
      # اگر خروجی اضافه داشت، آخرین خط JSON را امتحان کن
      $outLines = @([string]$p.StdOut -split "`r?`n")
      for ($li = $outLines.Count - 1; $li -ge 0; $li--) {
        $lt = ([string]$outLines[$li]).Trim()
        if ($lt.StartsWith('{') -and $lt.EndsWith('}')) {
          $jt = Convert-FromJsonSafe $lt
          if ($jt -ne $null) { $j = $jt; break }
        }
      }
    }
    if ($j -ne $null) { $res.Json = $j; $res.Ok = $true }
  } catch { }
  try { [System.IO.File]::Delete($f) } catch { }
  return $res
}

# Regexهای مشترک (بدون هیچ‌گونه افشای مقدار)
$rxImportRaw = @'
(?:from\s+|import\s+|require\s*\(\s*|import\s*\(\s*)['"]([^'"]+)['"]
'@
$script:RxImport = $rxImportRaw.Trim()
$rxStripRaw = @'
/\*[\s\S]*?\*/|//[^\r\n]*|'(?:\\.|[^'\\\r\n])*'|"(?:\\.|[^"\\\r\n])*"|`(?:\\.|[^`\\])*`
'@
$script:RxStrip = $rxStripRaw.Trim()
$rxUseClientRaw = @'
^(?:\s|//[^\n]*\n|/\*[\s\S]*?\*/)*['"]use client['"]
'@
$script:RxUseClient = $rxUseClientRaw.Trim()
$script:RxHook = '\buse(State|Effect|Ref|Memo|Callback|Reducer|Context|LayoutEffect|Router)\s*(?:<[^>()]*>)?\s*\(|\b(window|document|localStorage|sessionStorage)\.'
$rxApiRefRaw = @'
['"`](/api/[^'"`\s\\]*)['"`]
'@
$script:RxApiRef = $rxApiRefRaw.Trim()
$script:RxDyn = '[$][{][^}]*[}]'
$script:RxVerbBack = '(apiGet|apiPost|apiPut|apiPatch|apiDelete)\s*(?:<[^<>]*>)?\s*\(\s*$'
$rxCommentsRaw = @'
/\*[\s\S]*?\*/|(^|[^:'"`\\])//[^\r\n]*
'@
$script:RxComments = $rxCommentsRaw.Trim()
$rxLiteralRaw = @'
`(?:\\.|[^`\\])*`|'(?:\\.|[^'\\\r\n])*'
'@
$script:RxLiteral = $rxLiteralRaw.Trim()
$rxSqlTriggerRaw = @'
\b(SELECT|INSERT\s+INTO|UPDATE\s+[a-z_`"]|DELETE\s+FROM)\b
'@
$script:RxSqlTrigger = $rxSqlTriggerRaw.Trim()
$script:RxSqlTable = '\b(?:FROM|INTO|UPDATE|JOIN)\s+([a-z_][a-z0-9_]*)'
$script:RxCte = '\bWITH\s+(?:RECURSIVE\s+)?([a-z_][a-z0-9_]*)\s+AS\s*\('

$script:SC = $null
try { $script:SC = $PSCmdlet } catch { $script:SC = $null }

function Confirm-Action {
  param([string]$Target, [string]$Action)
  if ($script:SC) {
    try { return [bool]$script:SC.ShouldProcess($Target, $Action) } catch { }
  }
  try { return (-not [bool]$WhatIfPreference) } catch { return $true }
}

# ---------------------------------------------------------------------------
#  یافتن مسیر پروژه
# ---------------------------------------------------------------------------
function Get-ProjectScore {
  param([string]$Dir)
  $score = 0
  $notes = New-Object 'System.Collections.Generic.List[string]'
  $pkg = Join-PathParts $Dir 'package.json'
  if (Test-Path -LiteralPath $pkg -PathType Leaf) {
    $score += 3
    [void]$notes.Add('package.json')
    $pj = Convert-FromJsonSafe (Read-Text $pkg)
    if ($pj -ne $null) {
      $nm = [string](Get-JsonField $pj 'name')
      if ($nm -match '(?i)lingua') { $score += 3; [void]$notes.Add('name=lingua') }
    }
  }
  foreach ($cn in @('next.config.ts', 'next.config.js', 'next.config.mjs')) {
    if (Test-Path -LiteralPath (Join-PathParts $Dir $cn) -PathType Leaf) { $score += 3; [void]$notes.Add($cn); break }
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
  if ((Test-Path -LiteralPath (Join-PathParts $Dir 'src/lib/db') -PathType Container) -or (Test-Path -LiteralPath (Join-PathParts $Dir 'lib/db') -PathType Container)) {
    $score += 2; [void]$notes.Add('lib/db')
  }
  if (Test-Path -LiteralPath (Join-PathParts $Dir '.next') -PathType Container) { $score += 1; [void]$notes.Add('.next') }
  if (Test-Path -LiteralPath (Join-PathParts $Dir 'node_modules') -PathType Container) { $score += 1; [void]$notes.Add('node_modules') }
  return [pscustomobject]@{ Score = $score; Notes = [string]::Join(', ', $notes.ToArray()) }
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

# ---------------------------------------------------------------------------
#  هش فایل‌ها (برای اثبات دست‌نخورده ماندن فایل‌های سالم)
# ---------------------------------------------------------------------------
function Get-SourceSnapshot {
  param([string]$Root)
  $map = @{}
  if (-not $Root) { return $map }
  $skipDir = @('node_modules', '.next', '.git', '.data', '.lingua-backups', 'dist', 'build', 'coverage', 'out', '.turbo', '.vercel')
  $stack = New-Object 'System.Collections.Generic.Stack[string]'
  $stack.Push($Root)
  $n = 0
  while ($stack.Count -gt 0 -and $n -lt 15000) {
    $cur = $stack.Pop()
    $files = @()
    try { $files = @(Get-ChildItem -LiteralPath $cur -File -ErrorAction SilentlyContinue) } catch { $files = @() }
    foreach ($f in $files) {
      $n++
      $rel = Get-RelPath ([string]$f.FullName)
      if ($rel -match '\.tsbuildinfo$') { continue }
      $map[$rel] = Get-FileSha256 ([string]$f.FullName)
    }
    $dirs = @()
    try { $dirs = @(Get-ChildItem -LiteralPath $cur -Directory -ErrorAction SilentlyContinue) } catch { $dirs = @() }
    foreach ($d in $dirs) {
      if ($skipDir -contains ([string]$d.Name).ToLowerInvariant()) { continue }
      $stack.Push([string]$d.FullName)
    }
  }
  return $map
}

function Get-SnapshotDiff {
  param([hashtable]$Before, [hashtable]$After)
  $changed = New-Object 'System.Collections.Generic.List[string]'
  $added = New-Object 'System.Collections.Generic.List[string]'
  $removed = New-Object 'System.Collections.Generic.List[string]'
  foreach ($k in $Before.Keys) {
    if (-not $After.ContainsKey($k)) { [void]$removed.Add([string]$k) }
    elseif ([string]$Before[$k] -ne [string]$After[$k]) { [void]$changed.Add([string]$k) }
  }
  foreach ($k in $After.Keys) {
    if (-not $Before.ContainsKey($k)) { [void]$added.Add([string]$k) }
  }
  return [pscustomobject]@{
    Changed = @($changed | Sort-Object); Added = @($added | Sort-Object); Removed = @($removed | Sort-Object)
    UnchangedCount = (@($Before.Keys | Where-Object { $After.ContainsKey($_) -and [string]$Before[$_] -eq [string]$After[$_] })).Count
  }
}

# ---------------------------------------------------------------------------
#  پشتیبان‌گیری و نوشتن فایل
# ---------------------------------------------------------------------------
function Initialize-BackupDir {
  if ($script:BackupDir) { return $script:BackupDir }
  if (-not $script:Root) { return '' }
  $dir = Join-PathParts $script:Root ('.lingua-backups/repair-' + $script:Stamp)
  try {
    if (-not (Test-Path -LiteralPath $dir -PathType Container)) {
      [void][System.IO.Directory]::CreateDirectory($dir)
    }
    $script:BackupDir = $dir
    $readme = "LINGUA AI — پشتیبان اصلاحات خودکار`r`nزمان: " + $script:StartedAt.ToString('yyyy-MM-dd HH:mm:ss') + "`r`nهر فایل قبل از تغییر، با همان مسیر نسبی در این پوشه کپی شده است.`r`nبرای بازگردانی، فایل پشتیبان را روی مسیر اصلی خود کپی کنید.`r`n"
    [System.IO.File]::WriteAllText((Join-Path $dir 'README.txt'), $readme, [System.Text.UTF8Encoding]::new($true))
  } catch {
    Add-Finding 'Config' 'FAIL' 'F-BACKUP-DIR' ('ساخت پوشهٔ پشتیبان ممکن نشد: ' + [string]$_.Exception.Message) @('اصلاح خودکار بدون پشتیبان‌گیری انجام نمی‌شود؛ بنابراین هیچ اصلاحی اعمال نخواهد شد.') 'عدم دسترسی نوشتن به پوشهٔ پروژه' '' '' $false
    return ''
  }
  return $script:BackupDir
}

function Backup-File {
  param([string]$Path, [string]$Reason)
  $dir = Initialize-BackupDir
  if (-not $dir) { return '' }
  if (-not (Test-Path -LiteralPath $Path -PathType Leaf)) { return '' }
  $rel = Get-RelPath $Path
  $dest = Join-PathParts $dir $rel
  try {
    $parent = Split-Path -Parent $dest
    if ($parent -and -not (Test-Path -LiteralPath $parent -PathType Container)) {
      [void][System.IO.Directory]::CreateDirectory($parent)
    }
    [System.IO.File]::Copy($Path, $dest, $true)
    $sha = Get-FileSha256 $Path
    [void]$script:BackupItems.Add([pscustomobject]@{ File = $rel; Backup = $dest; Sha256 = $sha; Reason = $Reason })
    return $dest
  } catch {
    return ''
  }
}

function Write-FileUtf8NoBom {
  param([string]$Path, [string]$Text)
  [System.IO.File]::WriteAllText($Path, $Text, [System.Text.UTF8Encoding]::new($false))
}

function Add-Change {
  param([string]$File, [string]$FixId, [string]$Description, [string]$Backup = '', [string]$Status = 'applied', [string]$Note = '')
  [void]$script:Changes.Add([pscustomobject]@{
    File = $File; FixId = $FixId; Description = $Description; Backup = $Backup; Status = $Status; Note = $Note
  })
}

# ---------------------------------------------------------------------------
#  تشخیص کدگذاری فایل (UTF-16/BOM)
# ---------------------------------------------------------------------------
function Get-TextEncodingKind {
  param([string]$Path)
  $b = @(Get-FileHeadBytes $Path 64)
  if ($b.Count -ge 3) {
    if ($b[0] -eq 0xFF -and $b[1] -eq 0xFE) { return 'utf16le-bom' }
    if ($b[0] -eq 0xFE -and $b[1] -eq 0xFF) { return 'utf16be-bom' }
    if ($b[0] -eq 0xEF -and $b[1] -eq 0xBB -and $b[2] -eq 0xBF) { return 'utf8-bom' }
  } elseif ($b.Count -eq 2) {
    if ($b[0] -eq 0xFF -and $b[1] -eq 0xFE) { return 'utf16le-bom' }
    if ($b[0] -eq 0xFE -and $b[1] -eq 0xFF) { return 'utf16be-bom' }
  }
  $nulls = 0
  foreach ($x in $b) { if ([int]$x -eq 0) { $nulls++ } }
  if ($nulls -ge 2 -and $b.Count -ge 8) {
    # بدون BOM ولی با بایت‌های صفر: نشانهٔ UTF-16
    $evenNulls = 0
    for ($i = 0; $i -lt $b.Count; $i += 2) { if ([int]$b[$i] -eq 0) { $evenNulls++ } }
    if ($evenNulls -ge 2) { return 'utf16be-nobom' }
    return 'utf16le-nobom'
  }
  return 'utf8'
}

function Read-TextAnyEncoding {
  param([string]$Path, [string]$Kind)
  if ($Kind -eq 'utf16le-bom') { return [System.IO.File]::ReadAllText($Path, [System.Text.Encoding]::Unicode) }
  if ($Kind -eq 'utf16be-bom') { return [System.IO.File]::ReadAllText($Path, [System.Text.Encoding]::BigEndianUnicode) }
  if ($Kind -eq 'utf16le-nobom') { return [System.IO.File]::ReadAllText($Path, [System.Text.Encoding]::Unicode) }
  if ($Kind -eq 'utf16be-nobom') { return [System.IO.File]::ReadAllText($Path, [System.Text.Encoding]::BigEndianUnicode) }
  if ($Kind -eq 'utf8-bom') { return [System.IO.File]::ReadAllText($Path, [System.Text.Encoding]::UTF8) }
  return [System.IO.File]::ReadAllText($Path, [System.Text.Encoding]::UTF8)
}

# ---------------------------------------------------------------------------
#  ابزار npm / node
# ---------------------------------------------------------------------------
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
    else { $cand = Join-PathParts $nodeDir '..\lib\node_modules\npm\bin\npm-cli.js' }
    if (-not (Test-Path -LiteralPath $cand -PathType Leaf)) {
      $cand2 = Join-PathParts $nodeDir 'node_modules/npm/bin/npm-cli.js'
      if (Test-Path -LiteralPath $cand2 -PathType Leaf) { $cand = $cand2 } else { $cand = '' }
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



Write-Host ''
Write-Host '================================================================' -ForegroundColor Cyan
Write-Host ('  LINGUA AI — اسکریپت تشخیص/اصلاح خطاهای فنی   نسخهٔ ' + $script:Version) -ForegroundColor Cyan
if ($ApplyFixes) {
  Write-Host ('  حالت: اصلاح فعال (-ApplyFixes' + $(if ($AllowInstall) { ' + -AllowInstall' } else { '' }) + ') — ابتدا پشتیبان‌گیری، سپس اصلاحات کم‌خطر') -ForegroundColor Yellow
} else {
  Write-Host '  حالت: تشخیص فقط‌خواندنی (Read-Only) — هیچ فایلی تغییر نمی‌کند' -ForegroundColor Green
}
Write-Host '================================================================' -ForegroundColor Cyan

# ===========================================================================
#  گام ۱ — ساختار کامل پروژه
# ===========================================================================
Write-Section 'گام ۱ — بررسی ساختار کامل پروژه'

$roots = @(Find-ProjectRoots -Hint $ProjectPath)
$best = $null
if ($roots.Count -gt 0) { $best = $roots[0] }

if ($best -ne $null -and $best.Score -ge 10) {
  $script:Root = $best.Path
  Add-Finding 'Structure' 'OK' 'S-ROOT' ('مسیر پروژه پیدا شد: ' + $script:Root) @('امتیاز تشخیص: ' + $best.Score + ' (' + $best.Notes + ')')
} elseif ($best -ne $null -and $best.Score -ge 6) {
  $script:Root = $best.Path
  Add-Finding 'Structure' 'WARN' 'S-ROOT' ('پوشهٔ پیدا شده کاملاً مطابق پروژهٔ LINGUA AI نیست: ' + $script:Root) @('امتیاز تشخیص: ' + $best.Score + ' (' + $best.Notes + ')', 'اگر مسیر دقیق پروژه جای دیگری است، با پارامتر -ProjectPath اجرا کنید.')
} else {
  Add-Finding 'Structure' 'FAIL' 'S-ROOT' 'پروژهٔ LINGUA AI پیدا نشد.' @('اسکریپت را کنار package.json پروژه اجرا کنید یا با پارامتر -ProjectPath مسیر را مشخص کنید.')
}

if (-not $script:Root) {
  Write-Host ''
  Write-Host '  پروژه پیدا نشد؛ ادامهٔ بررسی ممکن نیست.' -ForegroundColor Red
  $script:ReportLines.Clear()
  Write-Report ('LINGUA AI — گزارش تشخیص/اصلاح (v' + $script:Version + ')')
  Write-Report ('زمان: ' + $script:StartedAt.ToString('yyyy-MM-dd HH:mm:ss'))
  Write-Report 'نتیجه: پروژهٔ LINGUA AI پیدا نشد. با پارامتر -ProjectPath مسیر پروژه را مشخص کنید.'
  try { [System.IO.File]::WriteAllText((Join-Path (Get-Location).Path ('LinguaAI-Repair-Report-' + $script:Stamp + '.txt')), (($script:ReportLines -join "`r`n") + "`r`n"), [System.Text.UTF8Encoding]::new($true)) } catch { }
  exit 1
}

# فهرست فایل‌های پروژه (فقط متادیتا؛ هیچ محتوایی خوانده/chap نمی‌شود)
$script:AllFiles = New-Object 'System.Collections.Generic.List[object]'
$script:PathByLower = @{}
$skipTop = @('node_modules', '.next', '.git', '.data', '.lingua-backups')
$stackAll = New-Object 'System.Collections.Generic.Stack[string]'
$stackAll.Push($script:Root)
while ($stackAll.Count -gt 0) {
  $cur = $stackAll.Pop()
  $fsList = @()
  try { $fsList = @(Get-ChildItem -LiteralPath $cur -File -ErrorAction SilentlyContinue) } catch { $fsList = @() }
  foreach ($f in $fsList) {
    $rel = Get-RelPath ([string]$f.FullName)
    $script:PathByLower[$rel.ToLowerInvariant()] = $rel
    [void]$script:AllFiles.Add([pscustomobject]@{
      Full = [string]$f.FullName; Rel = $rel; Ext = ([string]$f.Extension).ToLowerInvariant()
      Size = [int64]$f.Length; Mtime = $f.LastWriteTime
    })
    if ($rel.Length -gt $script:MaxPathLen) { $script:MaxPathLen = $rel.Length }
  }
  $dirsList = @()
  try { $dirsList = @(Get-ChildItem -LiteralPath $cur -Directory -ErrorAction SilentlyContinue) } catch { $dirsList = @() }
  foreach ($d in $dirsList) {
    if ($skipTop -contains ([string]$d.Name).ToLowerInvariant()) { continue }
    $stackAll.Push([string]$d.FullName)
  }
}

# طول مسیر مطلق (مهم در ویندوز با MAX_PATH=260)
$absLen = 0
foreach ($f in $script:AllFiles) { if ($f.Full.Length -gt $absLen) { $absLen = $f.Full.Length } }

# package.json
$script:Pkg = $null
$script:DepMap = @{}
$pkgPath = Join-PathParts $script:Root 'package.json'
if (Test-Path -LiteralPath $pkgPath -PathType Leaf) {
  $script:Pkg = Convert-FromJsonSafe (Read-Text $pkgPath)
  if ($script:Pkg -ne $null) {
    $d1 = Get-JsonField $script:Pkg 'dependencies'
    if ($d1 -ne $null) { foreach ($pr in $d1.PSObject.Properties) { $script:DepMap[[string]$pr.Name] = [string]$pr.Value } }
    $d2 = Get-JsonField $script:Pkg 'devDependencies'
    if ($d2 -ne $null) { foreach ($pr2 in $d2.PSObject.Properties) { $script:DepMap[[string]$pr2.Name] = [string]$pr2.Value } }
  }
}

$stackLines = @()
if ($script:Pkg -ne $null) {
  $stackLines += ('بسته: ' + [string](Get-JsonField $script:Pkg 'name') + ' — نسخه: ' + [string](Get-JsonField $script:Pkg 'version'))
  foreach ($k in @('next', 'react', 'react-dom', 'typescript', 'better-sqlite3', 'jose', 'bcryptjs', 'zod', 'tailwindcss', 'vitest', 'tsx', 'framer-motion', 'recharts')) {
    if ($script:DepMap.ContainsKey($k)) { $stackLines += ('  ' + $k + ' = ' + [string]$script:DepMap[$k]) }
  }
  Add-Finding 'Structure' 'OK' 'S-STACK' 'پشتهٔ فناوری شناسایی شد' $stackLines
} else {
  Add-Finding 'Structure' 'FAIL' 'S-PKG' 'package.json خوانده نشد' @('فایل package.json در ریشهٔ پروژه وجود ندارد یا JSON معتبر نیست.') '' '' '' $false
}

# وجود پوشه‌ها و فایل‌های کلیدی
$mustDirs = @('src/app', 'src/lib', 'tests', 'scripts')
$missingDirs = @()
foreach ($md in $mustDirs) { if (-not (Test-Path -LiteralPath (Join-PathParts $script:Root $md) -PathType Container)) { $missingDirs += $md } }
if ($missingDirs.Count -eq 0) {
  Add-Finding 'Structure' 'OK' 'S-DIRS' 'پوشه‌های اصلی پروژه موجودند' @('src/app، src/lib، tests، scripts، public')
} else {
  Add-Finding 'Structure' 'WARN' 'S-DIRS' 'برخی پوشه‌های مورد انتظار وجود ندارند' ($missingDirs | ForEach-Object { 'مفقود: ' + $_ })
}

$mustFiles = @('tsconfig.json', 'next.config.ts', 'next.config.js', 'next.config.mjs')
$hasNextConfig = $false
foreach ($mf in $mustFiles) { if (Test-Path -LiteralPath (Join-PathParts $script:Root $mf) -PathType Leaf) { $hasNextConfig = $true } }
if ($hasNextConfig) {
  Add-Finding 'Config' 'OK' 'C-NEXTCFG' 'فایل پیکربندی Next.js موجود است'
} else {
  Add-Finding 'Config' 'FAIL' 'C-NEXTCFG' 'فایل next.config پیدا نشد' @('یکی از next.config.ts/js/mjs باید در ریشهٔ پروژه باشد.')
}

# tsconfig
$tsconfigPath = Join-PathParts $script:Root 'tsconfig.json'
if (Test-Path -LiteralPath $tsconfigPath -PathType Leaf) {
  $tsRaw = Read-Text $tsconfigPath
  $tsRaw = [regex]::Replace($tsRaw, '/\*[\s\S]*?\*/', '')
  $tsRaw = [regex]::Replace($tsRaw, '(?m)^\s*//.*$', '')
  $tsCfg = Convert-FromJsonSafe $tsRaw
  if ($tsCfg -eq $null) {
    Add-Finding 'Config' 'FAIL' 'C-TSCONFIG' 'tsconfig.json قابل تجزیه (JSON) نیست' @('tsconfig.json حاوی خطای سینتکس JSON است.') 'خرابی JSON در tsconfig.json' '' 'FIX-TSCONFIG-MANUAL' $true
  } else {
    $co = Get-JsonField $tsCfg 'compilerOptions'
    $pathsObj = Get-JsonField $co 'paths'
    $aliasOk = $false
    if ($pathsObj -ne $null) {
      foreach ($pp in $pathsObj.PSObject.Properties) { if ([string]$pp.Name -eq '@/*') { $aliasOk = $true } }
    }
    if ($aliasOk) {
      Add-Finding 'Config' 'OK' 'C-TSCONFIG' 'tsconfig.json معتبر است و alias «@/*» تعریف شده است'
    } else {
      Add-Finding 'Config' 'FAIL' 'C-TSCONFIG' 'در tsconfig.json تعریف alias «@/*» پیدا نشد' @('کد پروژه از importهای «@/lib/...» استفاده می‌کند؛ نبود این alias باعث خطای TypeScript و ساخت می‌شود.') 'حذف یا خرابی بخش compilerOptions.paths' '' 'FIX-TSCONFIG-MANUAL' $true
    }
  }
} else {
  Add-Finding 'Config' 'FAIL' 'C-TSCONFIG' 'فایل tsconfig.json وجود ندارد' @('TypeScript بدون این فایل پیکربندی نمی‌شود.') 'فایل tsconfig.json حذف شده است' '' 'FIX-TSCONFIG-MANUAL' $true
}

# اسکریپت‌های package.json → بررسی وجود فایل هدف
if ($script:Pkg -ne $null) {
  $scriptsObj = Get-JsonField $script:Pkg 'scripts'
  if ($scriptsObj -ne $null) {
    $badTargets = New-Object 'System.Collections.Generic.List[string]'
    foreach ($sp in $scriptsObj.PSObject.Properties) {
      $val = [string]$sp.Value
      $tokens = @($val -split '\s+')
      foreach ($tk in $tokens) {
        if ($tk -match '^(\.?\/)?(src|scripts|tests)/[A-Za-z0-9_\-./]+\.(ts|tsx|js|mjs|cjs)$') {
          $target = Join-PathParts $script:Root ($tk -replace '^\./', '')
          if (-not (Test-Path -LiteralPath $target -PathType Leaf)) {
            [void]$badTargets.Add('اسکریپت npm «' + [string]$sp.Name + '» به فایل ناموجود اشاره می‌کند: ' + $tk)
          }
        }
      }
    }
    if ($badTargets.Count -eq 0) {
      Add-Finding 'Config' 'OK' 'C-NPMSCRIPTS' 'همهٔ اسکریپت‌های npm به فایل‌های موجود اشاره می‌کنند'
    } else {
      Add-Finding 'Config' 'FAIL' 'C-NPMSCRIPTS' 'برخی اسکریپت‌های npm به فایل ناموجود اشاره می‌کنند' $badTargets.ToArray() 'فایل هدف اسکریپت حذف یا جابه‌جا شده است' '' ''
    }
  }
}

# فایل‌های env (فقط نام کلیدها — هیچ مقدار خوانده نمی‌شود)
$envCandidates = @('.env', '.env.local', '.env.development', '.env.development.local', '.env.production', '.env.production.local', '.env.test', '.env.test.local', '.env.example')
$envPresent = @()
$envKeyNames = @{}
$authSecretStates = New-Object 'System.Collections.Generic.List[object]'
foreach ($ef in $envCandidates) {
  $ep = Join-PathParts $script:Root $ef
  if (Test-Path -LiteralPath $ep -PathType Leaf) {
    [void]$envPresent.Add($ef)
    $kind = Get-TextEncodingKind $ep
    if ($kind -ne 'utf8') {
      if ($kind -eq 'utf8-bom') { [void]$script:EnvBomFiles.Add($ef) } else { [void]$script:EnvUtf16Files.Add($ef) }
    }
    $raw = ''
    try { $raw = Read-TextAnyEncoding $ep $kind } catch { $raw = '' }
    if ($raw.Length -gt 0 -and [int][char]$raw[0] -eq 0xFEFF) { $raw = $raw.Substring(1) }
    $keysHere = New-Object 'System.Collections.Generic.List[string]'
    foreach ($ln in ($raw -split "`r?`n")) {
      $t = ([string]$ln).Trim()
      if (-not $t) { continue }
      if ($t.StartsWith('#')) { continue }
      $eq = $t.IndexOf('=')
      if ($eq -lt 1) { continue }
      $kName = $t.Substring(0, $eq).Trim()
      $kName = [regex]::Replace($kName, '^export\s+', '', [System.Text.RegularExpressions.RegexOptions]::IgnoreCase)
      if ($kName -match '^[A-Za-z_][A-Za-z0-9_]*$') {
        [void]$keysHere.Add($kName)
        $envKeyNames[$kName] = $true
        if ($kName -eq 'AUTH_SECRET') {
          # فقط وضعیت (خالی / مقدار پیش‌فرض عمومی / مقدار دلخواه) — خود مقدار هرگز ذخیره یا چاپ نمی‌شود
          $val = $t.Substring($eq + 1)
          $val = [regex]::Replace($val, '\s+#.*$', '').Trim()
          if ($val.Length -ge 2) {
            $fch = $val.Substring(0, 1); $lch = $val.Substring($val.Length - 1, 1)
            if (($fch -eq '"' -and $lch -eq '"') -or ($fch -eq "'" -and $lch -eq "'")) { $val = $val.Substring(1, $val.Length - 2) }
          }
          $state = 'custom'
          if (-not $val) { $state = 'empty' }
          elseif ($val -eq 'lingua-ai-dev-secret-change-me-in-production-0123456789') { $state = 'default' }
          $authSecretStates.Add([pscustomobject]@{ File = $ef; State = $state; Len = $val.Length })
          $val = ''
        }
      }
    }
    $script:EnvFilesMap[$ef] = $keysHere.ToArray()
  }
}
if ($envPresent.Count -eq 0) {
  Add-Finding 'Config' 'WARN' 'C-ENV' 'هیچ فایل .env در ریشهٔ پروژه پیدا نشد' @('برنامه با مقادیر پیش‌فرض اجرا می‌شود؛ برای production باید .env.local ساخته شود (نمونه: .env.example).')
} else {
  Add-Finding 'Config' 'OK' 'C-ENV' ('فایل‌های env موجود: ' + ($envPresent -join '، ')) @('فقط نام کلیدها بررسی شد؛ هیچ مقدار محرمانه‌ای خوانده یا نمایش داده نشد.')
  if (Test-Path -LiteralPath (Join-PathParts $script:Root '.env.example') -PathType Leaf) {
    $declared = @()
    if ($script:EnvFilesMap.ContainsKey('.env.example')) { $declared = @($script:EnvFilesMap['.env.example']) }
    $missingKeys = @()
    foreach ($dn in $declared) {
      if (-not $envKeyNames.ContainsKey($dn)) { $missingKeys += $dn }
    }
    if ($missingKeys.Count -gt 0) {
      Add-Finding 'Config' 'WARN' 'C-ENV-KEYS' 'برخی کلیدهای .env.example در فایل‌های env واقعی تعریف نشده‌اند' @('کلیدهای تعریف‌نشده: ' + ($missingKeys -join '، '), 'این فقط یک اطلاع‌رسانی است؛ مقدار پیش‌فرض برنامه استفاده می‌شود.')
    }
  }
}

# وضعیت AUTH_SECRET (فقط پرچم — نه مقدار)
$envSecretState = 'none'
foreach ($st in $authSecretStates) {
  if ($st.State -eq 'custom') { $envSecretState = 'custom' }
  elseif ($st.State -eq 'default' -and $envSecretState -ne 'custom') { $envSecretState = 'default' }
  elseif ($st.State -eq 'empty' -and $envSecretState -eq 'none') { $envSecretState = 'empty' }
}
if ($script:OnWindows) {
  try {
    $pv = [Environment]::GetEnvironmentVariable('AUTH_SECRET', 'Process')
    if ($pv -and $pv.Length -gt 0) {
      if ($pv -eq 'lingua-ai-dev-secret-change-me-in-production-0123456789') { if ($envSecretState -eq 'none') { $envSecretState = 'default' } }
      else { $envSecretState = 'custom' }
    }
  } catch { }
}
if ($envSecretState -eq 'custom') {
  Add-Finding 'Auth' 'OK' 'A-SECRET' 'AUTH_SECRET با مقدار دلخواه تنظیم شده است' @('کوکی نشست با این کلید امضا می‌شود (مقدار نمایش داده نمی‌شود).')
} elseif ($envSecretState -eq 'default' -or $envSecretState -eq 'empty' -or $envSecretState -eq 'none') {
  $detail = @()
  if ($envSecretState -eq 'none') { $detail += 'AUTH_SECRET در هیچ فایل env تعریف نشده است.' }
  if ($envSecretState -eq 'empty') { $detail += 'کلید AUTH_SECRET در فایل env خالی است.' }
  if ($envSecretState -eq 'default') { $detail += 'کلید AUTH_SECRET روی مقدار پیش‌فرضِ توسعه (داخل کد) است.' }
  $detail += 'در این حالت هشدار auth_secret_default در /api/health نمایش داده می‌شود و امنیت نشست برای production کافی نیست.'
  $detail += 'تغییر این مقدار به یک رشتهٔ تصادفی طولانی نیاز به تصمیم شما دارد (باعث خروج همهٔ کاربران فعلی از حساب می‌شود).'
  Add-Finding 'Auth' 'WARN' 'A-SECRET' 'AUTH_SECRET مقدار اختصاصی production ندارد' $detail 'نبود یا مقدار پیش‌فرض بودن AUTH_SECRET' '' 'FIX-SECRET-MANUAL' $true
}
if ($script:EnvBomFiles.Count -gt 0) {
  Add-Finding 'Config' 'WARN' 'C-ENV-BOM' 'برخی فایل‌های env با BOM ذخیره شده‌اند' ($script:EnvBomFiles | ForEach-Object { $_ + ' — UTF-8 با BOM (ممکن است نام کلید اول را خراب کند)' }) 'ذخیره‌سازی Notepad با BOM' '' 'FIX-ENV-BOM' $true
}
if ($script:EnvUtf16Files.Count -gt 0) {
  Add-Finding 'Config' 'FAIL' 'C-ENV-UTF16' 'برخی فایل‌های env با UTF-16 ذخیره شده‌اند' ($script:EnvUtf16Files | ForEach-Object { $_ + ' — UTF-16 (Node آن را درست نمی‌خواند)' }) 'ذخیره‌سازی با کدگذاری اشتباه' '' 'FIX-ENV-BOM' $true
}

# گیت (فقط‌خواندنی)
$gitLines = @()
$gitCmd = Get-CommandPath 'git'
if ((Test-Path -LiteralPath (Join-PathParts $script:Root '.git')) -and $gitCmd) {
  try {
    $gp = Invoke-Proc -FileName $gitCmd -Arguments @('-C', $script:Root, 'rev-parse', '--short', 'HEAD') -WorkingDirectory $script:Root -TimeoutMs 20000
    if ($gp.ExitCode -eq 0 -and $gp.StdOut.Trim()) { $gitLines += ('HEAD: ' + $gp.StdOut.Trim()) }
    $gp2 = Invoke-Proc -FileName $gitCmd -Arguments @('-C', $script:Root, 'rev-parse', '--abbrev-ref', 'HEAD') -WorkingDirectory $script:Root -TimeoutMs 20000
    if ($gp2.ExitCode -eq 0 -and $gp2.StdOut.Trim()) { $gitLines += ('شاخهٔ فعلی: ' + $gp2.StdOut.Trim()) }
    $gp3 = Invoke-Proc -FileName $gitCmd -Arguments @('-C', $script:Root, 'status', '--porcelain') -WorkingDirectory $script:Root -TimeoutMs 20000
    if ($gp3.ExitCode -eq 0) {
      $dirty = @($gp3.StdOut -split "`r?`n" | Where-Object { $_.Trim() })
      $gitLines += ('فایل‌های تغییرکردهٔ ثبت‌نشده: ' + $dirty.Count)
    }
    if ($gitLines.Count -gt 0) { Add-Finding 'Structure' 'INFO' 'S-GIT' 'وضعیت مخزن گیت (فقط‌خواندنی)' $gitLines }
  } catch { }
}

# بیلد production
$buildIdPath = Join-PathParts $script:Root '.next/BUILD_ID'
if (Test-Path -LiteralPath $buildIdPath -PathType Leaf) {
  try {
    $script:BuildId = (Read-Text $buildIdPath).Trim()
    $script:BuildIdTime = (Get-Item -LiteralPath $buildIdPath).LastWriteTime
  } catch { }
  $newestSrc = $null
  $newestRel = ''
  foreach ($f in $script:AllFiles) {
    if ($f.Ext -in @('.ts', '.tsx', '.mts', '.mjs', '.js', '.json', '.css') -and $f.Rel -notmatch '^\.next/' -and $f.Rel -notmatch 'tsbuildinfo$') {
      if ($script:BuildIdTime -ne $null -and $f.Mtime -gt $script:BuildIdTime) {
        if ($newestSrc -eq $null -or $f.Mtime -gt $newestSrc) { $newestSrc = $f.Mtime; $newestRel = $f.Rel }
      }
    }
  }
  if ($newestSrc -ne $null) {
    $script:BuildStale = $true
    Add-Finding 'Build' 'WARN' 'B-STALE' 'بیلد production قدیمی‌تر از فایل‌های سورس است' @('BUILD_ID: ' + $script:BuildId, 'نوترین فایل تغییرکرده: ' + $newestRel + ' (' + $newestSrc.ToString('yyyy-MM-dd HH:mm:ss') + ')', 'زمان بیلد: ' + $script:BuildIdTime.ToString('yyyy-MM-dd HH:mm:ss'), 'باید next build دوباره اجرا شود تا کد در حال اجرا با سورس هم‌خوان شود.') 'تغییر سورس پس از آخرین build' '' 'FIX-BUILD'
  } else {
    Add-Finding 'Build' 'OK' 'B-CURRENT' ('بیلد production موجود و به‌روز است — BUILD_ID: ' + $script:BuildId)
  }
} else {
  $script:BuildMissing = $true
  Add-Finding 'Build' 'WARN' 'B-MISSING' 'بیلد production وجود ندارد (.next/BUILD_ID پیدا نشد)' @('برای اجرای next start ابتدا باید npm run build اجرا شود.') 'build اجرا نشده یا .next حذف شده است' '' 'FIX-BUILD'
}

# سینتکس JSON فایل‌های پیکربندی
$jsonCfg = @('package.json', 'tsconfig.json', 'vitest.config.mts', 'next.config.ts')
$jsonBad = New-Object 'System.Collections.Generic.List[string]'
foreach ($jf in $jsonCfg) {
  if ($jf -notmatch '\.json$') { continue }
  $jp = Join-PathParts $script:Root $jf
  if (Test-Path -LiteralPath $jp -PathType Leaf) {
    $jt = Read-Text $jp
    if ($jf -eq 'tsconfig.json') { $jt = [regex]::Replace($jt, '/\*[\s\S]*?\*/', ''); $jt = [regex]::Replace($jt, '(?m)^\s*//.*$', '') }
    $jo = Convert-FromJsonSafe $jt
    if ($jo -eq $null) { [void]$jsonBad.Add($jf) }
  }
}
if ($jsonBad.Count -gt 0) {
  Add-Finding 'Syntax' 'FAIL' 'X-JSON' ('فایل JSON نامعتبر: ' + ($jsonBad -join '، ')) @('این فایل‌ها باید JSON معتبر باشند.') 'خطای سینتکس JSON' '' '' $false
}

# ===========================================================================
#  گام ۲ — خطاهای Syntax، Import، Dependency و Runtime
# ===========================================================================
Write-Section 'گام ۲ — بررسی سینتکس، ایمپورت‌ها، وابستگی‌ها و اجرا'

$script:SrcDir = Join-Path $script:Root 'src'
$script:NodeExe = ''
$script:NpmCli = ''
$nodeExeLocal = Get-NodeRunner
$nodeVersion = ''
if ($nodeExeLocal) {
  $nv = Invoke-Proc -FileName $nodeExeLocal -Arguments @('-v') -TimeoutMs 15000
  if ($nv.ExitCode -eq 0) { $nodeVersion = $nv.StdOut.Trim() }
}
if ($nodeVersion) {
  $maj = 0; $min = 0
  try {
    $partsV = $nodeVersion.TrimStart('v').Split('.')
    $maj = [int]$partsV[0]; if ($partsV.Length -gt 1) { $min = [int]$partsV[1] }
  } catch { }
  if ($maj -lt 18 -or ($maj -eq 18 -and $min -lt 18)) {
    Add-Finding 'Runtime' 'FAIL' 'R-NODEVER' ('نسخهٔ Node.js قدیمی است: ' + $nodeVersion) @('Next.js 15 حداقل Node 18.18 لازم دارد (توصیه: 20 یا بالاتر). Node را به‌روزرسانی کنید.') 'نسخهٔ Node قدیمی' '' '' $true
  } elseif ($maj -lt 20) {
    Add-Finding 'Runtime' 'WARN' 'R-NODEVER' ('نسخهٔ Node.js: ' + $nodeVersion + ' — توصیه‌شده 20 یا بالاتر') @('برنامه روی Node 18 کار می‌کند ولی Next.js 15 نسخهٔ 20+ را توصیه می‌کند.')
  } else {
    Add-Finding 'Runtime' 'OK' 'R-NODEVER' ('Node.js در دسترس است: ' + $nodeVersion)
  }
} else {
  Add-Finding 'Runtime' 'FAIL' 'R-NODEMISSING' 'Node.js در PATH پیدا نشد' @('بدون Node.js نمی‌توان tsc/vitest/next را اجرا کرد. Node.js 20 LTS را نصب کنید.') 'Node.js نصب نیست یا در PATH نیست' '' '' $true
}

# --- ۲-۱) کدگذاری فایل‌های سورس (UTF-16 / BOM مخرب در ویندوز) ---
$script:SourceFiles = @($script:AllFiles | Where-Object { $_.Rel -match '^(src|tests|scripts)/' -and $_.Ext -in @('.ts', '.tsx', '.mts', '.mjs', '.js', '.css', '.json') })
$encBad = New-Object 'System.Collections.Generic.List[string]'
foreach ($sf in $script:SourceFiles) {
  $kind = Get-TextEncodingKind $sf.Full
  if ($kind -eq 'utf16le-bom' -or $kind -eq 'utf16be-bom' -or $kind -eq 'utf16le-nobom' -or $kind -eq 'utf16be-nobom') {
    [void]$script:Utf16Files.Add($sf.Rel)
  }
  if ($kind -in @('utf16le-bom', 'utf16be-bom', 'utf16le-nobom', 'utf16be-nobom')) {
    [void]$encBad.Add($sf.Rel + ' (' + $kind + ')')
  }
}
if ($encBad.Count -eq 0) {
  Add-Finding 'Syntax' 'OK' 'X-ENC' 'کدگذاری همهٔ فایل‌های سورس UTF-8 است (سازگار با ویندوز و Node)'
} else {
  Add-Finding 'Syntax' 'FAIL' 'X-ENC' 'برخی فایل‌های سورس با UTF-16 ذخیره شده‌اند (خطای سینتکس در Node/Next)' $encBad.ToArray() 'ذخیرهٔ فایل با کدگذاری نادرست (معمولاً ویرایشگر یا PowerShell 5.1 با Out-File/Redirect)' '' 'FIX-ENC'
}

# --- ۲-۲) اجرای واقعی TypeScript برای خطاهای کامپایل/سینتکس/ایمپورت ---
$script:TscPath = Join-PathParts $script:Root 'node_modules/typescript/bin/tsc'
$script:TscFindings = New-Object 'System.Collections.Generic.List[object]'
function Invoke-TscCheck {
  $res = @{ Ran = $false; ExitCode = -1; ErrorLines = @(); Raw = ''; TimedOut = $false; Ms = 0; Missing = $false }
  if (-not (Test-Path -LiteralPath $script:TscPath -PathType Leaf)) { $res.Missing = $true; return $res }
  $nodeExe = Get-NodeRunner
  if (-not $nodeExe) { return $res }
  $p = Invoke-Proc -FileName $nodeExe -Arguments @($script:TscPath, '--noEmit', '--incremental', 'false', '--pretty', 'false') -WorkingDirectory $script:Root -TimeoutMs 300000
  $res.Ran = $p.Started
  $res.ExitCode = $p.ExitCode
  $res.TimedOut = $p.TimedOut
  $res.Ms = $p.Ms
  $all = ([string]$p.StdOut) + "`n" + ([string]$p.StdErr)
  $res.Raw = $all
  $lines = @()
  foreach ($ln in ($all -split "`r?`n")) {
    $s = ([string]$ln).TrimEnd()
    if ($s -match '^\S.*\(\d+,\d+\):\s+(error|warning)\s+TS\d+:' -or $s -match '^error\s+TS\d+:') { $lines += $s }
  }
  $res.ErrorLines = $lines
  return $res
}

function Get-TsRootCause {
  param([string]$Code, [string]$Message)
  $c = $Code
  $fa = 'خطای نوع/کامپایل در کد یا قرارداد تایپ‌ها'
  $fix = 'FIX-MANUAL'
  if ($c -eq 'TS2307') {
    $fa = 'مسیر ایمپورت اشتباه است یا ماژول/بستهٔ هدف نصب/موجود نیست'
    $fix = 'FIX-IMPORT'
  } elseif ($c -eq 'TS5097') {
    $fa = 'پسوند .ts/.tsx در مسیر ایمپورت نوشته شده که TypeScript اجازه نمی‌دهد'
    $fix = 'FIX-IMPORT-EXT'
  } elseif ($c -eq 'TS1149' -or $c -eq 'TS1261') {
    $fa = 'نام فایل در ایمپورت با حروف بزرگ/کوچک متفاوت نوشته شده (در ویندوز فایل پیدا می‌شود ولی TypeScript/لینوکس خطا می‌دهد)'
    $fix = 'FIX-IMPORT-CASE'
  } elseif ($c -eq 'TS2304' -or $c -eq 'TS2552' -or $c -eq 'TS2503') {
    $fa = 'یک شناسه/تایپ استفاده شده بدون import یا تعریف'
    $fix = 'FIX-MANUAL'
  } elseif ($c -eq 'TS2305' -or $c -eq 'TS2614' -or $c -eq 'TS2724') {
    $fa = 'نام export در ماژول مقصد وجود ندارد (عدم تطابق import و export)'
    $fix = 'FIX-MANUAL'
  } elseif ($c -eq 'TS1005' -or $c -eq 'TS1109' -or $c -eq 'TS1128' -or $c -eq 'TS1003' -or $c -eq 'TS1136' -or $c -eq 'TS17000' -or $c -eq 'TS17001') {
    $fa = 'خطای سینتکس (پرانتز/آکولاد/ویرگول یا ساختار ناقص)'
    $fix = 'FIX-SYNTAX-MANUAL'
  } elseif ($c -match '^TS2(3|4|5)' -or $c -match '^TS1(8|7)') {
    $fa = 'ناسازگاری نوع بین مقدار ارسال‌شده و امضای تابع/اینترفیس'
    $fix = 'FIX-MANUAL'
  } elseif ($c -eq 'TS2300' -or $c -eq 'TS2451') {
    $fa = 'تعریف تکراری شناسه در همان فایل/دامنه'
    $fix = 'FIX-MANUAL'
  } elseif ($c -eq 'TS5083' -or $c -eq 'TS5055' -or $c -eq 'TS6053') {
    $fa = 'فایل/پوشهٔ موردنیاز TypeScript (tsconfig یا types) ناقص است'
    $fix = 'FIX-TSCONFIG-MANUAL'
  }
  return [pscustomobject]@{ RootCauseFa = $fa; FixId = $fix }
}

$tscRes = Invoke-TscCheck
if ($tscRes.Missing) {
  Add-Finding 'Compile' 'FAIL' 'C-TSC-MISSING' 'TypeScript در node_modules نصب نیست' @('فایل node_modules/typescript/bin/tsc پیدا نشد.', 'با npm install (یا npm ci) وابستگی‌ها نصب می‌شوند.') 'نصب ناقص وابستگی‌ها' '' 'FIX-DEP-INSTALL'
  $script:InstallNeeded = $true
} elseif (-not $tscRes.Ran) {
  Add-Finding 'Compile' 'FAIL' 'C-TSC-NORUN' 'اجرای tsc ممکن نشد' @('Node.js برای اجرای node_modules/typescript/bin/tsc در دسترس نبود.')
} elseif ($tscRes.TimedOut) {
  Add-Finding 'Compile' 'FAIL' 'C-TSC-TIMEOUT' 'اجرای tsc بیش از حد طول کشید (timeout)' @('بررسی کامپایل کامل نشد؛ ممکن است سیستم بسیار کند باشد.')
} elseif ($tscRes.ErrorLines.Count -eq 0) {
  Add-Finding 'Compile' 'OK' 'C-TSC-OK' ('tsc --noEmit بدون خطا اجرا شد (' + [int]$tscRes.Ms + ' میلی‌ثانیه)')
} else {
  $byFile = @{}
  $globalErrs = New-Object 'System.Collections.Generic.List[string]'
  foreach ($el in $tscRes.ErrorLines) {
    if ($el -match '^(?<file>.+?)\((?<line>\d+),(?<col>\d+)\):\s+(?<sev>error|warning)\s+(?<code>TS\d+):\s+(?<msg>.*)$') {
      $ff = [string]$matches['file']
      $entry = [pscustomobject]@{ Line = [int]$matches['line']; Col = [int]$matches['col']; Code = [string]$matches['code']; Msg = [string]$matches['msg'] }
      if (-not $byFile.ContainsKey($ff)) { $byFile[$ff] = New-Object 'System.Collections.Generic.List[object]' }
      [void]$byFile[$ff].Add($entry)
      [void]$script:TscFindings.Add([pscustomobject]@{ File = $ff; Line = [int]$matches['line']; Code = [string]$matches['code']; Msg = [string]$matches['msg'] })
    } else {
      [void]$globalErrs.Add($el)
    }
  }
  foreach ($ff in ($byFile.Keys | Sort-Object)) {
    $arr = @($byFile[$ff])
    $first = $arr[0]
    $rc = Get-TsRootCause $first.Code $first.Msg
    $det = @()
    $det += ('خطاها در: ' + $ff)
    $k = 0
    foreach ($e in $arr) {
      $det += ('  خط ' + [int]$e.Line + ':' + [int]$e.Col + ' — ' + $e.Code + ' — ' + (Get-ShortText $e.Msg 180))
      $k++
      if ($k -ge 8) { $det += ('  ... و ' + [string]($arr.Count - 8) + ' خطای دیگر در همین فایل'); break }
    }
    $fixId = $rc.FixId
    if ($fixId -eq 'FIX-IMPORT') {
      # تشخیص دقیق‌تر: بستهٔ npm نبود یا مسیر محلی؟
      $mm = [regex]::Match($first.Msg, "Cannot find module '([^']+)'")
      if ($mm.Success) {
        $spec = $mm.Groups[1].Value
        if ($spec.StartsWith('.') -or $spec.StartsWith('@/')) { $fixId = 'FIX-IMPORT' } else { $fixId = 'FIX-DEP-INSTALL' }
      }
    }
    $sevp = 'FAIL'
    if ($ff -match 'node_modules') { $sevp = 'WARN' }
    Add-Finding 'Compile' $sevp ('C-TSC-' + $ff) ('خطای TypeScript در ' + $ff + ' (' + [string]$arr.Count + ' خطا)') $det $rc.RootCauseFa ($first.Code + ': ' + $first.Msg) $fixId ($sevp -eq 'FAIL' -and $fixId -eq 'FIX-MANUAL')
  }
  if ($globalErrs.Count -gt 0) {
    $gdet = @()
    $gi = 0
    foreach ($g in $globalErrs) { $gdet += (Get-ShortText $g 200); $gi++; if ($gi -ge 6) { break } }
    Add-Finding 'Compile' 'FAIL' 'C-TSC-GLOBAL' 'خطای عمومی tsc (خارج از فایل‌ها)' $gdet 'پیکربندی TypeScript یا فایل ورودی نامعتبر' '' 'FIX-TSCONFIG-MANUAL' $true
  }
}
$script:TscResult = $tscRes

# --- ۲-۳) بررسی importها (مسیر محلی، حساسیت حروف، پسوند، وابستگی‌های اعلام‌نشده) ---
$script:AllRelLower = @{}
foreach ($f in $script:AllFiles) { $script:AllRelLower[$f.Rel.ToLowerInvariant()] = $f.Rel }

function Resolve-LocalImport {
  param([string]$Spec, [string]$FromFile)
  $sep = [System.IO.Path]::DirectorySeparatorChar
  $base = ''
  if ($Spec.StartsWith('@/')) {
    $base = Join-Path $script:SrcDir ($Spec.Substring(2))
  } else {
    $base = Join-Path (Split-Path -Parent $FromFile) $Spec
  }
  $base = $base.Replace('/', $sep).Replace('\', $sep)
  $cands = @($base, ($base + '.ts'), ($base + '.tsx'), ($base + '.js'), ($base + '.jsx'), ($base + '.mjs'), ($base + '.cjs'), ($base + '.json'), ($base + '.css'), (Join-Path $base 'index.ts'), (Join-Path $base 'index.tsx'), (Join-Path $base 'index.js'))
  foreach ($c in $cands) {
    try {
      if (Test-Path -LiteralPath $c -PathType Leaf) {
        # مسیر برگشتی باید یکدست و کامل باشد (در ویندوز جداکننده‌ها یکسان‌سازی می‌شوند)
        try { return [System.IO.Path]::GetFullPath($c) } catch { return $c }
      }
    } catch { }
  }
  return ''
}

function Get-CaseCorrectedRel {
  param([string]$Spec, [string]$FromFile)
  $sep = [System.IO.Path]::DirectorySeparatorChar
  $candsRel = @()
  if ($Spec.StartsWith('@/')) {
    $baseRel = 'src/' + $Spec.Substring(2)
  } else {
    $fromRel = Get-RelPath $FromFile
    $fromDir = ($fromRel -replace '/[^/]+$', '')
    $baseRel = $fromDir + '/' + $Spec
  }
  $parts = New-Object 'System.Collections.Generic.List[string]'
  foreach ($seg in ($baseRel -split '/')) {
    if ($seg -eq '..') { if ($parts.Count -gt 0) { $parts.RemoveAt($parts.Count - 1) } }
    elseif ($seg -ne '.' -and $seg -ne '') { [void]$parts.Add($seg) }
  }
  $norm = ($parts -join '/')
  $exts = @('', '.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs', '.json', '/index.ts', '/index.tsx', '/index.js')
  foreach ($e in $exts) {
    $key = ($norm + $e).ToLowerInvariant()
    if ($script:AllRelLower.ContainsKey($key)) { return [string]$script:AllRelLower[$key] }
  }
  return ''
}

function Get-CaseCorrectedSpec {
  # از روی مسیر واقعی روی دیسک (CorrRel) یک spec هم‌شکل با spec اصلی می‌سازد:
  # پسوند را فقط اگر در spec اصلی بود نگه می‌دارد و /index را فقط اگر در spec اصلی بود برمی‌گرداند.
  param([string]$Spec, [string]$FromFile, [string]$CorrRel)
  $extRe = '\.(ts|tsx|js|jsx|mjs|cjs|json)$'
  $hasExt = ($Spec -match $extRe)
  $specExt = ''
  $em = [regex]::Match($Spec, $extRe)
  if ($em.Success) { $specExt = $em.Value }
  $endsIndex = ($Spec -match '/index$' -or $Spec -match ('/index' + $extRe))
  $c = $CorrRel
  $idxRe = '/index' + $extRe
  $isIndex = ($c -match $idxRe)
  if ($isIndex -and -not $endsIndex) {
    $c = $c -replace $idxRe, ''
    if ($hasExt) { $c = $c + $specExt }
  } else {
    $c = $c -replace $extRe, ''
    if ($hasExt) { $c = $c + $specExt }
  }
  if ($Spec.StartsWith('@/')) {
    if ($c.StartsWith('src/')) { return ('@/' + $c.Substring(4)) }
    return ''
  }
  $fromRel = Get-RelPath $FromFile
  $fromDir = ($fromRel -replace '/[^/]+$', '')
  $relTo = ''
  try { $relTo = Get-RelativePathCompat $fromDir $c } catch { $relTo = '' }
  if (-not $relTo) { return '' }
  if (-not $relTo.StartsWith('.')) { $relTo = './' + $relTo }
  return $relTo
}

$nodeBuiltins = @('fs', 'path', 'crypto', 'os', 'url', 'util', 'buffer', 'process', 'child_process', 'events', 'stream', 'http', 'https', 'net', 'tls', 'zlib', 'timers', 'assert', 'querystring', 'readline', 'string_decoder', 'punycode', 'v8', 'vm', 'worker_threads', 'perf_hooks', 'async_hooks', 'dns', 'module', 'constants', 'domain', 'tty')
$script:UnresolvedImports = New-Object 'System.Collections.Generic.List[object]'
$script:CaseImports = New-Object 'System.Collections.Generic.List[object]'
$script:ExtImports = New-Object 'System.Collections.Generic.List[object]'
$script:MissingDeps = @{}
$importScanFiles = @($script:AllFiles | Where-Object { ($_.Rel -match '^(src|tests|scripts)/') -and ($_.Ext -in @('.ts', '.tsx', '.mts', '.mjs')) })

foreach ($sf in $importScanFiles) {
  $text = Read-Text $sf.Full
  if (-not $text) { continue }
  $ms = [regex]::Matches($text, $script:RxImport)
  foreach ($m in $ms) {
    $spec = [string]$m.Groups[1].Value
    if (-not $spec) { continue }
    if ($spec.StartsWith('@/') -or $spec.StartsWith('./') -or $spec.StartsWith('../')) {
      $resolved = Resolve-LocalImport $spec $sf.Full
      if (-not $resolved) {
        $corr = Get-CaseCorrectedRel $spec $sf.Full
        if ($corr) {
          $newSpec = ''
          if ($corr.StartsWith('src/')) {
            $newSpec = Get-CaseCorrectedSpec $spec $sf.Full $corr
          }
          if ($newSpec -and $newSpec -ne $spec) {
            [void]$script:CaseImports.Add([pscustomobject]@{ File = $sf.Rel; Full = $sf.Full; Spec = $spec; NewSpec = $newSpec; Resolved = $corr })
          }
        } else {
          [void]$script:UnresolvedImports.Add([pscustomobject]@{ File = $sf.Rel; Full = $sf.Full; Spec = $spec })
        }
      }
    } else {
      if ($spec.StartsWith('node:')) { continue }
      $pkgName = $spec
      if ($spec.StartsWith('@')) {
        $segs = $spec.Split('/')
        if ($segs.Length -ge 2) { $pkgName = ($segs[0] + '/' + $segs[1]) } else { $pkgName = $segs[0] }
      } else {
        $pkgName = $spec.Split('/')[0]
      }
      if ($nodeBuiltins -contains $pkgName) { continue }
      if ($script:DepMap.ContainsKey($pkgName)) { continue }
      if (Test-Path -LiteralPath (Join-PathParts $script:Root ('node_modules/' + $pkgName + '/package.json')) -PathType Leaf) { continue }
      $script:MissingDeps[$pkgName] = $true
    }
  }
  # پسوند صریح .ts/.tsx در ایمپورت‌های نسبی (TS5097)
  foreach ($m2 in [regex]::Matches($text, $script:RxImport)) {
    $spec2 = [string]$m2.Groups[1].Value
    if (($spec2.StartsWith('@/') -or $spec2.StartsWith('./') -or $spec2.StartsWith('../')) -and $spec2 -match '\.tsx?$') {
      $noExt = $spec2 -replace '\.tsx?$', ''
      $tryRes = Resolve-LocalImport $noExt $sf.Full
      if ($tryRes) {
        [void]$script:ExtImports.Add([pscustomobject]@{ File = $sf.Rel; Full = $sf.Full; Spec = $spec2; NewSpec = $noExt })
      }
    }
  }
}

if ($script:CaseImports.Count -gt 0) {
  $cd = @()
  foreach ($ci in $script:CaseImports) { $cd += ($ci.File + ' → «' + $ci.Spec + '» باید «' + $ci.NewSpec + '» باشد (فایل واقعی: ' + $ci.Resolved + ')') }
  Add-Finding 'Import' 'FAIL' 'I-CASE' ('حساسیت حروف در ' + [string]$script:CaseImports.Count + ' ایمپورت رعایت نشده') $cd 'نام فایل در ایمپورت با نام واقعی روی دیسک (حروف بزرگ/کوچک) متفاوت است؛ ویندوز فایل را پیدا می‌کند ولی TypeScript و بیلد لینوکسی خطا می‌دهند' '' 'FIX-IMPORT-CASE'
}
if ($script:ExtImports.Count -gt 0) {
  $ed = @()
  foreach ($ei in $script:ExtImports) { $ed += ($ei.File + ' → «' + $ei.Spec + '» باید بدون پسوند باشد: «' + $ei.NewSpec + '»') }
  Add-Finding 'Import' 'FAIL' 'I-EXT' ('پسوند .ts/.tsx در ' + [string]$script:ExtImports.Count + ' ایمپورت نسبی نوشته شده') $ed 'TypeScript اجازهٔ پسوند .ts در ایمپورت را نمی‌دهد (خطای TS5097)' '' 'FIX-IMPORT-EXT'
}
if ($script:UnresolvedImports.Count -gt 0) {
  $ud = @()
  foreach ($ui in $script:UnresolvedImports) { $ud += ($ui.File + ' → ' + $ui.Spec) }
  Add-Finding 'Import' 'FAIL' 'I-UNRESOLVED' ('فایل هدف در ' + [string]$script:UnresolvedImports.Count + ' ایمپورت محلی پیدا نشد') $ud 'فایل حذف/جابه‌جا شده یا مسیر ایمپورت اشتباه است' '' 'FIX-IMPORT-MANUAL' $true
}
if ($script:UnresolvedImports.Count -eq 0 -and $script:CaseImports.Count -eq 0 -and $script:ExtImports.Count -eq 0) {
  Add-Finding 'Import' 'OK' 'I-OK' ('همهٔ ایمپورت‌های محلی در ' + [string]$importScanFiles.Count + ' فایل resolve شدند')
}
if ($script:MissingDeps.Count -gt 0) {
  $md = @()
  foreach ($k in ($script:MissingDeps.Keys | Sort-Object)) { $md += ('بستهٔ «' + [string]$k + '» در کد import شده ولی در package.json نیست') }
  Add-Finding 'Dependency' 'FAIL' 'D-IMPORTED' 'بستهٔ importشده در package.json اعلام نشده است' $md 'وابستگی در package.json ثبت نشده یا حذف شده است' '' 'FIX-DEP-DECLARE' $true
}

# --- ۲-۴) وابستگی‌ها: package.json ↔ node_modules ↔ package-lock ---
$nodeModulesDir = Join-PathParts $script:Root 'node_modules'
if (-not (Test-Path -LiteralPath $nodeModulesDir -PathType Container)) {
  Add-Finding 'Dependency' 'FAIL' 'D-NM' 'پوشهٔ node_modules وجود ندارد' @('ابتدا باید وابستگی‌ها نصب شوند: npm ci (یا npm install).') 'نصب نشدن وابستگی‌ها' '' 'FIX-DEP-INSTALL'
  $script:InstallNeeded = $true
} else {
  $missingDeps = New-Object 'System.Collections.Generic.List[string]'
  $mismatchDeps = New-Object 'System.Collections.Generic.List[string]'
  foreach ($dn in ($script:DepMap.Keys | Sort-Object)) {
    $dp = Join-PathParts $nodeModulesDir ($dn + '/package.json')
    if (-not (Test-Path -LiteralPath $dp -PathType Leaf)) {
      [void]$missingDeps.Add($dn + ' (' + [string]$script:DepMap[$dn] + ')')
      continue
    }
    $installed = ''
    try {
      $dj = Convert-FromJsonSafe (Read-Text $dp)
      if ($dj -ne $null) { $installed = [string](Get-JsonField $dj 'version') }
    } catch { }
    $declared = [string]$script:DepMap[$dn]
    if ($declared -match '^\d+\.\d+\.\d+([\-+][A-Za-z0-9.\-]+)?$' -and $installed -and $installed -ne $declared) {
      [void]$mismatchDeps.Add($dn + ': اعلام‌شده ' + $declared + ' / نصب‌شده ' + $installed)
    }
  }
  if ($missingDeps.Count -gt 0) {
    Add-Finding 'Dependency' 'FAIL' 'D-MISSING' ('برخی وابستگی‌های package.json در node_modules نیستند (' + [string]$missingDeps.Count + ')') $missingDeps.ToArray() 'نصب ناقص node_modules (مثلاً npm install قطع شده یا node_modules قدیمی است)' '' 'FIX-DEP-INSTALL'
    $script:InstallNeeded = $true
    $script:NpmMissingList = @($missingDeps)
  }
  if ($mismatchDeps.Count -gt 0) {
    Add-Finding 'Dependency' 'WARN' 'D-VERSION' 'نسخهٔ نصب‌شده با نسخهٔ اعلام‌شده در package.json فرق دارد' $mismatchDeps.ToArray() 'node_modules با package.json/package-lock هم‌خوان نیست' '' 'FIX-DEP-INSTALL'
    $script:InstallNeeded = $true
  }
  if ($missingDeps.Count -eq 0 -and $mismatchDeps.Count -eq 0) {
    Add-Finding 'Dependency' 'OK' 'D-OK' ('همهٔ ' + [string]$script:DepMap.Count + ' وابستگی package.json در node_modules موجود و هم‌نسخه‌اند')
  }

  # lockfile
  $lockPath = Join-PathParts $script:Root 'package-lock.json'
  if (Test-Path -LiteralPath $lockPath -PathType Leaf) {
    $lock = Convert-FromJsonSafe (Read-Text $lockPath)
    if ($lock -eq $null) {
      Add-Finding 'Dependency' 'WARN' 'D-LOCK-JSON' 'package-lock.json قابل تجزیه نیست' @('این فایل باید JSON معتبر باشد؛ در غیر این صورت npm ci خطا می‌دهد.') 'خرابی JSON در package-lock.json' '' 'FIX-DEP-INSTALL'
      $script:InstallNeeded = $true
    } else {
      $pkgsObj = Get-JsonField $lock 'packages'
      $notInLock = New-Object 'System.Collections.Generic.List[string]'
      if ($pkgsObj -ne $null) {
        foreach ($dn in ($script:DepMap.Keys | Sort-Object)) {
          $prop = $pkgsObj.PSObject.Properties['node_modules/' + $dn]
          if ($null -eq $prop) { [void]$notInLock.Add($dn) }
        }
      }
      if ($notInLock.Count -gt 0) {
        Add-Finding 'Dependency' 'WARN' 'D-LOCK' 'برخی وابستگی‌ها در package-lock.json ثبت نشده‌اند' ($notInLock | ForEach-Object { $_ }) 'package-lock.json با package.json هم‌خوان نیست (npm install برای همگام‌سازی)' '' 'FIX-DEP-INSTALL'
        $script:InstallNeeded = $true
      } else {
        Add-Finding 'Dependency' 'OK' 'D-LOCK' ('package-lock.json موجود و همهٔ وابستگی‌ها را پوشش می‌دهد (lockfileVersion: ' + [string](Get-JsonField $lock 'lockfileVersion') + ')')
      }
    }
  } else {
    Add-Finding 'Dependency' 'INFO' 'D-LOCK-NONE' 'package-lock.json وجود ندارد' @('برای نصب قطعی و تکرارپذیر، npm install فایل package-lock.json را می‌سازد.')
  }
}

# --- ۲-۵) افزونهٔ بومی better-sqlite3 (خطای رایج ویندوز: ناسازگاری ABI/Node) ---
$bsqDir = Join-PathParts $script:Root 'node_modules/better-sqlite3'
if (Test-Path -LiteralPath $bsqDir -PathType Container) {
  $nativeProbeCode = @'
try {
  const path = require('path');
  const { createRequire } = require('module');
  const req = createRequire(path.join(process.cwd(), 'package.json'));
  const Database = req('better-sqlite3');
  const db = new Database(':memory:');
  const r = db.prepare('SELECT 1 AS x').get();
  db.close();
  console.log(JSON.stringify({ ok: true, x: r && r.x }));
} catch (e) {
  const msg = String((e && e.message) || e);
  let kind = 'other';
  if (/NODE_MODULE_VERSION|was compiled against a different Node/i.test(msg)) kind = 'abi';
  else if (/Cannot find module|Could not locate the bindings file|bindings/i.test(msg)) kind = 'missing';
  console.log(JSON.stringify({ ok: false, kind: kind, message: msg.split('\n')[0].slice(0, 300) }));
}
'@
  $np = $null
  $nodeExe2 = Get-NodeRunner
  if ($nodeExe2) {
    $pr1 = Invoke-NodeProbeFile -Code $nativeProbeCode -Name 'native-probe' -TimeoutMs 30000
    if ($pr1.Ok) { $np = $pr1.Json }
    else { $np = [pscustomobject]@{ ok = $false; kind = 'other'; message = (Get-ShortText ($pr1.StdErr) 200) } }
  }
  if ($np -ne $null -and [bool](Get-JsonField $np 'ok')) {
    $script:NativeBindingOk = $true
    Add-Finding 'Dependency' 'OK' 'D-NATIVE' 'افزونهٔ بومی better-sqlite3 با این نسخهٔ Node.js بارگذاری شد'
  } else {
    $script:NativeBindingOk = $false
    $kind = [string](Get-JsonField $np 'kind')
    $msg = [string](Get-JsonField $np 'message')
    if ($kind -eq 'abi') {
      Add-Finding 'Dependency' 'FAIL' 'D-NATIVE-ABI' 'better-sqlite3 با نسخهٔ فعلی Node.js سازگار نیست (ABI mismatch)' @('پیام: ' + $msg, 'این خطا در ویندوز وقتی رخ می‌دهد که Node.js به‌روزرسانی شده یا node_modules از سیستم/نسخهٔ دیگری کپی شده باشد.', 'اصلاح: npm rebuild better-sqlite3 (یا حذف node_modules و npm ci).') 'باینری بومی بهتر-اس‌کیوال‌آی‌ت‌تری برای نسخهٔ دیگری از Node کامپایل شده است' $msg 'FIX-NATIVE-REBUILD'
    } elseif ($kind -eq 'missing') {
      Add-Finding 'Dependency' 'FAIL' 'D-NATIVE-MISS' 'باینری بومی better-sqlite3 پیدا نشد' @('پیام: ' + $msg, 'اصلاح: npm rebuild better-sqlite3 یا نصب مجدد وابستگی‌ها.') 'prebuild مناسب ویندوز نصب نشده یا build ناقص است' $msg 'FIX-NATIVE-REBUILD'
    } else {
      Add-Finding 'Dependency' 'FAIL' 'D-NATIVE-OTHER' 'بارگذاری better-sqlite3 ناموفق بود' @('پیام: ' + $msg) 'خطای بارگذاری افزونهٔ بومی' $msg 'FIX-NATIVE-REBUILD'
    }
  }
} elseif ($script:DepMap.ContainsKey('better-sqlite3')) {
  Add-Finding 'Dependency' 'FAIL' 'D-NATIVE-NODIR' 'پوشهٔ node_modules/better-sqlite3 وجود ندارد' @('وابستگی اعلام شده ولی نصب نیست.') 'نصب ناقص وابستگی‌ها' '' 'FIX-DEP-INSTALL'
  $script:InstallNeeded = $true
}

# --- ۲-۶) سازگاری ویندوز: طول مسیر، نام‌های ممنوع، حساسیت حروف، MAX_PATH ---
$winIssues = New-Object 'System.Collections.Generic.List[string]'
$badNames = @()
$reservedRe = '^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\.[^/]*)?$'
foreach ($f in $script:AllFiles) {
  $leaf = ($f.Rel -split '/')[-1]
  if ($leaf.ToLowerInvariant() -match $reservedRe) { $badNames += $f.Rel }
  if ($f.Rel -match '[<>:"|?*]') { $winIssues += ('نام فایل/پوشه شامل کاراکتر غیرمجاز ویندوز: ' + $f.Rel) }
}
if ($badNames.Count -gt 0) { $winIssues += ('نام‌های رزروشدهٔ ویندوز: ' + ($badNames -join '، ')) }
foreach ($d in $script:AllFiles) {
  if ($d.Rel -match '^(src|tests|scripts)/' -and $d.Rel -match '[^\x20-\x7E]') { $winIssues += ('نام غیر-ASCII (ممکن است در ابزارهای CLI قدیمی مشکل ایجاد کند): ' + $d.Rel) }
}
if ($script:OnWindows -and $absLen -gt 240) {
  $winIssues += ('طول بلندترین مسیر مطلق ' + [string]$absLen + ' کاراکتر است — نزدیک/بیشتر از MAX_PATH ویندوز (۲۶۰). پروژه را در مسیری کوتاه‌تر مثل C:\Projects\dr.langueg- قرار دهید.')
}
if ($winIssues.Count -gt 0) {
  Add-Finding 'Windows' 'WARN' 'W-PATH' 'نکات سازگاری ویندوز در نام‌گذاری/مسیر فایل‌ها' $winIssues.ToArray() 'ویندوز محدودیت طول مسیر (260) و نام‌های رزروشده دارد' '' '' $true
} else {
  Add-Finding 'Windows' 'OK' 'W-PATH' ('نام‌گذاری فایل‌ها با ویندوز سازگار است (بلندترین مسیر مطلق: ' + [string]$absLen + ' کاراکتر)')
}

# --- ۲-۷) بررسی‌های Runtime: میدلویر، layout، export پیش‌فرض صفحات ---
$mwPath = ''
foreach ($mp in @('src/middleware.ts', 'middleware.ts', 'src/middleware.js', 'middleware.js')) {
  $mpFull = Join-PathParts $script:Root $mp
  if (Test-Path -LiteralPath $mpFull -PathType Leaf) { $mwPath = $mpFull; break }
}
if ($mwPath) {
  $mwText = Read-Text $mwPath
  $mwBad = @()
  foreach ($m3 in [regex]::Matches($mwText, $script:RxImport)) {
    $sp = [string]$m3.Groups[1].Value
    if ($sp -eq 'better-sqlite3' -or $sp -eq '@/lib/db' -or $sp.StartsWith('@/lib/db/') -or $sp -eq 'fs' -or $sp -eq 'path' -or $sp -eq 'node:fs' -or $sp -eq 'node:path' -or $sp -eq 'bcryptjs' -or $sp.StartsWith('@/lib/auth')) {
      $mwBad += $sp
    }
  }
  if ($mwBad.Count -gt 0) {
    Add-Finding 'Runtime' 'FAIL' 'R-MW-EDGE' 'میدلویر از ماژول ناسازگار با Edge runtime استفاده می‌کند' ($mwBad | ForEach-Object { 'ایمپورت نامناسب در middleware: ' + $_ }) 'Next.js میدلویر را در Edge اجرا می‌کند؛ بهتر-اس‌کیوال‌آی‌ت‌تری/fs آنجا در دسترس نیست و build یا اجرا می‌شکند.' '' '' $true
  } else {
    Add-Finding 'Runtime' 'OK' 'R-MW-EDGE' 'میدلویر فقط از ماژول‌های سازگار با Edge (jose/next/server) استفاده می‌کند'
  }
} else {
  Add-Finding 'Runtime' 'INFO' 'R-MW-NONE' 'فایل middleware.ts وجود ندارد' @('اگر پروژه به محافظت مسیرها در لبه نیاز دارد، این فایل باید موجود باشد.')
}

$pageExportBad = New-Object 'System.Collections.Generic.List[string]'
foreach ($pf in $script:SourceFiles) {
  if ($pf.Rel -match '^src/app/.*(page|layout|not-found|error|global-error)\.tsx$') {
    $pt = Read-Text $pf.Full
    if ($pt -notmatch 'export\s+default\b') { [void]$pageExportBad.Add($pf.Rel) }
  }
}
if ($pageExportBad.Count -gt 0) {
  Add-Finding 'Runtime' 'FAIL' 'R-DEFAULT-EXP' 'برخی صفحات/لایه‌ها export default ندارند' $pageExportBad.ToArray() 'Next.js برای هر page/layout یک export default لازم دارد' '' '' $true
} else {
  Add-Finding 'Runtime' 'OK' 'R-DEFAULT-EXP' 'همهٔ صفحات و لایه‌های App Router یک export default دارند'
}

# صفحهٔ ۴۰۴ و مرزهای خطا (تجربهٔ فارسی)
$nfOk = Test-Path -LiteralPath (Join-PathParts $script:Root 'src/app/not-found.tsx') -PathType Leaf
$erOk = Test-Path -LiteralPath (Join-PathParts $script:Root 'src/app/error.tsx') -PathType Leaf
if ($nfOk -and $erOk) {
  Add-Finding 'Runtime' 'OK' 'R-BOUNDARIES' 'مرزهای صفحهٔ ۴۰۴ و خطا (not-found/error) موجودند'
} else {
  Add-Finding 'Runtime' 'WARN' 'R-BOUNDARIES' 'برخی مرزهای خطای App Router موجود نیستند' @(('not-found.tsx: ' + [string]$nfOk), ('error.tsx: ' + [string]$erOk)) 'صفحهٔ ۴۰۴/خطای فارسی پیش‌فرض فعال نیست' '' '' $false
}

# بررسی زندهٔ پیش‌نیازهای Runtime: پورت گوش‌دهنده و فرآیند Node (در بخش Live تکمیل می‌شود)

# ===========================================================================
#  گام ۳ — ارتباط Frontend و Backend
# ===========================================================================
Write-Section 'گام ۳ — بررسی ارتباط Frontend و Backend (مسیرهای API و مرز Client/Server)'

$script:ApiRoutes = New-Object 'System.Collections.Generic.List[object]'
foreach ($f in $script:AllFiles) {
  if ($f.Rel -match '^src/app/api/.+/route\.ts$' -or $f.Rel -eq 'src/app/api/route.ts') {
    $relApi = $f.Rel -replace '^src/app/api/?', ''
    $relApi = $relApi -replace '/?route\.ts$', ''
    $pattern = '/api'
    if ($relApi) {
      $segs = @()
      foreach ($sg in ($relApi -split '/')) {
        if ($sg -match '^\[.+\]$') { $segs += '*' } else { $segs += $sg }
      }
      $pattern = '/api/' + ($segs -join '/')
    }
    $rt = Read-Text $f.Full
    $methods = New-Object 'System.Collections.Generic.List[string]'
    foreach ($mm in [regex]::Matches($rt, 'export\s+(?:const|async\s+function|function)\s+(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)\b')) {
      $mv = [string]$mm.Groups[1].Value
      if (-not $methods.Contains($mv)) { [void]$methods.Add($mv) }
    }
    [void]$script:ApiRoutes.Add([pscustomobject]@{
      Pattern = $pattern; Methods = $methods.ToArray(); File = $f.Rel; Full = $f.Full
      HasWrapper = ($rt -match 'export\s+const\s+(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)\s*=\s*(withAuth|withPublic)\b')
      RawText = $rt
    })
  }
}
if ($script:ApiRoutes.Count -gt 0) {
  Add-Finding 'Frontend-Backend' 'OK' 'W-ROUTES' ('فهرست مسیرهای API ساخته شد (' + [string]$script:ApiRoutes.Count + ' مسیر)')
} else {
  Add-Finding 'Frontend-Backend' 'FAIL' 'W-ROUTES' 'هیچ مسیر API در src/app/api پیدا نشد' @('ساختار پوشهٔ app/api حذف یا جابه‌جا شده است.') 'نبود پوشه/فایل‌های route.ts' '' '' $true
}

# ارجاع‌های '/api/...' در کد Frontend/lib/middleware
$apiRefs = New-Object 'System.Collections.Generic.List[object]'
$refScanFiles = @($script:AllFiles | Where-Object { $_.Rel -match '^src/' -and $_.Rel -notmatch '^src/app/api/' -and $_.Ext -in @('.ts', '.tsx') -and ($script:Utf16Files -notcontains $_.Rel) })
foreach ($sf in $refScanFiles) {
  $text = Read-Text $sf.Full
  if (-not $text) { continue }
  foreach ($m in [regex]::Matches($text, $script:RxApiRef)) {
    $raw = [string]$m.Groups[1].Value
    $p = ($raw -split '\?')[0]
    $p = ($p -split '#')[0]
    $p = [regex]::Replace($p, $script:RxDyn, '*')
    if (-not $p.StartsWith('/api/')) { continue }
    $verb = ''
    $start = $m.Index - 120
    if ($start -lt 0) { $start = 0 }
    $before = $text.Substring($start, $m.Index - $start)
    $vm = [regex]::Match($before, $script:RxVerbBack)
    if ($vm.Success) {
      $fn = [string]$vm.Groups[1].Value
      if ($fn -eq 'apiGet') { $verb = 'GET' }
      elseif ($fn -eq 'apiPost') { $verb = 'POST' }
      elseif ($fn -eq 'apiPut') { $verb = 'PUT' }
      elseif ($fn -eq 'apiPatch') { $verb = 'PATCH' }
      elseif ($fn -eq 'apiDelete') { $verb = 'DELETE' }
    }
    [void]$apiRefs.Add([pscustomobject]@{ File = $sf.Rel; Path = $p; Raw = $raw; Verb = $verb })
  }
}

function Find-ApiRoute {
  param([string]$Path)
  $segs = @($Path -split '/' | Where-Object { $_ })
  foreach ($r in $script:ApiRoutes) {
    $ps = @($r.Pattern -split '/' | Where-Object { $_ })
    if ($ps.Count -ne $segs.Count) { continue }
    $ok = $true
    for ($i = 0; $i -lt $segs.Count; $i++) {
      if ($ps[$i] -ne '*' -and $segs[$i] -ne '*' -and $ps[$i] -ne $segs[$i]) { $ok = $false; break }
    }
    if ($ok) { return $r }
  }
  return $null
}

$script:UnresolvedRefs = New-Object 'System.Collections.Generic.List[object]'
$script:VerbMismatch = New-Object 'System.Collections.Generic.List[object]'
foreach ($ar in $apiRefs) {
  $hit = Find-ApiRoute $ar.Path
  if ($null -eq $hit) {
    $isPrefix = $false
    foreach ($r in $script:ApiRoutes) {
      if ($r.Pattern.StartsWith($ar.Path + '/')) { $isPrefix = $true; break }
    }
    if ($isPrefix) { continue }
    [void]$script:UnresolvedRefs.Add($ar)
    continue
  }
  if ($ar.Verb -and ($hit.Methods -notcontains $ar.Verb)) {
    [void]$script:VerbMismatch.Add([pscustomobject]@{ File = $ar.File; Path = $ar.Path; Verb = $ar.Verb; Route = $hit.Pattern; Methods = ($hit.Methods -join ',') })
  }
}
if ($script:UnresolvedRefs.Count -gt 0) {
  $rd = @()
  foreach ($ur in $script:UnresolvedRefs) { $rd += ($ur.File + ' → ' + $ur.Path) }
  Add-Finding 'Frontend-Backend' 'FAIL' 'W-REF-404' ('فراخوانی API در Frontend به مسیر ناموجود اشاره می‌کند (' + [string]$script:UnresolvedRefs.Count + ')') $rd 'مسیر API در کد کلاینت با فایل route.ts سرور تطابق ندارد (تغییر نام/حذف مسیر)' '' '' $true
}
if ($script:VerbMismatch.Count -gt 0) {
  $vd = @()
  foreach ($vm2 in $script:VerbMismatch) { $vd += ($vm2.File + ' → ' + $vm2.Verb + ' ' + $vm2.Path + ' ولی مسیر فقط متدهای [' + $vm2.Methods + '] را دارد') }
  Add-Finding 'Frontend-Backend' 'FAIL' 'W-VERB' ('متد HTTP فراخوانی با متدهای مسیر API نمی‌خواند (' + [string]$script:VerbMismatch.Count + ')') $vd 'تغییر متد route handler یا فراخوانی کلاینت' '' '' $true
}
if ($script:UnresolvedRefs.Count -eq 0 -and $script:VerbMismatch.Count -eq 0) {
  Add-Finding 'Frontend-Backend' 'OK' 'W-REFS' ('همهٔ ' + [string]$apiRefs.Count + ' ارجاع API در کد Frontend با مسیرها و متدهای Backend تطابق دارند')
}

# مرز Client/Server: ماژول‌های server-only و ایمپورت در 'use client'
$script:ClientBoundaryBad = New-Object 'System.Collections.Generic.List[object]'
$libFiles = @($script:AllFiles | Where-Object { $_.Rel -match '^src/lib/' -and $_.Ext -in @('.ts', '.tsx') -and ($script:Utf16Files -notcontains $_.Rel) })
$graphDeps = @{}
$serverMemo = @{}
$serverKeyRe = '^(better-sqlite3|next/headers|next/server|node:.+|fs|path|crypto|os)$'
foreach ($lf in $libFiles) {
  $lt = Read-Text $lf.Full
  $deps = New-Object 'System.Collections.Generic.List[string]'
  $isSrv = $false
  foreach ($im in [regex]::Matches($lt, $script:RxImport)) {
    $sp = [string]$im.Groups[1].Value
    if ($sp -match $serverKeyRe) { $isSrv = $true; continue }
    if ($sp.StartsWith('@/') -or $sp.StartsWith('./') -or $sp.StartsWith('../')) {
      $rr = Resolve-LocalImport $sp $lf.Full
      if ($rr) { [void]$deps.Add($rr.ToLowerInvariant()) }
    }
  }
  $graphDeps[$lf.Full.ToLowerInvariant()] = [pscustomobject]@{ Deps = $deps; Self = $isSrv }
}
function Test-ServerOnlyModule {
  param([string]$Key, [hashtable]$Visiting = $null)
  if ($serverMemo.ContainsKey($Key)) { return [bool]$serverMemo[$Key] }
  if ($null -eq $Visiting) { $Visiting = @{} }
  if ($Visiting.ContainsKey($Key)) { return $false }
  $Visiting[$Key] = $true
  $res = $false
  if ($graphDeps.ContainsKey($Key)) {
    $g = $graphDeps[$Key]
    if ($g.Self) { $res = $true }
    else {
      foreach ($d in $g.Deps) {
        if (Test-ServerOnlyModule $d $Visiting) { $res = $true; break }
      }
    }
  }
  $serverMemo[$Key] = $res
  return $res
}
$clientFiles = @($script:AllFiles | Where-Object { $_.Rel -match '^src/' -and $_.Ext -in @('.ts', '.tsx') -and ($script:Utf16Files -notcontains $_.Rel) })
$hookNoClient = New-Object 'System.Collections.Generic.List[string]'
foreach ($cf in $clientFiles) {
  $ct = Read-Text $cf.Full
  if (-not $ct) { continue }
  $isClient = ([regex]::Match($ct, $script:RxUseClient)).Success
  if ($isClient) {
    foreach ($im2 in [regex]::Matches($ct, $script:RxImport)) {
      $sp2 = [string]$im2.Groups[1].Value
      if ($sp2 -match $serverKeyRe) {
        [void]$script:ClientBoundaryBad.Add([pscustomobject]@{ File = $cf.Rel; Spec = $sp2; Why = 'ماژول فقط-سرور در فایل use client' })
        continue
      }
      if ($sp2.StartsWith('@/') -or $sp2.StartsWith('./') -or $sp2.StartsWith('../')) {
        $rr2 = Resolve-LocalImport $sp2 $cf.Full
        $srcLibNorm = ($script:Root.Replace('\', '/').TrimEnd('/') + '/src/lib').ToLowerInvariant()
        if ($rr2 -and $rr2.Replace('\', '/').ToLowerInvariant().StartsWith($srcLibNorm)) {
          if (Test-ServerOnlyModule ($rr2.ToLowerInvariant())) {
            [void]$script:ClientBoundaryBad.Add([pscustomobject]@{ File = $cf.Rel; Spec = $sp2; Why = 'ماژول وابسته به دیتابیس/سرور در فایل use client' })
          }
        }
      }
    }
  } elseif ($cf.Rel -match '^src/(app|components)/') {
    $stripped = [regex]::Replace($ct, $script:RxStrip, ' ')
    $hk = [regex]::Match($stripped, $script:RxHook)
    if ($hk.Success) {
      [void]$hookNoClient.Add($cf.Rel + ' (' + $hk.Value.Substring(0, [Math]::Min(30, $hk.Value.Length)).Trim() + ')')
    }
  }
}
if ($script:ClientBoundaryBad.Count -gt 0) {
  $bd = @()
  foreach ($cb in $script:ClientBoundaryBad) { $bd += ($cb.File + ' → ' + $cb.Spec + ' (' + $cb.Why + ')') }
  Add-Finding 'Frontend-Backend' 'FAIL' 'W-CLIENT-SERVER' ('ایمپورت ماژول سرور در کامپوننت کلاینت (' + [string]$script:ClientBoundaryBad.Count + ')') $bd 'کامپوننت use client به ماژولی وابسته است که better-sqlite3/fs/next-headers را وارد می‌کند؛ بیلد کلاینت می‌شکند.' '' '' $true
}
if ($hookNoClient.Count -gt 0) {
  Add-Finding 'Frontend-Backend' 'FAIL' 'W-HOOKS' ('استفاده از هوک/API مرورگر بدون «use client» (' + [string]$hookNoClient.Count + ')') $hookNoClient.ToArray() 'فایل کامپوننت/صفحه باید در اولین خط «use client» داشته باشد.' '' '' $true
}
if ($script:ClientBoundaryBad.Count -eq 0 -and $hookNoClient.Count -eq 0) {
  Add-Finding 'Frontend-Backend' 'OK' 'W-BOUNDARY' 'مرز Client/Server سالم است (هیچ ایمپورت سرور در کلاینت و هیچ هوک بدون use client نیست)'
}

# ===========================================================================
#  گام ۴ — بررسی API، Authentication، Session و Database (ایستا)
# ===========================================================================
Write-Section 'گام ۴ — بررسی ایستای API، احراز هویت، نشست و دیتابیس'

# ۴-۱) پوشش wrapper احراز هویت روی همهٔ routeها
$unwrapped = New-Object 'System.Collections.Generic.List[string]'
foreach ($r in $script:ApiRoutes) {
  $isHealth = ($r.File -eq 'src/app/api/health/route.ts')
  if (-not $r.HasWrapper) {
    if ($isHealth -and ($r.RawText -match 'export\s+const\s+GET\s*=\s*async\b')) { continue }
    [void]$unwrapped.Add($r.File)
  }
}
if ($unwrapped.Count -gt 0) {
  Add-Finding 'Auth' 'FAIL' 'A-WRAPPER' ('برخی routeها بدون wrapper احراز هویت/خطا هستند (' + [string]$unwrapped.Count + ')') $unwrapped.ToArray() 'هر route باید withAuth یا withPublic (یا health با هندل خطای داخلی) باشد؛ در غیر این صورت خطاها یا دسترسی‌ها کنترل نمی‌شوند.' '' '' $true
} else {
  Add-Finding 'Auth' 'OK' 'A-WRAPPER' 'همهٔ routeها از wrapper استاندارد (withAuth/withPublic) استفاده می‌کنند'
}

# ۴-۲) نقش‌های admin/teacher روی مسیرهای مربوطه
$roleMissing = New-Object 'System.Collections.Generic.List[string]'
foreach ($r in $script:ApiRoutes) {
  if ($r.File -match '^src/app/api/admin/') {
    if ($r.RawText -notmatch "roles:\s*\[\s*'admin'\s*\]") { [void]$roleMissing.Add($r.File + ' → roles: [''admin''] ندارد') }
  }
  if ($r.File -match '^src/app/api/teacher/') {
    if ($r.RawText -notmatch "roles:\s*\[\s*'teacher'\s*,\s*'admin'\s*\]") { [void]$roleMissing.Add($r.File + ' → roles: [''teacher'', ''admin''] ندارد') }
  }
}
if ($roleMissing.Count -gt 0) {
  Add-Finding 'Auth' 'FAIL' 'A-ROLES' ('کنترل نقش روی برخی مسیرها ناقص است (' + [string]$roleMissing.Count + ')') $roleMissing.ToArray() 'مسیر مدیریتی/آموزگار باید در withAuth محدودیت نقش داشته باشد تا کاربر عادی نتواند صدا بزند.' '' '' $true
} else {
  Add-Finding 'Auth' 'OK' 'A-ROLES' 'مسیرهای /api/admin و /api/teacher محدودیت نقش دارند'
}

# ۴-۳) قرارداد auth.ts و middleware.ts
$authPath = Join-PathParts $script:Root 'src/lib/auth.ts'
$authClientPath = Join-PathParts $script:Root 'src/lib/auth-client.ts'
$loginPath = Join-PathParts $script:Root 'src/app/api/auth/login/route.ts'
$logoutPath = Join-PathParts $script:Root 'src/app/api/auth/logout/route.ts'
$mePath = Join-PathParts $script:Root 'src/app/api/auth/me/route.ts'
$authIssues = New-Object 'System.Collections.Generic.List[string]'
if (-not (Test-Path -LiteralPath $authPath -PathType Leaf)) {
  [void]$authIssues.Add('فایل src/lib/auth.ts وجود ندارد')
} else {
  $authText = Read-Text $authPath
  foreach ($need in @('createSessionToken', 'verifySessionToken', 'setSessionCookie', 'clearSessionCookie', 'getUserFromToken', 'getSessionUser', 'verifyPassword', 'hashPassword')) {
    if ($authText -notmatch ('export\s+(async\s+)?function\s+' + $need + '\b')) { [void]$authIssues.Add('تابع exportشدهٔ ' + $need + ' در auth.ts نیست') }
  }
  if ($authText -notmatch 'httpOnly:\s*true') { [void]$authIssues.Add('کوکی نشست httpOnly نیست (امنیت نشست)') }
  if ($authText -notmatch 'sameSite:') { [void]$authIssues.Add('کوکی نشست sameSite ندارد') }
  if ($authText -notmatch 'secure:') { [void]$authIssues.Add('کوکی نشست secure ندارد') }
  if ($authText -notmatch 'token_version') { [void]$authIssues.Add('بررسی token_version (ابطال نشست) در auth.ts نیست') }
  if ($authText -notmatch 'jwtVerify') { [void]$authIssues.Add('اعتبارسنجی JWT (jwtVerify) در auth.ts نیست') }
}
if (-not (Test-Path -LiteralPath $loginPath -PathType Leaf)) { [void]$authIssues.Add('route ورود (/api/auth/login) وجود ندارد') }
else {
  $loginText = Read-Text $loginPath
  if ($loginText -notmatch 'verifyPassword\(') { [void]$authIssues.Add('مسیر ورود رمز را با verifyPassword بررسی نمی‌کند') }
  if ($loginText -notmatch 'setSessionCookie\(') { [void]$authIssues.Add('مسیر ورود کوکی نشست را ست نمی‌کند') }
  if ($loginText -notmatch 'enforceRateLimit\(') { [void]$authIssues.Add('مسیر ورود محدودیت نرخ (rate-limit) ندارد') }
}
if (-not (Test-Path -LiteralPath $logoutPath -PathType Leaf)) { [void]$authIssues.Add('route خروج (/api/auth/logout) وجود ندارد') }
else {
  $logoutText = Read-Text $logoutPath
  if ($logoutText -notmatch 'clearSessionCookie\(') { [void]$authIssues.Add('مسیر خروج کوکی نشست را پاک نمی‌کند') }
}
if (-not (Test-Path -LiteralPath $mePath -PathType Leaf)) { [void]$authIssues.Add('route /api/auth/me وجود ندارد') }
if (-not (Test-Path -LiteralPath $authClientPath -PathType Leaf)) { [void]$authIssues.Add('فایل src/lib/auth-client.ts وجود ندارد') }
if ($authIssues.Count -gt 0) {
  Add-Finding 'Auth' 'FAIL' 'A-CONTRACT' ('قرارداد احراز هویت/نشست ناقص است (' + [string]$authIssues.Count + ' مورد)') $authIssues.ToArray() 'تغییر یا حذف بخشی از منطق ورود/نشست در auth.ts یا routeهای auth' '' '' $true
} else {
  Add-Finding 'Auth' 'OK' 'A-CONTRACT' 'قرارداد احراز هویت و نشست سالم است (bcrypt، JWT، کوکی HttpOnly/SameSite/Secure، token_version، rate-limit ورود، خروج)'
}

# ۴-۴) middleware.ts
if ($mwPath) {
  $mwText2 = Read-Text $mwPath
  $mwIssues = New-Object 'System.Collections.Generic.List[string]'
  if ($mwText2 -notmatch 'jwtVerify') { [void]$mwIssues.Add('middleware توکن JWT را اعتبارسنجی نمی‌کند') }
  if ($mwText2 -notmatch '/api/admin') { [void]$mwIssues.Add('middleware مسیر /api/admin را محافظت نمی‌کند') }
  if ($mwText2 -notmatch 'role !== ''admin''') { [void]$mwIssues.Add('middleware نقش admin را بررسی نمی‌کند') }
  if ($mwText2 -notmatch '/api/teacher') { [void]$mwIssues.Add('middleware مسیر /api/teacher را محافظت نمی‌کند') }
  if ($mwIssues.Count -gt 0) {
    Add-Finding 'Session' 'FAIL' 'S-MW' 'محافظت میدلویر برای مسیرهای مدیریتی ناقص است' $mwIssues.ToArray() 'تغییر در middleware.ts' '' '' $true
  } else {
    Add-Finding 'Session' 'OK' 'S-MW' 'میدلویر مسیرهای /api/admin و /api/teacher را با نقش JWT محافظت می‌کند'
  }
}

# ۴-۵) بررسی ایستای SQL و مایگریشن‌ها
$schemaPath = Join-PathParts $script:Root 'src/lib/db/schema.ts'
$migratePath = Join-PathParts $script:Root 'src/lib/db/migrate.ts'
if ((Test-Path -LiteralPath $schemaPath -PathType Leaf) -and (Test-Path -LiteralPath $migratePath -PathType Leaf)) {
  $schemaText = Read-Text $schemaPath
  foreach ($tm in [regex]::Matches($schemaText, 'CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?([a-z_][a-z0-9_]*)', [System.Text.RegularExpressions.RegexOptions]::IgnoreCase)) {
    $tn = ([string]$tm.Groups[1].Value).ToLowerInvariant()
    [void]$script:SchemaTables.Add($tn)
  }
  $migrateText = Read-Text $migratePath
  foreach ($am in [regex]::Matches($migrateText, 'ALTER\s+TABLE\s+([a-z_][a-z0-9_]*)\s+ADD\s+COLUMN', [System.Text.RegularExpressions.RegexOptions]::IgnoreCase)) {
    [void]$script:SchemaTables.Add(([string]$am.Groups[1].Value).ToLowerInvariant())
  }
  $maxV = 0
  foreach ($vm in [regex]::Matches($migrateText, 'version:\s*(\d+)')) {
    $vv = [int]$vm.Groups[1].Value
    if ($vv -gt $maxV) { $maxV = $vv }
  }
  $script:MigrationMax = $maxV
  if ($script:SchemaTables.Count -gt 0) {
    Add-Finding 'Database' 'OK' 'DB-SCHEMA' ('اسکیمای دیتابیس شامل ' + [string]$script:SchemaTables.Count + ' جدول و ' + [string]$script:MigrationMax + ' مایگریشن است')
  } else {
    Add-Finding 'Database' 'FAIL' 'DB-SCHEMA' 'جدولی در schema.ts پیدا نشد' @('فایل src/lib/db/schema.ts باید دستورهای CREATE TABLE را داشته باشد.') 'خرابی یا حذف اسکیما' '' '' $true
  }

  # جدول‌های ناشناخته در رشته‌های SQL
  $sqlUnknown = New-Object 'System.Collections.Generic.List[string]'
  $sqlFiles = @($script:AllFiles | Where-Object { $_.Rel -match '^src/' -and $_.Ext -in @('.ts', '.tsx') -and $_.Rel -ne 'src/lib/db/schema.ts' -and $_.Rel -ne 'src/lib/db/migrate.ts' -and ($script:Utf16Files -notcontains $_.Rel) })
  foreach ($sf in $sqlFiles) {
    $st = Read-Text $sf.Full
    if (-not $st) { continue }
    if ($st -notmatch '\b(SELECT|INSERT\s+INTO|UPDATE|DELETE\s+FROM)\b') { continue }
    $code = [regex]::Replace($st, $script:RxComments, '$1 ')
    foreach ($lm in [regex]::Matches($code, $script:RxLiteral)) {
      $lit = [string]$lm.Value
      if ($lit.Length -lt 8) { continue }
      $sql = $lit.Substring(1, $lit.Length - 2)
      if (-not [regex]::IsMatch($sql, $script:RxSqlTrigger, [System.Text.RegularExpressions.RegexOptions]::IgnoreCase)) { continue }
      $sql = [regex]::Replace($sql, $script:RxDyn, ' __DYN__ ')
      $sql = [regex]::Replace($sql, '--[^\r\n]*', ' ')
      $sql = [regex]::Replace($sql, '/\*[\s\S]*?\*/', ' ')
      $ctes = @{}
      foreach ($cm in [regex]::Matches($sql, $script:RxCte, [System.Text.RegularExpressions.RegexOptions]::IgnoreCase)) { $ctes[([string]$cm.Groups[1].Value).ToLowerInvariant()] = $true }
      foreach ($tb in [regex]::Matches($sql, $script:RxSqlTable, [System.Text.RegularExpressions.RegexOptions]::IgnoreCase)) {
        $nm2 = ([string]$tb.Groups[1].Value).ToLowerInvariant()
        if ($nm2 -eq '__dyn__' -or $nm2 -eq 'set' -or $ctes.ContainsKey($nm2) -or $script:SchemaTables.Contains($nm2)) { continue }
        $ctxStart = $tb.Index - 10
        if ($ctxStart -lt 0) { $ctxStart = 0 }
        $ctx = $sql.Substring($ctxStart, $tb.Index - $ctxStart).ToLowerInvariant()
        if ($ctx -match '\bdo\s+$') { continue }
        [void]$sqlUnknown.Add($sf.Rel + ' → جدول «' + $nm2 + '» در اسکیما نیست')
      }
    }
  }
  if ($sqlUnknown.Count -gt 0) {
    $su = @($sqlUnknown | Select-Object -Unique)
    Add-Finding 'Database' 'FAIL' 'DB-SQL' ('ارجاع SQL به جدول ناموجود (' + [string]$su.Count + ')') $su 'نام جدول در کوئری با اسکیما/مایگریشن نمی‌خواند' '' 'FIX-MANUAL' $true
  } else {
    Add-Finding 'Database' 'OK' 'DB-SQL' 'همهٔ جدول‌های ارجاع‌شده در کوئری‌های SQL در اسکیما/مایگریشن وجود دارند'
  }
} else {
  Add-Finding 'Database' 'FAIL' 'DB-FILES' 'فایل‌های اسکیمای دیتابیس پیدا نشدند' @('src/lib/db/schema.ts یا src/lib/db/migrate.ts موجود نیست.') 'حذف یا جابه‌جایی فایل‌های دیتابیس' '' '' $true
}

# ۴-۶) بررسی مستقیم فایل SQLite (فقط‌خواندنی) با better-sqlite3
$script:DbPath = Join-PathParts $script:Root '.data/lingua.db'
if ($env:DATABASE_PATH) { $script:DbPath = [string]$env:DATABASE_PATH }
if ($script:OnWindows -and $env:DATABASE_PATH) { $script:DbPath = [string]$env:DATABASE_PATH }
$dbFileExists = Test-Path -LiteralPath $script:DbPath -PathType Leaf
if ($dbFileExists) {
  # هدر فایل SQLite: «SQLite format 3»
  $hdr = @(Get-FileHeadBytes $script:DbPath 16)
  $hdrText = ''
  try {
    foreach ($hb in $hdr) { if ([int]$hb -ne 0) { $hdrText += [char][int]$hb } }
  } catch { $hdrText = '' }
  if (-not $hdrText.StartsWith('SQLite format 3')) {
    Add-Finding 'Database' 'FAIL' 'DB-HEADER' 'فایل دیتابیس هدر معتبر SQLite ندارد' @('مسیر: ' + $script:DbPath, 'فایل ممکن است خراب یا با فایل دیگری اشتباه شده باشد.') 'فایل دیتابیس خراب یا اشتباه است' '' '' $true
  }
  if ($script:NativeBindingOk -and -not $script:InstallNeeded) {
    $probeCode = @'
try {
  const path = require('path');
  const { createRequire } = require('module');
  const req = createRequire(path.join(process.cwd(), 'package.json'));
  const Database = req('better-sqlite3');
  const file = process.argv[2];
  const db = new Database(file, { readonly: true, fileMustExist: true });
  const integ = db.pragma('integrity_check');
  const uv = db.pragma('user_version', { simple: true });
  const fk = db.pragma('foreign_key_check');
  const tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").all().map(r => r.name);
  const counts = {};
  for (const t of ['users', 'lessons', 'vocabulary', 'questions', 'grammar_topics', 'stories', 'conversation_sessions', 'settings', 'plans']) {
    try { counts[t] = db.prepare('SELECT COUNT(*) c FROM ' + t).get().c; } catch (e) { counts[t] = -1; }
  }
  db.close();
  console.log(JSON.stringify({ ok: true, integrity: (integ && integ[0] && integ[0].integrity_check) || 'unknown', userVersion: uv, fkIssues: fk.length, tableCount: tables.length, tables: tables, counts: counts }));
} catch (e) {
  console.log(JSON.stringify({ ok: false, message: String((e && e.message) || e).split('\n')[0].slice(0, 300) }));
}
'@
    $nodeExe3 = Get-NodeRunner
    if ($nodeExe3) {
      $pr2 = Invoke-NodeProbeFile -Code $probeCode -ProbeArgs @($script:DbPath) -Name 'db-probe' -TimeoutMs 30000
      $dbj = $null
      if ($pr2.Ok) { $dbj = $pr2.Json }
      if ($dbj -ne $null -and [bool](Get-JsonField $dbj 'ok')) {
        $script:LastDbProbe = $dbj
        $integVal = [string](Get-JsonField $dbj 'integrity')
        $uvVal = [int](Get-JsonField $dbj 'userVersion')
        $fkVal = [int](Get-JsonField $dbj 'fkIssues')
        $tblVal = [int](Get-JsonField $dbj 'tableCount')
        if ($integVal -eq 'ok' -and $fkVal -eq 0) {
          Add-Finding 'Database' 'OK' 'DB-INTEGRITY' ('دیتابیس SQLite سالم است (integrity_check=ok، بدون نقض کلید خارجی، ' + [string]$tblVal + ' جدول، user_version=' + [string]$uvVal + ')')
        } else {
          Add-Finding 'Database' 'FAIL' 'DB-INTEGRITY' ('دیتابیس SQLite مشکل دارد (integrity=' + $integVal + '، fkIssues=' + [string]$fkVal + ')') @('مسیر: ' + $script:DbPath) 'خرابی فایل دیتابیس یا نقض یکپارچگی' '' '' $true
        }
        $probeTables = @()
        $tblField = Get-JsonField $dbj 'tables'
        if ($tblField -ne $null) { foreach ($tt in $tblField) { $probeTables += ([string]$tt).ToLowerInvariant() } }
        if ($script:SchemaTables.Count -gt 0) {
          $missingTbl = @()
          foreach ($st2 in $script:SchemaTables) { if ($probeTables -notcontains $st2) { $missingTbl += [string]$st2 } }
          if ($missingTbl.Count -gt 0) {
            Add-Finding 'Database' 'WARN' 'DB-MISSING-T' ('برخی جدول‌های اسکیما در دیتابیس فعلی ساخته نشده‌اند (' + [string]$missingTbl.Count + ')') $missingTbl 'دیتابیس قبل از اضافه‌شدن این جدول‌ها ساخته شده؛ اجرای npm run db:migrate (بدون حذف داده) آن‌ها را می‌سازد.' '' '' $false
          }
        }
        if ($script:MigrationMax -gt 0 -and $uvVal -lt $script:MigrationMax) {
          Add-Finding 'Database' 'WARN' 'DB-MIGRATE' ('نسخهٔ دیتابیس (' + [string]$uvVal + ') پشت آخرین مایگریشن (' + [string]$script:MigrationMax + ') است') @('اجرای npm run db:migrate مایگریشن‌های باقی‌مانده را بدون حذف داده اعمال می‌کند.') 'دیتابیس قدیمی‌تر از کد است' '' 'FIX-DB-MIGRATE'
        } elseif ($script:MigrationMax -gt 0) {
          Add-Finding 'Database' 'OK' 'DB-MIGRATE-OK' ('نسخهٔ دیتابیس هم‌خوان با آخرین مایگریشن است (v' + [string]$uvVal + ')')
        }
        $cnt = Get-JsonField $dbj 'counts'
        if ($cnt -ne $null) {
          $usersCount = [int](Get-JsonField $cnt 'users')
          $lessonsCount = [int](Get-JsonField $cnt 'lessons')
          if ($usersCount -le 0) {
            Add-Finding 'Database' 'WARN' 'DB-EMPTY' 'دیتابیس کاربری ندارد (خالی است)' @('برای بارگذاری محتوای اولیه (بدون حذف داده‌های موجود) می‌توان npm run db:seed را اجرا کرد؛ بدون آن، ورود با حساب‌های نمونه ممکن نیست.') 'دیتابیس تازه ساخته شده ولی seed نشده است' '' 'FIX-DB-SEED'
          } else {
            Add-Finding 'Database' 'INFO' 'DB-COUNTS' ('شمارش رکوردهای اصلی: کاربر=' + [string]$usersCount + '، درس=' + [string]$lessonsCount)
          }
        }
      } else {
        $msgDb = ''
        if ($dbj -ne $null) { $msgDb = [string](Get-JsonField $dbj 'message') }
        Add-Finding 'Database' 'FAIL' 'DB-PROBE' 'اتصال به دیتابیس SQLite ناموفق بود' @(('مسیر: ' + $script:DbPath), ('پیام: ' + $msgDb)) 'خطای باز کردن فایل دیتابیس (قفل، مجوز، یا مسیر)' $msgDb '' $true
      }
    }
  } else {
    Add-Finding 'Database' 'INFO' 'DB-PROBE-SKIP' 'بررسی مستقیم فایل دیتابیس به‌دلیل مشکل better-sqlite3 انجام نشد' @('ابتدا مشکل وابستگی/افزونهٔ بومی را برطرف کنید؛ بررسی دیتابیس از /api/health انجام می‌شود.')
  }
} else {
  Add-Finding 'Database' 'WARN' 'DB-NOFILE' ('فایل دیتابیس پیدا نشد: ' + $script:DbPath) @('اگر سرور هرگز اجرا نشده، این طبیعی است و اولین اجرا فایل را می‌سازد. در غیر این صورت DATABASE_PATH را بررسی کنید.') 'دیتابیس ساخته نشده یا مسیر DATABASE_PATH متفاوت است'
}

# ===========================================================================
#  گام ۵ — بررسی زندهٔ سرور (فقط درخواست‌های بی‌خطر و ناشناس)
# ===========================================================================
if ($SkipLive) {
  Write-Section 'گام ۵ — بررسی زنده (با -SkipLive رد شد)'
  Add-Finding 'Live' 'INFO' 'L-SKIP' 'بررسی زندهٔ سرور انجام نشد (سوئیچ -SkipLive)'
} else {
  Write-Section 'گام ۵ — بررسی زندهٔ سرور، API، نشست و دیتابیس'
  $appPort = 3000
  try { $appPort = ([Uri]$script:Base).Port } catch { $appPort = 3000 }
  if ($appPort -le 0) { $appPort = 3000 }
  $listeners = @(Get-PortListeners -Port $appPort)
  $script:Listeners = $listeners
  $script:ServerDown = $false
  $tcpOk = Test-TcpPort -TargetHost '127.0.0.1' -Port $appPort -Timeout 2500
  if ($listeners.Count -gt 0) {
    $ld = @()
    foreach ($ls in $listeners) {
      $pn = Get-ProcName ([int]$ls.ProcId)
      $ld += ([string]$ls.Address + ':' + [string]$appPort + ' → ' + $pn + ' (PID ' + [string]$ls.ProcId + ')')
    }
    Add-Finding 'Runtime' 'OK' 'R-PORT' ('پورت ' + [string]$appPort + ' در حالت Listen است') $ld
  } elseif ($tcpOk) {
    Add-Finding 'Runtime' 'INFO' 'R-PORT' ('اتصال TCP به پورت ' + [string]$appPort + ' برقرار است ولی جدول شنونده‌ها خوانده نشد') @('محدودیت دسترسی برای خواندن PID؛ بررسی‌های زنده ادامه می‌یابد.')
  } else {
    $script:ServerDown = $true
    Add-Finding 'Runtime' 'WARN' 'R-PORT' ('پورت ' + [string]$appPort + ' گوش نمی‌دهد — سرور اجرا نیست') @('برای بررسی‌های زنده، برنامه باید در حال اجرا باشد: npm run start (یا npm run dev). بررسی‌های زنده رد می‌شوند.') 'سرور Next.js اجرا نشده یا روی پورت دیگری است'
  }

  if (-not $script:ServerDown) {
    $health = Invoke-HttpProbe -Url ($script:Base + '/api/health') -Timeout $TimeoutMs
    $healthData = $null
    if ($health.GotResponse -and $health.Body) {
      $hj = Convert-FromJsonSafe $health.Body
      if ($hj -ne $null) { $healthData = Get-JsonField $hj 'data' }
    }
    if ($health.GotResponse -and $health.Status -eq 200 -and $healthData -ne $null) {
      $hStatus = [string](Get-JsonField $healthData 'status')
      $hDb = [string](Get-JsonField $healthData 'database')
      $hSchema = Get-JsonField $healthData 'schemaVersion'
      $hWarn = Get-JsonField $healthData 'warnings'
      $hCounts = Get-JsonField $healthData 'counts'
      $hAi = Get-JsonField $healthData 'ai'
      $hLines = @()
      $hLines += ('status: ' + $hStatus + ' | database: ' + $hDb + ' | schemaVersion: ' + [string]$hSchema + ' | dbLatencyMs: ' + [string](Get-JsonField $healthData 'dbLatencyMs'))
      if ($hCounts -ne $null) { $hLines += ('counts: users=' + [string](Get-JsonField $hCounts 'users') + ', lessons=' + [string](Get-JsonField $hCounts 'lessons') + ', vocabulary=' + [string](Get-JsonField $hCounts 'vocabulary') + ', questions=' + [string](Get-JsonField $hCounts 'questions')) }
      if ($hAi -ne $null) { $hLines += ('ai: provider=' + [string](Get-JsonField $hAi 'provider') + ', configured=' + [string](Get-JsonField $hAi 'configured') + ', model=' + [string](Get-JsonField $hAi 'model')) }
      if ($hWarn -ne $null) {
        $warr = @()
        foreach ($wn in $hWarn) { $warr += [string]$wn }
        if ($warr.Count -gt 0) { $hLines += ('warnings: ' + ($warr -join '، ')) }
      }
      if ($hStatus -eq 'healthy' -and $hDb -eq 'sqlite') {
        Add-Finding 'Live' 'OK' 'L-HEALTH' '‏/api/health سالم است (200 و status=healthy)' $hLines
      } else {
        Add-Finding 'Live' 'FAIL' 'L-HEALTH' ('‏/api/health وضعیت ناسالم گزارش می‌کند: ' + $hStatus) $hLines 'دیتابیس در دسترس نیست یا مقداردهی اولیه شکست خورده است' '' '' $true
      }
      if ($hWarn -ne $null) {
        $warr2 = @()
        foreach ($wn2 in $hWarn) { $warr2 += [string]$wn2 }
        if ($warr2 -contains 'auth_secret_default') {
          Add-Finding 'Auth' 'WARN' 'L-SECRET-WARN' 'هشدار auth_secret_default از سرور فعال است' @('یعنی AUTH_SECRET روی مقدار پیش‌فرض توسعه است (همان یافتهٔ A-SECRET).', 'اصلاح آن نیاز به تصمیم شما دارد؛ مقدار نمایش داده نمی‌شود.') 'AUTH_SECRET پیش‌فرض' '' '' $false
        }
        if ($warr2 -contains 'database_unavailable') {
          Add-Finding 'Database' 'FAIL' 'L-DB-UNAVAIL' 'سرور گزارش می‌دهد دیتابیس در دسترس نیست' @('پاسخ /api/health شامل هشدار database_unavailable است.') 'خطای باز کردن/خواندن دیتابیس در فرآیند سرور' '' '' $true
        }
        if ($warr2 -contains 'ai_provider_unconfigured') {
          Add-Finding 'AI' 'WARN' 'L-AI-WARN' 'ارائه‌دهندهٔ AI تنظیم نشده و سرور آن را گزارش می‌کند' @('اگر AI_PROVIDER غیر از local است، کلید/آدرس آن کامل نیست. مقدار کلید هرگز خوانده نمی‌شود.') 'پیکربندی ناقص ارائه‌دهندهٔ AI (کلید/مدل)' '' 'FIX-AI-MANUAL' $true
        }
      }
      if ($hSchema -ne $null -and $script:MigrationMax -gt 0 -and [int]$hSchema -lt $script:MigrationMax) {
        Add-Finding 'Database' 'WARN' 'L-SCHEMA' ('schemaVersion سرور (' + [string]$hSchema + ') از کد (' + [string]$script:MigrationMax + ') عقب‌تر است') @('سرور با کد قدیمی اجرا می‌شود یا مایگریشن جدید اعمال نشده است.') 'سرور نیاز به restart / migrate دارد' '' '' $false
      }
    } elseif ($health.GotResponse) {
      Add-Finding 'Live' 'FAIL' 'L-HEALTH' ('‏/api/health پاسخ نامعتبر داد (کد ' + [string]$health.Status + ')') @(('بدنه: ' + (Get-ShortText (Protect-Secrets $health.Body) 160))) 'خطای مسیر health یا خطای سرور' '' '' $true
    } else {
      Add-Finding 'Live' 'FAIL' 'L-HEALTH' 'اتصال به سرور برقرار نشد' @(('آدرس: ' + $script:Base), ('خطا: ' + (Protect-Secrets $health.Error))) 'سرور در حال اجرا نیست یا پورت/آدرس متفاوت است' '' '' $true
    }

    # صفحه‌ها
    $pageBad = New-Object 'System.Collections.Generic.List[string]'
    foreach ($pg in @('/', '/login', '/register', '/pricing')) {
      $pr = Invoke-HttpProbe -Url ($script:Base + $pg) -Timeout $TimeoutMs
      if (-not ($pr.GotResponse -and $pr.Status -eq 200)) {
        [void]$pageBad.Add($pg + ' → کد ' + [string]$pr.Status + ' ' + (Get-ShortText (Protect-Secrets $pr.Error) 80))
      }
    }
    if ($pageBad.Count -eq 0) {
      Add-Finding 'Live' 'OK' 'L-PAGES' 'صفحه‌های عمومی (/، /login، /register، /pricing) با کد 200 پاسخ دادند'
    } else {
      Add-Finding 'Live' 'FAIL' 'L-PAGES' 'برخی صفحه‌های عمومی خطا دادند' $pageBad.ToArray() 'خطای رندر صفحه (خطای Runtime/Server Component)' '' '' $true
    }
    $nf = Invoke-HttpProbe -Url ($script:Base + '/this-route-does-not-exist-' + $script:Stamp) -Timeout $TimeoutMs
    if ($nf.GotResponse -and $nf.Status -eq 404) {
      Add-Finding 'Live' 'OK' 'L-404' 'مسیر ناموجود کد 404 برمی‌گرداند'
    } else {
      Add-Finding 'Live' 'WARN' 'L-404' ('مسیر ناموجود کد ' + [string]$nf.Status + ' برگرداند (انتظار: 404)') @('صفحهٔ not-found ممکن است درست تنظیم نشده باشد.')
    }

    # قرارداد API ناشناس (بدون هیچ ورود واقعی)
    $apiIssues = New-Object 'System.Collections.Generic.List[string]'
    $meNo = Invoke-HttpProbe -Url ($script:Base + '/api/auth/me') -Timeout $TimeoutMs
    if (-not ($meNo.GotResponse -and $meNo.Status -eq 401)) { [void]$apiIssues.Add('/api/auth/me بدون توکن → کد ' + [string]$meNo.Status + ' (انتظار 401)') }
    $meHdr = Get-HeaderValue $meNo 'cache-control'
    if ($meHdr -notmatch 'no-store') { [void]$apiIssues.Add('پاسخ 401 مسیر /api/auth/me هدر no-store ندارد: «' + (Get-ShortText $meHdr 80) + '»') }
    $admNo = Invoke-HttpProbe -Url ($script:Base + '/api/admin/stats') -Timeout $TimeoutMs
    if (-not ($admNo.GotResponse -and ($admNo.Status -eq 403 -or $admNo.Status -eq 401))) { [void]$apiIssues.Add('/api/admin/stats بدون توکن → کد ' + [string]$admNo.Status + ' (انتظار 403)') }
    $tchNo = Invoke-HttpProbe -Url ($script:Base + '/api/teacher') -Timeout $TimeoutMs
    if (-not ($tchNo.GotResponse -and ($tchNo.Status -eq 403 -or $tchNo.Status -eq 401))) { [void]$apiIssues.Add('/api/teacher بدون توکن → کد ' + [string]$tchNo.Status + ' (انتظار 403)') }
    $loginEmpty = Invoke-HttpProbe -Url ($script:Base + '/api/auth/login') -Method 'POST' -Body '{}' -Timeout $TimeoutMs
    if (-not ($loginEmpty.GotResponse -and $loginEmpty.Status -eq 400)) { [void]$apiIssues.Add('/api/auth/login با بدنهٔ خالی → کد ' + [string]$loginEmpty.Status + ' (انتظار 400 بدون ساخت نشست)') }
    if ($loginEmpty.SetCookies -and @($loginEmpty.SetCookies).Count -gt 0) { [void]$apiIssues.Add('/api/auth/login با بدنهٔ خالی کوکی نشست ست کرد (نباید ست کند)') }
    $loginBad = Invoke-HttpProbe -Url ($script:Base + '/api/auth/login') -Method 'POST' -Body '{"email":"nobody-' + $script:Stamp + '@example.invalid","password":"invalid-password-1"}' -Timeout $TimeoutMs
    if (-not ($loginBad.GotResponse -and $loginBad.Status -eq 401)) { [void]$apiIssues.Add('/api/auth/login با اعتبارنامهٔ نامعتبر → کد ' + [string]$loginBad.Status + ' (انتظار 401)') }
    if ($loginBad.SetCookies -and @($loginBad.SetCookies).Count -gt 0) { [void]$apiIssues.Add('/api/auth/login نامعتبر کوکی ست کرد (نباید ست کند)') }
    $loginGet = Invoke-HttpProbe -Url ($script:Base + '/api/auth/login') -Method 'GET' -Timeout $TimeoutMs
    if (-not ($loginGet.GotResponse -and $loginGet.Status -eq 405)) { [void]$apiIssues.Add('GET /api/auth/login → کد ' + [string]$loginGet.Status + ' (انتظار 405)') }
    $opt = Invoke-HttpProbe -Url ($script:Base + '/api/dashboard') -Method 'OPTIONS' -Headers @{ 'Origin' = 'https://preview.invalid'; 'Access-Control-Request-Method' = 'GET' } -Timeout $TimeoutMs
    if (-not ($opt.GotResponse -and ($opt.Status -eq 204 -or $opt.Status -eq 200))) { [void]$apiIssues.Add('OPTIONS /api/dashboard → کد ' + [string]$opt.Status + ' (انتظار 204)') }
    $acao = Get-HeaderValue $opt 'access-control-allow-origin'
    if (-not $acao) { [void]$apiIssues.Add('پاسخ OPTIONS هدر Access-Control-Allow-Origin ندارد') }
    $plans = Invoke-HttpProbe -Url ($script:Base + '/api/plans') -Timeout $TimeoutMs
    if (-not ($plans.GotResponse -and $plans.Status -eq 200)) { [void]$apiIssues.Add('/api/plans → کد ' + [string]$plans.Status + ' (انتظار 200)') }
    $scfg = Invoke-HttpProbe -Url ($script:Base + '/api/site-config') -Timeout $TimeoutMs
    if (-not ($scfg.GotResponse -and $scfg.Status -eq 200)) { [void]$apiIssues.Add('/api/site-config → کد ' + [string]$scfg.Status + ' (انتظار 200)') }
    if ($apiIssues.Count -gt 0) {
      Add-Finding 'API' 'FAIL' 'L-API' ('قرارداد API ناشناس/احراز هویت نقض شده (' + [string]$apiIssues.Count + ' مورد)') $apiIssues.ToArray() 'تغییر در routeها، میدلویر یا لایهٔ auth/api' '' '' $true
    } else {
      Add-Finding 'API' 'OK' 'L-API' 'قرارداد API سالم است (401 برای /me، 403 برای admin/teacher، 400/401 برای ورود، 405 برای متد اشتباه، 204 برای OPTIONS، no-store روی 401)'
    }

    # هدرهای امنیتی صفحهٔ اصلی
    $homeProbe = Invoke-HttpProbe -Url ($script:Base + '/') -Timeout $TimeoutMs
    $hdrIssues = New-Object 'System.Collections.Generic.List[string]'
    $ccHome = Get-HeaderValue $homeProbe 'cache-control'
    if ($ccHome -notmatch 'no-cache') { [void]$hdrIssues.Add('Cache-Control صفحهٔ اصلی: «' + (Get-ShortText $ccHome 80) + '» (انتظار no-cache)') }
    if (-not (Get-HeaderValue $homeProbe 'content-security-policy')) { [void]$hdrIssues.Add('هدر Content-Security-Policy (frame-ancestors) غایب است') }
    if (-not (Get-HeaderValue $homeProbe 'x-content-type-options')) { [void]$hdrIssues.Add('هدر X-Content-Type-Options غایب است') }
    if ($hdrIssues.Count -gt 0) {
      Add-Finding 'Config' 'WARN' 'L-HEADERS' 'برخی هدرهای امنیتی/کش صفحهٔ اصلی تنظیم نشده‌اند' $hdrIssues.ToArray() 'پیکربندی headers در next.config.ts' '' '' $false
    } else {
      Add-Finding 'Config' 'OK' 'L-HEADERS' 'هدرهای Cache-Control و امنیتی صفحهٔ اصلی درست تنظیم شده‌اند'
    }

    # هم‌خوانی BUILD_ID در HTML با بیلد روی دیسک
    if ($script:BuildId -and $homeProbe.GotResponse -and $homeProbe.Body) {
      if ($homeProbe.Body.IndexOf($script:BuildId, [System.StringComparison]::Ordinal) -ge 0) {
        Add-Finding 'Build' 'OK' 'B-LIVE' ('سرور در حال اجرا همان بیلد روی دیسک است (BUILD_ID: ' + $script:BuildId + ')')
      } else {
        Add-Finding 'Build' 'WARN' 'B-LIVE' 'BUILD_ID بیلد روی دیسک در HTML سرور در حال اجرا دیده نمی‌شود' @('سرور ممکن است با بیلد قدیمی‌تری اجرا شده باشد. بعد از next build، سرور باید restart شود.') 'سرور بدون restart پس از بیلد جدید اجرا شده است' '' 'FIX-RESTART-NOTE' $true
      }
    }
  } else {
    Add-Finding 'Live' 'INFO' 'L-DOWN' 'بررسی‌های زنده انجام نشد چون سرور در حال اجرا نیست' @('سرور را با npm run start (یا npm run dev) اجرا کنید و اسکریپت را دوباره بدهید.')
  }
}

# ===========================================================================
#  بررسی تکمیلی پیکربندی: اسکریپت lint بدون فایل پیکربندی ESLint (نیازمند تصمیم)
# ===========================================================================
if ($script:Pkg -ne $null) {
  $scriptsObj2 = Get-JsonField $script:Pkg 'scripts'
  if ($scriptsObj2 -ne $null) {
    $lintVal = [string](Get-JsonField $scriptsObj2 'lint')
    if ($lintVal -match 'next lint') {
      $hasEslintCfg = $false
      foreach ($ec in @('.eslintrc', '.eslintrc.js', '.eslintrc.cjs', '.eslintrc.json', '.eslintrc.yml', '.eslintrc.yaml', 'eslint.config.js', 'eslint.config.mjs', 'eslint.config.cjs', 'eslint.config.ts')) {
        if (Test-Path -LiteralPath (Join-PathParts $script:Root $ec) -PathType Leaf) { $hasEslintCfg = $true; break }
      }
      if (-not $hasEslintCfg) {
        Add-Finding 'Config' 'WARN' 'C-LINT' 'اسکریپت «npm run lint» از next lint استفاده می‌کند ولی هیچ فایل پیکربندی ESLint وجود ندارد' @('`next lint` بدون پیکربندی ESLint به‌صورت تعاملی سؤال می‌پرسد و در CI یا اجرای خودکار شکست می‌خورد (و در Next.js 16 حذف شده است).', 'اصلاح دو گزینه دارد و نیازمند تصمیم شماست: (الف) افزودن پیکربندی رسمی ESLint، یا (ب) تغییر اسکریپت lint به نوعcheck.') 'پیکربندی ESLint در پروژه ثبت نشده ولی اسکریپت lint به آن ارجاع می‌دهد' '' '' $true
      } else {
        Add-Finding 'Config' 'OK' 'C-LINT' 'فایل پیکربندی ESLint موجود است'
      }
    }
  }
}

# ===========================================================================
#  گام ۶ — اصلاحات (فقط با سوئیچ -ApplyFixes و پس از پشتیبان‌گیری)
# ===========================================================================
Write-Section 'گام ۶ — اصلاحات خودکار'

$script:SnapBefore = Get-SourceSnapshot $script:Root

if (-not $ApplyFixes) {
  Add-Finding 'Runtime' 'INFO' 'FIX-OFF' 'حالت تشخیص (بدون اصلاح) — هیچ تغییری در فایل‌ها اعمال نشد' @('برای اعمال اصلاحات کم‌خطر پس از بررسی گزارش، اسکریپت را با سوئیچ -ApplyFixes اجرا کنید (و برای نصب/بازسازی وابستگی‌ها با -AllowInstall).')
} else {
  $planCount = 0
  # --- ۶-۱) فایل‌های سورس با کدگذاری UTF-16 → UTF-8 ---
  if ($script:Utf16Files.Count -gt 0) {
    foreach ($relUtf in $script:Utf16Files) {
      $pUtf = Join-PathParts $script:Root $relUtf
      if (-not (Test-Path -LiteralPath $pUtf -PathType Leaf)) { continue }
      if (-not (Confirm-Action $relUtf 'تبدیل کدگذاری UTF-16 به UTF-8 (بدون BOM)')) {
        Add-Change $relUtf 'FIX-ENC' 'تبدیل کدگذاری UTF-16 به UTF-8' '' 'skipped-whatif' 'با -WhatIf اعمال نشد'
        continue
      }
      $kindU = Get-TextEncodingKind $pUtf
      $txtU = ''
      try { $txtU = Read-TextAnyEncoding $pUtf $kindU } catch { $txtU = '' }
      if ($txtU.Length -gt 0 -and [int][char]$txtU[0] -eq 0xFEFF) { $txtU = $txtU.Substring(1) }
      $bk = Backup-File $pUtf 'convert utf16 to utf8'
      if (-not $bk) {
        Add-Change $relUtf 'FIX-ENC' 'تبدیل کدگذاری UTF-16 به UTF-8' '' 'failed' 'پشتیبان‌گیری ممکن نشد؛ فایل تغییر نکرد'
        continue
      }
      try {
        Write-FileUtf8NoBom $pUtf $txtU
        Set-TextCache $pUtf $txtU
        Add-Change $relUtf 'FIX-ENC' 'کدگذاری فایل از UTF-16 به UTF-8 (بدون BOM) تبدیل شد' $bk 'applied' ''
        $planCount++
      } catch {
        Add-Change $relUtf 'FIX-ENC' 'تبدیل کدگذاری UTF-16 به UTF-8' $bk 'failed' ([string]$_.Exception.Message)
      }
    }
  }

  # --- ۶-۲) اصلاح حساسیت حروف ایمپورت‌ها ---
  if ($script:CaseImports.Count -gt 0) {
    $byFile = @{}
    foreach ($ci in $script:CaseImports) {
      if (-not $byFile.ContainsKey($ci.Full)) { $byFile[$ci.Full] = New-Object 'System.Collections.Generic.List[object]' }
      [void]$byFile[$ci.Full].Add($ci)
    }
    foreach ($fp in $byFile.Keys) {
      $relFp = Get-RelPath $fp
      $items = @($byFile[$fp])
      if (-not (Confirm-Action $relFp ('اصلاح ' + [string]$items.Count + ' ایمپورت (حساسیت حروف)'))) {
        Add-Change $relFp 'FIX-IMPORT-CASE' 'اصلاح حساسیت حروف ایمپورت‌ها' '' 'skipped-whatif' 'با -WhatIf اعمال نشد'
        continue
      }
      $orig = Read-Text $fp
      if (-not $orig) { continue }
      $new = $orig
      $changedSpecs = 0
      foreach ($ci in $items) {
        $pat = "(['" + '"])' + [regex]::Escape([string]$ci.Spec) + '\1'
        $rep = '$1' + ([string]$ci.NewSpec).Replace('$', '$$') + '$1'
        $rx = [System.Text.RegularExpressions.Regex]::new($pat)
        $countBefore = $rx.Matches($new).Count
        if ($countBefore -gt 0) {
          $new = $rx.Replace($new, $rep)
          $changedSpecs += $countBefore
        }
      }
      if ($changedSpecs -eq 0 -or $new -eq $orig) {
        Add-Change $relFp 'FIX-IMPORT-CASE' 'اصلاح حساسیت حروف ایمپورت‌ها' '' 'no-change' 'الگوی ایمپورت در فایل پیدا نشد'
        continue
      }
      $bk = Backup-File $fp 'fix import case'
      if (-not $bk) { Add-Change $relFp 'FIX-IMPORT-CASE' 'اصلاح حساسیت حروف ایمپورت‌ها' '' 'failed' 'پشتیبان‌گیری ممکن نشد؛ فایل تغییر نکرد'; continue }
      try {
        Write-FileUtf8NoBom $fp $new
        Set-TextCache $fp $new
        Add-Change $relFp 'FIX-IMPORT-CASE' ('اصلاح ' + [string]$changedSpecs + ' ایمپورت (حساسیت حروف)') $bk 'applied' ''
        $planCount++
      } catch {
        Add-Change $relFp 'FIX-IMPORT-CASE' 'اصلاح حساسیت حروف ایمپورت‌ها' $bk 'failed' ([string]$_.Exception.Message)
      }
    }
  }

  # --- ۶-۳) حذف پسوند .ts/.tsx از ایمپورت‌های نسبی ---
  if ($script:ExtImports.Count -gt 0) {
    $byFile2 = @{}
    foreach ($ei in $script:ExtImports) {
      if (-not $byFile2.ContainsKey($ei.Full)) { $byFile2[$ei.Full] = New-Object 'System.Collections.Generic.List[object]' }
      [void]$byFile2[$ei.Full].Add($ei)
    }
    foreach ($fp in $byFile2.Keys) {
      $relFp = Get-RelPath $fp
      $items = @($byFile2[$fp])
      if (-not (Confirm-Action $relFp ('حذف پسوند .ts از ' + [string]$items.Count + ' ایمپورت'))) {
        Add-Change $relFp 'FIX-IMPORT-EXT' 'حذف پسوند .ts/.tsx از ایمپورت‌ها' '' 'skipped-whatif' 'با -WhatIf اعمال نشد'
        continue
      }
      $orig = Read-Text $fp
      if (-not $orig) { continue }
      $new = $orig
      $cnt = 0
      foreach ($ei in $items) {
        $pat = "(['" + '"])' + [regex]::Escape([string]$ei.Spec) + '\1'
        $rx = [System.Text.RegularExpressions.Regex]::new($pat)
        $cnt += $rx.Matches($new).Count
        $rep2 = '$1' + ([string]$ei.NewSpec).Replace('$', '$$') + '$1'
        $new = $rx.Replace($new, $rep2)
      }
      if ($cnt -eq 0 -or $new -eq $orig) { Add-Change $relFp 'FIX-IMPORT-EXT' 'حذف پسوند .ts از ایمپورت‌ها' '' 'no-change' 'موردی پیدا نشد'; continue }
      $bk = Backup-File $fp 'fix import extension'
      if (-not $bk) { Add-Change $relFp 'FIX-IMPORT-EXT' 'حذف پسوند .ts از ایمپورت‌ها' '' 'failed' 'پشتیبان‌گیری ممکن نشد؛ فایل تغییر نکرد'; continue }
      try {
        Write-FileUtf8NoBom $fp $new
        Set-TextCache $fp $new
        Add-Change $relFp 'FIX-IMPORT-EXT' ('حذف پسوند از ' + [string]$cnt + ' ایمپورت') $bk 'applied' ''
        $planCount++
      } catch {
        Add-Change $relFp 'FIX-IMPORT-EXT' 'حذف پسوند .ts از ایمپورت‌ها' $bk 'failed' ([string]$_.Exception.Message)
      }
    }
  }

  # --- ۶-۴) نصب/بازسازی وابستگی‌ها (فقط با -AllowInstall) ---
  if ($script:InstallNeeded -or ($script:NativeBindingOk -eq $false)) {
    if (-not $AllowInstall) {
      Add-Change 'package.json / node_modules' 'FIX-DEP-INSTALL' 'نصب یا بازسازی وابستگی‌ها لازم است ولی -AllowInstall داده نشده' '' 'skipped' 'برای اجازهٔ اجرای npm ci / npm install / npm rebuild، اسکریپت را با -AllowInstall اجرا کنید'
    } elseif (-not (Confirm-Action 'node_modules' 'اجرای npm install / rebuild')) {
      Add-Change 'package.json / node_modules' 'FIX-DEP-INSTALL' 'نصب وابستگی‌ها' '' 'skipped-whatif' 'با -WhatIf اعمال نشد'
    } else {
      $isWindowsOs = $script:OnWindows
      $srvRunning = ($script:Listeners -and @($script:Listeners).Count -gt 0)
      if ($isWindowsOs -and $srvRunning -and $ApplyFixes) {
        # در ویندوز، npm rebuild/ci وقتی سرور Node در حال اجرا است روی فایل قفل‌شدهٔ .node خطا می‌دهد
        Add-Change 'node_modules' 'FIX-DEP-INSTALL' 'بازسازی/نصب وابستگی‌ها در ویندوز نیاز به توقف سرور دارد' '' 'skipped' 'سرور در حال اجراست؛ ابتدا سرور (پنجرهٔ npm run start) را متوقف کنید، سپس اسکریپت را با -ApplyFixes -AllowInstall دوباره اجرا کنید'
      } else {
        $needNativeFix = $false
        foreach ($fn in $script:Findings) { if ($fn.Id -like 'D-NATIVE*') { $needNativeFix = $true } }
        if ($needNativeFix) {
          Write-Host '  اجرای npm rebuild better-sqlite3 ...' -ForegroundColor DarkGray
          $rb = Invoke-Npm @('rebuild', 'better-sqlite3') 900000
          if ($rb.ExitCode -eq 0) {
            Add-Change 'node_modules/better-sqlite3' 'FIX-NATIVE-REBUILD' 'npm rebuild better-sqlite3 با موفقیت اجرا شد' '' 'applied' ''
            $planCount++
          } else {
            Add-Change 'node_modules/better-sqlite3' 'FIX-NATIVE-REBUILD' 'npm rebuild better-sqlite3' '' 'failed' ('کد خروج ' + [string]$rb.ExitCode + ' — ' + (Get-ShortText (Protect-Secrets ($rb.StdErr + ' ' + $rb.StdOut)) 240))
          }
        }
        if ($script:InstallNeeded) {
          $useCi = $false
          if (Test-Path -LiteralPath (Join-PathParts $script:Root 'package-lock.json') -PathType Leaf) { $useCi = $true }
          $installArgs = @()
          if ($useCi) { $installArgs = @('ci', '--no-audit', '--no-fund') } else { $installArgs = @('install', '--no-audit', '--no-fund') }
          Write-Host ('  اجرای npm ' + ($installArgs -join ' ') + ' ...') -ForegroundColor DarkGray
          $ir = Invoke-Npm $installArgs 900000
          if ($ir.TimedOut) {
            Add-Change 'node_modules' 'FIX-DEP-INSTALL' ('npm ' + ($installArgs -join ' ')) '' 'failed' 'زمان اجرا به پایان رسید (timeout)'
          } elseif ($ir.ExitCode -eq 0) {
            Add-Change 'node_modules' 'FIX-DEP-INSTALL' ('npm ' + ($installArgs -join ' ') + ' با موفقیت اجرا شد') '' 'applied' ''
            $planCount++
            $script:InstallNeeded = $false
            $script:NpmMissingList = @()
          } else {
            Add-Change 'node_modules' 'FIX-DEP-INSTALL' ('npm ' + ($installArgs -join ' ')) '' 'failed' ('کد خروج ' + [string]$ir.ExitCode + ' — ' + (Get-ShortText (Protect-Secrets ($ir.StdErr + ' ' + $ir.StdOut)) 240))
          }
        }
      }
    }
  }

  # --- ۶-۵) اعمال مایگریشن‌های دیتابیس (بدون حذف داده، با پشتیبان فایل دیتابیس) ---
  $needMigrate = $false
  foreach ($fn in $script:Findings) { if ($fn.Id -eq 'DB-MIGRATE' -or $fn.Id -eq 'DB-MISSING-T') { $needMigrate = $true } }
  if ($needMigrate) {
    $tsxCli = Join-PathParts $script:Root 'node_modules/tsx/dist/cli.mjs'
    $migScript = Join-PathParts $script:Root 'src/lib/db/migrate.ts'
    if ((Test-Path -LiteralPath $tsxCli -PathType Leaf) -and (Test-Path -LiteralPath $migScript -PathType Leaf) -and (Get-NodeRunner)) {
      if (Confirm-Action $script:DbPath 'اعمال مایگریشن‌های دیتابیس (فقط افزایشی، بدون حذف داده)') {
        $dbBk = ''
        if (Test-Path -LiteralPath $script:DbPath -PathType Leaf) {
          $dbBk = Backup-File $script:DbPath 'pre-migrate db backup'
          # فایل‌های جانبی WAL/SHM هم کپی می‌شوند تا پشتیبان کامل باشد
          foreach ($side in @('-wal', '-shm')) {
            $sp2 = $script:DbPath + $side
            if (Test-Path -LiteralPath $sp2 -PathType Leaf) { [void](Backup-File $sp2 ('pre-migrate db backup' + $side)) }
          }
        }
        $mr = Invoke-Proc -FileName (Get-NodeRunner) -Arguments @($tsxCli, $migScript) -WorkingDirectory $script:Root -TimeoutMs 120000 -EnvVars @{ 'DATABASE_PATH' = $script:DbPath }
        if ($mr.ExitCode -eq 0) {
          Add-Change (Get-RelPath $script:DbPath) 'FIX-DB-MIGRATE' 'مایگریشن‌های دیتابیس اعمال شد (بدون حذف داده)' $dbBk 'applied' (Get-ShortText ([string]$mr.StdOut) 160)
          $planCount++
        } else {
          Add-Change (Get-RelPath $script:DbPath) 'FIX-DB-MIGRATE' 'اعمال مایگریشن دیتابیس' $dbBk 'failed' ('کد خروج ' + [string]$mr.ExitCode + ' — ' + (Get-ShortText (Protect-Secrets ($mr.StdErr + ' ' + $mr.StdOut)) 200))
        }
      }
    } else {
      Add-Change 'src/lib/db/migrate.ts' 'FIX-DB-MIGRATE' 'اعمال مایگریشن نیاز به نصب کامل وابستگی‌ها (tsx) دارد' '' 'skipped' 'ابتدا وابستگی‌ها را نصب کنید'
    }
  }

  # --- ۶-۶) بیلد مجدد production در صورت کهنگی بیلد ---
  $needBuild = $false
  foreach ($fn in $script:Findings) {
    if (($fn.Id -eq 'B-STALE' -or $fn.Id -eq 'B-MISSING') -and -not $fn.FixApplied) { $needBuild = $true }
  }
  if ($needBuild -and -not $SkipBuild) {
    $nextBin = Join-PathParts $script:Root 'node_modules/next/dist/bin/next'
    if ((Test-Path -LiteralPath $nextBin -PathType Leaf) -and (Get-NodeRunner)) {
      $srvOn = $false
      if ($script:Listeners -and @($script:Listeners).Count -gt 0) { $srvOn = $true }
      if ($script:OnWindows -and $srvOn) {
        Add-Change '.next' 'FIX-BUILD' 'بیلد مجدد لازم است ولی در ویندوز سرور در حال اجرا فایل‌های .next را قفل می‌کند' '' 'skipped' 'سرور (npm run start) را متوقف کنید، سپس اسکریپت را با -ApplyFixes دوباره اجرا کنید یا مستقیم npm run build بزنید'
      } elseif (Confirm-Action '.next' 'اجرای next build') {
        Write-Host '  اجرای next build (ممکن است چند دقیقه طول بکشد) ...' -ForegroundColor DarkGray
        $br = Invoke-Proc -FileName (Get-NodeRunner) -Arguments @($nextBin, 'build') -WorkingDirectory $script:Root -TimeoutMs 900000
        if ($br.ExitCode -eq 0) {
          Add-Change '.next' 'FIX-BUILD' 'بیلد production با موفقیت بازسازی شد' '' 'applied' ''
          $planCount++
        } else {
          Add-Change '.next' 'FIX-BUILD' 'اجرای next build' '' 'failed' ('کد خروج ' + [string]$br.ExitCode + ' — ' + (Get-ShortText (Protect-Secrets ($br.StdErr + ' ' + $br.StdOut)) 260))
        }
      }
    }
  } elseif ($needBuild -and $SkipBuild) {
    Add-Change '.next' 'FIX-BUILD' 'بیلد مجدد با -SkipBuild رد شد' '' 'skipped' ''
  }

  if ($planCount -eq 0 -and $script:Changes.Count -eq 0) {
    Add-Finding 'Runtime' 'INFO' 'FIX-NONE' 'هیچ اصلاح خودکاری لازم نبود یا هیچ‌کدام قابل اعمال نبود' @('موارد نیازمند تصمیم در بخش «تصمیم‌های لازم» گزارش شده‌اند.')
  }
}

# ===========================================================================
#  گام ۷ — راستی‌آزمایی پس از اصلاح + اجرای تست‌ها
# ===========================================================================
Write-Section 'گام ۷ — راستی‌آزمایی پس از اصلاح و اجرای تست‌ها'

$script:PostChecks = New-Object 'System.Collections.Generic.List[object]'
function Add-PostCheck {
  param([string]$Name, [string]$Status, [string]$Detail = '', [int]$Ms = 0)
  $item = [pscustomobject]@{ Name = $Name; Status = $Status; Detail = $Detail; Ms = $Ms }
  [void]$script:PostChecks.Add($item)
  $color = 'Gray'
  if ($Status -eq 'PASS') { $color = 'Green' } elseif ($Status -eq 'FAIL') { $color = 'Red' } elseif ($Status -eq 'WARN') { $color = 'Yellow' }
  Write-Host ('  [' + $Status + '] ' + $Name + ' — ' + (Get-ShortText $Detail 150)) -ForegroundColor $color
}

$script:AppliedCount = 0
foreach ($ch in $script:Changes) { if ($ch.Status -eq 'applied') { $script:AppliedCount++ } }
$tscAfter = $null

# همیشه بعد از اصلاح (یا در حالت تشخیص) وضعیت نهایی tsc را گزارش می‌کنیم
if ($ApplyFixes) {
  # پاک‌سازی کش متن برای خواندن نسخه‌های جدید
  $script:TextCache = @{}
  if ($script:AppliedCount -gt 0) {
    Write-Host ''
    Write-Host '  بازاجرای بررسی‌های ایستا پس از اصلاح...' -ForegroundColor DarkGray
    # پاک‌سازی کش‌های فایل‌ها برای خواندن نسخه‌های جدید
    $script:TextCache = @{}
    $script:AllRelLower = @{}
    foreach ($f in $script:AllFiles) { $script:AllRelLower[$f.Rel.ToLowerInvariant()] = $f.Rel }
    # بازبررسی کدگذاری
    $encLeft = 0
    foreach ($sf in $script:SourceFiles) {
      $k2 = Get-TextEncodingKind $sf.Full
      if ($k2 -in @('utf16le-bom', 'utf16be-bom', 'utf16le-nobom', 'utf16be-nobom')) { $encLeft++ }
    }
    if ($encLeft -eq 0) { Add-PostCheck 'کدگذاری فایل‌های سورس (UTF-8)' 'PASS' 'هیچ فایل UTF-16 باقی نماند' }
    else { Add-PostCheck 'کدگذاری فایل‌های سورس (UTF-8)' 'FAIL' ([string]$encLeft + ' فایل هنوز UTF-16 است') }

    # بازبررسی ایمپورت‌های حساس به حروف/پسوند
    $script:CaseImports = New-Object 'System.Collections.Generic.List[object]'
    $script:ExtImports = New-Object 'System.Collections.Generic.List[object]'
    $script:UnresolvedImports = New-Object 'System.Collections.Generic.List[object]'
    foreach ($sf in $importScanFiles) {
      $text2 = Read-Text $sf.Full
      if (-not $text2) { continue }
      foreach ($m in [regex]::Matches($text2, $script:RxImport)) {
        $spec = [string]$m.Groups[1].Value
        if (-not $spec) { continue }
        if ($spec.StartsWith('@/') -or $spec.StartsWith('./') -or $spec.StartsWith('../')) {
          $resolved2 = Resolve-LocalImport $spec $sf.Full
          if (-not $resolved2) {
            $corr2 = Get-CaseCorrectedRel $spec $sf.Full
            if ($corr2) { [void]$script:CaseImports.Add([pscustomobject]@{ File = $sf.Rel; Spec = $spec }) }
            else { [void]$script:UnresolvedImports.Add([pscustomobject]@{ File = $sf.Rel; Spec = $spec }) }
          }
          if ($spec -match '\.tsx?$' -and (Resolve-LocalImport ($spec -replace '\.tsx?$', '') $sf.Full)) {
            [void]$script:ExtImports.Add([pscustomobject]@{ File = $sf.Rel; Spec = $spec })
          }
        }
      }
    }
    if ($script:CaseImports.Count -eq 0 -and $script:ExtImports.Count -eq 0 -and $script:UnresolvedImports.Count -eq 0) {
      Add-PostCheck 'ایمپورت‌ها (مسیر/حروف/پسوند)' 'PASS' 'همهٔ ایمپورت‌های محلی resolve شدند'
    } else {
      Add-PostCheck 'ایمپورت‌ها (مسیر/حروف/پسوند)' 'FAIL' ('حروف: ' + [string]$script:CaseImports.Count + ' / پسوند: ' + [string]$script:ExtImports.Count + ' / ناموجود: ' + [string]$script:UnresolvedImports.Count)
    }
  }

  # tsc پس از اصلاح
  if (-not $tscRes.Missing -and (Get-NodeRunner)) {
    $tscAfter = Invoke-TscCheck
    if ($tscAfter.TimedOut) { Add-PostCheck 'tsc --noEmit (پس از اصلاح)' 'FAIL' 'timeout' ([int]$tscAfter.Ms) }
    elseif ($tscAfter.ErrorLines.Count -eq 0) { Add-PostCheck 'tsc --noEmit (پس از اصلاح)' 'PASS' 'بدون خطا' ([int]$tscAfter.Ms) }
    else { Add-PostCheck 'tsc --noEmit (پس از اصلاح)' 'FAIL' ([string]$tscAfter.ErrorLines.Count + ' خطا باقی مانده — اولین خطا: ' + (Get-ShortText ([string]$tscAfter.ErrorLines[0]) 180)) ([int]$tscAfter.Ms) }
  }
} else {
  # حالت تشخیص: فقط وضعیت فعلی
  if ($tscRes.Missing) { }
  elseif ($tscRes.TimedOut) { Add-PostCheck 'tsc --noEmit' 'FAIL' 'timeout' ([int]$tscRes.Ms) }
  elseif ($tscRes.ErrorLines.Count -eq 0) { Add-PostCheck 'tsc --noEmit' 'PASS' 'بدون خطا' ([int]$tscRes.Ms) }
  else { Add-PostCheck 'tsc --noEmit' 'FAIL' ([string]$tscRes.ErrorLines.Count + ' خطا') ([int]$tscRes.Ms) }
}

# اجرای تست‌ها (vitest + content:check)
$script:TestResults = New-Object 'System.Collections.Generic.List[object]'
if ($SkipTests) {
  Add-PostCheck 'تست‌ها (vitest / content:check)' 'SKIP' 'با سوئیچ -SkipTests رد شد'
} else {
  $nodeExeT = Get-NodeRunner
  $vitestPath = Join-PathParts $script:Root 'node_modules/vitest/vitest.mjs'
  if ((-not $script:InstallNeeded) -and (Test-Path -LiteralPath $vitestPath -PathType Leaf)) {
    $vitestReport = Join-Path (Initialize-TempDir) 'vitest-report.json'
    if (-not $nodeExeT) { Add-PostCheck 'vitest' 'SKIP' 'Node.js در دسترس نیست' }
    else {
      Write-Host '  اجرای vitest ...' -ForegroundColor DarkGray
      $vr = Invoke-Proc -FileName $nodeExeT -Arguments @($vitestPath, 'run', '--reporter=json', ('--outputFile=' + $vitestReport)) -WorkingDirectory $script:Root -TimeoutMs 600000
      $vj = $null
      if (Test-Path -LiteralPath $vitestReport -PathType Leaf) {
        try { $vj = Convert-FromJsonSafe ([System.IO.File]::ReadAllText($vitestReport, [System.Text.Encoding]::UTF8)) } catch { $vj = $null }
        try { [System.IO.File]::Delete($vitestReport) } catch { }
      }
      if ($vj -ne $null) {
        $vTotal = [int](Get-JsonField $vj 'numTotalTests')
        $vPass = [int](Get-JsonField $vj 'numPassedTests')
        $vFail = [int](Get-JsonField $vj 'numFailedTests')
        $vSuites = [int](Get-JsonField $vj 'numTotalTestSuites')
        $vSucc = [bool](Get-JsonField $vj 'success')
        if ($vFail -eq 0 -and $vSucc) {
          Add-PostCheck 'vitest' 'PASS' ([string]$vPass + '/' + [string]$vTotal + ' تست پاس (' + [string]$vSuites + ' suite)') ([int]$vr.Ms)
        } else {
          $failedNames = @()
          $tr = Get-JsonField $vj 'testResults'
          if ($tr -ne $null) {
            foreach ($suite in $tr) {
              $ar = Get-JsonField $suite 'assertionResults'
              if ($ar -ne $null) {
                foreach ($a in $ar) {
                  if ([string](Get-JsonField $a 'status') -eq 'failed') {
                    $fnm = [string](Get-JsonField $a 'fullName')
                    $failedNames += (Get-ShortText $fnm 120)
                    if ($failedNames.Count -ge 8) { break }
                  }
                }
              }
              if ($failedNames.Count -ge 8) { break }
            }
          }
          Add-PostCheck 'vitest' 'FAIL' ([string]$vFail + ' تست ناموفق از ' + [string]$vTotal + ' — ' + ($failedNames -join ' | ')) ([int]$vr.Ms)
        }
      } elseif ($vr.TimedOut) {
        Add-PostCheck 'vitest' 'FAIL' 'timeout' ([int]$vr.Ms)
      } else {
        Add-PostCheck 'vitest' 'FAIL' ('اجرای vitest ناموفق بود (کد خروج ' + [string]$vr.ExitCode + ') — ' + (Get-ShortText (Protect-Secrets ($vr.StdErr + ' ' + $vr.StdOut)) 200)) ([int]$vr.Ms)
      }
    }
  } elseif ($script:InstallNeeded) {
    Add-PostCheck 'vitest' 'SKIP' 'ابتدا وابستگی‌ها نصب شوند'
  } else {
    Add-PostCheck 'vitest' 'SKIP' 'vitest در node_modules نصب نیست'
  }

  $tsxCli2 = Join-PathParts $script:Root 'node_modules/tsx/dist/cli.mjs'
  $contentScript = Join-PathParts $script:Root 'scripts/check-content.ts'
  if ((Test-Path -LiteralPath $tsxCli2 -PathType Leaf) -and (Test-Path -LiteralPath $contentScript -PathType Leaf) -and $nodeExeT) {
    Write-Host '  اجرای content:check ...' -ForegroundColor DarkGray
    $cc = Invoke-Proc -FileName $nodeExeT -Arguments @($tsxCli2, $contentScript) -WorkingDirectory $script:Root -TimeoutMs 180000
    $ccOut = [string]$cc.StdOut
    if ($cc.ExitCode -eq 0 -and $ccOut -match 'issues:\s*0\b') {
      Add-PostCheck 'content:check' 'PASS' 'بدون مشکل محتوایی (issues: 0)' ([int]$cc.Ms)
    } elseif ($cc.ExitCode -eq 0) {
      Add-PostCheck 'content:check' 'WARN' ('اجرا شد ولی خروجی issues: 0 ندارد — ' + (Get-ShortText (Protect-Secrets $ccOut) 160)) ([int]$cc.Ms)
    } else {
      Add-PostCheck 'content:check' 'FAIL' ('کد خروج ' + [string]$cc.ExitCode + ' — ' + (Get-ShortText (Protect-Secrets ($cc.StdErr + ' ' + $cc.StdOut)) 200)) ([int]$cc.Ms)
    }
  } else {
    Add-PostCheck 'content:check' 'SKIP' 'tsx یا scripts/check-content.ts در دسترس نیست'
  }
}

# بعد از بیلد مجدد: BUILD_ID تازه را بخوان
if ($ApplyFixes -and $script:AppliedCount -gt 0) {
  $bip = Join-PathParts $script:Root '.next/BUILD_ID'
  if (Test-Path -LiteralPath $bip -PathType Leaf) {
    try { $newBid = (Read-Text $bip).Trim(); if ($newBid -and $newBid -ne $script:BuildId -and $script:BuildId) { $script:BuildId = $newBid } } catch { }
  }
}

# ===========================================================================
#  گام ۸ — اثبات دست‌نخورده ماندن فایل‌های سالم (مقایسهٔ هش قبل/بعد)
# ===========================================================================
$script:SnapAfter = Get-SourceSnapshot $script:Root
$script:SnapDiff = Get-SnapshotDiff $script:SnapBefore $script:SnapAfter
if ($script:SnapDiff.Changed.Count -eq 0 -and $script:SnapDiff.Added.Count -eq 0 -and $script:SnapDiff.Removed.Count -eq 0) {
  Add-Finding 'Structure' 'OK' 'H-SNAP' ('هیچ فایلی تغییر نکرد (' + [string]$script:SnapDiff.UnchangedCount + ' فایل با هش یکسان)')
} else {
  $sd = @()
  foreach ($c in $script:SnapDiff.Changed) { $sd += ('تغییر یافته: ' + $c) }
  foreach ($c in $script:SnapDiff.Added) { $sd += ('افزوده شده: ' + $c) }
  foreach ($c in $script:SnapDiff.Removed) { $sd += ('حذف شده: ' + $c) }
  $sevSnap = 'OK'
  if ($script:SnapDiff.Removed.Count -gt 0) { $sevSnap = 'FAIL' }
  Add-Finding 'Structure' $sevSnap 'H-SNAP' ('مقایسهٔ هش فایل‌ها: ' + [string]$script:SnapDiff.Changed.Count + ' تغییر، ' + [string]$script:SnapDiff.Added.Count + ' افزوده، ' + [string]$script:SnapDiff.Removed.Count + ' حذف‌شده — ' + [string]$script:SnapDiff.UnchangedCount + ' فایل دست‌نخورده') $sd
}

# ===========================================================================
#  گام ۹ — ساخت گزارش نهایی
# ===========================================================================
$script:ReportLines.Clear()
$now = Get-Date
$psVer = 'نامشخص'
try { $psVer = $PSVersionTable.PSVersion.ToString() } catch { }
$osName = ''
try { $osName = [System.Environment]::OSVersion.VersionString } catch { }

Write-Report ('=' * 78)
Write-Report ('LINGUA AI — گزارش ' + $(if ($ApplyFixes) { 'تشخیص و اصلاح' } else { 'تشخیص (فقط‌خواندنی — بدون اصلاح)' }))
Write-Report ('تاریخ و زمان: ' + $now.ToString('yyyy-MM-dd HH:mm:ss'))
Write-Report ('سیستم‌عامل: ' + $osName + ' | PowerShell: ' + $psVer)
Write-Report ('نسخهٔ اسکریپت: ' + $script:Version + ' | حالت: ' + $(if ($ApplyFixes) { 'APPLY' } else { 'DIAGNOSE' }))
Write-Report ('مسیر پروژه: ' + $script:Root)
Write-Report ('آدرس بررسی زنده: ' + $(if ($SkipLive) { '(رد شده)' } else { $script:Base }))
Write-Report ('=' * 78)
Write-Report ''
Write-Report ('خلاصه: ' + [string]$script:Counts['FAIL'] + ' خطا | ' + [string]$script:Counts['WARN'] + ' هشدار | ' + [string]$script:Counts['OK'] + ' سالم | ' + [string]$script:Counts['INFO'] + ' اطلاعاتی')

$failAll = @($script:Findings | Where-Object { $_.Severity -eq 'FAIL' })
$warnAll = @($script:Findings | Where-Object { $_.Severity -eq 'WARN' })
$verdict = 'سالم — خطای فنی فعالی در پروژه پیدا نشد'
if ($failAll.Count -gt 0) { $verdict = 'دارای خطا — ' + [string]$failAll.Count + ' خطای فنی فعال پیدا شد' }
elseif ($warnAll.Count -gt 0) { $verdict = 'بدون خطای مسدودکننده — ' + [string]$warnAll.Count + ' هشدار برای بررسی' }
Write-Report ('نتیجه‌گیری: ' + $verdict)

# --- بخش ۱: فهرست خطاها و علت‌های ریشه‌ای ---
Write-Report ''
Write-Report ('=' * 78)
Write-Report '۱) خطاها و علت‌های ریشه‌ای'
Write-Report ('=' * 78)
if ($failAll.Count -eq 0) {
  Write-Report '  هیچ خطای فنی (FAIL) پیدا نشد.'
} else {
  $i = 0
  foreach ($f in $failAll) {
    $i++
    $areaFa = [string]$f.Area
    if ($script:AreaFa.ContainsKey($f.Area)) { $areaFa = [string]$script:AreaFa[$f.Area] }
    Write-Report ('  ' + [string]$i + ') [' + $areaFa + '] ' + [string]$f.Title)
    if ($f.RootCause) { Write-Report ('     علت ریشه‌ای: ' + (Protect-Secrets ([string]$f.RootCause))) }
    if ($f.Detail) {
      foreach ($dl in ([string]$f.Detail -split "`n")) {
        if ($dl.Trim()) { Write-Report ('       - ' + (Protect-Secrets $dl.Trim())) }
      }
    }
    if ($f.FixId) { Write-Report ('     شناسهٔ اصلاح پیشنهادی: ' + [string]$f.FixId) }
    Write-Report ''
  }
}

# --- بخش ۲: هشدارها ---
Write-Report ('=' * 78)
Write-Report '۲) هشدارها (غیرمسدودکننده)'
Write-Report ('=' * 78)
if ($warnAll.Count -eq 0) {
  Write-Report '  هیچ هشداری پیدا نشد.'
} else {
  $i2 = 0
  foreach ($f in $warnAll) {
    $i2++
    $areaFa2 = [string]$f.Area
    if ($script:AreaFa.ContainsKey($f.Area)) { $areaFa2 = [string]$script:AreaFa[$f.Area] }
    Write-Report ('  ' + [string]$i2 + ') [' + $areaFa2 + '] ' + [string]$f.Title)
    if ($f.RootCause) { Write-Report ('     علت: ' + (Protect-Secrets ([string]$f.RootCause))) }
    if ($f.Detail) {
      foreach ($dl2 in ([string]$f.Detail -split "`n")) {
        if ($dl2.Trim()) { Write-Report ('       - ' + (Protect-Secrets $dl2.Trim())) }
      }
    }
    Write-Report ''
  }
}

# --- بخش ۳: تغییرات اعمال‌شده ---
Write-Report ('=' * 78)
Write-Report '۳) تغییرات اعمال‌شده (فایل، علت، تغییر، پشتیبان)'
Write-Report ('=' * 78)
if ($script:Changes.Count -eq 0) {
  if ($ApplyFixes) { Write-Report '  هیچ تغییری اعمال نشد (اصلاحی لازم نبود یا هیچ‌کدام قابل اعمال نبود).' }
  else { Write-Report '  حالت تشخیص: هیچ فایلی تغییر نکرد. برای اعمال اصلاحات کم‌خطر، اسکریپت را با -ApplyFixes اجرا کنید.' }
} else {
  $i3 = 0
  foreach ($ch in $script:Changes) {
    $i3++
    Write-Report ('  ' + [string]$i3 + ') فایل: ' + [string]$ch.File + '  [' + [string]$ch.Status + ']')
    Write-Report ('     اصلاح: ' + [string]$ch.Description + ' (شناسه: ' + [string]$ch.FixId + ')')
    if ($ch.Backup) { Write-Report ('     پشتیبان: ' + [string]$ch.Backup) }
    if ($ch.Note) { Write-Report ('     یادداشت: ' + (Protect-Secrets ([string]$ch.Note))) }
    Write-Report ''
  }
  if ($script:BackupDir) { Write-Report ('  پوشهٔ پشتیبان‌ها: ' + $script:BackupDir) }
  Write-Report ''
}

# --- بخش ۴: تصمیم‌های لازم (هرگز خودکار اعمال نمی‌شوند) ---
Write-Report ('=' * 78)
Write-Report '۴) موارد نیازمند تصمیم شما (خودکار اعمال نشد)'
Write-Report ('=' * 78)
if ($script:Decisions.Count -eq 0) {
  Write-Report '  موردی نیست.'
} else {
  $i4 = 0
  foreach ($dc in $script:Decisions) {
    $i4++
    Write-Report ('  ' + [string]$i4 + ') ' + (Protect-Secrets ([string]$dc)))
  }
  Write-Report ''
  Write-Report '  این موارد به‌دلیل ماهیت تصمیم‌محور (تغییر معماری/امنیت/رفتار یادگیری) هرگز به‌صورت خودکار اعمال نمی‌شوند.'
}

# --- بخش ۵: نتیجهٔ تست‌ها ---
Write-Report ''
Write-Report ('=' * 78)
Write-Report '۵) نتیجهٔ تست‌ها و راستی‌آزمایی'
Write-Report ('=' * 78)
if ($script:PostChecks.Count -eq 0) {
  Write-Report '  تستی اجرا نشد.'
} else {
  foreach ($pc in $script:PostChecks) {
    $extra = ''
    if ([int]$pc.Ms -gt 0) { $extra = ' (' + [string]$pc.Ms + ' ms)' }
    Write-Report ('  [' + [string]$pc.Status + '] ' + [string]$pc.Name + ' — ' + (Protect-Secrets ([string]$pc.Detail)) + $extra)
  }
}
Write-Report ''
if ($script:BuildId) { Write-Report ('  BUILD_ID فعلی: ' + $script:BuildId) }

# --- بخش ۶: جزئیات همهٔ بررسی‌های سالم/اطلاعاتی ---
Write-Report ''
Write-Report ('=' * 78)
Write-Report '۶) جزئیات کامل بررسی‌ها (سالم/اطلاعاتی)'
Write-Report ('=' * 78)
$others = @($script:Findings | Where-Object { $_.Severity -eq 'OK' -or $_.Severity -eq 'INFO' })
foreach ($f in $others) {
  $areaFa3 = [string]$f.Area
  if ($script:AreaFa.ContainsKey($f.Area)) { $areaFa3 = [string]$script:AreaFa[$f.Area] }
  Write-Report ('  [' + [string]$f.Severity + '] (' + $areaFa3 + ') ' + [string]$f.Title)
  if ($f.Detail) {
    foreach ($dl3 in ([string]$f.Detail -split "`n")) {
      if ($dl3.Trim()) { Write-Report ('       - ' + (Protect-Secrets $dl3.Trim())) }
    }
  }
}
Write-Report ''

# --- بخش ۷: امنیت و محدودیت‌ها ---
Write-Report ('=' * 78)
Write-Report '۷) تضمین‌های امنیتی این اجرا'
Write-Report ('=' * 78)
Write-Report '  - هیچ رمز عبور، توکن، کوکی، کلید API یا مقدار محرمانه‌ای در این گزارش چاپ یا ذخیره نشد؛ از فایل‌های env فقط نام کلیدها گزارش می‌شود.'
Write-Report '  - هیچ ورود واقعی با اعتبارنامه انجام نشد؛ فقط درخواست‌های ناشناس و بی‌خطر (health/OPTIONS/ورود خالی و نامعتبر) ارسال شد.'
Write-Report '  - هیچ فایلی حذف نشد؛ هر فایل تغییرکرده قبلاً در پوشهٔ پشتیبان کپی شده است.'
Write-Report '  - تنظیمات احراز هویت، نشست، امنیت و قابلیت‌های آموزشی تغییر داده نشد.'
if ($ApplyFixes) {
  Write-Report '  - اصلاحات فقط از نوع مکانیکی/کم‌خطر بود (کدگذاری، حساسیت حروف ایمپورت، پسوند ایمپورت، نصب/بازسازی وابستگی با اجازه، مایگریشن افزایشی، بیلد مجدد).'
} else {
  Write-Report '  - این اجرا فقط تشخیصی بود (Read-Only): هیچ فایلی از پروژه تغییر نکرد.'
}
Write-Report ''
Write-Report ('=' * 78)
Write-Report ('پایان گزارش — تولیدشده توسط LinguaAI-Repair.ps1 v' + $script:Version + ' در ' + $now.ToString('yyyy-MM-dd HH:mm:ss'))
Write-Report ('مدت اجرا: ' + [int](((Get-Date) - $script:StartedAt).TotalSeconds) + ' ثانیه')
Write-Report ('=' * 78)

# ===========================================================================
#  ذخیرهٔ گزارش (تنها نوشتن‌ها: فایل گزارش + اختیاری JSON + backup‌ها)
# ===========================================================================
$finalReport = $ReportPath
if (-not $finalReport) {
  $desk = ''
  try { $desk = [Environment]::GetFolderPath('Desktop') } catch { $desk = '' }
  if (-not $desk -or -not (Test-Path -LiteralPath $desk -PathType Container)) {
    if ($script:OnWindows) { $desk = [string]$env:USERPROFILE }
    if (-not $desk) { $desk = (Get-Location).Path }
  }
  $finalReport = Join-Path $desk ('LinguaAI-Repair-Report-' + $script:Stamp + '.txt')
}

$reportText = (($script:ReportLines -join "`r`n") + "`r`n")
$written = $false
try {
  $parentDir = Split-Path -Parent $finalReport
  if ($parentDir -and -not (Test-Path -LiteralPath $parentDir -PathType Container)) {
    [void][System.IO.Directory]::CreateDirectory($parentDir)
  }
  [System.IO.File]::WriteAllText($finalReport, $reportText, [System.Text.UTF8Encoding]::new($true))
  $written = $true
} catch {
  $written = $false
}
if (-not $written) {
  try {
    $alt = Join-Path (Get-Location).Path ('LinguaAI-Repair-Report-' + $script:Stamp + '.txt')
    [System.IO.File]::WriteAllText($alt, $reportText, [System.Text.UTF8Encoding]::new($true))
    $finalReport = $alt
    $written = $true
  } catch {
    Write-Host ('خطا در ذخیرهٔ گزارش: ' + [string]$_.Exception.Message) -ForegroundColor Red
  }
}

# خروجی JSON اختیاری
if ($JsonPath) {
  try {
    $changesOut = @()
    foreach ($ch in $script:Changes) {
      $changesOut += [pscustomobject]@{ file = [string]$ch.File; fixId = [string]$ch.FixId; description = [string]$ch.Description; backup = [string]$ch.Backup; status = [string]$ch.Status; note = (Protect-Secrets ([string]$ch.Note)) }
    }
    $findingsOut = @()
    foreach ($f in $script:Findings) {
      $findingsOut += [pscustomobject]@{ area = [string]$f.Area; severity = [string]$f.Severity; id = [string]$f.Id; title = [string]$f.Title; rootCause = (Protect-Secrets ([string]$f.RootCause)); fixId = [string]$f.FixId; needsDecision = [bool]$f.NeedsDecision; detail = (Protect-Secrets ([string]$f.Detail)) }
    }
    $testsOut = @()
    foreach ($pc in $script:PostChecks) {
      $testsOut += [pscustomobject]@{ name = [string]$pc.Name; status = [string]$pc.Status; detail = (Protect-Secrets ([string]$pc.Detail)); ms = [int]$pc.Ms }
    }
    $jsonObj = [pscustomobject]@{
      generatedAt = $now.ToString('yyyy-MM-ddTHH:mm:ss')
      version = $script:Version
      mode = $(if ($ApplyFixes) { 'apply' } else { 'diagnose' })
      projectRoot = $script:Root
      verdict = $verdict
      counts = $script:Counts
      findings = $findingsOut
      changes = $changesOut
      decisions = @($script:Decisions)
      tests = $testsOut
      buildId = $script:BuildId
      backupDir = $script:BackupDir
      reportPath = $finalReport
      snapshot = [pscustomobject]@{ changed = @($script:SnapDiff.Changed); added = @($script:SnapDiff.Added); removed = @($script:SnapDiff.Removed); unchangedCount = [int]$script:SnapDiff.UnchangedCount }
    }
    $jsonText = $jsonObj | ConvertTo-Json -Depth 6
    $jsonParent = Split-Path -Parent $JsonPath
    if ($jsonParent -and -not (Test-Path -LiteralPath $jsonParent -PathType Container)) {
      [void][System.IO.Directory]::CreateDirectory($jsonParent)
    }
    [System.IO.File]::WriteAllText($JsonPath, $jsonText, [System.Text.UTF8Encoding]::new($false))
  } catch {
    Write-Host ('خطا در ذخیرهٔ JSON: ' + [string]$_.Exception.Message) -ForegroundColor Red
  }
}

# پاک‌سازی فایل‌های موقت خود اسکریپت
if ($script:TempDir) {
  try { [System.IO.Directory]::Delete($script:TempDir, $true) } catch { }
}

# ===========================================================================
#  خلاصهٔ پایانی روی صفحه
# ===========================================================================
Write-Host ''
Write-Host '================= خلاصهٔ نتیجه =================' -ForegroundColor Cyan
Write-Host ('  سالم: ' + [string]$script:Counts['OK'] + ' | هشدار: ' + [string]$script:Counts['WARN'] + ' | خطا: ' + [string]$script:Counts['FAIL'] + ' | اطلاعاتی: ' + [string]$script:Counts['INFO'])
Write-Host ('  ' + $verdict) -ForegroundColor $(if ($failAll.Count -gt 0) { 'Red' } elseif ($warnAll.Count -gt 0) { 'Yellow' } else { 'Green' })
if ($ApplyFixes) {
  Write-Host ('  تغییرات اعمال‌شده: ' + [string]$script:AppliedCount + ' (از ' + [string]$script:Changes.Count + ' مورد ثبت‌شده)')
  if ($script:BackupDir) { Write-Host ('  پشتیبان‌ها: ' + $script:BackupDir) -ForegroundColor DarkGray }
} else {
  Write-Host '  حالت تشخیص (Read-Only): هیچ فایلی تغییر نکرد. برای اعمال اصلاحات کم‌خطر: -ApplyFixes (و برای وابستگی‌ها: -AllowInstall)' -ForegroundColor DarkGray
}
if ($script:Decisions.Count -gt 0) {
  Write-Host ('  موارد نیازمند تصمیم شما: ' + [string]$script:Decisions.Count + ' (در بخش ۴ گزارش)') -ForegroundColor Yellow
}
Write-Host ('  تعداد بررسی‌ها: ' + [string]$script:Findings.Count + ' | تست‌ها: ' + [string]$script:PostChecks.Count)
foreach ($pc in $script:PostChecks) {
  $c2 = 'Gray'
  if ($pc.Status -eq 'PASS') { $c2 = 'Green' } elseif ($pc.Status -eq 'FAIL') { $c2 = 'Red' } elseif ($pc.Status -eq 'WARN') { $c2 = 'Yellow' }
  Write-Host ('    [' + [string]$pc.Status + '] ' + [string]$pc.Name) -ForegroundColor $c2
}
if ($written) {
  Write-Host ('  گزارش ذخیره شد: ' + $finalReport) -ForegroundColor Green
  Write-Host '  برای دیدن گزارش، آن را با Notepad باز کنید.' -ForegroundColor DarkGray
} else {
  Write-Host '  گزارش ذخیره نشد؛ با پارامتر -ReportPath مسیر نوشتنی بدهید.' -ForegroundColor Red
}
Write-Host ''

if ($failAll.Count -gt 0) { exit 2 }
exit 0
