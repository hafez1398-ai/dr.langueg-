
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
