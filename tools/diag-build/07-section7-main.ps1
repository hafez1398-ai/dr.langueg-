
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
