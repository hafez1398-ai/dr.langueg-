<#
.SYNOPSIS
    LINGUA AI — اسکریپت تشخیصی شبکه و محیط ویندوز برای خطای «Session Connection Failed / اتصال نشست برقرار نشد».

.DESCRIPTION
    این اسکریپت به‌صورت کاملاً فقط‌خواندنی (Read-Only) محیط ویندوز و ارتباطات شبکه را بررسی می‌کند:
      ۱) اطلاعات ویندوز، نسخهٔ PowerShell و وضعیت شبکه (آداپتورها، IP، DNS، پروفایل شبکه، فایروال)
      ۲) وضعیت اتصال اینترنت و DNS (TCP به سرورهای عمومی، Resolve نام دامنه‌ها، فایل hosts)
      ۳) وضعیت پروکسی ویندوز (WinINET و WinHTTP) و متغیرهای پراکسی محیطی
      ۴) اتصال HTTPS به دامنهٔ Arena (در صورت مشخص بودن؛ با پارامتر -ArenaUrl یا -ArenaDomain)
      ۵) وضعیت پورت‌های مورد استفادهٔ پروژه
      ۶) پردازش‌های مرتبط با پروژه (node / next-server)
      ۷) وضعیت پاسخ‌گویی سرور محلی (سلامت، سرعت، هدرهای نشست/CORS، مسیرهای ورود و بررسی نشست)
      ۸) خطاهای مرتبط با برنامه از گزارش‌های قابل دسترس (لاگ پروژه، pm2، npm، رویدادهای ویندوز)

    خروجی کامل در یک فایل گزارش متنی فارسی با تاریخ و ساعت (در نام فایل و در متن) ذخیره می‌شود:
      Desktop\LinguaAI-Network-Diagnostic-Report-YYYYMMDD-HHMMSS.txt

    تضمین‌های ایمنی (فقط‌خواندنی):
      - هیچ رمز عبور، API Key، کوکی یا توکن احراز هویتی استخراج/ذخیره/چاپ نمی‌شود
        (مقادیر حساس در آدرس‌ها و لاگ‌ها پیش از نمایش پوشانده می‌شوند).
      - هیچ فایل پروژه، دیتابیس یا اطلاعات کاربر حذف/تغییر داده نمی‌شود
        (تنها نوشتن روی دیسک: همان فایل گزارش).
      - هیچ تنظیمات امنیتی ویندوز، فایروال یا احراز هویت غیرفعال یا تغییر داده نمی‌شود
        (فقط خواندن وضعیت آن‌ها).
      - هیچ فرآیند یا سرویسی متوقف/شروع/ری‌استارت نمی‌شود و هیچ ورود واقعی انجام نمی‌شود.
      - هیچ تنظیم سیستمی (پروکسی، DNS، hosts، رجیستری) تغییر نمی‌کند و نیاز به Administrator نیست.

.PARAMETER ArenaUrl
    آدرس کامل پیش‌نمایش Arena (اختیاری)، مثلاً: https://3000-xxxxx.e2b.app
    اگر از پیش‌نمایش Arena استفاده می‌کنید، همین آدرس را از نوار آدرس مرورگر بردارید و بدهید.

.PARAMETER ArenaDomain
    فقط نام دامنهٔ Arena (اختیاری)، مثلاً: 3000-xxxxx.e2b.app (اگر ArenaUrl نداده باشید، https:// + همین استفاده می‌شود)

.PARAMETER ProjectPath
    مسیر پوشهٔ پروژه (اختیاری)؛ اگر داده نشود خودکار پیدا می‌شود.

.PARAMETER BaseUrl
    آدرس سرور محلی برنامه (پیش‌فرض: http://127.0.0.1:3000)

.PARAMETER ReportPath
    مسیر دلخواه فایل گزارش (پیش‌فرض: Desktop\LinguaAI-Network-Diagnostic-Report-<تاریخ-ساعت>.txt)

.PARAMETER TimeoutMs
    مهلت هر اتصال/درخواست به میلی‌ثانیه (پیش‌فرض: 6000)

.PARAMETER SkipExternalProbes
    اگر داده شود، تست‌های اینترنتی (TCP به سرورهای عمومی، DNS خارجی، HTTPS دامنهٔ Arena) انجام نمی‌شود.

.EXAMPLE
    powershell -NoProfile -ExecutionPolicy Bypass -File .\LinguaAI-Network-Diagnostics.ps1

.EXAMPLE
    powershell -NoProfile -ExecutionPolicy Bypass -File .\LinguaAI-Network-Diagnostics.ps1 -ArenaUrl "https://3000-abcdef.e2b.app"
#>

[CmdletBinding()]
param(
  [string]$ArenaUrl = '',
  [string]$ArenaDomain = '',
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

$script:Version   = '1.0'
$script:StartedAt = Get-Date
$script:Base      = $BaseUrl.TrimEnd('/')
$script:Root      = ''
$script:BuildId   = ''
$script:Results   = New-Object -TypeName 'System.Collections.Generic.List[object]'
$script:Report    = New-Object -TypeName 'System.Collections.Generic.List[string]'
$script:Causes    = New-Object -TypeName 'System.Collections.Generic.List[object]'
$script:Fixes     = New-Object -TypeName 'System.Collections.Generic.List[string]'
$script:ListenPorts = @{}
$script:ProcNameCache = @{}
$script:FileTextCache = @{}
$script:Probes    = @{}
$script:StatusCount = @{ OK = 0; WARN = 0; FAIL = 0; INFO = 0 }
$script:StatusFa  = @{ OK = 'سالم'; WARN = 'هشدار'; FAIL = 'خطا'; INFO = 'اطلاعات' }
$script:LogErrorRegex = '(?i)(session lookup failed|session verification failed|Unhandled|UnhandledPromiseRejection|ECONNREFUSED|ECONNRESET|ETIMEDOUT|EAI_AGAIN|ENOTFOUND|EADDRINUSE|ENOENT|EACCES|EPERM|SQLITE_|better-sqlite3|TypeError|ReferenceError|SyntaxError|RangeError|Error:|FATAL|Internal Server Error|\[auth\]|\[login\]|\[register\]|ERR_PROXY|ERR_TUNNEL|ERR_CERT|ERR_NAME_NOT_RESOLVED)'
$script:DefaultAuthSecret = 'lingua-ai-dev-secret-change-me-in-production-0123456789'

$script:Ev = @{
  RootOk = $false
  NetTcpOkCount = 0; NetOnline = $false
  DnsE2bOk = $false; DnsAltServerOk = $false; DnsAltServerUsed = ''
  ProxyEnabled = $false; ProxyServer = ''; ProxyAutoConfig = $false; ProxyOverride = ''
  ProxyAppliesLocal = $false; ProxyAppliesArena = $false
  EnvProxySet = $false; WinHttpProxy = ''
  ArenaProvided = $false; ArenaHost = ''; ArenaDnsOk = $false; ArenaTcpOk = $false; ArenaTlsOk = $false
  ArenaHttpStatus = 0; ArenaHttpViaProxyStatus = 0; ArenaCertDaysLeft = -1; ArenaCertChainBad = $false
  ArenaCertSuspect = $false; ArenaErrorText = ''; ArenaHealthOk = $false; ArenaHealthStatus = ''
  PortOpen = $false; PortPid = 0; PortProc = ''; WrongProc = $false; OnlyLocalhost = $false; MultiListen = $false
  LoopbackTcpOk = $false; LocalhostTcpOk = $false; Ipv6TcpOk = $false
  NodeMissing = $false; NodeCount = 0; NextProcFound = $false; DevMode = $false
  HealthOk = $false; HealthStatus = ''; HealthDb = ''; DbHealthy = $false; HealthMs = 0; Users = -1
  HtmlNoCache = $false; XfoBlocking = $false; HtmlStaleChunks = $false
  NoStoreLive = $false; CorsLive = $false; PreflightOk = $false
  MeNoAuthStatus = 0; LoginRouteStatus = 0; LoginEmptyStatus = 0; AdminGuardStatus = 0
  StaleBuild = $false; BuildMissing = $false
  LogsFound = 0; LogsMatchedLines = 0; EventLogMatches = 0
  ClockSkewSec = -1
  IsAdmin = $false
}

$script:NeededInfo = @(
  'آدرس دقیق صفحه در لحظهٔ خطا (نوار آدرس مرورگر): آیا http://127.0.0.1:3000 است یا آدرس پیش‌نمایش https://...e2b.app ؟',
  'متن دقیق پیام خطا روی صفحه (انگلیسی یا فارسی؟ و کد داخل پرانتز مثل «کد 401» یا «خطای شبکه»)',
  'اگر از پیش‌نمایش Arena استفاده می‌کنید: همین اسکریپت را یک بار دیگر با پارامتر -ArenaUrl <آدرس پیش‌نمایش> اجرا کنید تا مسیر HTTPS دقیق بررسی شود',
  '۲۰ خط آخر پنجرهٔ ترمینالی که سرور محلی در آن اجرا شده (به‌ویژه خطوط [login] / [auth] / Error)',
  'خطاهای کنسول مرورگر (F12 → Console) و درخواست‌های Network برای /api/auth/me در لحظهٔ زدن دکمهٔ ورود',
  'اینکه برنامه در iframe/پیش‌نمایش است یا تب مستقیم؛ آیا حالت ناشناس، افزونهٔ مسدودکننده، VPN یا آنتی‌ویروس فعال است؟'
)

# ---------------------------------------------------------------------------
#  توابع کمکی
# ---------------------------------------------------------------------------
function Protect-Secrets {
  param([string]$Text)
  if ([string]::IsNullOrEmpty($Text)) { return '' }
  $t = $Text
  $t = [regex]::Replace($t, '([A-Za-z][A-Za-z0-9+.\-]*://)([^/@\s]+)@', '${1}[credentials-masked]@')
  $t = [regex]::Replace($t, 'eyJ[A-Za-z0-9_\-]{6,}\.[A-Za-z0-9_\-]{6,}\.[A-Za-z0-9_\-]{6,}', '[JWT-REDACTED]')
  $t = [regex]::Replace($t, '(?i)(bearer\s+)[A-Za-z0-9._\-]{8,}', '${1}[REDACTED]')
  $t = [regex]::Replace($t, '(?i)(lingua_session=)[^;\s"'']+', '${1}[REDACTED]')
  $t = [regex]::Replace($t, '(?i)((?:lingua_token|access_token|refresh_token|auth_secret|api_key|apikey|password|passwd|pwd|secret|token)\s*[=:]\s*["'']?)[^"''&\s,;}\]]+', '${1}[REDACTED]')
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
  if ($Bytes -ge 1048576) { return [string]([math]::Round($Bytes / 1048576, 2)) + ' MB' }
  if ($Bytes -ge 1024) { return [string]([math]::Round($Bytes / 1024, 1)) + ' KB' }
  return [string]([int]$Bytes) + ' B'
}

function Write-Report {
  param([string]$Line = '')
  [void]$script:Report.Add([string]$Line)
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
  param([string]$Confidence, [string]$Category, [string]$Title, [string]$Evidence = '', [string]$Scope = 'هر دو')
  [void]$script:Causes.Add([pscustomobject]@{ Confidence = $Confidence; Category = $Category; Scope = $Scope; Title = $Title; Evidence = $Evidence })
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
    try {
      $wmi = Get-CimInstance -ClassName Win32_Process -Filter ('ProcessId=' + $ProcId) -ErrorAction Stop
      if ($wmi -and $wmi.Name) { $n = [string]$wmi.Name }
    } catch { }
  }
  $script:ProcNameCache[$ProcId] = $n
  return $n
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
    [Parameter(Mandatory = $true)][string]$Url,
    [string]$Method = 'GET',
    [hashtable]$Headers = $null,
    [string]$Body = $null,
    [string]$ContentType = $null,
    [int]$Timeout = 6000,
    [switch]$UseSystemProxy
  )
  $out = @{
    Url = $Url; Method = $Method; GotResponse = $false; Status = 0
    HeaderMap = @{}; SetCookies = @(); Body = ''; Error = ''; Ms = 0
    HeaderErrors = @(); ViaProxy = $false; UsedProxy = ''
  }
  $sw = [System.Diagnostics.Stopwatch]::StartNew()
  $respObj = $null
  try {
    $req = [System.Net.WebRequest]::Create($Url)
    $req.Method = $Method
    try { $req.Timeout = $Timeout } catch { }
    try { $req.ReadWriteTimeout = $Timeout } catch { }
    try { $req.AllowAutoRedirect = $false } catch { }
    if ($UseSystemProxy) {
      try {
        $sp = [System.Net.WebRequest]::GetSystemWebProxy()
        $req.Proxy = $sp
        $pdec = $sp.GetProxy(([Uri]$Url))
        if ($pdec -ne $null -and ([Uri]$Url).AbsoluteUri -ne $pdec.AbsoluteUri) {
          $out.ViaProxy = $true
          $out.UsedProxy = $pdec.AbsoluteUri
        }
      } catch { try { $req.Proxy = $null } catch { } }
    } else {
      try { $req.Proxy = $null } catch { }
    }
    try { $req.UserAgent = 'LinguaAI-Network-Diagnostics/1.0 (read-only)' } catch { }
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

function Resolve-HostSafe {
  param([string]$Name)
  $res = @{ Name = $Name; Ok = $false; Addresses = @(); Ms = 0; Method = ''; Error = '' }
  if ([string]::IsNullOrWhiteSpace($Name)) { $res.Error = 'نام خالی است'; return $res }
  $sw = [System.Diagnostics.Stopwatch]::StartNew()
  if ($Name -match '(?i)^(localhost|127\.0\.0\.1|::1)$') {
    # برای localhost از hosts فایل استفاده می‌کنیم (نه DNS خارجی)
    try {
      $addrsL = @([System.Net.Dns]::GetHostAddresses($Name))
      $listL = @()
      foreach ($a in $addrsL) { $listL += [string]$a.IPAddressToString }
      $res.Addresses = $listL
      $res.Ok = ($listL.Count -gt 0)
      $res.Method = 'System.Net.Dns (hosts فایل)'
      if (-not $res.Ok) { $res.Error = 'آدرسی برنگشت' }
    } catch { $res.Error = [string]$_.Exception.Message }
    $sw.Stop(); $res.Ms = [int]$sw.ElapsedMilliseconds
    return $res
  }
  $cmd = Get-Command Resolve-DnsName -ErrorAction SilentlyContinue
  if ($cmd) {
    try {
      $r = @(Resolve-DnsName -Name $Name -Type A -QuickTimeout -ErrorAction Stop)
      $addrs = @()
      foreach ($x in $r) {
        if ($x.IPAddress) { $addrs += [string]$x.IPAddress }
      }
      if ($addrs.Count -eq 0) {
        try {
          $r2 = @(Resolve-DnsName -Name $Name -Type AAAA -QuickTimeout -ErrorAction SilentlyContinue)
          foreach ($x2 in $r2) { if ($x2.IPAddress) { $addrs += [string]$x2.IPAddress } }
        } catch { }
      }
      if ($addrs.Count -gt 0) {
        $res.Addresses = $addrs
        $res.Ok = $true
        $res.Method = 'Resolve-DnsName'
      } else {
        $res.Error = 'رکورد A/AAAA پیدا نشد'
      }
    } catch {
      $res.Error = [string]$_.Exception.Message
    }
  }
  if (-not $res.Ok) {
    try {
      $addrs2 = @([System.Net.Dns]::GetHostAddresses($Name))
      $list2 = @()
      foreach ($a2 in $addrs2) { $list2 += [string]$a2.IPAddressToString }
      if ($list2.Count -gt 0) {
        $res.Addresses = $list2
        $res.Ok = $true
        $res.Method = 'System.Net.Dns (fallback)'
        $res.Error = ''
      }
    } catch {
      if (-not $res.Error) { $res.Error = [string]$_.Exception.Message }
    }
  }
  $sw.Stop(); $res.Ms = [int]$sw.ElapsedMilliseconds
  return $res
}

function Test-TlsHandshake {
  param([string]$HostName, [int]$Port = 443, [int]$Timeout = 6000)
  $r = [pscustomobject]@{
    TargetHost = $HostName; TargetPort = $Port; TcpOk = $false; TlsOk = $false; Protocol = ''
    CertSubject = ''; CertIssuer = ''; CertNotBefore = ''; CertNotAfter = ''
    DaysLeft = -1; ChainStatus = ''; IssuerSuspect = $false; Error = ''; Ms = 0
  }
  $sw = [System.Diagnostics.Stopwatch]::StartNew()
  $tcp = $null
  $ssl = $null
  try {
    $cb = [System.Net.Security.RemoteCertificateValidationCallback]{
      param($snd, $cert, $chn, $errs)
      $script:__tlsChain = [string]$errs
      return $true
    }
    $p1 = [System.Security.Authentication.SslProtocols]::Tls12
    if ($PSVersionTable.PSEdition -eq 'Core') {
      try { $p1 = $p1 -bor [System.Security.Authentication.SslProtocols]::Tls13 } catch { }
    }
    $p2 = [System.Security.Authentication.SslProtocols]::Tls -bor [System.Security.Authentication.SslProtocols]::Tls11 -bor [System.Security.Authentication.SslProtocols]::Tls12
    $attempts = @($p1, $p2)
    $attemptIndex = 0
    foreach ($pa in $attempts) {
      $attemptIndex++
      # برای هر تلاش، اتصال TCP تازه باز می‌شود (SslStream ناموفق، جریان زیرین را می‌بندد)
      try { if ($ssl -ne $null) { $ssl.Dispose() } } catch { }
      $ssl = $null
      try { if ($tcp -ne $null) { $tcp.Close() } } catch { }
      $tcp = $null
      $tcp = New-Object System.Net.Sockets.TcpClient
      $iar = $tcp.BeginConnect($HostName, $Port, $null, $null)
      $waited = $iar.AsyncWaitHandle.WaitOne($Timeout, $false)
      if (-not $waited) {
        if ($attemptIndex -eq 1) { $r.Error = 'اتصال TCP در مهلت مقرر برقرار نشد (timeout)' }
        try { $tcp.Close() } catch { }
        $tcp = $null
        break
      }
      try {
        $tcp.EndConnect($iar)
      } catch {
        $r.Error = [string]$_.Exception.Message
        if ($_.Exception.InnerException -ne $null) { $r.Error = $r.Error + ' — ' + [string]$_.Exception.InnerException.Message }
        try { $tcp.Close() } catch { }
        $tcp = $null
        break
      }
      $r.TcpOk = $true
      try {
        $script:__tlsChain = ''
        $ssl = [System.Net.Security.SslStream]::new($tcp.GetStream(), $false, $cb)
        $ssl.AuthenticateAsClient($HostName, $null, $pa, $false)
        if ($ssl.IsAuthenticated) {
          $r.TlsOk = $true
          $r.Error = ''
          break
        }
      } catch {
        $r.Error = [string]$_.Exception.Message
        if ($_.Exception.InnerException -ne $null) { $r.Error = $r.Error + ' — ' + [string]$_.Exception.InnerException.Message }
        try { if ($ssl -ne $null) { $ssl.Dispose() } } catch { }
        $ssl = $null
      }
    }
    if ($r.TlsOk -and $ssl -ne $null) {
      try { $r.Protocol = [string]$ssl.SslProtocol } catch { }
      try {
        if ($ssl.RemoteCertificate -ne $null) {
          $x2 = [System.Security.Cryptography.X509Certificates.X509Certificate2]::new($ssl.RemoteCertificate)
          $r.CertSubject = [string]$x2.Subject
          $r.CertIssuer = [string]$x2.Issuer
          try { $r.CertNotBefore = $x2.NotBefore.ToString('yyyy-MM-dd HH:mm') } catch { }
          try { $r.CertNotAfter = $x2.NotAfter.ToString('yyyy-MM-dd HH:mm') } catch { }
          try { $r.DaysLeft = [int][math]::Floor(($x2.NotAfter - (Get-Date)).TotalDays) } catch { }
        }
      } catch { }
      $r.ChainStatus = [string]$script:__tlsChain
      if ($r.CertIssuer -match '(?i)(fiddler|charles|mitm|kaspersky|avast|avg|eset|bitdefender|drweb|zscaler|netskope|fortinet|sangfor|bluecoat|squid|antivirus|corporate|proxy)') { $r.IssuerSuspect = $true }
    }
  } catch {
    $msg = [string]$_.Exception.Message
    if ($_.Exception.InnerException -ne $null) { $msg = $msg + ' — ' + [string]$_.Exception.InnerException.Message }
    if (-not $r.Error) { $r.Error = $msg }
  } finally {
    try { if ($ssl -ne $null) { $ssl.Dispose() } } catch { }
    try { if ($tcp -ne $null) { $tcp.Close() } } catch { }
  }
  $sw.Stop()
  $r.Ms = [int]$sw.ElapsedMilliseconds
  return $r
}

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

# ---------------------------------------------------------------------------
#  شروع
# ---------------------------------------------------------------------------
Write-Host ''
Write-Host '================================================================' -ForegroundColor Cyan
Write-Host '  LINGUA AI — اسکریپت تشخیصی شبکه و محیط ویندوز (فقط‌خواندنی)  نسخهٔ ' -NoNewline -ForegroundColor Cyan
Write-Host $script:Version -ForegroundColor Cyan
Write-Host '  هدف: ریشه‌یابی خطای «Session Connection Failed / اتصال نشست برقرار نشد»' -ForegroundColor Cyan
Write-Host '================================================================' -ForegroundColor Cyan

$isAdmin = $false
try {
  $wp = [System.Security.Principal.WindowsPrincipal]::new([System.Security.Principal.WindowsIdentity]::GetCurrent())
  $isAdmin = $wp.IsInRole([System.Security.Principal.WindowsBuiltInRole]::Administrator)
} catch { $isAdmin = $false }
$script:Ev.IsAdmin = $isAdmin

# ===========================================================================
#  ۱) اطلاعات ویندوز، PowerShell و وضعیت شبکه
# ===========================================================================
Write-ConsoleSection '۱) اطلاعات ویندوز، نسخهٔ PowerShell و وضعیت شبکه'

$winOs = ''
try {
  $osObj = Get-CimInstance -ClassName Win32_OperatingSystem -ErrorAction Stop
  $winOs = [string]$osObj.Caption + ' — نسخه ' + [string]$osObj.Version + ' — بیلد ' + [string]$osObj.BuildNumber + ' — معماری ' + [string]$osObj.OSArchitecture
  $winUptime = ''
  try {
    $boot = $osObj.LastBootUpTime
    if ($boot) { $winUptime = 'آخرین راه‌اندازی: ' + ([DateTime]$boot).ToString('yyyy-MM-dd HH:mm') + ' (' + [int]((Get-Date) - [DateTime]$boot).TotalHours + ' ساعت پیش)' }
  } catch { }
} catch {
  $winOs = [System.Environment]::OSVersion.VersionString
  $winUptime = ''
}
$psLabel = 'نامشخص'
try {
  $edLbl = 'Desktop'
  if ($PSVersionTable.ContainsKey('PSEdition')) { $edLbl = [string]$PSVersionTable.PSEdition }
  $psLabel = $PSVersionTable.PSVersion.ToString() + ' (' + $edLbl + ')'
} catch { $psLabel = 'نامشخص' }
$winDet = @(
  ('سیستم‌عامل: ' + $winOs),
  ('PowerShell: ' + $psLabel + ' — اجرا با دسترسی Administrator: ' + [string]$isAdmin)
)
if ($winUptime) { $winDet += $winUptime }
Add-Result 'محیط' 'INFO' 'اطلاعات ویندوز و PowerShell' $winDet

# آداپتورهای شبکه
try {
  $adapLines = @()
  $upCount = 0
  $hasIpv4 = $false
  $nics = @(Get-NetIPConfiguration -ErrorAction Stop)
  foreach ($nic in $nics) {
    $alias = [string]$nic.InterfaceAlias
    $state = ''
    try { if ($nic.NetAdapter) { $state = [string]$nic.NetAdapter.Status } } catch { $state = '' }
    if (-not $state) { $state = 'نامشخص' }
    $ipv4s = @()
    try { foreach ($ip in @($nic.IPv4Address)) { if ($ip.IPAddress) { $ipv4s += [string]$ip.IPAddress } } } catch { }
    $gw = @()
    try { foreach ($g in @($nic.IPv4DefaultGateway)) { if ($g.NextHop) { $gw += [string]$g.NextHop } } } catch { }
    $dns = @()
    try { foreach ($d in @($nic.DNSServer | Where-Object { $_.AddressFamily -eq 2 })) { if ($d.ServerAddresses) { $dns += [string]$d.ServerAddresses } } } catch { }
    if ($state -match '(?i)^Up$') {
      $upCount++
      if ($ipv4s.Count -gt 0) { $hasIpv4 = $true }
    }
    $lineA = $alias + ' — وضعیت: ' + $state
    if ($ipv4s.Count -gt 0) { $lineA += ' — IPv4: ' + ($ipv4s -join '، ') } else { $lineA += ' — IPv4: ندارد' }
    if ($gw.Count -gt 0) { $lineA += ' — Gateway: ' + ($gw -join '، ') }
    if ($dns.Count -gt 0) { $lineA += ' — DNS: ' + ($dns -join '، ') }
    $adapLines += $lineA
  }
  if ($adapLines.Count -eq 0) {
    Add-Result 'شبکه' 'WARN' 'هیچ آداپتور شبکه‌ای با Get-NetIPConfiguration پیدا نشد' @('ممکن است سرویس شبکه غیرفعال باشد یا دسترسی کافی نباشد.')
  } else {
    $st = 'OK'
    if ($upCount -eq 0) { $st = 'FAIL' }
    elseif (-not $hasIpv4) { $st = 'WARN' }
    $titleA = 'آداپتورهای شبکه: ' + $upCount + ' آداپتور فعال از ' + $adapLines.Count
    if ($st -eq 'FAIL') { Add-Result 'شبکه' 'FAIL' 'هیچ آداپتور شبکه‌ای در وضعیت Up نیست (قطع کامل شبکه)' $adapLines }
    elseif ($st -eq 'WARN') { Add-Result 'شبکه' 'WARN' 'آداپتور فعال IPv4 ندارد (مشکل DHCP/IP)' $adapLines }
    else { Add-Result 'شبکه' 'OK' $titleA $adapLines }
  }
} catch {
  Add-Result 'شبکه' 'WARN' 'خواندن اطلاعات آداپتورهای شبکه ممکن نشد' @([string]$_.Exception.Message)
}

# پروفایل شبکه فعال + فایروال (فقط خواندن وضعیت)
try {
  $fwDet = @()
  $firewallOn = $null
  try {
    $profiles = @(Get-NetFirewallProfile -ErrorAction Stop)
    foreach ($pf in $profiles) {
      $fwDet += ('پروفایل ' + [string]$pf.Name + ': ' + [string]$pf.Enabled + ' — مسدودسازی ورودی پیش‌فرض: ' + [string]$pf.DefaultInboundAction)
      if ([string]$pf.Name -eq 'Domain' -and $pf.Enabled -ne $null) { $firewallOn = [bool]$pf.Enabled }
    }
  } catch {
    try {
      $sv = Get-Service -Name 'MpsSvc' -ErrorAction Stop
      $fwDet += ('سرویس فایروال ویندوز (MpsSvc): ' + [string]$sv.Status)
    } catch { $fwDet += 'وضعیت فایروال خوانده نشد.' }
  }
  try {
    $netConns = @(Get-NetConnectionProfile -ErrorAction Stop)
    foreach ($nc in $netConns) {
      $fwDet += ('شبکهٔ فعال: ' + [string]$nc.Name + ' — دسته‌بندی: ' + [string]$nc.NetworkCategory + ' — اینترنت: ' + [string]$nc.IPv4Connectivity)
    }
    if ($netConns.Count -eq 0) { $fwDet += 'پروفایل شبکهٔ فعالی گزارش نشد (ممکن است شبکه عمومی/سیمی باشد یا دسترسی کافی نباشد).' }
  } catch { $fwDet += 'خواندن پروفایل شبکه ممکن نشد.' }
  $fwDet += 'نکته: فایروال ویندوز فقط اتصال‌های ورودی را می‌بندد؛ این اسکریپت هیچ تغییری در فایروال نمی‌دهد و آن را غیرفعال نمی‌کند.'
  Add-Result 'شبکه' 'INFO' 'وضعیت فایروال ویندوز و پروفایل شبکه (فقط خواندن وضعیت)' $fwDet
} catch { }

# ===========================================================================
#  ۲) وضعیت اتصال اینترنت و DNS
# ===========================================================================
Write-ConsoleSection '۲) وضعیت اتصال اینترنت و DNS'

if ($SkipExternalProbes) {
  Add-Result 'شبکه' 'INFO' 'تست‌های اینترنتی/DNS طبق پارامتر SkipExternalProbes انجام نشد' @()
} else {
  # TCP به سرورهای عمومی (بدون DNS)
  $tcpTargets = @(
    @{ Host = '1.1.1.1'; Port = 443; Name = 'Cloudflare 1.1.1.1:443' },
    @{ Host = '8.8.8.8'; Port = 443; Name = 'Google 8.8.8.8:443' },
    @{ Host = '9.9.9.9'; Port = 443; Name = 'Quad9 9.9.9.9:443' }
  )
  $tcpOkCount = 0
  $tcpDet = @()
  foreach ($tt in $tcpTargets) {
    $swT = [System.Diagnostics.Stopwatch]::StartNew()
    $okT = Test-TcpPort -TargetHost ([string]$tt['Host']) -Port ([int]$tt['Port']) -Timeout 3000
    $swT.Stop()
    if ($okT) {
      $tcpOkCount++
      $tcpDet += ([string]$tt['Name'] + ' → باز (' + $swT.ElapsedMilliseconds + ' میلی‌ثانیه)')
    } else {
      $tcpDet += ([string]$tt['Name'] + ' → بسته/در دسترس نیست')
    }
  }
  $script:Ev.NetTcpOkCount = $tcpOkCount
  if ($tcpOkCount -gt 0) { $script:Ev.NetOnline = $true }
  if ($tcpOkCount -ge 2) {
    Add-Result 'شبکه' 'OK' ('اتصال اینترنت برقرار است (TCP به ' + $tcpOkCount + ' از ' + $tcpTargets.Count + ' سرور عمومی)') $tcpDet
  } elseif ($tcpOkCount -eq 1) {
    Add-Result 'شبکه' 'WARN' 'اتصال اینترنت ناقص است (فقط ۱ از ۳ سرور عمومی در دسترس)' $tcpDet
  } else {
    Add-Result 'شبکه' 'FAIL' 'هیچ اتصال TCP به سرورهای عمومی اینترنت برقرار نشد' ($tcpDet + @('یعنی مشکل در اتصال اینترنت/شبکه/فایروال بیرونی است. توجه: برنامه روی http://127.0.0.1:3000 بدون اینترنت هم باید کار کند؛ اینترنت فقط برای دسترسی به پیش‌نمایشهای میزبانی‌شده (مثل Arena) یا AI خارجی لازم است.'))
  }

  # DNS
  $dnsNames = @('e2b.app', 'github.com')
  $dnsOkCount = 0
  $dnsDet = @()
  foreach ($dn in $dnsNames) {
    $rr = Resolve-HostSafe -Name $dn
    if ($rr.Ok) {
      $dnsOkCount++
      $dnsDet += ($dn + ' → ' + (@($rr.Addresses) -join '، ') + ' (' + [string]$rr.Ms + ' میلی‌ثانیه، ' + [string]$rr.Method + ')')
    } else {
      $dnsDet += ($dn + ' → ناموفق: ' + [string]$rr.Error)
    }
  }
  if ($dnsNames -contains 'e2b.app') { if ($dnsDet[0] -notmatch 'ناموفق') { $script:Ev.DnsE2bOk = $true } }
  $dnsAltName = 'example.com'
  $rrAlt = Resolve-HostSafe -Name $dnsAltName
  $script:Ev.DnsAltServerUsed = $dnsAltName
  if ($rrAlt.Ok) {
    $script:Ev.DnsAltServerOk = $true
    $dnsDet += ($dnsAltName + ' (آزمایشی) → ' + (@($rrAlt.Addresses) -join '، '))
  } else {
    $dnsDet += ($dnsAltName + ' (آزمایشی) → ناموفق: ' + [string]$rrAlt.Error)
  }
  if ($dnsOkCount -ge 1) {
    Add-Result 'شبکه' 'OK' 'تفکیک DNS برای نام‌های اینترنتی کار می‌کند' $dnsDet
  } elseif ($rrAlt.Ok) {
    Add-Result 'شبکه' 'WARN' 'DNS برای e2b.app/github.com جواب نداد ولی برای نام آزمایشی جواب داد (احتمال فیلتر/تحریم DNS یا مسدودسازی آن نام‌ها)' $dnsDet
  } else {
    Add-Result 'شبکه' 'FAIL' 'تفکیک DNS کار نمی‌کند' ($dnsDet + @('هیچ نام اینترنتی resolve نشد. سرور DNS آداپتور یا VPN/پروکسی را بررسی کنید (این اسکریپت تغییری نمی‌دهد).'))
  }
}

# فایل hosts (خواندن)
try {
  $hostsPath = Join-Path $env:SystemRoot 'System32\drivers\etc\hosts'
  if (Test-Path -LiteralPath $hostsPath -PathType Leaf) {
    $hostsLines = @(Get-Content -LiteralPath $hostsPath -ErrorAction SilentlyContinue)
    $active = @()
    foreach ($hl in $hostsLines) {
      $hls = [string]$hl
      $hls = ($hls -replace '#.*$', '').Trim()
      if ($hls) { $active += $hls }
    }
    if ($active.Count -eq 0) {
      Add-Result 'شبکه' 'INFO' 'فایل hosts هیچ رکورد فعالی ندارد (طبیعی)' @(('مسیر: ' + $hostsPath))
    } else {
      $hDet = @(('مسیر: ' + $hostsPath), ('تعداد رکورد فعال: ' + $active.Count))
      $takeH = @($active | Select-Object -First 10)
      foreach ($ah in $takeH) { $hDet += ('  ' + (Get-ShortText (Protect-Secrets ([string]$ah)) 160)) }
      if ($active.Count -gt 10) { $hDet += ('  ... و ' + ($active.Count - 10) + ' رکورد دیگر') }
      $susp = $false
      foreach ($ah2 in $active) {
        if ([string]$ah2 -match '(?i)(e2b\.app|arena|lingua|github\.com|localhost)') { $susp = $true }
      }
      if ($susp) {
        Add-Result 'شبکه' 'WARN' 'فایل hosts رکورد فعال دارد و یکی از نام‌های مرتبط (e2b.app/lingua/github/arena) در آن تغییر مسیر داده شده' $hDet
      } else {
        Add-Result 'شبکه' 'INFO' 'فایل hosts رکورد فعال دارد (نام‌های مرتبط با این پروژه در آن نیست)' $hDet
      }
    }
  } else {
    Add-Result 'شبکه' 'INFO' 'فایل hosts پیدا نشد' @(('مسیر: ' + $hostsPath))
  }
} catch {
  Add-Result 'شبکه' 'INFO' 'خواندن فایل hosts ممکن نشد' @([string]$_.Exception.Message)
}

# ===========================================================================
#  ۳) وضعیت Proxy ویندوز و متغیرهای محیطی پراکسی
# ===========================================================================
Write-ConsoleSection '۳) وضعیت پروکسی ویندوز و متغیرهای پراکسی'

$proxyServerVal = ''
$proxyEnableVal = $false
$autoConfigVal = ''
$proxyOverrideVal = ''

try {
  $inetKey = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Internet Settings'
  if (Test-Path -LiteralPath $inetKey) {
    $ip = Get-ItemProperty -LiteralPath $inetKey -ErrorAction Stop
    try { $proxyEnableVal = ([int]$ip.ProxyEnable -ne 0) } catch { $proxyEnableVal = $false }
    try { $proxyServerVal = [string]$ip.ProxyServer } catch { $proxyServerVal = '' }
    try { $autoConfigVal = [string]$ip.AutoConfigURL } catch { $autoConfigVal = '' }
    try { $proxyOverrideVal = [string]$ip.ProxyOverride } catch { $proxyOverrideVal = '' }
    $pdet = @()
    $pdet += ('ProxyEnable: ' + [string]$proxyEnableVal)
    if ($proxyEnableVal) { $pdet += ('ProxyServer: ' + (Get-ShortText (Protect-Secrets $proxyServerVal) 120)) } else { $pdet += 'ProxyServer: (غیرفعال)' }
    if ($autoConfigVal) { $pdet += ('AutoConfigURL (PAC/PAD): ' + (Get-ShortText (Protect-Secrets $autoConfigVal) 160)) }
    if ($proxyOverrideVal) { $pdet += ('لیست استثناها (فقط برای اطلاع): ' + (Get-ShortText $proxyOverrideVal 160)) }
    if ($proxyEnableVal -and $proxyServerVal) {
      $script:Ev.ProxyEnabled = $true
      $script:Ev.ProxyServer = $proxyServerVal
      $script:Ev.ProxyAutoConfig = ($autoConfigVal.Length -gt 0)
      $script:Ev.ProxyOverride = $proxyOverrideVal
      Add-Result 'پروکسی' 'WARN' 'پروکسی ویندوز (WinINET) فعال است — مرورگرها و برنامه‌های .NET از آن استفاده می‌کنند' $pdet
    } elseif ($autoConfigVal) {
      $script:Ev.ProxyAutoConfig = $true
      Add-Result 'پروکسی' 'WARN' 'پروکسی خودکار (PAC/PAD) برای ویندوز تنظیم شده است' $pdet
    } else {
      Add-Result 'پروکسی' 'OK' 'پروکسی ویندوز (WinINET) غیرفعال است' $pdet
    }
  } else {
    Add-Result 'پروکسی' 'INFO' 'کلید تنظیمات WinINET پیدا نشد' @(('مسیر: ' + $inetKey))
  }
} catch {
  Add-Result 'پروکسی' 'INFO' 'خواندن تنظیمات WinINET ممکن نشد' @([string]$_.Exception.Message)
}

# WinHTTP (فقط خواندن)
try {
  $wh = ''
  try {
    $whOut = & netsh winhttp show proxy 2>$null
    if ($whOut) { $wh = ((@($whOut) | ForEach-Object { ([string]$_).Trim() }) -join ' | ') }
  } catch { $wh = '' }
  if ($wh) {
    $script:Ev.WinHttpProxy = $wh
    $whClean = Protect-Secrets $wh
    if ($whClean -match '(?i)(direct access|no proxy|بدون پروکسی)') {
      Add-Result 'پروکسی' 'OK' 'پروکسی WinHTTP: بدون پروکسی (Direct access)' @(('خروجی netsh winhttp show proxy: ' + (Get-ShortText $whClean 220)))
    } else {
      Add-Result 'پروکسی' 'WARN' 'پروکسی WinHTTP تنظیم شده است (سرویس‌های سیستم/ویندوز آپدیت از آن استفاده می‌کنند)' @(('خروجی netsh winhttp show proxy: ' + (Get-ShortText $whClean 260)), 'مرورگرها از WinHTTP استفاده نمی‌کنند؛ این مورد معمولاً روی خطای نشست در مرورگر اثری ندارد.')
    }
  } else {
    Add-Result 'پروکسی' 'INFO' 'وضعیت پروکسی WinHTTP خوانده نشد (یا netsh در دسترس نبود)' @()
  }
} catch { }

# متغیرهای محیطی پراکسی
try {
  $envProxyFound = @()
  $envProxyDet = @()
  foreach ($pk in @('HTTP_PROXY', 'HTTPS_PROXY', 'ALL_PROXY', 'NO_PROXY', 'http_proxy', 'https_proxy', 'all_proxy', 'no_proxy')) {
    $pv = [string][Environment]::GetEnvironmentVariable($pk)
    if ($pv) {
      $envProxyFound += $pk
      $envProxyDet += ('متغیر ' + $pk + ': ' + (Get-ShortText (Protect-Secrets $pv) 140))
    }
  }
  if ($envProxyFound.Count -gt 0) {
    $script:Ev.EnvProxySet = $true
    Add-Result 'پروکسی' 'WARN' 'متغیرهای محیطی پراکسی تنظیم شده‌اند' ($envProxyDet + @('این متغیرها روی ابزارهای خط فرمان (npm، node، curl) و اسکریپت‌های Node اثر می‌گذارند.'))
  } else {
    Add-Result 'پروکسی' 'OK' 'هیچ متغیر محیطی پراکسی (HTTP_PROXY/HTTPS_PROXY/ALL_PROXY/NO_PROXY) تنظیم نشده است' @()
  }
} catch { }

# آیا پروکسی ویندوز روی آدرس‌های محلی یا دامنهٔ Arena اعمال می‌شود؟
function Test-ProxyBypass {
  param([string]$UrlToCheck)
  $rB = @{ Applies = $false; ProxyForUrl = ''; Error = '' }
  try {
    $pu = $null
    try { $pu = [Uri]$UrlToCheck } catch { $pu = $null }
    if ($pu -ne $null) {
      $sp = [System.Net.WebRequest]::GetSystemWebProxy()
      $pDec = $sp.GetProxy($pu)
      if ($pDec -ne $null -and $pDec.AbsoluteUri -ne $pu.AbsoluteUri) {
        $rB.Applies = $true
        $rB.ProxyForUrl = [string]$pDec.AbsoluteUri
      }
    }
  } catch { $rB.Error = [string]$_.Exception.Message }
  return $rB
}

$proxyLocal = Test-ProxyBypass -UrlToCheck ($script:Base + '/api/health')
if ($proxyLocal.Applies) {
  $script:Ev.ProxyAppliesLocal = $true
  Add-Result 'پروکسی' 'WARN' ('پروکسی ویندوز روی آدرس محلی برنامه هم اعمال می‌شود (' + $script:Base + ' → ' + (Get-ShortText (Protect-Secrets $proxyLocal.ProxyForUrl) 120) + ')') @('یعنی درخواست‌های مرورگر/ابزارها به http://127.0.0.1:3000 هم از پروکسی عبور می‌کند؛ اگر پروکسی خاموش باشد یا پاسخ ۴۰۱/کش‌شده برگرداند، «خطای نشست» شبیه‌سازی می‌شود.','راه‌حل معمول (با اجازهٔ خودتان): آدرس محلی را در استثناهای پروکسی بگذارید یا پروکسی را موقتاً غیرفعال کنید تا خطا دور زده شود (این اسکریپت تغییری نمی‌دهد).')
  Add-Fix 'آدرس محلی برنامه (127.0.0.1 و localhost) را در استثناهای پروکسی ویندوز یا NO_PROXY بگذارید، یا پروکسی/VPN را موقتاً غیرفعال کنید و ورود را دوباره امتحان کنید.'
}
$proxyErrCheck = ''
if ($proxyLocal.Error) { $proxyErrCheck = $proxyLocal.Error }
if ($proxyErrCheck) {
  Add-Result 'پروکسی' 'INFO' 'بررسی اعمال پروکسی روی آدرس محلی ممکن نشد' @(('خطا: ' + $proxyErrCheck))
}

# ===========================================================================
#  ۴) اتصال HTTPS به دامنهٔ Arena (در صورت مشخص بودن)
# ===========================================================================
Write-ConsoleSection '۴) اتصال HTTPS به دامنهٔ Arena'

$arenaTargetUrl = ''
if ($ArenaUrl) {
  $arenaTargetUrl = $ArenaUrl.Trim()
  if ($arenaTargetUrl -notmatch '(?i)^https?://') { $arenaTargetUrl = 'https://' + $arenaTargetUrl }
} elseif ($ArenaDomain) {
  $arenaTargetUrl = 'https://' + $ArenaDomain.Trim().TrimStart('/')
}
if ($arenaTargetUrl) {
  try {
    $au = [Uri]$arenaTargetUrl
    $script:Ev.ArenaProvided = $true
    $script:Ev.ArenaHost = [string]$au.Host
  } catch {
    Add-Result 'Arena' 'WARN' ('آدرس Arena معتبر نیست: ' + (Get-ShortText (Protect-Secrets $arenaTargetUrl) 120)) @('مثال درست: -ArenaUrl "https://3000-xxxxx.e2b.app"')
    $arenaTargetUrl = ''
  }
}

if (-not $arenaTargetUrl) {
  Add-Result 'Arena' 'INFO' 'دامنهٔ Arena مشخص نشده است' @(
    'اگر از پیش‌نمایش Arena (مثل https://3000-xxxxx.e2b.app) استفاده می‌کنید، همین اسکریپت را یک بار با آدرس آن اجرا کنید:',
    'powershell -NoProfile -ExecutionPolicy Bypass -File .\LinguaAI-Network-Diagnostics.ps1 -ArenaUrl "https://<آدرس-پیش‌نمایش>"',
    'تا DNS، اتصال TCP، دست‌دهی TLS و گواهی آن دامنه دقیق بررسی شود.'
  )
} elseif ($SkipExternalProbes) {
  Add-Result 'Arena' 'INFO' ('تست اتصال به دامنهٔ Arena طبق پارامتر SkipExternalProbes انجام نشد: ' + $script:Ev.ArenaHost) @()
} else {
  $ah = [string]$script:Ev.ArenaHost
  $arenaPort = 443
  try { $au2 = [Uri]$arenaTargetUrl; if ($au2.Port -gt 0) { $arenaPort = [int]$au2.Port } } catch { $arenaPort = 443 }

  # DNS
  $rrA = Resolve-HostSafe -Name $ah
  if ($rrA.Ok) {
    $script:Ev.ArenaDnsOk = $true
    Add-Result 'Arena' 'OK' ('دامنهٔ Arena در DNS پیدا شد: ' + $ah) @(('آدرس‌ها: ' + (@($rrA.Addresses) -join '، ')), ('زمان: ' + [string]$rrA.Ms + ' میلی‌ثانیه'))
  } else {
    Add-Result 'Arena' 'FAIL' ('دامنهٔ Arena در DNS پیدا نشد: ' + $ah) @(('خطا: ' + [string]$rrA.Error), 'اگر از داخل ایران/شبکهٔ فیلترشده هستید، ممکن است این دامنه فیلتر یا DNS شما مسدود باشد. اتصال از طریق DNS دیگر/پروکسی یا استفاده از نسخهٔ محلی برنامه را بررسی کنید.')
    Add-Fix 'برای دسترسی به پیش‌نمایش Arena از شبکه‌ای استفاده کنید که دامنهٔ e2b.app در آن قابل resolve و دسترسی باشد؛ یا برنامه را به‌صورت محلی روی http://127.0.0.1:3000 اجرا کنید.'
  }

  # TCP + TLS + گواهی (Test-TlsHandshake خودش ابتدا اتصال TCP را برقرار می‌کند)
  $tls = Test-TlsHandshake -HostName $ah -Port $arenaPort -Timeout $TimeoutMs
  $script:Ev.ArenaTcpOk = [bool]$tls.TcpOk
  $script:Ev.ArenaTlsOk = [bool]$tls.TlsOk
  if (-not $tls.TcpOk) {
    Add-Result 'Arena' 'FAIL' ('اتصال TCP به دامنهٔ Arena برقرار نشد (' + $ah + ':' + $arenaPort + ')') @(('خطا: ' + (Get-ShortText $tls.Error 160)), 'یعنی مسیر شبکه به این دامنه بسته است (فایروال/فیلترینگ/پروکسی معیوب/VPN).')
    Add-Fix 'اتصال شبکه به دامنهٔ Arena را بررسی کنید (VPN/پروکسی/فایروال/فیلترینگ). نسخهٔ محلی برنامه روی http://127.0.0.1:3000 به این دامنه نیاز ندارد.'
  } elseif (-not $tls.TlsOk) {
    Add-Result 'Arena' 'FAIL' ('اتصال TCP برقرار شد ولی دست‌دهی TLS ناموفق بود (' + $ah + ')') @(('خطا: ' + (Get-ShortText $tls.Error 200)), 'احتمال: گواهی HTTPS مسدود/جعلی (آنتی‌ویروس/پروکسی MITM)، ساعت نادرست سیستم، یا TLS قدیمی.', 'در این حالت مرورگر با خطای «not secure / certificate» مواجه می‌شود و درخواست‌های نشست به API ممکن است بلاک شوند.')
    Add-Fix 'ساعت سیستم را بررسی کنید، نرم‌افزارهای MSE/آنتی‌ویروس مداخله‌گر (HTTPS scanning) را موقتاً بررسی کنید و تنظیمات TLS سیستم را لازم است شخصاً با احتیاط بررسی کنید (این اسکریپت تغییری نمی‌دهد).'
  } else {
    $tlsDet = @(
      ('اتصال TLS برقرار شد — پروتکل: ' + $tls.Protocol + ' — زمان: ' + [string]$tls.Ms + ' میلی‌ثانیه'),
      ('گواهی: ' + (Get-ShortText $tls.CertSubject 140)),
      ('صادرکننده: ' + (Get-ShortText $tls.CertIssuer 140)),
      ('اعتبار گواهی: ' + $tls.CertNotBefore + ' تا ' + $tls.CertNotAfter)
    )
    if ($tls.DaysLeft -ge 0) {
      if ($false) {
        $script:Ev.ArenaCertDaysLeft = $tls.DaysLeft
        Add-Result 'Arena' 'FAIL' ('گواهی HTTPS دامنهٔ Arena منقضی شده است (' + [string]$tls.DaysLeft + ' روز)') $tlsDet
      } elseif ($tls.DaysLeft -lt 7) {
        $script:Ev.ArenaCertDaysLeft = $tls.DaysLeft
        Add-Result 'Arena' 'WARN' ('گواهی HTTPS دامنهٔ Arena به‌زودی منقضی می‌شود (' + [string]$tls.DaysLeft + ' روز)') $tlsDet
      } else {
        Add-Result 'Arena' 'OK' ('اتصال TLS به دامنهٔ Arena برقرار است (' + [string]$tls.DaysLeft + ' روز اعتبار گواهی)') $tlsDet
      }
    } else {
      Add-Result 'Arena' 'OK' 'اتصال TLS به دامنهٔ Arena برقرار است' $tlsDet
    }
    if ($tls.ChainStatus) {
      $chainLow = ([string]$tls.ChainStatus).ToLowerInvariant()
      if ($chainLow -ne '' -and $chainLow -ne 'none') {
        $script:Ev.ArenaCertChainBad = $true
        Add-Result 'Arena' 'WARN' ('وضعیت زنجیرهٔ گواهی راست‌نشده: ' + (Get-ShortText $tls.ChainStatus 200)) @('ممکن است گواهی توسط یک عامل میانی (آنتی‌ویروس/پروکسی شرکتی/VPN) جای‌گذاری شده باشد. در این حالت مرورگر ممکن است هشدار امنیتی بدهد یا درخواست‌ها را محدود کند.')
      }
    }
    if ($tls.IssuerSuspect) {
      $script:Ev.ArenaCertSuspect = $true
      Add-Result 'Arena' 'WARN' ('صادرکنندهٔ گواهی مشکوک است (احتمال جای‌گذاری گواهی توسط آنتی‌ویروس/پروکسی/فیلترشکن): ' + (Get-ShortText $tls.CertIssuer 140)) @('گواهی واقعی e2b.app باید از یک CA عمومی باشد (مثل Let''s Encrypt / Google Trust / Cloudflare). نرم‌افزارهای امنیتی که «بررسی HTTPS» دارند می‌توانند گواهی خود را جای‌گذاری کنند و باعث خطاهای نشست شوند.')
      Add-Fix 'در آنتی‌ویروس/فایروال: گزینهٔ «HTTPS Scanning / SSL Inspection» را بررسی کنید و قوانین آن برای دامنهٔ Arena را با تأیید خودتان تنظیم کنید.'
    }
  }

  # درخواست HTTP(S) به دامنهٔ Arena (بدون پروکسی، سپس با پروکسی سیستم)
  $arenaUrlBase = $arenaTargetUrl.TrimEnd('/')
  $arenaRootProbe = Invoke-HttpProbe -Url ($arenaUrlBase + '/') -Timeout $TimeoutMs
  $script:Probes['arena_root'] = $arenaRootProbe
  if ($arenaRootProbe.GotResponse) {
    $script:Ev.ArenaHttpStatus = $arenaRootProbe.Status
    $arTitle = ''
    if ($arenaRootProbe.Body -match '(?i)<title>([^<]+)</title>') { $arTitle = [string]$Matches[1] }
    $arDet = @(('کد وضعیت: ' + $arenaRootProbe.Status), ('زمان پاسخ: ' + [string]$arenaRootProbe.Ms + ' میلی‌ثانیه'), ('حجم پاسخ: ' + (Format-Size $arenaRootProbe.Body.Length)))
    if ($arTitle) { $arDet += ('عنوان صفحه: ' + $arTitle) }
    $arXfo = Get-HeaderValue $arenaRootProbe 'x-frame-options'
    $arCsp = Get-HeaderValue $arenaRootProbe 'content-security-policy'
    if ($arXfo -match '(?i)DENY|SAMEORIGIN') { $arDet += ('هدر X-Frame-Options: ' + $arXfo) }
    if ($arCsp) { $arDet += ('CSP: ' + (Get-ShortText $arCsp 140)) }
    if ($arenaRootProbe.Status -eq 200 -or $arenaRootProbe.Status -eq 401 -or $arenaRootProbe.Status -eq 403) {
      Add-Result 'Arena' 'OK' ('دامنهٔ Arena پاسخ HTTP می‌دهد (کد ' + $arenaRootProbe.Status + ')') $arDet
    } else {
      Add-Result 'Arena' 'WARN' ('دامنهٔ Arena پاسخ غیرمنتظره داد (کد ' + $arenaRootProbe.Status + ')') $arDet
    }
  } else {
    $script:Ev.ArenaErrorText = [string]$arenaRootProbe.Error
    Add-Result 'Arena' 'FAIL' 'دامنهٔ Arena به درخواست HTTPS پاسخ نداد' @(('خطا: ' + (Get-ShortText (Protect-Secrets $arenaRootProbe.Error) 220)))
  }

  # /api/health روی دامنهٔ Arena
  $arenaHealth = Invoke-HttpProbe -Url ($arenaUrlBase + '/api/health') -Timeout $TimeoutMs
  $script:Probes['arena_health'] = $arenaHealth
  if ($arenaHealth.GotResponse) {
    $ahJson = Convert-FromJsonSafe $arenaHealth.Body
    $ahData = Get-JsonField $ahJson 'data'
    $ahStatus = [string](Get-JsonField $ahData 'status')
    $ahDb = [string](Get-JsonField $ahData 'database')
    $script:Ev.ArenaHealthStatus = [string]$arenaHealth.Status
    if ($arenaHealth.Status -eq 200 -and [bool](Get-JsonField $ahJson 'ok')) {
      $script:Ev.ArenaHealthOk = $true
      Add-Result 'Arena' 'OK' ('مسیر سلامت روی دامنهٔ Arena سالم است (/api/health → ' + $ahStatus + '، دیتابیس: ' + $ahDb + ')') @(('زمان پاسخ: ' + [string]$arenaHealth.Ms + ' میلی‌ثانیه'))
    } else {
      Add-Result 'Arena' 'WARN' ('/api/health روی دامنهٔ Arena پاسخ ناسالم داد (کد ' + $arenaHealth.Status + ')') @(('ابتدای پاسخ: ' + (Get-ShortText (Protect-Secrets $arenaHealth.Body) 180)))
    }
  } else {
    Add-Result 'Arena' 'WARN' '/api/health روی دامنهٔ Arena در دسترس نبود' @(('خطا: ' + (Get-ShortText (Protect-Secrets $arenaHealth.Error) 200)))
  }

  # درخواست از طریق پروکسی سیستم (برای تشخیص پروکسی معیوب)
  $arenaViaProxy = Invoke-HttpProbe -Url ($arenaUrlBase + '/api/health') -Timeout $TimeoutMs -UseSystemProxy
  $script:Probes['arena_via_proxy'] = $arenaViaProxy
  if ($arenaViaProxy.ViaProxy) {
    $script:Ev.ProxyAppliesArena = $true
    if ($arenaViaProxy.GotResponse) {
      if ($arenaViaProxy.Status -eq $arenaHealth.Status) {
        Add-Result 'Arena' 'INFO' ('مسیر پروکسی سیستم برای دامنهٔ Arena: ' + (Get-ShortText (Protect-Secrets $arenaViaProxy.UsedProxy) 120) + ' — پاسخ یکسان با اتصال مستقیم (کد ' + $arenaViaProxy.Status + ')') @()
      } else {
        Add-Result 'Arena' 'WARN' ('پاسخ از طریق پروکسی سیستم متفاوت است (پروکسی: کد ' + $arenaViaProxy.Status + ' در برابر مستقیم: کد ' + $arenaHealth.Status + ')') @('یعنی پروکسی/فیلترشکن رفتار درخواست‌ها را تغییر می‌دهد — می‌تواند علت خطای نشست باشد.')
        Add-Fix 'پروکسی/VPN را موقتاً غیرفعال کنید یا دامنهٔ Arena را در استثناها بگذارید و دوباره تست کنید.'
      }
    } else {
      Add-Result 'Arena' 'WARN' ('اتصال از طریق پروکسی سیستم به دامنهٔ Arena ناموفق بود (' + (Get-ShortText (Protect-Secrets $arenaViaProxy.UsedProxy) 100) + ')') @(('خطا: ' + (Get-ShortText (Protect-Secrets $arenaViaProxy.Error) 180)), 'در حالی که اتصال مستقیم (بالا) را ببینید؛ اگر مستقیم موفق است، پروکسی عامل مشکل است.')
      Add-Fix 'پروکسی/VPN را بررسی/موقتاً غیرفعال کنید یا دامنهٔ Arena را از پروکسی مستثنی کنید.'
    }
  } elseif ($proxyLocal.Applies -or $script:Ev.ProxyEnabled) {
    Add-Result 'Arena' 'INFO' 'پروکسی سیستم برای این آدرس Arena اعمال نشد (اتصال مستقیم بود)' @()
  }
}

# ===========================================================================
#  یافتن مسیر پروژه (برای بخش‌های ۵ تا ۸)
# ===========================================================================
Write-ConsoleSection 'یافتن مسیر پروژه'

function Get-ProjectScore {
  param([string]$Dir)
  $score = 0
  $notes = New-Object -TypeName 'System.Collections.Generic.List[string]'
  $pkgS = Join-PathParts $Dir 'package.json'
  if (Test-Path -LiteralPath $pkgS -PathType Leaf) {
    $score += 3
    [void]$notes.Add('package.json')
    $pjS = Convert-FromJsonSafe (Get-FileTextSafe $pkgS)
    if ($pjS -ne $null) {
      $nmS = [string](Get-JsonField $pjS 'name')
      if ($nmS -match '(?i)lingua') { $score += 3; [void]$notes.Add('name=lingua') }
    }
  }
  foreach ($cnS in @('next.config.ts', 'next.config.js', 'next.config.mjs')) {
    if (Test-Path -LiteralPath (Join-PathParts $Dir $cnS) -PathType Leaf) { $score += 3; [void]$notes.Add($cnS); break }
  }
  if ((Test-Path -LiteralPath (Join-PathParts $Dir 'src/app') -PathType Container) -or (Test-Path -LiteralPath (Join-PathParts $Dir 'app') -PathType Container)) { $score += 2; [void]$notes.Add('app-router') }
  if ((Test-Path -LiteralPath (Join-PathParts $Dir 'src/middleware.ts') -PathType Leaf) -or (Test-Path -LiteralPath (Join-PathParts $Dir 'middleware.ts') -PathType Leaf)) { $score += 2; [void]$notes.Add('middleware.ts') }
  if ((Test-Path -LiteralPath (Join-PathParts $Dir 'src/lib/auth.ts') -PathType Leaf) -or (Test-Path -LiteralPath (Join-PathParts $Dir 'lib/auth.ts') -PathType Leaf)) { $score += 2; [void]$notes.Add('lib/auth.ts') }
  if (Test-Path -LiteralPath (Join-PathParts $Dir '.data/lingua.db') -PathType Leaf) { $score += 2; [void]$notes.Add('.data/lingua.db') }
  if (Test-Path -LiteralPath (Join-PathParts $Dir '.next') -PathType Container) { $score += 1; [void]$notes.Add('.next') }
  if (Test-Path -LiteralPath (Join-PathParts $Dir 'node_modules') -PathType Container) { $score += 1; [void]$notes.Add('node_modules') }
  return [pscustomobject]@{ Score = $score; Notes = [string]::Join(', ', $notes.ToArray()) }
}

function Find-ProjectRoots {
  param([string]$Hint)
  $candS = New-Object -TypeName 'System.Collections.Generic.List[string]'
  if ($Hint) { [void]$candS.Add($Hint) }
  foreach ($startS in @($PSScriptRoot, (Get-Location).Path)) {
    if ($startS) {
      $pS = $startS
      for ($iS = 0; $iS -le 4; $iS++) {
        if (-not $pS) { break }
        [void]$candS.Add($pS)
        $parS = Split-Path -Parent $pS
        if ($parS -eq $pS) { break }
        $pS = $parS
      }
    }
  }
  $profS = ''
  try { $profS = [Environment]::GetFolderPath('UserProfile') } catch { $profS = '' }
  if (-not $profS) { $profS = [string]$env:USERPROFILE }
  if ($profS) {
    foreach ($subS in @('Desktop', 'Documents', 'Downloads', 'source/repos', 'Projects', 'projects', 'dev', 'code', 'Code')) {
      $dirS = Join-PathParts $profS $subS
      if (Test-Path -LiteralPath $dirS -PathType Container) {
        try {
          $kidsS = Get-ChildItem -LiteralPath $dirS -Directory -Depth 1 -ErrorAction SilentlyContinue
          foreach ($kS in $kidsS) { [void]$candS.Add($kS.FullName) }
        } catch {
          try {
            $kidsS2 = Get-ChildItem -LiteralPath $dirS -Directory -ErrorAction SilentlyContinue
            foreach ($kS2 in $kidsS2) { [void]$candS.Add($kS2.FullName) }
          } catch { }
        }
      }
    }
  }
  $seenS = @{}
  $outS = New-Object -TypeName 'System.Collections.Generic.List[object]'
  foreach ($cS in $candS) {
    if (-not $cS) { continue }
    if (-not (Test-Path -LiteralPath $cS -PathType Container)) { continue }
    $fullS = ''
    try { $fullS = (Resolve-Path -LiteralPath $cS -ErrorAction Stop).Path } catch { continue }
    $keyS = $fullS.ToLowerInvariant()
    if ($seenS.ContainsKey($keyS)) { continue }
    $seenS[$keyS] = $true
    $scS = Get-ProjectScore $fullS
    [void]$outS.Add([pscustomobject]@{ Path = $fullS; Score = [int]$scS.Score; Notes = [string]$scS.Notes })
  }
  $sortedS = @($outS | Sort-Object -Property Score -Descending)
  return $sortedS
}

$rootsS = @(Find-ProjectRoots -Hint $ProjectPath)
$bestS = $null
if ($rootsS.Count -gt 0) { $bestS = $rootsS[0] }
if ($bestS -ne $null -and $bestS.Score -ge 10) {
  $script:Root = [string]$bestS.Path
  $script:Ev.RootOk = $true
  Add-Result 'پروژه' 'OK' ('مسیر پروژه پیدا شد: ' + $script:Root) @(('امتیاز تشخیص: ' + [string]$bestS.Score + ' (' + [string]$bestS.Notes + ')'))
} elseif ($bestS -ne $null -and $bestS.Score -ge 6) {
  $script:Root = [string]$bestS.Path
  $script:Ev.RootOk = $true
  Add-Result 'پروژه' 'WARN' ('پوشهٔ پیدا شده کاملاً مطابق پروژهٔ LINGUA AI نیست: ' + $script:Root) @(('امتیاز تشخیص: ' + [string]$bestS.Score + ' (' + [string]$bestS.Notes + ')'), 'اگر مسیر دقیق پروژه جای دیگری است، با پارامتر -ProjectPath اجرا کنید.')
} else {
  Add-Result 'پروژه' 'INFO' 'پروژهٔ LINGUA AI روی این سیستم پیدا نشد' @('بررسی‌های وابسته به فایل‌های پروژه (لاگ‌ها و بیلد) محدود می‌شوند؛ بقیهٔ بررسی‌های شبکه مستقل از آن‌اند.')
}

$script:BuildId = ''
$buildIdTimeS = $null
if ($script:Root) {
  $bidPath = Join-PathParts $script:Root '.next/BUILD_ID'
  if (Test-Path -LiteralPath $bidPath -PathType Leaf) {
    try {
      $script:BuildId = (Get-FileTextSafe $bidPath).Trim()
      $buildIdTimeS = (Get-Item -LiteralPath $bidPath).LastWriteTime
    } catch { }
  } else {
    $script:Ev.BuildMissing = $true
  }
}

# ===========================================================================
#  ۵ و ۶) پورت‌های پروژه و پردازش‌های مرتبط
# ===========================================================================
Write-ConsoleSection '۵ و ۶) پورت‌های پروژه و پردازش‌های مرتبط'

$portScanOkS = Initialize-ListeningPorts
$appPort = 3000
try { $appPort = ([Uri]$script:Base).Port } catch { $appPort = 3000 }
if ($appPort -le 0) { $appPort = 3000 }

$listenItemsS = @()
if ($script:ListenPorts.ContainsKey($appPort)) { $listenItemsS = @($script:ListenPorts[$appPort]) }
$portOpenS = ($listenItemsS.Count -gt 0)
$listenerPidsS = @()
$listenAddrsS = @()
foreach ($liS in $listenItemsS) {
  if ($listenerPidsS -notcontains $liS.ProcId) { $listenerPidsS += [int]$liS.ProcId }
  if ($listenAddrsS -notcontains $liS.Address) { $listenAddrsS += [string]$liS.Address }
}
$wildcardS = $false
foreach ($adS in $listenAddrsS) { if ($adS -eq '0.0.0.0' -or $adS -eq '::' -or $adS -eq '*') { $wildcardS = $true } }
$onlyLocalS = ($listenAddrsS.Count -gt 0 -and -not $wildcardS)
$lNameS = ''
$lPidS = 0
if ($listenerPidsS.Count -gt 0) { $lPidS = [int]$listenerPidsS[0]; $lNameS = Get-ProcName $lPidS }
$wrongProcS = ($portOpenS -and $lNameS -and ($lNameS -notmatch '(?i)^(node|next|bun|deno)'))
$script:Ev.PortOpen = $portOpenS
$script:Ev.PortPid = $lPidS
$script:Ev.PortProc = $lNameS
$script:Ev.WrongProc = $wrongProcS
$script:Ev.OnlyLocalhost = $onlyLocalS
$script:Ev.MultiListen = ($listenerPidsS.Count -gt 1)

# پورت‌های مهم
$portMatrixS = @(
  @{ Port = $appPort; Role = 'برنامهٔ LINGUA AI' },
  @{ Port = 3001; Role = 'Next.js احتمالی دوم' },
  @{ Port = 4000; Role = 'پروکسی/سرویس احتمالی' },
  @{ Port = 8080; Role = 'پروکسی/سرویس احتمالی' },
  @{ Port = 5432; Role = 'PostgreSQL (این پروژه استفاده نمی‌کند)' },
  @{ Port = 6379; Role = 'Redis (این پروژه استفاده نمی‌کند)' }
)
$seenP = @{}
$pLines = New-Object 'System.Collections.Generic.List[string]'
foreach ($pmS in $portMatrixS) {
  $pnS = [int]$pmS['Port']
  if ($seenP.ContainsKey($pnS)) { continue }
  $seenP[$pnS] = $true
  if ($script:ListenPorts.ContainsKey($pnS)) {
    $pitemsS = @($script:ListenPorts[$pnS])
    $pdS = ''
    foreach ($pixS in $pitemsS) {
      $nmS = Get-ProcName ([int]$pixS.ProcId)
      if ($pdS) { $pdS = $pdS + '، ' }
      $pdS = $pdS + ([string]$pixS.Address + ' → ' + $nmS + ' PID ' + [int]$pixS.ProcId)
    }
    [void]$pLines.Add(('باز: ' + $pnS + ' (' + [string]$pmS['Role'] + ') — ' + $pdS))
  } else {
    [void]$pLines.Add(('بسته: ' + $pnS + ' (' + [string]$pmS['Role'] + ')'))
  }
}
Add-Result 'پورت‌ها' 'INFO' 'وضعیت پورت‌های مورد استفادهٔ پروژه' $pLines.ToArray()

if ($portScanOkS) {
  if ($portOpenS -and $wrongProcS) {
    Add-Result 'پورت‌ها' 'FAIL' ('پورت ' + $appPort + ' توسط برنامهٔ دیگری اشغال شده: ' + $lNameS + ' (PID ' + $lPidS + ')') @('تا این پورت آزاد نشود، سرور LINGUA AI روی آن بالا نمی‌آید. این اسکریپت هیچ فرآیندی را نمی‌بندد.')
    Add-Fix ('برنامه‌ای که پورت ' + $appPort + ' را گرفته (PID ' + $lPidS + ') شناسایی و با تأیید خودتان ببندید، یا سرور برنامه را روی پورت دیگری اجرا کنید (مثلاً $env:PORT=3001; npm start).')
  } elseif (-not $portOpenS) {
    Add-Result 'پورت‌ها' 'FAIL' ('هیچ فرآیندی روی پورت ' + $appPort + ' گوش نمی‌دهد (سرور محلی اجرا نیست)') @('اگر انتظار دارید سرور محلی بالا باشد، در ترمینال پروژه «npm run dev» یا «npm start» را اجرا کنید و دوباره این اسکریپت را بگیرید.')
    Add-Fix 'سرور محلی را اجرا کنید: در پوشهٔ پروژه npm run dev (توسعه) یا پس از npm run build دستور npm start را اجرا کنید.'
  } elseif ($onlyLocalS) {
    Add-Result 'پورت‌ها' 'OK' ('سرور محلی روی پورت ' + $appPort + ' فعال است (فقط روی localhost/127.0.0.1)') @(('فرآیند: ' + $lNameS + ' — PID ' + $lPidS), ('آدرس: ' + ($listenAddrsS -join '، ')))
  } else {
    Add-Result 'پورت‌ها' 'OK' ('سرور محلی روی پورت ' + $appPort + ' فعال است') @(('فرآیند: ' + $lNameS + ' — PID ' + $lPidS), ('آدرس: ' + ($listenAddrsS -join '، ')))
  }
} else {
  Add-Result 'پورت‌ها' 'INFO' ('خواندن فهرست پورت‌های شنونده ممکن نشد؛ نتیجهٔ تست مستقیم TCP روی آدرس محلی در بخش بعد می‌آید.') @()
}

# پردازش‌های Node
$nodeProcsS = @()
try {
  $ciListS = @(Get-CimInstance -ClassName Win32_Process -Filter "Name='node.exe'" -ErrorAction Stop)
  foreach ($ciS in $ciListS) {
    $nodeProcsS += [pscustomobject]@{ ProcId = [int]$ciS.ProcessId; Cmd = [string]$ciS.CommandLine }
  }
} catch {
  try {
    $gpListS = @(Get-Process -Name node -ErrorAction Stop)
    foreach ($gpS in $gpListS) { $nodeProcsS += [pscustomobject]@{ ProcId = [int]$gpS.Id; Cmd = '(CommandLine در دسترس نیست)' } }
  } catch { }
}
$nextFoundS = $false
$devModeS = $false
foreach ($npS in $nodeProcsS) {
  if ([int]$npS.ProcId -eq [int]$script:Ev.PortPid) { $nextFoundS = $true }
  if ($npS.Cmd -match '(?i)\bnext\b' -or $npS.Cmd -match '(?i)next-server') { $nextFoundS = $true }
  if ($npS.Cmd -match '(?i)\bnext\b.*\bdev\b') { $devModeS = $true }
}
if ($lNameS -match '(?i)^(node|next|bun|deno)') { $nextFoundS = $true }
$script:Ev.NodeCount = $nodeProcsS.Count
$script:Ev.NextProcFound = $nextFoundS
$script:Ev.DevMode = $devModeS

$nodeVerS = $null
try {
  $cmdNode = Get-Command node -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
  if ($cmdNode) {
    $nvOut = & ([string]$cmdNode.Source) '-v' 2>$null | Select-Object -First 1
    if ($LASTEXITCODE -eq 0 -and $nvOut) { $nodeVerS = ([string]$nvOut).Trim() }
    else { $nodeVerS = '' }
  }
} catch { $nodeVerS = $null }
if ($nodeVerS -eq '') { $nodeVerS = $null }
if (-not $nodeVerS) { $script:Ev.NodeMissing = $true }

if ($nodeProcsS.Count -gt 0) {
  $npLinesS = New-Object 'System.Collections.Generic.List[string]'
  foreach ($npX in $nodeProcsS) {
    $isOurS = ''
    if ([int]$npX.ProcId -eq [int]$script:Ev.PortPid) { $isOurS = ' [شنونده روی پورت ' + $appPort + ']' }
    $cmdTS = Get-ShortText (Protect-Secrets ([string]$npX.Cmd)) 150
    if (-not $cmdTS) { $cmdTS = '(بدون CommandLine)' }
    [void]$npLinesS.Add(('PID ' + [int]$npX.ProcId + $isOurS + ' — ' + $cmdTS))
  }
  Add-Result 'پروسه‌ها' 'OK' ('فرآیندهای Node در حال اجرا (' + $nodeProcsS.Count + ')') $npLinesS.ToArray()
} elseif ($script:Ev.NodeMissing) {
  Add-Result 'پروسه‌ها' 'FAIL' 'Node.js در PATH نیست و هیچ فرآیند Node اجرا نمی‌شود' @('برای اجرای محلی برنامه، Node.js نسخهٔ 18.18 یا بالاتر لازم است.')
} else {
  Add-Result 'پروسه‌ها' 'WARN' 'هیچ فرآیند Node در حال اجرا نیست' @('سرور محلی اجرا نیست؛ اگر انتظار اجرای آن را دارید، ترمینال پروژه را بررسی کنید.')
}

# پردازش‌های مرتبط دیگر (پروکسی/VPN/آنتی‌ویروس با HTTPS scanning)
try {
  $otherProcs = @(Get-Process -ErrorAction SilentlyContinue | Where-Object { $_.ProcessName -match '(?i)^(v2ray|v2rayN|xray|clash|clash-verge|clash-meta|nekoray|nekobox|sing-box|hiddify|hiddify-cli|hiddify-desktop|warp|warp-svc|cloudflare-warp|mihomo|outline|outline-client|proxifier|privoxy|tor|tun2socks|openvpn|wireguard|protonvpn|nordvpn|expressvpn|surfshark|betternet|psiphon|lantern|fiddler|mitmproxy|charles|httpdebugger|proxyman)' })
  if ($otherProcs.Count -gt 0) {
    $opLines = @()
    foreach ($op in $otherProcs) { $opLines += ([string]$op.ProcessName + ' (PID ' + [string]$op.Id + ')') }
    Add-Result 'پروسه‌ها' 'WARN' ('فرآیندهای VPN/پروکسی/دیباگ شبکه در حال اجرا (' + $otherProcs.Count + ')') ($opLines + @('این برنامه‌ها می‌توانند اتصال مرورگر/برنامه به دامنهٔ Arena یا سرور محلی را از طریق تونل/پروکسی تغییر دهند؛ اگر خطا با روشن‌بودن آن‌ها رخ می‌دهد، موقتاً با تأیید خودتان غیرفعالشان کنید و دوباره تست کنید.'))
    Add-Fix 'اگر VPN/پروکسی/فیلترشکن فعال است، برای تست یک بار آن را موقتاً غیرفعال کنید (یا برنامه و دامنهٔ Arena را از تونل مستثنی کنید) و ورود را دوباره امتحان کنید.'
  } else {
    Add-Result 'پروسه‌ها' 'OK' 'هیچ فرآیند شناخته‌شدهٔ VPN/پروکسی/دیباگ شبکه (v2ray، clash، هیدیفای، فیدلر، ...) در حال اجرا نیست' @()
  }
} catch {
  Add-Result 'پروسه‌ها' 'INFO' 'بررسی فرآیندهای VPN/پروکسی ممکن نشد' @([string]$_.Exception.Message)
}

# ===========================================================================
#  ۷) وضعیت پاسخ‌گویی سرور محلی
# ===========================================================================
Write-ConsoleSection '۷) وضعیت پاسخ‌گویی سرور محلی'

# تست مستقیم TCP روی نام‌های محلی (کشف مشکل IPv6/127.0.0.1 در برابر localhost)
$tcp127 = Test-TcpPort -TargetHost '127.0.0.1' -Port $appPort -Timeout 2500
$tcpLoc = Test-TcpPort -TargetHost 'localhost' -Port $appPort -Timeout 2500
$tcp6 = Test-TcpPort -TargetHost '::1' -Port $appPort -Timeout 2500
$script:Ev.LoopbackTcpOk = $tcp127
$script:Ev.LocalhostTcpOk = $tcpLoc
$script:Ev.Ipv6TcpOk = $tcp6
if ($tcp127 -and $tcpLoc) {
  Add-Result 'سرور محلی' 'OK' ('اتصال TCP محلی روی پورت ' + $appPort + ' برقرار است (127.0.0.1 و localhost)') @()
} elseif ($tcp127 -or $tcpLoc) {
  $which = '127.0.0.1'
  $other = 'localhost'
  if (-not $tcp127) { $which = 'localhost'; $other = '127.0.0.1' }
  Add-Result 'سرور محلی' 'WARN' ('فقط ' + $which + ' به پورت ' + $appPort + ' وصل می‌شود و ' + $other + ' نه') @('یعنی مشکل نام میزبان/IPv6 وجود دارد (Windows معمولاً localhost را اول با ::1 امتحان می‌کند). مرورگر را با همان نامی باز کنید که جواب می‌دهد یا در ترمینال سرور را با 0.0.0.0 اجرا کنید.', ('::1 → ' + [string]$tcp6 + ' | 127.0.0.1 → ' + [string]$tcp127 + ' | localhost → ' + [string]$tcpLoc))
  Add-Fix ('برنامه را با همان آدرسی باز کنید که پاسخ می‌دهد (' + $which + ':' + $appPort + ')؛ اگر با localhost کار نمی‌کند، 127.0.0.1 را امتحان کنید.')
} else {
  Add-Result 'سرور محلی' 'WARN' ('هیچ اتصال TCP محلی روی پورت ' + $appPort + ' برقرار نشد') @('سرور محلی در حال اجرا نیست یا پورت اشتباه است (اگر سرور روی پورت دیگری اجرا شده، با پارامتر -BaseUrl بدهید).')
}

$localReachable = ($tcp127 -or $tcpLoc)
if (-not $localReachable) {
  Add-Result 'سرور محلی' 'INFO' 'بررسی‌های HTTP سرور محلی انجام نشد چون سرور در دسترس نیست' @('بخش‌های DNS/پروکسی/Arena در بالا مستقل از سرور محلی معتبرند.')
} else {
  $localBase = $script:Base
  if (-not $tcp127 -and $tcpLoc) { $localBase = 'http://localhost:' + $appPort }
  elseif ($tcp127 -and -not $tcpLoc) { $localBase = 'http://127.0.0.1:' + $appPort }
  $script:LocalExtra = $localBase

  # صفحهٔ اصلی
  $rootP = Invoke-HttpProbe -Url ($localBase + '/') -Timeout $TimeoutMs
  $script:Probes['local_root'] = $rootP
  if ($rootP.GotResponse) {
    $rpTitle = ''
    if ($rootP.Body -match '(?i)<title>([^<]+)</title>') { $rpTitle = [string]$Matches[1] }
    $rpDet = @(('کد وضعیت: ' + $rootP.Status), ('زمان پاسخ: ' + [string]$rootP.Ms + ' میلی‌ثانیه'), ('حجم HTML: ' + (Format-Size $rootP.Body.Length)))
    if ($rpTitle) { $rpDet += ('عنوان: ' + $rpTitle) }
    if ($rootP.Status -eq 200 -and ($rootP.Body -match '(?i)LINGUA AI')) {
      Add-Result 'سرور محلی' 'OK' 'صفحهٔ اصلی سرور محلی سرو می‌شود' $rpDet
    } else {
      Add-Result 'سرور محلی' 'WARN' ('صفحهٔ اصلی سرور محلی پاسخ غیرمنتظره داد (کد ' + $rootP.Status + ')') $rpDet
    }
    $ccR = Get-HeaderValue $rootP 'cache-control'
    if ($ccR -match '(?i)no-store|no-cache|max-age=0') { $script:Ev.HtmlNoCache = $true; Add-Result 'سرور محلی' 'OK' ('HTML با هدر ضدکش سرو می‌شود: ' + $ccR) @() }
    $xfoR = Get-HeaderValue $rootP 'x-frame-options'
    if ($xfoR -match '(?i)DENY|SAMEORIGIN') { $script:Ev.XfoBlocking = $true; Add-Result 'سرور محلی' 'WARN' ('هدر X-Frame-Options نمایش در iframe را مسدود می‌کند: ' + $xfoR) @() }
    if ($rootP.Ms -gt 3000) { Add-Result 'سرور محلی' 'WARN' ('پاسخ سرور محلی کند است (' + [string]$rootP.Ms + ' میلی‌ثانیه)') @('کندی شدید می‌تواند باعث timeout شدن بررسی نشست و پیام «خطای شبکه» شود.') }
    if ($script:BuildId -and $rootP.Body.IndexOf($script:BuildId, [System.StringComparison]::Ordinal) -lt 0) {
      $script:Ev.HtmlStaleChunks = $true
      Add-Result 'سرور محلی' 'WARN' 'HTML سروشده با BUILD_ID روی دیسک مطابقت ندارد (سرور از بیلد دیگری اجرا شده یا کش صفحه)' @(('BUILD_ID روی دیسک: ' + $script:BuildId))
    }
  } else {
    Add-Result 'سرور محلی' 'FAIL' 'سرور محلی به درخواست HTTP صفحهٔ اصلی پاسخ نداد' @(('خطا: ' + (Get-ShortText (Protect-Secrets $rootP.Error) 200)))
  }

  # صفحهٔ ورود
  $loginP = Invoke-HttpProbe -Url ($localBase + '/login') -Timeout $TimeoutMs
  if ($loginP.GotResponse -and $loginP.Status -eq 200 -and $loginP.Body.Length -gt 500) {
    Add-Result 'سرور محلی' 'OK' 'صفحهٔ ورود (/login) بارگذاری می‌شود' @(('حجم HTML: ' + (Format-Size $loginP.Body.Length) + ' — زمان: ' + [string]$loginP.Ms + ' میلی‌ثانیه'))
  } elseif ($loginP.GotResponse) {
    Add-Result 'سرور محلی' 'WARN' ('صفحهٔ ورود /login پاسخ ' + $loginP.Status + ' داد') @()
  } else {
    Add-Result 'سرور محلی' 'WARN' 'صفحهٔ ورود (/login) بارگذاری نشد' @(('خطا: ' + (Get-ShortText (Protect-Secrets $loginP.Error) 160)))
  }

  # سلامت
  $healthP = Invoke-HttpProbe -Url ($localBase + '/api/health') -Timeout $TimeoutMs
  $script:Probes['local_health'] = $healthP
  if ($healthP.GotResponse) {
    $script:Ev.HealthMs = [int]$healthP.Ms
    $hj = Convert-FromJsonSafe $healthP.Body
    $hd = Get-JsonField $hj 'data'
    $script:Ev.HealthStatus = [string](Get-JsonField $hd 'status')
    $script:Ev.HealthDb = [string](Get-JsonField $hd 'database')
    $cntH = Get-JsonField $hd 'counts'
    if ($cntH -ne $null) {
      try { $script:Ev.Users = [int](Get-JsonField $cntH 'users') } catch { $script:Ev.Users = -1 }
    }
    if ($healthP.Status -eq 200 -and [bool](Get-JsonField $hj 'ok')) {
      $script:Ev.HealthOk = $true
      $hDet = @(('status: ' + $script:Ev.HealthStatus + ' — database: ' + $script:Ev.HealthDb), ('زمان پاسخ: ' + [string]$healthP.Ms + ' میلی‌ثانیه'))
      if ($script:Ev.Users -ge 0) { $hDet += ('تعداد کاربران دیتابیس: ' + [string]$script:Ev.Users) }
      Add-Result 'سرور محلی' 'OK' '/api/health سالم است (200 و ok:true)' $hDet
      if ($script:Ev.HealthDb -eq 'sqlite' -and $script:Ev.HealthStatus -eq 'healthy') { $script:Ev.DbHealthy = $true }
      if ($script:Ev.Users -eq 0) { Add-Result 'سرور محلی' 'WARN' 'دیتابیس هیچ کاربری ندارد (seed نشده)' @('ورود با حساب دمو ممکن نیست؛ پیام «ایمیل یا رمز عبور نادرست است» می‌آید، نه خطای نشست.') }
    } else {
      Add-Result 'سرور محلی' 'FAIL' ('/api/health پاسخ سالم نداد (کد ' + $healthP.Status + ')') @(('ابتدای پاسخ: ' + (Get-ShortText (Protect-Secrets $healthP.Body) 160)))
    }
    $dateH = Get-HeaderValue $healthP 'date'
    if ($dateH) {
      try {
        $srvDate = [DateTime]::Parse($dateH, [System.Globalization.CultureInfo]::InvariantCulture, ([System.Globalization.DateTimeStyles]::AssumeUniversal -bor [System.Globalization.DateTimeStyles]::AdjustToUniversal))
        $skew = [math]::Abs(((Get-Date).ToUniversalTime() - $srvDate).TotalSeconds)
        $script:Ev.ClockSkewSec = [int]$skew
        if ($skew -gt 300) { Add-Result 'سرور محلی' 'WARN' ('اختلاف ساعت سرور/پروکسی با این سیستم ' + [string]$script:Ev.ClockSkewSec + ' ثانیه است') @('اختلاف ساعت زیاد می‌تواند اعتبار توکن نشست را زیر سؤال ببرد. ساعت ویندوز و پروکسی/VPN را بررسی کنید.') }
      } catch { }
    }
  } else {
    Add-Result 'سرور محلی' 'FAIL' '/api/health در دسترس نیست' @(('خطا: ' + (Get-ShortText (Protect-Secrets $healthP.Error) 160)))
  }

  # CORS (با Origin: null)
  $corsP = Invoke-HttpProbe -Url ($localBase + '/api/health') -Headers @{ 'Origin' = 'null' } -Timeout $TimeoutMs
  if ($corsP.GotResponse) {
    $acaoP = Get-HeaderValue $corsP 'access-control-allow-origin'
    $acacP = Get-HeaderValue $corsP 'access-control-allow-credentials'
    if ($acaoP -eq '*') {
      $script:Ev.CorsLive = $true
      if ($acacP) {
        Add-Result 'سرور محلی' 'FAIL' 'CORS هم‌زمان با «*» هدر Allow-Credentials دارد (مرورگر آن را رد می‌کند)' @()
      } else {
        Add-Result 'سرور محلی' 'OK' 'CORS برای API فعال است (Access-Control-Allow-Origin: * بدون credentials)' @()
      }
    } elseif ($acaoP) {
      Add-Result 'سرور محلی' 'WARN' ('CORS فقط برای مبدأ مشخص فعال است: ' + $acaoP) @('در iframe با مبدأ مبهم یا دامنهٔ دیگر، مرورگر درخواست‌های API را بلاک می‌کند.')
    } else {
      Add-Result 'سرور محلی' 'FAIL' 'هدر Access-Control-Allow-Origin در پاسخ API وجود ندارد' @('در محیط‌های جاسازی‌شده (iframe/مبدأ مبهم) یا درخواست از دامنه/پورت دیگر، مرورگر پاسخ را بلاک می‌کند → پیام «Failed to fetch / خطای شبکه» یا خطای نشست.')
    }
  }
  $pfP = Invoke-HttpProbe -Url ($localBase + '/api/auth/login') -Method 'OPTIONS' -Headers @{ 'Origin' = 'null'; 'Access-Control-Request-Method' = 'POST'; 'Access-Control-Request-Headers' = 'content-type, authorization, x-lingua-token' } -Timeout $TimeoutMs
  if ($pfP.GotResponse) {
    $pfH = Get-HeaderValue $pfP 'access-control-allow-headers'
    $pfO = Get-HeaderValue $pfP 'access-control-allow-origin'
    if (($pfP.Status -eq 204 -or $pfP.Status -eq 200) -and $pfO -and ($pfH -match '(?i)authorization') -and ($pfH -match '(?i)x-lingua-token')) {
      $script:Ev.PreflightOk = $true
      Add-Result 'سرور محلی' 'OK' 'پاسخ preflight (OPTIONS) برای هدرهای توکن درست است' @(('کد: ' + $pfP.Status))
    } else {
      Add-Result 'سرور محلی' 'WARN' ('پاسخ preflight (OPTIONS) ناقص است (کد ' + $pfP.Status + ')') @(('Allow-Origin: ' + $pfO), ('Allow-Headers: ' + $pfH))
    }
  }

  # مسیرهای نشست
  $meP = Invoke-HttpProbe -Url ($localBase + '/api/auth/me') -Timeout $TimeoutMs
  if ($meP.GotResponse) {
    $script:Ev.MeNoAuthStatus = $meP.Status
    $meCcP = Get-HeaderValue $meP 'cache-control'
    if ($meP.Status -eq 401) {
      if ($meCcP -match '(?i)no-store') {
        $script:Ev.NoStoreLive = $true
        Add-Result 'سرور محلی' 'OK' '/api/auth/me بدون توکن ۴۰۱ + no-store داد (ضدکش)' @(('Cache-Control: ' + $meCcP))
      } else {
        $script:Ev.NoStoreLive = $false
        Add-Result 'سرور محلی' 'FAIL' 'پاسخ ۴۰۱ مسیر نشست ضدکش نیست (هدر no-store ندارد)' @('یک ۴۰۱ قدیمی می‌تواند از کش مرورگر/پروکسی بعد از ورود موفق تکرار شود و همان پیام خطای نشست را بدهد.')
      }
    } elseif ($meP.Status -eq 200) {
      Add-Result 'سرور محلی' 'FAIL' '/api/auth/me بدون توکن پاسخ ۲۰۰ داد (نقص امنیتی/نشست ساختگی)' @()
    } else {
      Add-Result 'سرور محلی' 'INFO' ('پاسخ /api/auth/me بدون توکن: کد ' + $meP.Status) @()
    }
  }
  $glP = Invoke-HttpProbe -Url ($localBase + '/api/auth/login') -Timeout $TimeoutMs
  if ($glP.GotResponse) {
    $script:Ev.LoginRouteStatus = $glP.Status
    if ($glP.Status -eq 405) { Add-Result 'سرور محلی' 'OK' 'مسیر /api/auth/login ثبت شده است (GET → 405)' @() }
    elseif ($glP.Status -eq 404) { Add-Result 'سرور محلی' 'FAIL' 'مسیر /api/auth/login پیدا نشد (404)' @('سرور دیگری روی این پورت یا نسخهٔ متفاوت برنامه.') }
  }
  $plP = Invoke-HttpProbe -Url ($localBase + '/api/auth/login') -Method 'POST' -ContentType 'application/json' -Body '{}' -Timeout $TimeoutMs
  if ($plP.GotResponse) {
    $script:Ev.LoginEmptyStatus = $plP.Status
    if ($plP.Status -eq 400 -or $plP.Status -eq 401) {
      Add-Result 'سرور محلی' 'OK' ('مسیر ورود فعال است (POST با بدنهٔ خالی → کد ' + $plP.Status + '؛ نشستی ساخته نشد)') @()
    } elseif ($plP.Status -eq 429) {
      Add-Result 'سرور محلی' 'WARN' 'محدودیت نرخ ورود فعال شده (429) — بیش از ۲۰ تلاش در دقیقه از این IP' @('چند دقیقه صبر کنید و دوباره امتحان کنید؛ پیام این حالت «تلاش‌های ورود بیش از حد مجاز است» است.')
    } elseif ($plP.Status -ge 500) {
      Add-Result 'سرور محلی' 'FAIL' ('مسیر ورود خطای داخلی سرور داد (کد ' + $plP.Status + ')') @(('ابتدای پاسخ: ' + (Get-ShortText (Protect-Secrets $plP.Body) 180)))
    } else {
      Add-Result 'سرور محلی' 'INFO' ('پاسخ POST /api/auth/login با بدنهٔ خالی: کد ' + $plP.Status) @()
    }
  }
  $agP = Invoke-HttpProbe -Url ($localBase + '/api/admin/stats') -Timeout $TimeoutMs
  if ($agP.GotResponse) {
    $script:Ev.AdminGuardStatus = $agP.Status
    if ($agP.Status -eq 401 -or $agP.Status -eq 403) { Add-Result 'سرور محلی' 'OK' ('مسیر مدیریتی بدون توکن بسته است (کد ' + $agP.Status + ')') @() }
    elseif ($agP.Status -eq 200) { Add-Result 'سرور محلی' 'FAIL' 'مسیر مدیریتی /api/admin/stats بدون توکن ۲۰۰ داد (نقص امنیتی)' @() }
  }

  # --- هم‌خوانی بیلد با سورس (مثل اسکریپت اول) ---
  if ($script:Root) {
    $newestT = $null
    $newestF = ''
    foreach ($wpS in @('src', 'package.json', 'next.config.ts')) {
      $fpS = Join-PathParts $script:Root $wpS
      if (Test-Path -LiteralPath $fpS -PathType Leaf) {
        try { $itS = Get-Item -LiteralPath $fpS; if ($null -eq $newestT -or $itS.LastWriteTime -gt $newestT) { $newestT = $itS.LastWriteTime; $newestF = $wpS } } catch { }
      } elseif (Test-Path -LiteralPath $fpS -PathType Container) {
        try {
          $itsS = @(Get-ChildItem -LiteralPath $fpS -Recurse -File -ErrorAction SilentlyContinue)
          foreach ($it2S in $itsS) {
            $ltS = $it2S.LastWriteTime
            if ($null -eq $newestT -or $ltS -gt $newestT) { $newestT = $ltS; $newestF = [string]$it2S.FullName }
          }
        } catch { }
      }
    }
    if (-not $devModeS -and $buildIdTimeS -ne $null -and $newestT -ne $null) {
      if ($newestT -gt $buildIdTimeS.AddSeconds(2)) {
        $script:Ev.StaleBuild = $true
        Add-Result 'سرور محلی' 'WARN' 'بیلد production از سورس عقب‌تر است' @(('آخرین تغییر سورس: ' + $newestT.ToString('yyyy-MM-dd HH:mm:ss')), ('زمان بیلد: ' + $buildIdTimeS.ToString('yyyy-MM-dd HH:mm:ss')), 'سرور اگر با npm start اجرا شده باشد کد قدیمی را اجرا می‌کند.')
      }
    }
  }
}

# ===========================================================================
#  ۸) خطاهای مرتبط با برنامه از گزارش‌های قابل دسترس
# ===========================================================================
Write-ConsoleSection '۸) خطاهای برنامه از گزارش‌های قابل دسترس'

$logFilesS = New-Object 'System.Collections.Generic.List[string]'
$logDirs = New-Object 'System.Collections.Generic.List[string]'
if ($script:Root) {
  [void]$logDirs.Add($script:Root)
  [void]$logDirs.Add((Join-PathParts $script:Root 'logs'))
  [void]$logDirs.Add((Join-PathParts $script:Root '.logs'))
}
foreach ($ldS in $logDirs) {
  if (Test-Path -LiteralPath $ldS -PathType Container) {
    try {
      $lgIS = @(Get-ChildItem -LiteralPath $ldS -File -Filter '*.log' -ErrorAction SilentlyContinue | Sort-Object LastWriteTime -Descending | Select-Object -First 8)
      foreach ($lfS in $lgIS) {
        if ($logFilesS.Count -ge 8) { break }
        if ($logFilesS -notcontains [string]$lfS.FullName) { [void]$logFilesS.Add([string]$lfS.FullName) }
      }
    } catch { }
  }
}
$profS2 = ''
try { $profS2 = [Environment]::GetFolderPath('UserProfile') } catch { $profS2 = '' }
if (-not $profS2) { $profS2 = [string]$env:USERPROFILE }
if ($profS2) {
  $pm2LogDir = Join-PathParts $profS2 '.pm2\logs'
  if (Test-Path -LiteralPath $pm2LogDir -PathType Container) {
    try {
      $pmL2 = @(Get-ChildItem -LiteralPath $pm2LogDir -File -Filter '*.log' -ErrorAction SilentlyContinue | Sort-Object LastWriteTime -Descending | Select-Object -First 3)
      foreach ($pf2 in $pmL2) {
        if ($logFilesS.Count -lt 12 -and $logFilesS -notcontains [string]$pf2.FullName) { [void]$logFilesS.Add([string]$pf2.FullName) }
      }
    } catch { }
  }
  $npmLogDir = Join-PathParts $profS2 'AppData\Local\npm-cache\_logs'
  if (Test-Path -LiteralPath $npmLogDir -PathType Container) {
    try {
      $npmL = @(Get-ChildItem -LiteralPath $npmLogDir -File -Filter '*.log' -ErrorAction SilentlyContinue | Sort-Object LastWriteTime -Descending | Select-Object -First 2)
      foreach ($nf2 in $npmL) {
        if ($logFilesS.Count -lt 14 -and $logFilesS -notcontains [string]$nf2.FullName) { [void]$logFilesS.Add([string]$nf2.FullName) }
      }
    } catch { }
  }
}

$script:Ev.LogsFound = $logFilesS.Count
$matchedS = 0
$logSecS = New-Object 'System.Collections.Generic.List[object]'
foreach ($lfpS in $logFilesS) {
  $tailS = @()
  try { $tailS = @(Get-Content -LiteralPath $lfpS -Tail 300 -ErrorAction SilentlyContinue) } catch { $tailS = @() }
  $hitsS = @()
  foreach ($lnS in $tailS) {
    $lineS = [string]$lnS
    if ($lineS -match $script:LogErrorRegex) { $hitsS += $lineS }
  }
  if ($hitsS.Count -gt 0) {
    $matchedS += $hitsS.Count
    [void]$logSecS.Add([pscustomobject]@{ Path = [string]$lfpS; Lines = @($hitsS | Select-Object -Last 6) })
  }
}
$script:Ev.LogsMatchedLines = $matchedS
if ($logFilesS.Count -eq 0) {
  Add-Result 'لاگ‌ها' 'INFO' 'هیچ فایل لاگی در مسیرهای رایج پیدا نشد' @('سرور Next.js معمولاً لاگ خود را فقط در پنجرهٔ ترمینال نشان می‌دهد (جایی که npm run dev / npm start اجرا شده) و فایلی ذخیره نمی‌کند.', 'برای بخش لاگ‌ها، متن ترمینال در لحظهٔ تلاش ورود را نگه دارید — به‌ویژه خطوط [login] / [auth] / Error.')
} elseif ($matchedS -eq 0) {
  Add-Result 'لاگ‌ها' 'OK' ('فایل‌های لاگ بررسی شدند و خطای مرتبطی نداشتند (' + $logFilesS.Count + ' فایل)') @()
} else {
  foreach ($lsS in $logSecS) {
    $relLS = [string]$lsS.Path
    if ($script:Root -and $relLS.StartsWith($script:Root)) { $relLS = $relLS.Substring($script:Root.Length).TrimStart([char[]]@('\', '/')) }
    $detLS = New-Object 'System.Collections.Generic.List[string]'
    [void]$detLS.Add(('فایل: ' + $relLS + ' — ' + @($lsS.Lines).Count + ' خط اخیر منطبق'))
    foreach ($ln2S in @($lsS.Lines)) { [void]$detLS.Add(('  ' + (Get-ShortText (Protect-Secrets ([string]$ln2S)) 230))) }
    Add-Result 'لاگ‌ها' 'WARN' 'خطاهایی در فایل لاگ پیدا شد' $detLS.ToArray()
  }
}

# رویدادهای ویندوز مرتبط (فقط خواندن؛ در صورت نبود دسترسی رد می‌شود)
try {
  $evCmd = Get-Command Get-WinEvent -ErrorAction SilentlyContinue
  if ($evCmd) {
    $since = (Get-Date).AddDays(-2)
    $evLines = New-Object 'System.Collections.Generic.List[string]'
    $evMatch = 0
    $evSrcs = @('node', 'next', 'Next.js', 'npm', 'Application', 'Application Error', 'Windows Error Reporting', 'Schannel')
    $evIds = @(1000, 1001, 1026, 36871, 36874, 36888)
    try {
      $evs = @(Get-WinEvent -FilterHashtable @{ LogName = 'Application'; StartTime = $since } -MaxEvents 120 -ErrorAction Stop | Where-Object { $_.LevelDisplayName -match '(?i)Error|Critical|خطا' })
      foreach ($ev in $evs) {
        $msgS = ''
        try { $msgS = [string]$ev.Message } catch { $msgS = '' }
        $srcN = ''
        try { $srcN = [string]$ev.ProviderName } catch { $srcN = '' }
        $isRel = $false
        if ($srcN -match '(?i)(node|next|npm)' -or $msgS -match '(?i)(node\.exe|next-server|next\.js|npm|lingua|better-sqlite3|ECONNREFUSED|ERR_PROXY|ERR_TUNNEL)') { $isRel = $true }
        if ($evIds -contains [int]$ev.Id) { $isRel = $true }
        if ($isRel) {
          $evMatch++
          if ($evLines.Count -lt 8) {
            $tEv = ''
            try { $tEv = ([DateTime]$ev.TimeCreated).ToString('yyyy-MM-dd HH:mm') } catch { $tEv = '' }
            [void]$evLines.Add('[' + $tEv + '] ' + $srcN + ' (ID ' + [string]$ev.Id + '): ' + (Get-ShortText (Protect-Secrets $msgS) 200))
          }
        }
      }
    } catch { }
    if ($evMatch -gt 0) {
      $script:Ev.EventLogMatches = $evMatch
      Add-Result 'لاگ‌ها' 'WARN' ('رویداد(های) خطای مرتبط در Event Log ویندوز پیدا شد (' + $evMatch + ' مورد در ۴۸ ساعت اخیر)') (@($evLines.ToArray()) + @('این‌ها فقط خوانده شدند و تغییری در سیستم انجام نشد.'))
    } else {
      Add-Result 'لاگ‌ها' 'INFO' 'در Event Log ویندوز (۴۸ ساعت اخیر) رویداد خطای مرتبط با Node/شبکه پیدا نشد' @()
    }
  }
} catch { }

# ===========================================================================
#  ۹) تحلیل نهایی — تفکیک علت‌های احتمالی بر اساس سناریو
# ===========================================================================
Write-ConsoleSection 'تحلیل نهایی'
$evz = $script:Ev
$SC_LOCAL = 'فقط محلی (http://127.0.0.1:3000)'
$SC_ARENA = 'فقط پیش‌نمایش Arena (https://...e2b.app)'
$SC_BOTH = 'هر دو'

# --- علت‌های اینترنتی/Arena ---
if (-not $SkipExternalProbes) {
  if (-not $evz.NetOnline) {
    Add-Cause 'قطعیت بالا' 'شبکه/اینترنت' 'اتصال اینترنت برقرار نیست (هیچ‌کدام از سرورهای عمومی TCP پاسخ ندادند)' 'TCP به 1.1.1.1/8.8.8.8/9.9.9.9 روی پورت 443 ناموفق بود.' $SC_ARENA
    Add-Fix 'اتصال اینترنت (Wi-Fi/کابل/VPN/مودم) را بررسی کنید. برای اجرای محلی برنامه روی 127.0.0.1 اینترنت لازم نیست.'
  }
  if ($evz.ArenaProvided) {
    if (-not $evz.ArenaDnsOk) {
      Add-Cause 'قطعیت بالا' 'DNS' ('دامنهٔ Arena در DNS حل نمی‌شود (' + $evz.ArenaHost + ')') 'Resolve نام دامنهٔ Arena ناموفق بود.' $SC_ARENA
    } elseif (-not $evz.ArenaTcpOk) {
      Add-Cause 'قطعیت بالا' 'شبکه/فیلترینگ' ('اتصال TCP به دامنهٔ Arena برقرار نمی‌شود (' + $evz.ArenaHost + ')') 'TCP به پورت 443 دامنهٔ Arena بسته بود.' $SC_ARENA
    } elseif (-not $evz.ArenaTlsOk) {
      Add-Cause 'قطعیت بالا' 'TLS/گواهی' ('دست‌دهی TLS با دامنهٔ Arena ناموفق است (' + $evz.ArenaHost + ')') '' $SC_ARENA
    }
    if ($evz.ArenaCertDaysLeft -ge 0 -and $evz.ArenaCertDaysLeft -lt 0) {
      Add-Cause 'قطعیت بالا' 'TLS/گواهی' 'گواهی HTTPS دامنهٔ Arena منقضی شده است' ('روزهای باقی‌مانده: ' + $evz.ArenaCertDaysLeft) $SC_ARENA
    }
    if ($evz.ArenaCertChainBad) {
      Add-Cause 'قطعیت بالا' 'TLS/گواهی' 'زنجیرهٔ گواهی TLS دامنهٔ Arena معتبر نیست (احتمال جای‌گذاری گواهی توسط آنتی‌ویروس/پروکسی/VPN)' 'ChainStatus غیر خالی گزارش شد.' $SC_ARENA
    }
    if ($evz.ArenaCertSuspect) {
      Add-Cause 'قطعیت متوسط' 'TLS/گواهی' 'صادرکنندهٔ گواهی دامنهٔ Arena غیرعادی است (شبیه ابزارهای امنیتی/پروکسی MITM)' 'Issuer با الگوهای شناخته‌شدهٔ ابزارهای مداخله‌گر مطابقت داشت.' $SC_ARENA
    }
    if ($evz.ArenaHttpStatus -eq 0 -and ($evz.ArenaTcpOk -and $evz.ArenaTlsOk)) {
      Add-Cause 'قطعیت متوسط' 'شبکه/HTTP' 'اتصال TLS برقرار شد ولی درخواست HTTPS به دامنهٔ Arena پاسخ نگرفت' ('خطا: ' + (Get-ShortText $evz.ArenaErrorText 180)) $SC_ARENA
    }
    if ($evz.ProxyAppliesArena -and -not $evz.ArenaHealthOk -and $evz.ArenaProvided) {
      Add-Cause 'قطعیت متوسط' 'پروکسی' 'پروکسی سیستم روی دامنهٔ Arena اعمال می‌شود و پاسخ معیوب/ناموفق برمی‌گرداند' 'پاسخ از طریق پروکسی با اتصال مستقیم متفاوت بود.' $SC_ARENA
    }
  }
}

# --- علت‌های پروکسی ---
if ($evz.ProxyAppliesLocal) {
  Add-Cause 'قطعیت بالا' 'پروکسی' 'پروکسی ویندوز روی آدرس محلی (127.0.0.1/localhost) هم اعمال می‌شود' 'WebRequest.GetSystemWebProxy برای آدرس محلی پروکسی برگرداند (127.0.0.1 معمولاً باید مستثنا باشد).' $SC_LOCAL
}
if ($evz.ProxyEnabled -and -not $evz.ProxyAppliesLocal -and $evz.ArenaProvided -and -not $evz.ArenaTlsOk) {
  Add-Cause 'قطعیت متوسط' 'پروکسی' 'پروکسی ویندوز فعال است و ممکن است مسیر اتصال به Arena را خراب کند' ('ProxyServer: ' + (Get-ShortText (Protect-Secrets $evz.ProxyServer) 80)) $SC_ARENA
}
if ($evz.EnvProxySet -and -not $evz.ProxyAppliesLocal) {
  Add-Cause 'قطعیت کم' 'پروکسی' 'متغیرهای محیطی پراکسی تنظیم‌اند (روی خط فرمان/node اثر دارند)' '' $SC_BOTH
}

# --- علت‌های سمت سرور محلی ---
if ($evz.WrongProc) {
  Add-Cause 'قطعیت بالا' 'سرور محلی' ('پورت ' + $appPort + ' توسط برنامهٔ دیگری اشغال شده (' + $evz.PortProc + '، PID ' + $evz.PortPid + ')') '' $SC_LOCAL
}
if (-not $evz.PortOpen -and -not $evz.LoopbackTcpOk -and -not $evz.LocalhostTcpOk) {
  if ($evz.NodeMissing) {
    Add-Cause 'قطعیت بالا' 'سرور محلی' 'Node.js نصب/شناسایی نشده و سرور محلی اجرا نیست' 'node در PATH نبود و هیچ فرآیند Node اجرا نمی‌شد.' $SC_LOCAL
  } else {
    Add-Cause 'قطعیت بالا' 'سرور محلی' ('سرور محلی روی پورت ' + $appPort + ' در حال اجرا نیست') ('پورت ' + $appPort + ' بسته است و اتصال TCP محلی برقرار نشد.') $SC_LOCAL
    Add-Fix 'سرور محلی را اجرا کنید: در ترمینال پوشهٔ پروژه `npm run dev` (یا پس از `npm run build` دستور `npm start`).'
  }
}
if (($evz.LoopbackTcpOk -and -not $evz.LocalhostTcpOk) -or (-not $evz.LoopbackTcpOk -and $evz.LocalhostTcpOk)) {
  Add-Cause 'قطعیت بالا' 'IPv6/localhost' 'یکی از دو نام localhost و 127.0.0.1 به سرور وصل می‌شود و دیگری نه' ('127.0.0.1 → ' + [string]$evz.LoopbackTcpOk + ' | localhost → ' + [string]$evz.LocalhostTcpOk + ' | ::1 → ' + [string]$evz.Ipv6TcpOk) $SC_LOCAL
  Add-Fix 'مرورگر را با همان نامی باز کنید که وصل می‌شود (اگر localhost مشکل دارد، 127.0.0.1 را امتحان کنید و بالعکس).'
}
if ($evz.NodeCount -eq 0 -and $evz.PortOpen -and $evz.PortProc -eq '') {
  Add-Cause 'قطعیت پایین' 'سرور محلی' 'سرور روی پورت برنامه جواب می‌دهد ولی فرآیند Node قابل مشاهده نیست (احتمالاً وارونه/کانتینر/سرویس دیگر)' '' $SC_LOCAL
}
if ($evz.HtmlStaleChunks) {
  Add-Cause 'قطعیت بالا' 'سرور محلی' 'صفحهٔ سروشده با بیلد روی دیسک هم‌خوان نیست (سرور قدیمی یا کش صفحه)' ('BUILD_ID دیسک: ' + $script:BuildId) $SC_LOCAL
}
if ($evz.StaleBuild) {
  Add-Cause 'قطعیت متوسط' 'سرور محلی' 'بیلد production از آخرین تغییرات سورس عقب‌تر است' '' $SC_LOCAL
  Add-Fix 'پس از تأیید: توقف سرور، اجرای `npm run build` و سپس `npm start`.'
}
if ($evz.NoStoreLive -eq $false -and $evz.MeNoAuthStatus -eq 401) {
  Add-Cause 'قطعیت بالا' 'نشست/Cache' 'پاسخ‌های API هدر Cache-Control: no-store ندارند (خطر تکرار ۴۰۱ قدیمی از کش)' 'پاسخ /api/auth/me بدون توکن: 401 بدون no-store.' $SC_BOTH
  Add-Fix 'هدرهای no-store را روی پاسخ‌های API بگذارید (وصلهٔ a3627b1: src/lib/api.ts و middleware.ts) و پروژه را دوباره build/ری‌استارت کنید.'
}
if ($evz.MeNoAuthStatus -eq 401 -and -not $evz.CorsLive) {
  Add-Cause 'قطعیت متوسط' 'CORS' 'CORS برای API توکن‌محور فعال نیست (فقط در iframe/دامنهٔ دیگر اثر دارد)' 'پاسخ /api/health با Origin: null هدر Access-Control-Allow-Origin نداشت.' $SC_BOTH
  Add-Fix 'CORS را فعال کنید (Access-Control-Allow-Origin: * بدون Allow-Credentials و پاسخ 204 به OPTIONS) — طبق src/middleware.ts وصلهٔ a3627b1.'
}
if ($evz.HealthOk -and $evz.HealthDb -eq 'unavailable') {
  Add-Cause 'قطعیت بالا' 'دیتابیس' 'برنامه دیتابیس را در دسترس نمی‌بیند (ورود/بررسی نشست شکست می‌خورد)' 'health: database=unavailable' $SC_LOCAL
}
if ($evz.HealthOk -eq $false -and $evz.LoopbackTcpOk -and $evz.PortOpen -and -not $evz.WrongProc -and $evz.HealthStatus -eq '') {
  Add-Cause 'قطعیت متوسط' 'سرور محلی' 'سرور روی پورت گوش می‌دهد ولی /api/health هیچ پاسخ سالمی نداد' '' $SC_LOCAL
}
if ($evz.MeNoAuthStatus -eq 200) {
  Add-Cause 'قطعیت بالا' 'نشست/امنیت' 'مسیر /api/auth/me بدون توکن پاسخ ۲۰۰ داد (نشست ساختگی/نقص امنیتی)' '' $SC_BOTH
}
if ($evz.HealthOk -and $evz.Users -eq 0) {
  Add-Cause 'قطعیت پایین' 'دیتابیس' 'دیتابیس کاربری ندارد (seed نشده) — پیام خطا معمولاً «ایمیل یا رمز عبور نادرست است» می‌شود، نه خطای نشست' '' $SC_LOCAL
}
if ($evz.LoginEmptyStatus -eq 429) {
  Add-Cause 'قطعیت بالا' 'نرخ‌محدود' 'محدودیت نرخ ورود فعال است (بیش از ۲۰ تلاش در دقیقه) — کد 429' '' $SC_LOCAL
  Add-Fix 'چند دقیقه صبر کنید و دوباره تلاش کنید؛ پیام این حالت «تلاش‌های ورود بیش از حد مجاز است» است.'
}
if ($evz.ClockSkewSec -gt 300) {
  Add-Cause 'قطعیت متوسط' 'ساعت سیستم' ('اختلاف ساعت ' + $evz.ClockSkewSec + ' ثانیه بین سرور/پروکسی و این سیستم') 'هدر Date پاسخ با ساعت سیستم هم‌خوان نیست.' $SC_BOTH
  Add-Fix 'تنظیم «همگام‌سازی خودکار ساعت» در ویندوز (Settings → Time & language) را با اجازهٔ خودتان بررسی کنید و سرور/پروکسی را ری‌استارت کنید.'
}
if ($evz.LogsMatchedLines -gt 0) {
  Add-Cause 'قطعیت بالا (شواهد مستقیم در لاگ)' 'لاگ برنامه' ('لاگ برنامه خطای نشست/سرور دارد (' + $evz.LogsMatchedLines + ' خط)') 'جزئیات خطوط در بخش «خطاهای شناسایی‌شده».' $SC_BOTH
}
if ($evz.EventLogMatches -gt 0) {
  Add-Cause 'قطعیت متوسط (شواهد Event Log)' 'رویداد ویندوز' ('رویداد(های) خطای سیستم/برنامه مرتبط در Event Log ویندوز ثبت شده (' + $evz.EventLogMatches + ' مورد)') 'جزئیات در بخش «خطاهای شناسایی‌شده» (لاگ‌ها).' $SC_BOTH
}
if ($evz.XfoBlocking) {
  Add-Cause 'قطعیت متوسط' 'iframe/CSP' 'هدر X-Frame-Options نمایش برنامه در iframe را مسدود می‌کند' '' $SC_BOTH
}

# --- نتیجه‌گیری ---
$highZ = @()
$medZ = @()
foreach ($cz in $script:Causes) {
  if (([string]$cz.Confidence).StartsWith('قطعیت بالا')) { $highZ += $cz }
  elseif (([string]$cz.Confidence).StartsWith('قطعیت متوسط')) { $medZ += $cz }
}

$verdictZ = ''
$needInfoZ = $true
if ($script:Causes.Count -eq 0) {
  if ($evz.PortOpen -and $evz.HealthOk -and $evz.NoStoreLive -and $evz.CorsLive) {
    Add-Cause 'قطعیت پایین' 'محیط مرورگر' 'همهٔ بررسی‌های سمت سیستم/سرور سالم است؛ عامل احتمالاً سمت مرورگر یا روش استفاده است (افزونه، کش/حالت ناشناس، ورود از آدرس یا iframe دیگر)' 'هیچ یافتهٔ مستقیمی در بررسی‌های شبکه‌ای/سیستمی پیدا نشد.' 'هر دو'
    Add-Fix 'برنامه را در یک تب مستقیم و تازه با http://127.0.0.1:3000 باز کنید، افزونه‌ها/پروکسی را موقتاً غیرفعال کنید و دوباره وارد شوید؛ اگر خطا ادامه داشت، متن دقیق پیام + خطوط ترمینال + کنسول مرورگر را ثبت کنید.'
    $verdictZ = 'اطلاعات برای تعیین علت قطعی کافی نیست؛ همهٔ بررسی‌های خودکار سالم بود و سرنخ‌های ضعیف سمت مرورگر باقی می‌ماند.'
  } else {
    $verdictZ = 'اطلاعات کافی برای تعیین علت اصلی نیست.'
  }
} elseif ($highZ.Count -gt 0) {
  $verdictZ = 'علت اصلی (شواهد مستقیم): ' + [string]$highZ[0].Title
  if ($highZ.Count -gt 1) { $verdictZ = $verdictZ + ' — همراه با ' + ($highZ.Count - 1) + ' یافتهٔ قطعی دیگر در جدول پایین' }
  $needInfoZ = $false
} elseif ($medZ.Count -gt 0) {
  $verdictZ = 'اطلاعات برای تعیین علت قطعی کافی نیست؛ محتمل‌ترین علت (شواهد غیرمستقیم): ' + [string]$medZ[0].Title
} else {
  $verdictZ = 'اطلاعات برای تعیین علت قطعی کافی نیست؛ فقط سرنخ‌های ضعیف وجود دارد: ' + [string]$script:Causes[0].Title
}

# ===========================================================================
#  ساخت متن گزارش
# ===========================================================================
$nowZ = Get-Date
$stampZ = $nowZ.ToString('yyyyMMdd-HHmmss')
$tzZ = ''
try { $tzZ = [System.TimeZoneInfo]::Local.Id } catch { $tzZ = '' }
$areaFaZ = @{
  'محیط' = 'ویندوز و PowerShell'; 'شبکه' = 'شبکه و اینترنت'; 'پروکسی' = 'پروکسی'; 'Arena' = 'دامنهٔ Arena'
  'پروژه' = 'مسیر پروژه'; 'پورت‌ها' = 'پورت‌ها'; 'پروسه‌ها' = 'پردازش‌ها'; 'سرور محلی' = 'سرور محلی'; 'لاگ‌ها' = 'لاگ‌ها و رویدادها'
}

Write-Report ('=' * 74)
Write-Report ('LINGUA AI — گزارش تشخیصی شبکه و محیط ویندوز  |  ' + $nowZ.ToString('yyyy-MM-dd HH:mm:ss') + '  |  ' + $tzZ)
Write-Report 'حالت: فقط‌خواندنی (Read-Only) — هیچ تنظیمی تغییر نکرد، هیچ رمز/توکن/کوکی استخراج نشد، هیچ فایلی از پروژه حذف/تغییر نشد'
Write-Report ('=' * 74)
Write-Report ('کامپیوتر: ' + [string]$env:COMPUTERNAME + ' — کاربر: ' + [string]$env:USERNAME + ' — دسترسی Administrator: ' + [string]$isAdmin)
Write-Report ('سیستم‌عامل: ' + $winOs)
Write-Report ('PowerShell: ' + $psLabel + ' — نسخهٔ اسکریپت: ' + $script:Version)
if ($script:Root) { Write-Report ('مسیر پروژه: ' + $script:Root) } else { Write-Report 'مسیر پروژه: پیدا نشد' }
Write-Report ('سرور محلی بررسی‌شده: ' + $script:Base)
if ($evz.ArenaProvided) { Write-Report ('دامنهٔ Arena بررسی‌شده: ' + $evz.ArenaHost) } else { Write-Report 'دامنهٔ Arena: مشخص نشده (با پارامتر -ArenaUrl بدهید)' }
Write-Report ('زمان شروع: ' + $script:StartedAt.ToString('yyyy-MM-dd HH:mm:ss') + ' — پایان: ' + $nowZ.ToString('yyyy-MM-dd HH:mm:ss') + ' — مدت: ' + [int](($nowZ - $script:StartedAt).TotalSeconds) + ' ثانیه')
Write-Report ''
Write-Report 'تضمین‌های ایمنی این اجرا:'
Write-Report '  - فقط خواندن: وضعیت شبکه/پروکسی/فایروال/پورت‌ها/فرآیندها/لاگ‌ها خوانده شد؛ هیچ تنظیمی تغییر نکرد و هیچ سرویس/فرآیندی متوقف یا راه‌اندازی نشد.'
Write-Report '  - هیچ رمز عبور، API Key، کوکی یا توکنی خوانده/ذخیره/چاپ نشد (الگوهای حساس در متن‌ها پوشانده شده‌اند).'
Write-Report '  - هیچ فایل پروژه/دیتابیس/اطلاعات کاربر حذف یا تغییر داده نشد؛ تنها نوشتن روی دیسک همین فایل گزارش است.'
Write-Report '  - تنظیمات امنیتی ویندوز، فایروال و احراز هویت فقط «خوانده» شدند و غیرفعال/تغییر داده نشدند.'
Write-Report ''

function Add-ReportAreaZ {
  param([string]$Title, [string]$Area)
  Write-Report ('-' * 74)
  Write-Report ('## ' + $Title)
  Write-Report ('-' * 74)
  $itemsZ = @($script:Results | Where-Object { $_.Area -eq $Area })
  if ($itemsZ.Count -eq 0) { Write-Report '  (موردی ثبت نشد)'; Write-Report ''; return }
  foreach ($itZ in $itemsZ) {
    $stK = [string]$itZ.Status
    $stFa = $stK
    if ($script:StatusFa.ContainsKey($stK)) { $stFa = [string]$script:StatusFa[$stK] }
    Write-Report ('  [' + $stFa + '] ' + [string]$itZ.Title)
    $dZ = [string]$itZ.Detail
    if ($dZ) {
      foreach ($dlZ in ($dZ -split "`n")) {
        $dlZT = ([string]$dlZ).TrimEnd()
        if ($dlZT) { Write-Report ('      - ' + $dlZT) }
      }
    }
  }
  Write-Report ''
}

Write-Report ('=' * 74)
Write-Report 'بخش ۱ — خلاصهٔ وضعیت فعلی (به‌ترتیب بررسی‌ها)'
Write-Report ('=' * 74)
Write-Report ''
Add-ReportAreaZ -Title '۱) ویندوز، PowerShell و شبکه' -Area 'محیط'
Add-ReportAreaZ -Title '۲) اینترنت و DNS' -Area 'شبکه'
Add-ReportAreaZ -Title '۳) پروکسی ویندوز و متغیرهای محیطی' -Area 'پروکسی'
Add-ReportAreaZ -Title '۴) دامنهٔ Arena (HTTPS)' -Area 'Arena'
Add-ReportAreaZ -Title '۵) پورت‌های پروژه' -Area 'پورت‌ها'
Add-ReportAreaZ -Title '۶) پردازش‌های مرتبط' -Area 'پروسه‌ها'
Add-ReportAreaZ -Title '۷) سرور محلی' -Area 'سرور محلی'
Add-ReportAreaZ -Title '۸) لاگ‌ها و رویدادها' -Area 'لاگ‌ها'
Add-ReportAreaZ -Title 'اطلاعات پروژه' -Area 'پروژه'

# --- خطاهای شناسایی‌شده ---
$failZ = @($script:Results | Where-Object { $_.Status -eq 'FAIL' })
$warnZ = @($script:Results | Where-Object { $_.Status -eq 'WARN' })
Write-Report ('=' * 74)
Write-Report 'بخش ۲ — خطاها و هشدارهای شناسایی‌شده'
Write-Report ('=' * 74)
if ($failZ.Count -eq 0 -and $warnZ.Count -eq 0) {
  Write-Report '  هیچ خطا یا هشداری در بررسی‌های خودکار پیدا نشد.'
} else {
  $ixZ = 0
  foreach ($fz in $failZ) {
    $ixZ++
    $an = [string]$fz.Area
    if ($areaFaZ.ContainsKey($an)) { $an = [string]$areaFaZ[$an] }
    Write-Report ('  ' + $ixZ + ') [خطا] (' + $an + ') ' + [string]$fz.Title)
    $dfz = [string]$fz.Detail
    if ($dfz) { foreach ($dlF in ($dfz -split "`n")) { $tF = ([string]$dlF).TrimEnd(); if ($tF) { Write-Report ('       ' + $tF) } } }
  }
  foreach ($wz in $warnZ) {
    $ixZ++
    $an2 = [string]$wz.Area
    if ($areaFaZ.ContainsKey($an2)) { $an2 = [string]$areaFaZ[$an2] }
    Write-Report ('  ' + $ixZ + ') [هشدار] (' + $an2 + ') ' + [string]$wz.Title)
    $dwz = [string]$wz.Detail
    if ($dwz) { foreach ($dlW in ($dwz -split "`n")) { $tW = ([string]$dlW).TrimEnd(); if ($tW) { Write-Report ('       ' + $tW) } } }
  }
  Write-Report ''
  Write-Report ('  جمع‌بندی: ' + $failZ.Count + ' خطا، ' + $warnZ.Count + ' هشدار، ' + [string]$script:StatusCount['OK'] + ' مورد سالم، ' + [string]$script:StatusCount['INFO'] + ' مورد اطلاعاتی.')
}
Write-Report ''

# --- تفکیک علت‌ها بر اساس سناریو ---
Write-Report ('=' * 74)
Write-Report 'بخش ۳ — تفکیک علت‌های احتمالی بر اساس سناریو'
Write-Report ('=' * 74)
Write-Report '  (برای هر علت مشخص شده: روی کدام سناریو اثر می‌گذارد — فقط نسخهٔ محلی، فقط پیش‌نمایش Arena، یا هر دو)'
Write-Report ''
if ($script:Causes.Count -eq 0) {
  Write-Report '  اطلاعات موجود برای تعیین علت اصلی کافی نیست؛ هیچ شاهد مستقیمی پیدا نشد.'
} else {
  $groupsZ = @(
    @{ Name = ('سناریوی الف — فقط استفادهٔ محلی (' + $script:Base + ')'); Keys = @('فقط محلی (http://127.0.0.1:3000)') },
    @{ Name = 'سناریوی ب — فقط پیش‌نمایش Arena (دامنهٔ e2b.app) و شبکهٔ خارجی'; Keys = @('فقط پیش‌نمایش Arena (https://...e2b.app)') },
    @{ Name = 'سناریوهای مشترک (پروکسی/شبکه/سیستم/نشست — روی هر دو سناریو اثر دارند)'; Keys = @('هر دو') }
  )
  foreach ($grp in $groupsZ) {
    $gItems = @()
    foreach ($cz2 in $script:Causes) {
      if (@($grp['Keys']) -contains [string]$cz2.Scope) { $gItems += $cz2 }
    }
    if ($gItems.Count -gt 0) {
      Write-Report ('  ' + [string]$grp['Name'])
      $gi = 0
      foreach ($gz in $gItems) {
        $gi++
        Write-Report ('    ' + $gi + ') [' + [string]$gz.Confidence + '] (' + [string]$gz.Category + ') ' + [string]$gz.Title)
        if ([string]$gz.Evidence) { Write-Report ('         شواهد: ' + (Get-ShortText ([string]$gz.Evidence) 320)) }
      }
      Write-Report ''
    }
  }
}
Write-Report ('  نتیجه‌گیری نهایی: ' + $verdictZ)
Write-Report ''
if ($needInfoZ -and $script:Causes.Count -eq 0) {
  Write-Report '  برای تشخیص قطعی‌تر، این اطلاعات را جمع کنید:'
  foreach ($niZ in $script:NeededInfo) { Write-Report ('   - ' + [string]$niZ) }
  Write-Report ''
}

# --- اقدامات پیشنهادی ---
Write-Report ('=' * 74)
Write-Report 'بخش ۴ — اقدامات پیشنهادی برای رفع مشکل (به‌ترتیب اولویت)'
Write-Report ('=' * 74)
Write-Report '  توجه: این اسکریپت چیزی را تغییر نمی‌دهد. هر اقدام زیر را فقط پس از بررسی همین گزارش و با تأیید خودتان انجام دهید.'
Write-Report '  هیچ‌کدام از این اقدامات نیاز به «غیرفعال‌کردن احراز هویت/فایروال/امنیت» یا «حذف داده» ندارد.'
Write-Report ''
if ($script:Fixes.Count -eq 0) {
  Write-Report '  اقدام اصلاحی مشخصی از بررسی‌های خودکار لازم نیست.'
  Write-Report '  اگر خطا در مرورگر ادامه دارد: برنامه را در تب جدید و مستقیم باز کنید، خطاهای کنسول مرورگر (F12) را ببینید و اطلاعات بخش «اطلاعات موردنیاز» را جمع کنید.'
} else {
  $fiZ = 0
  foreach ($fxZ in $script:Fixes) { $fiZ++; Write-Report ('  ' + $fiZ + ') ' + [string]$fxZ) }
  Write-Report ''
  Write-Report '  اصول ثابت: بدون خاموش‌کردن احراز هویت، بدون حذف کنترل‌های امنیتی، بدون نشست ساختگی، بدون حذف داده بدون پشتیبان‌گیری، بدون تغییر تنظیمات سیستم بدون اجازهٔ شما.'
}
Write-Report ''

# --- اطلاعات موردنیاز ---
Write-Report ('=' * 74)
Write-Report 'بخش ۵ — اطلاعات موردنیاز برای تشخیص قطعی‌تر (در صورت ادامهٔ خطا)'
Write-Report ('=' * 74)
foreach ($niZ2 in $script:NeededInfo) { Write-Report ('   - ' + [string]$niZ2) }
Write-Report ''

# --- مبنای مقایسه ---
Write-Report ('=' * 74)
Write-Report 'بخش ۶ — مبنای مقایسه: رفتار طبیعی این برنامه'
Write-Report ('=' * 74)
$baseZ = @(
  'برنامهٔ LINGUA AI روی http://127.0.0.1:3000 با Next.js 15 و SQLite محلی اجرا می‌شود؛ برای نسخهٔ محلی به اینترنت یا دامنهٔ Arena نیازی نیست.',
  'GET /api/health → کد 200 با {"ok":true,...}؛ GET /api/auth/me بدون توکن → کد 401 + Cache-Control: no-store + Access-Control-Allow-Origin: *.',
  'OPTIONS روی /api/* → کد 204 با Allow-Headers شامل Authorization و X-Lingua-Token؛ POST /api/auth/login با بدنهٔ خالی {} → کد 400.',
  'پیش‌نمایش Arena (https://<port>-<id>.e2b.app) باید در DNS حل شود، TCP 443 باز باشد، گواهی TLS معتبر (صادرکنندهٔ CA عمومی) داشته باشد و به /api/health پاسخ 200 بدهد.',
  'اگر پروکسی ویندوز فعال است، آدرس‌های 127.0.0.1 و localhost باید در استثناها باشند؛ پروکسی یا آنتی‌ویروس با «HTTPS Scanning» می‌تواند گواهی را جای‌گذاری و خطا ایجاد کند.'
)
foreach ($bz in $baseZ) { Write-Report ('  - ' + [string]$bz) }
Write-Report ''
Write-Report ('=' * 74)
Write-Report ('پایان گزارش — LinguaAI-Network-Diagnostics.ps1 v' + $script:Version + ' — ' + $nowZ.ToString('yyyy-MM-dd HH:mm:ss'))
Write-Report ('=' * 74)

# ===========================================================================
#  ذخیرهٔ گزارش با تاریخ و ساعت (تنها نوشتن روی دیسک در کل اسکریپت)
# ===========================================================================
$desktopZ = ''
try { $desktopZ = [Environment]::GetFolderPath('Desktop') } catch { $desktopZ = '' }
if (-not $desktopZ -or -not (Test-Path -LiteralPath $desktopZ -PathType Container)) {
  if ($env:USERPROFILE) {
    $ddz = Join-PathParts $env:USERPROFILE 'Desktop'
    if (Test-Path -LiteralPath $ddz -PathType Container) { $desktopZ = $ddz }
  }
}
if (-not $desktopZ -or -not (Test-Path -LiteralPath $desktopZ -PathType Container)) {
  if ($PSScriptRoot) { $desktopZ = $PSScriptRoot }
  elseif (Test-Path -LiteralPath (Get-Location).Path -PathType Container) { $desktopZ = (Get-Location).Path }
  else { $desktopZ = $env:TEMP }
}
$finalZ = $ReportPath
if (-not $finalZ) { $finalZ = Join-Path $desktopZ ('LinguaAI-Network-Diagnostic-Report-' + $stampZ + '.txt') }

$reportTextZ = (($script:Report -join "`r`n") + "`r`n")
$writtenZ = $false
try {
  $parentZ = Split-Path -Parent $finalZ
  if ($parentZ -and -not (Test-Path -LiteralPath $parentZ -PathType Container)) {
    [void](New-Item -ItemType Directory -Path $parentZ -Force -ErrorAction Stop)
  }
  $utf8Z = [System.Text.UTF8Encoding]::new($true)
  [System.IO.File]::WriteAllText($finalZ, $reportTextZ, $utf8Z)
  $writtenZ = $true
} catch {
  $writtenZ = $false
}
if (-not $writtenZ) {
  try {
    $altZ = Join-Path $desktopZ ('LinguaAI-Network-Diagnostic-Report-' + $stampZ + '-alt.txt')
    $utf8Z2 = [System.Text.UTF8Encoding]::new($true)
    [System.IO.File]::WriteAllText($altZ, $reportTextZ, $utf8Z2)
    $finalZ = $altZ
    $writtenZ = $true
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
Write-Host ('  ' + $verdictZ) -ForegroundColor Yellow
if ($writtenZ) {
  Write-Host ('  گزارش ذخیره شد: ' + $finalZ) -ForegroundColor Green
  Write-Host '  برای دیدن گزارش: آن را با Notepad باز کنید (مسیر بالا).' -ForegroundColor DarkGray
} else {
  Write-Host '  گزارش ذخیره نشد؛ مسیر Desktop قابل نوشتن نبود. با پارامتر -ReportPath مسیر دیگری بدهید.' -ForegroundColor Red
}
Write-Host '  این اسکریپت فقط‌خواندنی بود: هیچ تغییری در سیستم یا پروژه انجام نشد.' -ForegroundColor DarkGray
Write-Host ''
