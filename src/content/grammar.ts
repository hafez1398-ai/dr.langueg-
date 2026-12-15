/**
 * LINGUA AI — Grammar curriculum (A1 → C2)
 * Each topic: Persian explanation, rules, level-matched examples, common
 * Persian-speaker errors (❌ → ✅) and discovery-style practice questions.
 */
export interface GrammarExample {
  en: string;
  fa: string;
}

export interface CommonError {
  wrong: string;
  right: string;
  whyFa: string;
}

export interface GrammarQuestion {
  prompt: string;
  promptFa?: string;
  options: string[];
  answer: string;
  explanationFa: string;
}

export interface GrammarSeed {
  slug: string;
  titleEn: string;
  titleFa: string;
  cefr: 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2';
  category: 'tenses' | 'verbs' | 'prepositions' | 'sentence' | 'conditionals' | 'passive' | 'phrasal' | 'complex' | 'nouns' | 'modals';
  summaryFa: string;
  explanationFa: string;
  rules: string[];
  examples: GrammarExample[];
  commonErrors: CommonError[];
  questions: GrammarQuestion[];
}

function q(prompt: string, options: string[], answer: string, explanationFa: string, promptFa?: string): GrammarQuestion {
  return { prompt, promptFa, options, answer, explanationFa };
}

export const GRAMMAR_TOPICS: GrammarSeed[] = [
  // ═══════════════════════════════════ A1 ═══════════════════════════════════
  {
    slug: 'present-simple-be',
    titleEn: 'Verb “to be” (am / is / are)',
    titleFa: 'فعل «بودن» (am / is / are)',
    cefr: 'A1',
    category: 'verbs',
    summaryFa: 'در انگلیسی برای معرفی خود، توصیف افراد و گفتن مکان، از am/is/are استفاده می‌کنیم. در فارسی جمله می‌تواند بدون فعل باشد («من خسته‌ام») اما در انگلیسی فعل to be حتماً باید بیاید.',
    explanationFa: 'فعل to be سه شکل اصلی در زمان حال دارد: am (برای I)، is (برای he/she/it) و are (برای you/we/they). منفی‌سازی با not انجام می‌شود: I am not، she is not. سؤال با جابه‌جایی فعل و فاعل ساخته می‌شود: Are you tired? نکتهٔ کلیدی برای فارسی‌زبانان: هرگز فعل to be را حذف نکنید؛ «I tired» نادرست است و باید بگویید «I am tired». در فارسی می‌گوییم «اسم من علی است»، اما ترتیب انگلیسی با فارسی متفاوت است: «My name is Ali».',
    rules: [
      'I am → I’m / He, She, It is → He’s / You, We, They are → You’re',
      'منفی: I am not (I’m not)، is not (isn’t)، are not (aren’t)',
      'سؤال: Is she a teacher? / Are they from Iran?',
      'پاسخ کوتاه: Yes, I am. / No, she isn’t.',
    ],
    examples: [
      { en: 'I am a student.', fa: 'من دانشجو هستم.' },
      { en: 'She is from Tehran.', fa: 'او اهل تهران است.' },
      { en: 'They are not at home right now.', fa: 'آن‌ها الان خانه نیستند.' },
      { en: 'Are you ready? — Yes, I am.', fa: 'آماده‌ای؟ — بله، هستم.' },
    ],
    commonErrors: [
      { wrong: 'I tired.', right: 'I am tired.', whyFa: 'در فارسی «من خسته‌ام» در ظاهر فعل ندارد، اما در انگلیسی فعل to be حذف نمی‌شود.' },
      { wrong: 'My name Ali.', right: 'My name is Ali.', whyFa: 'ترجمهٔ لفظ‌به‌لفظ «اسم من علی» فعل is را جا می‌اندازد.' },
      { wrong: 'He are my friend.', right: 'He is my friend.', whyFa: 'برای he/she/it همیشه is به کار می‌رود.' },
    ],
    questions: [
      q('She ___ my sister.', ['am', 'is', 'are', 'be'], 'is', 'برای he/she/it از is استفاده می‌شود.', 'جای خالی را کامل کن'),
      q('We ___ from Iran.', ['am', 'is', 'are', 'be'], 'are', 'برای we از are استفاده می‌شود.'),
      q('___ you a doctor?', ['Am', 'Is', 'Are', 'Be'], 'Are', 'برای سؤال با you از Are استفاده می‌شود.'),
      q('کدام جمله درست است؟', ['I am happy today.', 'I happy today.', 'Me is happy today.', 'I is happy today.'], 'I am happy today.', 'فعل to be برای I همیشه am است و حذف نمی‌شود.'),
      q('I am not tired. = I ___ tired.', ["'m not", "isn't", "aren't", 'not am'], "'m not", 'منفی am با not می‌شود: I am not = I’m not.'),
    ],
  },
  {
    slug: 'articles-a-an-the',
    titleEn: 'Articles (a / an / the)',
    titleFa: 'حروف تعریف (a / an / the)',
    cefr: 'A1',
    category: 'nouns',
    summaryFa: 'فارسی حرف تعریف ندارد، به همین دلیل یکی از رایج‌ترین خطاهای فارسی‌زبانان حذف a/an/the است. a و an برای اسم‌های مفرد قابل شمارشِ نامشخص و the برای اسم‌های مشخص به کار می‌رود.',
    explanationFa: 'a پیش از صدای صامت (a book) و an پیش از صدای مصوت (an apple, an hour) می‌آید. the وقتی به کار می‌رود که شنونده بداند دقیقاً از کدام چیز صحبت می‌کنیم: «the book on the table». وقتی دربارهٔ چیزی برای اولین بار حرف می‌زنیم از a/an و در اشارهٔ بعدی از the استفاده می‌کنیم: «I saw a dog. The dog was friendly.» برای اسم‌های جمع و غیرقابل شمارش در حالت کلی هیچ حرف تعریفی نمی‌آید: «I like music», «Dogs are loyal».',
    rules: [
      'a + صدای صامت: a car, a university (یونیورسیتی با /j/ شروع می‌شود)',
      'an + صدای مصوت: an apple, an hour (h تلفظ نمی‌شود)',
      'the برای چیز مشخص یا قبلاً ذکرشده: the sun, the book you gave me',
      'بدون حرف تعریف برای اسم جمع/غیرقابل شمارش کلی: Water is important.',
    ],
    examples: [
      { en: 'I have a book. The book is interesting.', fa: 'یک کتاب دارم. آن کتاب جالب است.' },
      { en: 'She is an engineer.', fa: 'او مهندس است.' },
      { en: 'The sun rises in the east.', fa: 'خورشید از شرق طلوع می‌کند.' },
      { en: 'We need an hour to finish.', fa: 'برای تمام کردن به یک ساعت زمان نیاز داریم.' },
    ],
    commonErrors: [
      { wrong: 'I am engineer.', right: 'I am an engineer.', whyFa: 'در فارسی «من مهندسم» بدون حرف تعریف است، اما در انگلیسی شغل با a/an می‌آید.' },
      { wrong: 'I have cat.', right: 'I have a cat.', whyFa: 'اسم مفرد قابل شمارش بدون a/an/the نمی‌آید.' },
      { wrong: 'I bought a umbrella.', right: 'I bought an umbrella.', whyFa: 'پیش از صدای مصوت از an استفاده می‌شود.' },
    ],
    questions: [
      q('I have ___ apple every day.', ['a', 'an', 'the', '-'], 'an', 'apple با صدای مصوت شروع می‌شود، پس an می‌گیرد.'),
      q('She is ___ teacher.', ['a', 'an', 'the', '-'], 'a', 'teacher با صدای صامت شروع می‌شود؛ برای شغل از a استفاده می‌شود.'),
      q('___ sun is very bright today.', ['A', 'An', 'The', '-'], 'The', 'برای چیزهای یکتای جهان مثل خورشید از the استفاده می‌شود.'),
      q('We waited for ___ hour.', ['a', 'an', 'the', '-'], 'an', 'در hour حرف h تلفظ نمی‌شود و کلمه با صدای مصوت شروع می‌شود.'),
      q('کدام جمله درست است؟', ['I like music.', 'I like a music.', 'I like the musics.', 'I like musics.'], 'I like music.', 'اسم غیرقابل شمارش در معنای کلی بدون حرف تعریف و بدون s می‌آید.'),
    ],
  },
  {
    slug: 'plurals',
    titleEn: 'Plural nouns',
    titleFa: 'جمع اسم‌ها',
    cefr: 'A1',
    category: 'nouns',
    summaryFa: 'در انگلیسی اسم‌ها با افزودن -s یا -es جمع بسته می‌شوند و برخی جمع بی‌قاعده دارند. نکتهٔ مهم: در فارسی پس از عدد اسم مفرد است («سه کتاب»)، اما در انگلیسی اسم جمع می‌بندد: three books.',
    explanationFa: 'قاعدهٔ کلی: book → books. اسم‌های مختوم به s, sh, ch, x, z با -es جمع می‌بندند: watch → watches, box → boxes. اسم‌های مختوم به صامت + y، y را به ies تبدیل می‌کنند: city → cities. برخی اسم‌ها کاملاً بی‌قاعده‌اند: man → men, child → children, woman → women, foot → feet, tooth → teeth, person → people, mouse → mice. اسم‌های مختوم به f/fe معمولاً به ves تبدیل می‌شوند: knife → knives, leaf → leaves. توجه: «two children» درست است نه «two childs».',
    rules: [
      'قاعدهٔ کلی: +s → books, cars',
      's/sh/ch/x/z + es → watches, boxes, buses',
      'صامت + y → ies → cities, studies',
      'f/fe → ves → knives, leaves, shelves',
      'بی‌قاعده: man→men, child→children, foot→feet, tooth→teeth, person→people',
    ],
    examples: [
      { en: 'I have two brothers and one sister.', fa: 'من دو برادر و یک خواهر دارم.' },
      { en: 'There are three children in the park.', fa: 'سه کودک در پارک هستند.' },
      { en: 'Many cities have air pollution.', fa: 'شهرهای زیادی آلودگی هوا دارند.' },
    ],
    commonErrors: [
      { wrong: 'three childs', right: 'three children', whyFa: 'جمع child بی‌قاعده است: children.' },
      { wrong: 'two book', right: 'two books', whyFa: 'در فارسی بعد از عدد اسم مفرد می‌آید، اما در انگلیسی پس از عدد جمع (بزرگ‌تر از یک) اسم جمع می‌بندد.' },
      { wrong: 'many citys', right: 'many cities', whyFa: 'صامت + y به ies تبدیل می‌شود.' },
    ],
    questions: [
      q('One child → two ___', ['childs', 'children', 'childrens', 'child'], 'children', 'جمع بی‌قاعدهٔ child می‌شود children.'),
      q('I need three ___.', ['box', 'boxs', 'boxes', 'boxies'], 'boxes', 'اسم مختوم به x با es جمع می‌بندد.'),
      q('There are many ___ in Iran.', ['city', 'citys', 'cities', 'cityes'], 'cities', 'city → cities (y به ies تبدیل می‌شود).'),
      q('One tooth → two ___', ['tooths', 'teeth', 'toothes', 'tooth'], 'teeth', 'جمع بی‌قاعدهٔ tooth می‌شود teeth.'),
      q('کدام جمله درست است؟', ['I have two sisters.', 'I have two sister.', 'I have two sisteres.', 'I have two sisteries.'], 'I have two sisters.', 'پس از عدد دو، اسم جمع می‌بندد: sisters.'),
    ],
  },
  {
    slug: 'present-simple',
    titleEn: 'Present Simple',
    titleFa: 'زمان حال ساده',
    cefr: 'A1',
    category: 'tenses',
    summaryFa: 'حال ساده برای کارهای روزمره، عادت‌ها و حقایق کلی به کار می‌رود. مهم‌ترین نکته: با he/she/it فعل -s می‌گیرد، اما در فارسی فعل با «او» تغییری نمی‌کند؛ به همین دلیل فارسی‌زبانان اغلب s سوم‌شخص را فراموش می‌کنند.',
    explanationFa: 'ساختار: فاعل + فعل ساده. با he/she/it به فعل s اضافه می‌شود: he works, she likes, it rains. برای منفی و سؤال از do/does استفاده می‌کنیم و فعل به شکل ساده برمی‌گردد: He doesn’t work. Does she like tea? نکتهٔ کلیدی: بعد از doesn’t دیگر s نمی‌آید (نه «doesn’t works»). برای عادت‌ها با قیدهای تکرار مثل always, usually, often, sometimes, never به کار می‌رود که پیش از فعل می‌آیند: «I usually wake up at 7».',
    rules: [
      'I/You/We/They + verb: They live in Shiraz.',
      'He/She/It + verb-s: She works in a bank.',
      'منفی: don’t / doesn’t + فعل ساده: He doesn’t like coffee.',
      'سؤال: Do/Does + فاعل + فعل ساده: Does he play football?',
      'قید تکرار پیش از فعل اصلی: I always drink tea.',
    ],
    examples: [
      { en: 'I usually study English in the evening.', fa: 'من معمولاً عصرها انگلیسی می‌خوانم.' },
      { en: 'He works at a hospital.', fa: 'او در یک بیمارستان کار می‌کند.' },
      { en: 'She doesn’t eat meat.', fa: 'او گوشت نمی‌خورد.' },
      { en: 'Does your brother speak English?', fa: 'آیا برادرت انگلیسی صحبت می‌کند؟' },
    ],
    commonErrors: [
      { wrong: 'He go to school every day.', right: 'He goes to school every day.', whyFa: 'با he/she/it فعل حال ساده s یا es می‌گیرد.' },
      { wrong: 'She doesn’t likes tea.', right: 'She doesn’t like tea.', whyFa: 'بعد از doesn’t فعل به شکل ساده برمی‌گردد.' },
      { wrong: 'I am go to work by bus.', right: 'I go to work by bus.', whyFa: 'برای بیان عادت در حال ساده فعل to be به کار نمی‌رود مگر با صفت/اسم.' },
    ],
    questions: [
      q('She ___ to school every day.', ['go', 'goes', 'going', 'is go'], 'goes', 'با she فعل حال ساده es می‌گیرد: go → goes.'),
      q('They ___ football on Fridays.', ['plays', 'play', 'playing', 'is play'], 'play', 'با they فعل ساده می‌آید.'),
      q('He ___ like coffee.', ['don’t', 'doesn’t', 'isn’t', 'not'], 'doesn’t', 'برای منفی سوم‌شخص مفرد از doesn’t استفاده می‌شود.'),
      q('___ you speak English?', ['Do', 'Does', 'Are', 'Is'], 'Do', 'برای سؤال با you از Do استفاده می‌شود.'),
      q('My father ___ in a bank.', ['work', 'works', 'working', 'is work'], 'works', 'my father = he، پس فعل s می‌گیرد: works.'),
    ],
  },
  {
    slug: 'present-continuous',
    titleEn: 'Present Continuous',
    titleFa: 'زمان حال استمراری',
    cefr: 'A1',
    category: 'tenses',
    summaryFa: 'حال استمراری برای کاری که همین حالا در جریان است به کار می‌رود: am/is/are + فعل + ing. با افعال حالتی مثل know, like, want به کار نمی‌رود.',
    explanationFa: 'ساختار: فاعل + am/is/are + فعل-ing. مثال: I am reading a book right now. منفی: She isn’t working. سؤال: Are you listening? تفاوت با حال ساده: حال ساده برای عادت («I play football every week») و حال استمراری برای لحظهٔ حال («I am playing football now»). کلمات نشانه: now, right now, at the moment, look!, listen! نکتهٔ مهم: افعالی که حالت یا احساس را بیان می‌کنند (know, like, love, want, need, understand, believe) معمولاً ing نمی‌گیرند: «I know» درست است، نه «I am knowing».',
    rules: [
      'I am working / He is working / They are working',
      'منفی: am not / isn’t / aren’t + verb-ing',
      'سؤال: Are they playing? / What are you doing?',
      'افعال حالتی (state verbs) در ing نمی‌آیند: know, like, want, understand',
    ],
    examples: [
      { en: 'Look! The baby is sleeping.', fa: 'نگاه کن! نوزاد در حال خوابیدن است.' },
      { en: 'I’m not watching TV right now.', fa: 'من الان تلویزیون تماشا نمی‌کنم.' },
      { en: 'What are you doing? — I’m cooking dinner.', fa: 'چه کار می‌کنی؟ — دارم شام می‌پزم.' },
      { en: 'We are studying English at the moment.', fa: 'ما در حال حاضر در حال یادگیری انگلیسی هستیم.' },
    ],
    commonErrors: [
      { wrong: 'I am knowing the answer.', right: 'I know the answer.', whyFa: 'know فعل حالتی است و با ing نمی‌آید.' },
      { wrong: 'She is wanting a new phone.', right: 'She wants a new phone.', whyFa: 'want فعل حالتی است و به‌صورت ساده به کار می‌رود.' },
      { wrong: 'He playing football now.', right: 'He is playing football now.', whyFa: 'در حال استمراری فعل to be (is) حتماً باید بیاید.' },
    ],
    questions: [
      q('Look! The children ___ in the garden.', ['play', 'plays', 'are playing', 'is playing'], 'are playing', 'با look! کار در لحظهٔ حال در جریان است و فاعل جمع است: are playing.'),
      q('I ___ TV right now.', ['watch', 'am watching', 'watches', 'is watching'], 'am watching', 'برای I در حال استمراری am + ing می‌آید.'),
      q('She ___ homework at the moment.', ['do', 'does', 'is doing', 'are doing'], 'is doing', 'at the moment نشانهٔ حال استمراری است؛ she → is doing.'),
      q('کدام جمله درست است؟', ['I am understanding you.', 'I understand you.', 'I understanding you.', 'I am understand you.'], 'I understand you.', 'understand فعل حالتی است و در حال استمراری نمی‌آید.'),
      q('They ___ not listening to me.', ['is', 'are', 'am', 'do'], 'are', 'برای they فعل کمکی are به کار می‌رود: They are not listening.'),
    ],
  },
  {
    slug: 'past-simple',
    titleEn: 'Past Simple',
    titleFa: 'زمان گذشتهٔ ساده',
    cefr: 'A1',
    category: 'tenses',
    summaryFa: 'گذشتهٔ ساده برای کارهای تمام‌شده در گذشته به کار می‌رود. افعال باقاعده ed می‌گیرند و افعال بی‌قاعده شکل خاص دارند. در منفی و سؤال از did استفاده می‌شود و فعل به شکل ساده برمی‌گردد.',
    explanationFa: 'ساختار مثبت: فاعل + فعل گذشته. باقاعده: work → worked, play → played. بی‌قاعده: go → went, see → saw, eat → ate, have → had, buy → bought, take → took. منفی: did not (didn’t) + فعل ساده: I didn’t go. سؤال: Did you see him? نکتهٔ خیلی مهم برای فارسی‌زبانان: بعد از did/didn’t فعل باید ساده باشد، نه گذشته؛ «I didn’t went» نادرست است. قیدهای نشانه: yesterday, last night, two days ago, in 2020.',
    rules: [
      'باقاعده: verb + ed → worked, played, visited',
      'بی‌قاعده: go→went, see→saw, eat→ate, have→had, take→took',
      'منفی: didn’t + فعل ساده: She didn’t come.',
      'سؤال: Did + فاعل + فعل ساده: Did they arrive early?',
      'زمان‌های نشانه: yesterday, ago, last week, in 2019',
    ],
    examples: [
      { en: 'I visited my grandparents last week.', fa: 'هفتهٔ گذشته به دیدن پدربزرگ و مادربزرگم رفتم.' },
      { en: 'She didn’t answer the phone.', fa: 'او به تلفن جواب نداد.' },
      { en: 'Did you see the match yesterday?', fa: 'دیروز مسابقه را دیدی؟' },
      { en: 'We went to Isfahan two years ago.', fa: 'ما دو سال پیش به اصفهان رفتیم.' },
    ],
    commonErrors: [
      { wrong: 'I didn’t went to school.', right: 'I didn’t go to school.', whyFa: 'بعد از didn’t فعل باید ساده باشد، نه گذشته.' },
      { wrong: 'Did you saw him?', right: 'Did you see him?', whyFa: 'در سؤال با Did، فعل به شکل ساده می‌آید.' },
      { wrong: 'I have went there yesterday.', right: 'I went there yesterday.', whyFa: 'با زمان مشخص گذشته (yesterday) از گذشتهٔ ساده استفاده می‌شود، نه حال کامل.' },
    ],
    questions: [
      q('I ___ to the cinema last night.', ['go', 'went', 'goed', 'gone'], 'went', 'گذشتهٔ بی‌قاعدهٔ go می‌شود went.'),
      q('She ___ her homework yesterday.', ['do', 'did', 'does', 'done'], 'did', 'گذشتهٔ do می‌شود did.'),
      q('They didn’t ___ the film.', ['saw', 'seen', 'see', 'sees'], 'see', 'بعد از didn’t فعل ساده می‌آید.'),
      q('___ you meet your friend yesterday?', ['Do', 'Did', 'Was', 'Were'], 'Did', 'برای سؤال در گذشته از Did استفاده می‌شود.'),
      q('We ___ a new car last month.', ['buy', 'buyed', 'bought', 'buys'], 'bought', 'گذشتهٔ بی‌قاعدهٔ buy می‌شود bought.'),
    ],
  },
  {
    slug: 'pronouns-possessives',
    titleEn: 'Pronouns & Possessives',
    titleFa: 'ضمیرها و ملکی‌ها',
    cefr: 'A1',
    category: 'sentence',
    summaryFa: 'ضمیرهای فاعلی، مفعولی و ملکی نقش‌های متفاوتی دارند. در فارسی «کتاب من» را با افزودن «ـم» می‌گوییم، اما در انگلیسی صفت ملکی پیش از اسم می‌آید: my book.',
    explanationFa: 'ضمیر فاعلی: I, you, he, she, it, we, they (پیش از فعل). ضمیر مفعولی: me, you, him, her, it, us, them (بعد از فعل یا حرف اضافه). صفت ملکی: my, your, his, her, its, our, their (پیش از اسم). ضمیر ملکی: mine, yours, his, hers, ours, theirs (بدون اسم: This book is mine). اشتباه رایج: its (مالِ آن) با it’s (it is) اشتباه گرفته می‌شود.',
    rules: [
      'فاعلی پیش از فعل: She likes music.',
      'مفعولی بعد از فعل/حرف اضافه: I saw him. / Listen to me.',
      'صفت ملکی + اسم: her car, our house',
      'ضمیر ملکی بدون اسم: This pen is mine.',
      'its = مالِ آن / it’s = it is',
    ],
    examples: [
      { en: 'This is my book. That one is yours.', fa: 'این کتاب من است. آن یکی مال توست.' },
      { en: 'Can you help me, please?', fa: 'می‌شود لطفاً به من کمک کنی؟' },
      { en: 'Their house is bigger than ours.', fa: 'خانهٔ آن‌ها از مال ما بزرگ‌تر است.' },
    ],
    commonErrors: [
      { wrong: 'Its a nice day.', right: 'It’s a nice day.', whyFa: 'it’s مخفف it is است؛ its ملکی است.' },
      { wrong: 'I saw she yesterday.', right: 'I saw her yesterday.', whyFa: 'بعد از فعل، ضمیر مفعولی به کار می‌رود.' },
      { wrong: 'Me and my friend went out.', right: 'My friend and I went out.', whyFa: 'در نقش فاعل از I استفاده می‌شود (و ترتیب مؤدبانه: دوست و من).' },
    ],
    questions: [
      q('This is ___ house. (belongs to me)', ['I', 'me', 'my', 'mine'], 'my', 'پیش از اسم صفت ملکی می‌آید: my house.'),
      q('Can you help ___?', ['I', 'me', 'my', 'mine'], 'me', 'بعد از فعل ضمیر مفعولی می‌آید: help me.'),
      q('The blue pen is ___.', ['her', 'she', 'hers', 'her’s'], 'hers', 'بدون اسم از ضمیر ملکی استفاده می‌شود: hers.'),
      q('___ is a beautiful day.', ['Its', 'It’s', 'It', 'His'], 'It’s', 'اینجا مخفف it is لازم است: It’s a beautiful day.'),
      q('I saw ___ at the station.', ['they', 'them', 'their', 'theirs'], 'them', 'بعد از فعل، ضمیر مفعولی them می‌آید.'),
    ],
  },
  {
    slug: 'there-is-are',
    titleEn: 'There is / There are',
    titleFa: 'ساختار There is / There are',
    cefr: 'A1',
    category: 'sentence',
    summaryFa: 'برای گفتن وجود چیزی در یک مکان از there is (مفرد) و there are (جمع) استفاده می‌کنیم. این ساختار معادل «هست/وجود دارد» در فارسی است.',
    explanationFa: 'There is + اسم مفرد یا غیرقابل شمارش: There is a book on the table. There is some milk in the fridge. There are + اسم جمع: There are three chairs in the room. منفی: There isn’t / There aren’t. سؤال: Is there a bank near here? / Are there any parks? نکته: «there» اینجا معنی «آنجا» نمی‌دهد؛ فقط ساختار وجود را می‌سازد.',
    rules: [
      'There is + مفرد/غیرقابل شمارش',
      'There are + جمع',
      'منفی: There isn’t / There aren’t',
      'سؤال: Is there…? / How many … are there?',
    ],
    examples: [
      { en: 'There is a small park near my house.', fa: 'نزدیک خانهٔ من پارک کوچکی وجود دارد.' },
      { en: 'There are two cats in the garden.', fa: 'دو گربه در باغ هستند.' },
      { en: 'Is there a supermarket on this street?', fa: 'در این خیابان سوپرمارکت هست؟' },
      { en: 'There isn’t any sugar in my tea.', fa: 'در چای من شکر نیست.' },
    ],
    commonErrors: [
      { wrong: 'There is two books on the table.', right: 'There are two books on the table.', whyFa: 'با اسم جمع از there are استفاده می‌شود.' },
      { wrong: 'In my city has a big park.', right: 'There is a big park in my city.', whyFa: 'فارسی «در شهر من پارک بزرگی هست» را با has ترجمه می‌کند؛ ساختار انگلیسی there is است.' },
    ],
    questions: [
      q('___ a bank near here?', ['Is there', 'Are there', 'There is', 'Has there'], 'Is there', 'با اسم مفرد سؤال با Is there ساخته می‌شود.'),
      q('There ___ three books on the desk.', ['is', 'are', 'am', 'be'], 'are', 'سه کتاب جمع است، پس are.'),
      q('There ___ any milk in the fridge.', ["isn't", "aren't", 'not', 'no'], "isn't", 'milk غیرقابل شمارش است، پس isn’t.'),
      q('How many students ___ there in your class?', ['is', 'are', 'be', 'do'], 'are', 'سؤال با How many + اسم جمع با are ساخته می‌شود.'),
      q('کدام جمله درست است؟', ['There are many shops on this street.', 'There is many shops on this street.', 'This street has many shops there.', 'There have many shops.'], 'There are many shops on this street.', 'با اسم جمع many shops از there are استفاده می‌شود.'),
    ],
  },
  {
    slug: 'can-cant-ability',
    titleEn: 'Can / Can’t (ability & permission)',
    titleFa: 'افعال کمکی can / can’t (توانایی و اجازه)',
    cefr: 'A1',
    category: 'modals',
    summaryFa: 'can برای بیان توانایی و اجازه به کار می‌رود و شکل آن برای همهٔ فاعل‌ها یکسان است. بعد از can فعل همیشه ساده و بدون to می‌آید.',
    explanationFa: 'مثبت: I can swim. منفی: She can’t drive. سؤال: Can you help me? بعد از can فعل بدون to و بدون s می‌آید: «He can swims» نادرست است. برای درخواست مؤدبانه: Can you open the window? / Can I ask a question?',
    rules: [
      'can + فعل ساده برای همهٔ فاعل‌ها',
      'منفی: can’t / cannot',
      'سؤال: Can + فاعل + فعل ساده؟',
      'بدون to: I can swim (نه I can to swim)',
    ],
    examples: [
      { en: 'I can speak a little English.', fa: 'می‌توانم کمی انگلیسی صحبت کنم.' },
      { en: 'She can’t come to the party.', fa: 'او نمی‌تواند به مهمانی بیاید.' },
      { en: 'Can you drive a car?', fa: 'می‌توانی ماشین برانی؟' },
    ],
    commonErrors: [
      { wrong: 'He can speaks English.', right: 'He can speak English.', whyFa: 'بعد از can فعل ساده و بدون s می‌آید.' },
      { wrong: 'I can to swim.', right: 'I can swim.', whyFa: 'بعد از can نیازی به to نیست.' },
    ],
    questions: [
      q('She ___ play the piano.', ['can', 'cans', 'can to', 'is can'], 'can', 'can برای همهٔ فاعل‌ها یکسان است.'),
      q('I can’t ___ the door. It’s locked.', ['to open', 'opens', 'open', 'opened'], 'open', 'بعد از can’t فعل ساده می‌آید.'),
      q('___ you help me with this box?', ['Can', 'Are', 'Do', 'Is'], 'Can', 'برای درخواست کمک از Can you استفاده می‌شود.'),
      q('کدام جمله درست است؟', ['He can drive.', 'He cans drive.', 'He can drives.', 'He can to drive.'], 'He can drive.', 'بعد از can فعل ساده و بدون s می‌آید.'),
    ],
  },
  {
    slug: 'prepositions-time-place',
    titleEn: 'Prepositions of time & place (in / on / at)',
    titleFa: 'حروف اضافهٔ زمان و مکان (in / on / at)',
    cefr: 'A1',
    category: 'prepositions',
    summaryFa: 'in برای بازه‌های بزرگ، on برای روزها و سطوح، و at برای نقطه‌های دقیق به کار می‌رود. فارسی‌زبانان اغلب «in Monday» می‌گویند که نادرست است؛ درست «on Monday» است.',
    explanationFa: 'زمان: in + ماه/سال/فصل/بخش روز (in May, in 2024, in winter, in the morning)؛ on + روز و تاریخ (on Monday, on May 5th, on my birthday)؛ at + ساعت و نقطهٔ دقیق (at 7 o’clock, at noon, at night, at the weekend). مکان: in + فضای بسته یا شهر/کشور (in the room, in Tehran, in Iran)؛ on + سطح (on the table, on the wall, on the bus)؛ at + نقطهٔ مشخص (at the door, at the bus stop, at home, at work).',
    rules: [
      'in: months, years, seasons, cities, countries, enclosed spaces',
      'on: days, dates, surfaces, transport (on the bus, on a plane)',
      'at: clock times, specific points, at home/work/school, at night',
      'استثنا: at night (نه in night) / on the weekend (آمریکایی)',
    ],
    examples: [
      { en: 'The meeting is at 10 o’clock on Monday.', fa: 'جلسه ساعت ۱۰ روز دوشنبه است.' },
      { en: 'I was born in 1998 in Tehran.', fa: 'من سال ۱۹۹۸ در تهران به دنیا آمدم.' },
      { en: 'The keys are on the table.', fa: 'کلیدها روی میز هستند.' },
      { en: 'She is at home now.', fa: 'او الآن خانه است.' },
    ],
    commonErrors: [
      { wrong: 'in Monday', right: 'on Monday', whyFa: 'برای روزهای هفته از on استفاده می‌شود.' },
      { wrong: 'in night', right: 'at night', whyFa: 'برای شب از at استفاده می‌شود: at night.' },
      { wrong: 'I went to home.', right: 'I went home.', whyFa: 'home در معنای «خانهٔ خود» بدون to و بدون حرف اضافه می‌آید.' },
    ],
    questions: [
      q('The class starts ___ 8 o’clock.', ['in', 'on', 'at', 'to'], 'at', 'برای ساعت دقیق از at استفاده می‌شود.'),
      q('My birthday is ___ May.', ['in', 'on', 'at', 'to'], 'in', 'برای ماه از in استفاده می‌شود.'),
      q('We have a meeting ___ Friday.', ['in', 'on', 'at', 'by'], 'on', 'برای روزهای هفته از on استفاده می‌شود.'),
      q('The book is ___ the table.', ['in', 'on', 'at', 'to'], 'on', 'برای سطح از on استفاده می‌شود.'),
      q('I live ___ Iran.', ['in', 'on', 'at', 'to'], 'in', 'برای کشور از in استفاده می‌شود.'),
    ],
  },
  {
    slug: 'adverbs-frequency',
    titleEn: 'Adverbs of Frequency',
    titleFa: 'قیدهای تکرار',
    cefr: 'A1',
    category: 'sentence',
    summaryFa: 'قیدهای تکرار (always, usually, often, sometimes, rarely, never) می‌گویند یک کار چند وقت به چند وقت تکرار می‌شود. این قیدها معمولاً پیش از فعل اصلی و بعد از فعل to be می‌آیند.',
    explanationFa: 'ترتیب تکرار از بیشترین به کمترین: always (100%) → usually (90%) → often (70%) → sometimes (50%) → rarely/seldom (10%) → never (0%). جایگاه: پیش از فعل اصلی («I always drink tea») و بعد از am/is/are («She is always late»). در منفی، never خودش منفی است و با not نمی‌آید: «I never go» درست است، نه «I don’t never go».',
    rules: [
      'جایگاه: پیش از فعل اصلی / بعد از to be',
      'never جمله را منفی می‌کند: I never eat meat.',
      'sometimes و usually می‌توانند ابتدای جمله هم بیایند: Sometimes I walk to work.',
    ],
    examples: [
      { en: 'I always brush my teeth before bed.', fa: 'من همیشه قبل از خواب دندان‌هایم را مسواک می‌زنم.' },
      { en: 'He is never late for class.', fa: 'او هرگز برای کلاس دیر نمی‌آید.' },
      { en: 'We sometimes eat dinner at a restaurant.', fa: 'ما گاهی شام را در رستوران می‌خوریم.' },
    ],
    commonErrors: [
      { wrong: 'I go always to school by bus.', right: 'I always go to school by bus.', whyFa: 'قید تکرار پیش از فعل اصلی می‌آید.' },
      { wrong: 'I don’t never drink coffee.', right: 'I never drink coffee.', whyFa: 'never خودش منفی است و با don’t نمی‌آید (منفی مضاعف).' },
    ],
    questions: [
      q('She ___ late for class. (100%)', ['always is', 'is always', 'always', 'be always'], 'is always', 'قید تکرار بعد از فعل to be می‌آید: is always.'),
      q('I ___ go to bed early. (90%)', ['usually', 'am usually', 'usual', 'usualy'], 'usually', 'قید تکرار پیش از فعل اصلی می‌آید: usually go.'),
      q('کدام جمله درست است؟', ['He never eats fast food.', 'He doesn’t never eat fast food.', 'He never doesn’t eat fast food.', 'Never he eats fast food.'], 'He never eats fast food.', 'never خودش منفی است و پیش از فعل می‌آید.'),
    ],
  },

  // ═══════════════════════════════════ A2 ═══════════════════════════════════
  {
    slug: 'past-continuous',
    titleEn: 'Past Continuous',
    titleFa: 'زمان گذشتهٔ استمراری',
    cefr: 'A2',
    category: 'tenses',
    summaryFa: 'گذشتهٔ استمراری برای کاری که در گذشته در جریان بوده به کار می‌رود: was/were + فعل + ing. اغلب همراه با گذشتهٔ ساده برای نشان دادن قطع شدن یک کار توسط کار دیگر می‌آید.',
    explanationFa: 'ساختار: was/were + verb-ing. I/He/She/It → was؛ You/We/They → were. مثال: I was watching TV when the phone rang. کار طولانی (was watching) با گذشتهٔ استمراری و کار کوتاهی که آن را قطع کرد (rang) با گذشتهٔ ساده بیان می‌شود. با while معمولاً گذشتهٔ استمراری و با when معمولاً گذشتهٔ ساده می‌آید: While I was cooking, the doorbell rang.',
    rules: [
      'was/were + verb-ing',
      'کار در جریان در گذشته: At 8 pm, I was studying.',
      'قطع شدن: I was walking home when it started to rain.',
      'while + past continuous / when + past simple',
    ],
    examples: [
      { en: 'I was reading a book when she called.', fa: 'وقتی او زنگ زد، من در حال خواندن کتاب بودم.' },
      { en: 'They were playing football at 5 o’clock yesterday.', fa: 'دیروز ساعت ۵ آن‌ها در حال فوتبال بازی کردن بودند.' },
      { en: 'While I was cooking, the lights went out.', fa: 'وقتی داشتم آشپزی می‌کردم، برق‌ها رفت.' },
    ],
    commonErrors: [
      { wrong: 'I was cook when he came.', right: 'I was cooking when he came.', whyFa: 'در گذشتهٔ استمراری فعل باید ing بگیرد.' },
      { wrong: 'They was playing.', right: 'They were playing.', whyFa: 'برای they از were استفاده می‌شود.' },
    ],
    questions: [
      q('I ___ TV when the phone rang.', ['watched', 'was watching', 'were watching', 'watch'], 'was watching', 'کار در جریان در گذشته با was + ing بیان می‌شود.'),
      q('They ___ football at 4 pm yesterday.', ['was playing', 'were playing', 'played', 'are playing'], 'were playing', 'برای they: were + ing.'),
      q('While she ___ , the doorbell rang.', ['cooked', 'was cooking', 'cooks', 'is cooking'], 'was cooking', 'با while کار در جریان در گذشته: was cooking.'),
      q('We ___ home when it started to rain.', ['walked', 'were walking', 'was walking', 'walk'], 'were walking', 'برای we: were + ing.'),
      q('He ___ when I saw him.', ['slept', 'was sleeping', 'were sleeping', 'sleeps'], 'was sleeping', 'برای he: was + ing.'),
    ],
  },
  {
    slug: 'future-will-going-to',
    titleEn: 'Future: will & going to',
    titleFa: 'آینده: will و going to',
    cefr: 'A2',
    category: 'tenses',
    summaryFa: 'will برای تصمیم‌های لحظه‌ای، پیش‌بینی و وعده به کار می‌رود؛ be going to برای برنامه‌های از قبل تصمیم‌گرفته‌شده و پیش‌بینی بر پایهٔ شواهد فعلی.',
    explanationFa: 'will + فعل ساده برای همهٔ فاعل‌ها: I will help you. (تصمیم لحظه‌ای) / It will rain tomorrow. (پیش‌بینی کلی). منفی: won’t. be going to: I am going to visit my family this weekend. (برنامهٔ قبلی) / Look at those clouds! It’s going to rain. (شواهد فعلی). حال استمراری هم برای برنامه‌های قطعی نزدیک به کار می‌رود: I’m meeting Ali tomorrow at 5.',
    rules: [
      'will + فعل ساده: I’ll call you tonight.',
      'won’t = will not',
      'be going to + فعل ساده: She is going to study medicine.',
      'برنامهٔ قطعی نزدیک: I’m flying to Dubai tomorrow.',
    ],
    examples: [
      { en: 'I think it will be a sunny day tomorrow.', fa: 'فکر می‌کنم فردا روز آفتابی خواهد بود.' },
      { en: 'We are going to buy a new house next year.', fa: 'ما سال آینده قرار است خانهٔ جدیدی بخریم.' },
      { en: 'Look at the sky! It’s going to rain.', fa: 'به آسمان نگاه کن! دارد باران می‌بارد (شواهد نشان می‌دهد).' },
    ],
    commonErrors: [
      { wrong: 'I will to go tomorrow.', right: 'I will go tomorrow.', whyFa: 'بعد از will فعل بدون to می‌آید.' },
      { wrong: 'She will goes there.', right: 'She will go there.', whyFa: 'بعد از will فعل ساده و بدون s می‌آید.' },
    ],
    questions: [
      q('I think she ___ the exam.', ['will pass', 'will passes', 'passes will', 'is pass'], 'will pass', 'بعد از will فعل ساده می‌آید.'),
      q('We ___ visit our grandparents next week. (already planned)', ['will', 'are going to', 'won’t', 'is going to'], 'are going to', 'برای برنامهٔ از قبل تصمیم‌گرفته‌شده از be going to استفاده می‌شود.'),
      q('Look at those clouds! It ___ rain.', ['will', 'is going to', 'won’t', 'goes to'], 'is going to', 'وقتی شواهد فعلی برای پیش‌بینی وجود دارد از be going to استفاده می‌شود.'),
      q('Don’t worry, I ___ help you.', ['will', 'am going to', 'won’t', 'am'], 'will', 'will برای تصمیم لحظه‌ای و وعده به کار می‌رود.'),
    ],
  },
  {
    slug: 'comparatives-superlatives',
    titleEn: 'Comparatives & Superlatives',
    titleFa: 'صفت‌های تفضیلی و عالی',
    cefr: 'A2',
    category: 'sentence',
    summaryFa: 'برای مقایسه از -er/more (تفضیلی) و the -est/the most (عالی) استفاده می‌کنیم. هرگز دو نشانهٔ مقایسه را با هم به کار نمی‌بریم: «more better» نادرست است.',
    explanationFa: 'صفت‌های کوتاه (یک هجا): big → bigger → the biggest؛ small → smaller → the smallest. صفت‌های مختوم به y: easy → easier → the easiest. صفت‌های بلند (دو هجا و بیشتر): expensive → more expensive → the most expensive. بی‌قاعده: good → better → the best؛ bad → worse → the worst؛ far → farther/further → the farthest/furthest. ساختار مقایسه: A + is + comparative + than + B: Tehran is bigger than Shiraz.',
    rules: [
      'کوتاه: adj + er + than / the + adj + est',
      'بلند: more + adj + than / the most + adj',
      'بی‌قاعده: good→better→best, bad→worse→worst',
      'هرگز more better / most biggest',
      'as + adj + as برای تساوی: as tall as',
    ],
    examples: [
      { en: 'This book is more interesting than that one.', fa: 'این کتاب از آن یکی جالب‌تر است.' },
      { en: 'Mount Damavand is the highest mountain in Iran.', fa: 'دماوند بلندترین کوه ایران است.' },
      { en: 'My English is getting better every day.', fa: 'انگلیسی من هر روز بهتر می‌شود.' },
    ],
    commonErrors: [
      { wrong: 'This is more better.', right: 'This is better.', whyFa: 'better خودش شکل تفضیلی good است؛ more اضافه نمی‌شود.' },
      { wrong: 'Tehran is bigger that Shiraz.', right: 'Tehran is bigger than Shiraz.', whyFa: 'برای مقایسه باید than به کار رود.' },
    ],
    questions: [
      q('Tehran is ___ than Shiraz.', ['big', 'bigger', 'biggest', 'more big'], 'bigger', 'big → bigger برای صفت کوتاه.'),
      q('This is the ___ film I have ever seen.', ['good', 'better', 'best', 'most good'], 'best', 'عالی بی‌قاعدهٔ good می‌شود best.'),
      q('English is ___ than I thought.', ['easy', 'easier', 'easiest', 'more easy'], 'easier', 'easy → easier (y به i تبدیل و er اضافه می‌شود).'),
      q('She is the ___ student in the class.', ['intelligent', 'more intelligent', 'most intelligent', 'intelligenter'], 'most intelligent', 'صفت بلند با the most عالی می‌شود.'),
      q('کدام جمله درست است؟', ['He is more better today.', 'He is better today.', 'He is most better today.', 'He is more good today.'], 'He is better today.', 'better شکل تفضیلی good است و more نمی‌گیرد.'),
    ],
  },
  {
    slug: 'present-perfect',
    titleEn: 'Present Perfect',
    titleFa: 'زمان حال کامل (Present Perfect)',
    cefr: 'A2',
    category: 'tenses',
    summaryFa: 'حال کامل برای تجربه‌ها، کارهایی که تا الآن ادامه داشته یا نتیجهٔ آن‌ها در حال حاضر مهم است به کار می‌رود: have/has + past participle. این زمان معادل دقیقی در فارسی ندارد و اغلب با ماضی نقلی («رفته‌ام») مقایسه می‌شود.',
    explanationFa: 'ساختار: have/has + past participle (شکل سوم فعل). مثال: I have seen this film. She has finished her homework. نکتهٔ کلیدی: برای زمان مشخص گذشته (yesterday, last week, in 2020) هرگز از حال کامل استفاده نمی‌کنیم؛ «I have seen him yesterday» نادرست است. با since (نقطهٔ شروع) و for (مدت) برای کارهای ادامه‌دار: I have lived here for five years / since 2019. قیدهای نشانه: ever, never, already, yet, just, so far.',
    rules: [
      'have/has + past participle: I have eaten / She has gone',
      'never/ever/already/just/yet',
      'for + مدت / since + نقطهٔ شروع',
      'با زمان مشخص گذشته به کار نمی‌رود (از گذشتهٔ ساده استفاده کنید)',
      'تفاوت با فارسی: «دیروز رفته‌ام» در انگلیسی گذشتهٔ ساده است: I went yesterday.',
    ],
    examples: [
      { en: 'I have never been to Japan.', fa: 'من هرگز در ژاپن نبوده‌ام.' },
      { en: 'She has lived in Tehran for ten years.', fa: 'او ده سال است در تهران زندگی می‌کند.' },
      { en: 'Have you finished your homework yet?', fa: 'هنوز تکالیفت را تمام نکرده‌ای؟' },
      { en: 'We have just arrived.', fa: 'ما همین الان رسیده‌ایم.' },
    ],
    commonErrors: [
      { wrong: 'I have saw this movie last night.', right: 'I saw this movie last night.', whyFa: 'با زمان مشخص گذشته (last night) از گذشتهٔ ساده استفاده می‌شود.' },
      { wrong: 'I live here since 5 years.', right: 'I have lived here for five years.', whyFa: 'برای مدت از for و برای نقطهٔ شروع از since استفاده می‌شود و فعل حال کامل است.' },
      { wrong: 'She have finished.', right: 'She has finished.', whyFa: 'برای he/she/it از has استفاده می‌شود.' },
    ],
    questions: [
      q('I ___ never been to London.', ['have', 'has', 'am', 'did'], 'have', 'با I از have استفاده می‌شود.'),
      q('She ___ her homework already.', ['have finished', 'has finished', 'finish', 'finished has'], 'has finished', 'با she از has + past participle استفاده می‌شود.'),
      q('We have lived here ___ 2019.', ['for', 'since', 'from', 'in'], 'since', '2019 نقطهٔ شروع است، پس since.'),
      q('___ you ever eaten Iranian food?', ['Did', 'Have', 'Has', 'Are'], 'Have', 'برای تجربه با you از Have … ever استفاده می‌شود.'),
      q('کدام جمله درست است؟', ['I have seen him yesterday.', 'I saw him yesterday.', 'I seen him yesterday.', 'I have see him yesterday.'], 'I saw him yesterday.', 'با yesterday (زمان مشخص گذشته) گذشتهٔ ساده به کار می‌رود.'),
    ],
  },
  {
    slug: 'modals-advice',
    titleEn: 'Modals: should / must / have to',
    titleFa: 'افعال کمکی: should / must / have to',
    cefr: 'A2',
    category: 'modals',
    summaryFa: 'should برای توصیه، must برای اجبار قوی و ضرورت شخصی، و have to برای اجبار بیرونی به کار می‌رود. بعد از همهٔ آن‌ها فعل ساده می‌آید.',
    explanationFa: 'should + فعل ساده: You should sleep more. (توصیه). must + فعل ساده: You must wear a seatbelt. (اجبار/قانون). have to: I have to work on Saturdays. (اجبار بیرونی). منفی: shouldn’t (توصیه به نکردن)، mustn’t (ممنوعیت)، don’t have to (لازم نیست). دقت کنید: «mustn’t» با «don’t have to» فرق دارد؛ mustn’t یعنی ممنوع، don’t have to یعنی اجباری نیست.',
    rules: [
      'should/shouldn’t + فعل ساده (توصیه)',
      'must/mustn’t + فعل ساده (اجبار قوی/ممنوعیت)',
      'have to/has to + فعل ساده (اجبار بیرونی)',
      'don’t have to = لازم نیست (نه ممنوع)',
    ],
    examples: [
      { en: 'You should see a doctor.', fa: 'بهتر است به پزشک مراجعه کنی.' },
      { en: 'Students must be on time.', fa: 'دانش‌آموزان باید سر وقت باشند.' },
      { en: 'I have to finish this report by Friday.', fa: 'من باید این گزارش را تا جمعه تمام کنم.' },
      { en: 'You don’t have to come if you’re busy.', fa: 'اگر سرت شلوغ است لازم نیست بیایی.' },
    ],
    commonErrors: [
      { wrong: 'You should to rest.', right: 'You should rest.', whyFa: 'بعد از should نیازی به to نیست.' },
      { wrong: 'She must goes home.', right: 'She must go home.', whyFa: 'بعد از must فعل ساده بدون s می‌آید.' },
    ],
    questions: [
      q('You ___ drink more water. It’s good for you.', ['should', 'mustn’t', 'have to not', 'should to'], 'should', 'should برای توصیه به کار می‌رود.'),
      q('Visitors ___ not touch the paintings.', ['must', 'should', 'have', 'are'], 'must', 'برای ممنوعیت از must not (mustn’t) استفاده می‌شود.'),
      q('I ___ go to work on Saturdays.', ['have to', 'has to', 'must to', 'should to'], 'have to', 'برای اجبار بیرونی have to به کار می‌رود.'),
      q('You ___ come if you don’t want to. (not necessary)', ["mustn't", "don't have to", 'shouldn’t', 'can’t'], "don't have to", 'don’t have to یعنی لازم نیست، نه ممنوع.'),
    ],
  },
  {
    slug: 'countable-uncountable',
    titleEn: 'Countable & Uncountable nouns (much/many, some/any)',
    titleFa: 'اسم‌های قابل شمارش و غیرقابل شمارش',
    cefr: 'A2',
    category: 'nouns',
    summaryFa: 'اسم‌های قابل شمارش جمع می‌بندند و با many می‌آیند؛ اسم‌های غیرقابل شمارش (water, information, advice, furniture) جمع نمی‌بندند و با much می‌آیند.',
    explanationFa: 'قابل شمارش: one book, two books → many books, a few books. غیرقابل شمارش: water, milk, money, information, advice, news, furniture, homework, bread → much water, a little water, some water. some در جمله‌های مثبت و any در منفی و سؤال: I have some money. / Do you have any money? / I don’t have any money. نکتهٔ فارسی: کلماتی مثل information, advice, furniture, news, homework در فارسی گاهی جمع بسته می‌شوند اما در انگلیسی غیرقابل شمارش‌اند: «informations» نادرست است.',
    rules: [
      'many + اسم جمع / much + غیرقابل شمارش',
      'a few + جمع / a little + غیرقابل شمارش',
      'some در مثبت / any در سؤال و منفی',
      'غیرقابل شمارش‌های رایج: information, advice, furniture, news, homework, bread, money',
    ],
    examples: [
      { en: 'I don’t have much time today.', fa: 'امروز وقت زیادی ندارم.' },
      { en: 'She has many friends in Tehran.', fa: 'او دوستان زیادی در تهران دارد.' },
      { en: 'Can I have some information about the course?', fa: 'می‌توانم کمی اطلاعات دربارهٔ دوره بگیرم؟' },
    ],
    commonErrors: [
      { wrong: 'I need some informations.', right: 'I need some information.', whyFa: 'information غیرقابل شمارش است و s نمی‌گیرد.' },
      { wrong: 'much books', right: 'many books', whyFa: 'book قابل شمارش است، پس با many می‌آید.' },
      { wrong: 'I have a good news.', right: 'I have good news.', whyFa: 'news غیرقابل شمارش است و a نمی‌گیرد.' },
    ],
    questions: [
      q('I don’t have ___ time.', ['many', 'much', 'a', 'few'], 'much', 'time غیرقابل شمارش است، پس much.'),
      q('There are ___ books on the shelf.', ['much', 'many', 'a little', 'a lot'], 'many', 'book قابل شمارش است، پس many.'),
      q('She gave me some good ___.', ['advices', 'advice', 'an advice', 'advice’s'], 'advice', 'advice غیرقابل شمارش است.'),
      q('Do you have ___ questions?', ['some', 'any', 'much', 'a'], 'any', 'در سؤال با اسم جمع از any استفاده می‌شود.'),
      q('کدام جمله درست است؟', ['I need some informations.', 'I need some information.', 'I need an information.', 'I need informations.'], 'I need some information.', 'information غیرقابل شمارش است و s نمی‌گیرد.'),
    ],
  },
  {
    slug: 'used-to',
    titleEn: 'Used to (past habits)',
    titleFa: 'ساختار used to (عادت‌های گذشته)',
    cefr: 'A2',
    category: 'verbs',
    summaryFa: 'used to برای عادت‌ها یا حالت‌هایی که در گذشته داشتیم و دیگر نداریم به کار می‌رود: «قبلاً ... می‌کردم». بعد از آن فعل ساده می‌آید.',
    explanationFa: 'مثبت: I used to play football every day. (قبلاً هر روز فوتبال بازی می‌کردم). منفی: I didn’t use to like coffee. سؤال: Did you use to live in Shiraz? دقت کنید در منفی و سؤال d از use حذف می‌شود: didn’t use to (نه didn’t used to). تفاوت با would: would فقط برای عادت‌های تکراری به کار می‌رود، اما used to برای حالت‌ها هم: «I used to live in Tabriz» درست است، اما «I would live in Tabriz» نادرست.',
    rules: [
      'used to + فعل ساده',
      'منفی: didn’t use to + فعل ساده',
      'سؤال: Did … use to + فعل ساده؟',
      'برای حالت‌های گذشته هم به کار می‌رود: I used to have long hair.',
    ],
    examples: [
      { en: 'I used to live in a small village.', fa: 'قبلاً در یک روستای کوچک زندگی می‌کردم.' },
      { en: 'She didn’t use to drink coffee.', fa: 'او قبلاً قهوه نمی‌نوشید.' },
      { en: 'Did you use to play any sports?', fa: 'قبلاً ورزش می‌کردی؟' },
    ],
    commonErrors: [
      { wrong: 'I used to playing football.', right: 'I used to play football.', whyFa: 'بعد از used to فعل ساده می‌آید.' },
      { wrong: 'I didn’t used to like tea.', right: 'I didn’t use to like tea.', whyFa: 'در منفی با didn’t، شکل use به کار می‌رود.' },
    ],
    questions: [
      q('I ___ live in Shiraz when I was a child.', ['use to', 'used to', 'used', 'am used to'], 'used to', 'برای عادت گذشته از used to + فعل ساده استفاده می‌شود.'),
      q('She didn’t ___ like vegetables.', ['used to', 'use to', 'uses to', 'using to'], 'use to', 'در منفی با didn’t شکل use to به کار می‌رود.'),
      q('___ you use to play football?', ['Did', 'Do', 'Were', 'Are'], 'Did', 'سؤال در گذشته با Did ساخته می‌شود.'),
      q('کدام جمله درست است؟', ['He used to have long hair.', 'He used to having long hair.', 'He use to had long hair.', 'He used to has long hair.'], 'He used to have long hair.', 'بعد از used to فعل ساده می‌آید.'),
    ],
  },
  {
    slug: 'first-conditional',
    titleEn: 'First Conditional',
    titleFa: 'شرطی نوع اول (احتمال واقعی)',
    cefr: 'A2',
    category: 'conditionals',
    summaryFa: 'شرطی نوع اول برای موقعیت‌های واقعی و احتمالی در آینده به کار می‌رود: If + حال ساده، will + فعل ساده. در جملهٔ شرط (بعد از if) هرگز will نمی‌آید.',
    explanationFa: 'ساختار: If + present simple, will + base verb. مثال: If it rains tomorrow, we will stay home. جملهٔ شرط می‌تواند اول یا دوم بیاید: If you study hard, you will pass. / You will pass if you study hard. اشتباه رایج فارسی‌زبانان: «If it will rain» نادرست است؛ بعد از if از حال ساده استفاده می‌شود حتی وقتی معنی آینده دارد. می‌توان به‌جای will از can/may/might هم استفاده کرد.',
    rules: [
      'If + present simple, will + base verb',
      'بعد از if هرگز will نمی‌آید',
      'می‌توان جای دو بخش را عوض کرد',
      'به‌جای will: can / may / might',
    ],
    examples: [
      { en: 'If you study every day, you will improve quickly.', fa: 'اگر هر روز درس بخوانی، سریع پیشرفت می‌کنی.' },
      { en: 'We will go to the beach if the weather is nice.', fa: 'اگر هوا خوب باشد به ساحل می‌رویم.' },
      { en: 'If you don’t hurry, you will miss the bus.', fa: 'اگر عجله نکنی، اتوبوس را از دست می‌دهی.' },
    ],
    commonErrors: [
      { wrong: 'If it will rain, I will stay home.', right: 'If it rains, I will stay home.', whyFa: 'بعد از if در شرطی نوع اول فعل حال ساده می‌آید، نه will.' },
      { wrong: 'If you will study, you pass.', right: 'If you study, you will pass.', whyFa: 'در بخش شرط حال ساده و در بخش نتیجه will به کار می‌رود.' },
    ],
    questions: [
      q('If it ___ tomorrow, we will stay at home.', ['will rain', 'rains', 'rained', 'is rain'], 'rains', 'بعد از if فعل حال ساده می‌آید.'),
      q('If you study hard, you ___ the exam.', ['pass', 'will pass', 'passed', 'would pass'], 'will pass', 'در بخش نتیجه will + فعل ساده می‌آید.'),
      q('I will call you if I ___ any news.', ['will get', 'get', 'got', 'am get'], 'get', 'بعد از if حال ساده به کار می‌رود.'),
      q('کدام جمله درست است؟', ['If he will come, we will start.', 'If he comes, we will start.', 'If he comes, we start will.', 'If he come, we will start.'], 'If he comes, we will start.', 'بعد از if حال ساده (he comes) و در نتیجه will می‌آید.'),
    ],
  },

  // ═══════════════════════════════════ B1 ═══════════════════════════════════
  {
    slug: 'present-perfect-continuous',
    titleEn: 'Present Perfect Continuous',
    titleFa: 'حال کامل استمراری',
    cefr: 'B1',
    category: 'tenses',
    summaryFa: 'برای کاری که از گذشته شروع شده و تا حالا ادامه دارد یا تازه تمام شده و اثرش پیداست: have/has been + فعل + ing. روی مدت و تداوم تأکید دارد.',
    explanationFa: 'ساختار: have/has been + verb-ing. مثال: I have been learning English for two years. (دو سال است که انگلیسی یاد می‌گیرم). تفاوت با حال کامل ساده: حال کامل نتیجه را نشان می‌دهد (I have read the book = تمام کردم) و حال کامل استمراری مدت/تداوم را (I have been reading the book = مدت‌هاست دارم می‌خوانم). با افعال حالتی (know, like) به کار نمی‌رود: «I have been knowing» نادرست است؛ باید گفت «I have known».',
    rules: [
      'have/has been + verb-ing',
      'for + مدت / since + نقطهٔ شروع',
      'نتیجهٔ قابل مشاهده: She is tired because she has been working all day.',
      'با افعال حالتی (state verbs) به کار نمی‌رود',
    ],
    examples: [
      { en: 'I have been studying English for three years.', fa: 'سه سال است که انگلیسی می‌خوانم.' },
      { en: 'It has been raining since morning.', fa: 'از صبح باران می‌بارد.' },
      { en: 'Her eyes are red. She has been crying.', fa: 'چشم‌هایش قرمز است. گریه کرده است.' },
    ],
    commonErrors: [
      { wrong: 'I have been knowing him for years.', right: 'I have known him for years.', whyFa: 'know فعل حالتی است و در حالت استمراری نمی‌آید.' },
      { wrong: 'I am learning English since 2020.', right: 'I have been learning English since 2020.', whyFa: 'برای کاری که از گذشته تا حال ادامه دارد از حال کامل استمراری استفاده می‌شود.' },
    ],
    questions: [
      q('I ___ English for two hours.', ['have been studying', 'has been studying', 'am studying', 'study'], 'have been studying', 'با I و برای تداوم تا حال: have been + ing.'),
      q('She ___ since 8 o’clock.', ['has been working', 'have been working', 'is working', 'works'], 'has been working', 'با she از has been + ing استفاده می‌شود.'),
      q('They ___ for three hours when I arrived.', ['had been waiting', 'have been waiting', 'are waiting', 'wait'], 'had been waiting', 'چون قبل از گذشته ادامه داشته، گذشتهٔ کامل استمراری به کار می‌رود.'),
      q('کدام جمله درست است؟', ['I have been knowing him for years.', 'I have known him for years.', 'I am knowing him for years.', 'I have knowing him for years.'], 'I have known him for years.', 'know فعل حالتی است و ing نمی‌گیرد.'),
    ],
  },
  {
    slug: 'passive-voice',
    titleEn: 'Passive Voice (present & past)',
    titleFa: 'جملات مجهول (حال و گذشته)',
    cefr: 'B1',
    category: 'passive',
    summaryFa: 'در جملهٔ مجهول، مفعول به جای فاعل می‌نشیند و فعل به شکل be + past participle می‌آید. وقتی فاعل ناشناخته یا کم‌اهمیت است از مجهول استفاده می‌کنیم.',
    explanationFa: 'حال سادهٔ مجهول: am/is/are + past participle: English is spoken all over the world. گذشتهٔ سادهٔ مجهول: was/were + past participle: The book was written in 1980. حال کامل مجهول: has/have been + past participle: The work has been finished. برای تبدیل جملهٔ معلوم به مجهول: مفعول → فاعل جدید، فعل → be + p.p، فاعل قدیمی → by + فاعل (اختیاری). در فارسی هم مجهول داریم («نوشته شد») و ساختار مشابه است، اما در انگلیسی be حتماً باید بیاید و شکل صحیح زمان را داشته باشد.',
    rules: [
      'حال: am/is/are + past participle → The room is cleaned every day.',
      'گذشته: was/were + past participle → The bridge was built in 1990.',
      'حال کامل: has/have been + past participle',
      'با افعال لازم (intransitive) مثل happen, arrive مجهول ساخته نمی‌شود.',
    ],
    examples: [
      { en: 'English is spoken in many countries.', fa: 'انگلیسی در کشورهای زیادی صحبت می‌شود.' },
      { en: 'The money was stolen yesterday.', fa: 'دیروز پول دزدیده شد.' },
      { en: 'This bridge was built 100 years ago.', fa: 'این پل صد سال پیش ساخته شد.' },
    ],
    commonErrors: [
      { wrong: 'The book was write in 1980.', right: 'The book was written in 1980.', whyFa: 'در مجهول فعل باید شکل past participle داشته باشد: write → written.' },
      { wrong: 'English is speak in many countries.', right: 'English is spoken in many countries.', whyFa: 'فعل در مجهول past participle می‌گیرد: speak → spoken.' },
    ],
    questions: [
      q('English ___ all over the world.', ['speaks', 'is spoken', 'was speak', 'speaking'], 'is spoken', 'مجهول حال ساده: is + past participle.'),
      q('The letter ___ yesterday.', ['sent', 'was sent', 'is send', 'were sent'], 'was sent', 'مجهول گذشته: was + past participle.'),
      q('The homework ___ by the students.', ['has finished', 'has been finished', 'have finished', 'is finish'], 'has been finished', 'حال کامل مجهول: has been + past participle.'),
      q('کدام جمله درست است؟', ['The car was stole.', 'The car was stolen.', 'The car is stole.', 'The car stole.'], 'The car was stolen.', 'گذشتهٔ مجهول با was/were + past participle: stolen.'),
    ],
  },
  {
    slug: 'second-conditional',
    titleEn: 'Second Conditional',
    titleFa: 'شرطی نوع دوم (موقعیت‌های غیرواقعی/خیالی)',
    cefr: 'B1',
    category: 'conditionals',
    summaryFa: 'شرطی نوع دوم برای موقعیت‌های خیالی یا غیرمحتمل در حال و آینده به کار می‌رود: If + گذشتهٔ ساده، would + فعل ساده.',
    explanationFa: 'ساختار: If + past simple, would + base verb. مثال: If I had more money, I would travel the world. (اگر پول بیشتری داشتم، دور دنیا سفر می‌کردم). با be در بخش شرط معمولاً were به کار می‌رود: If I were you, I would study harder. (اگر جای تو بودم...). اشتباه رایج: «If I would have» نادرست است؛ در بخش if از would استفاده نمی‌کنیم. در فارسی اغلب با «اگر ... می‌کردم، ... می‌کردم» ترجمه می‌شود.',
    rules: [
      'If + past simple, would + base verb',
      'If I were you, I would …',
      'در بخش if از would استفاده نمی‌شود',
      'wouldn’t برای منفی، could/might هم ممکن است',
    ],
    examples: [
      { en: 'If I were you, I would apply for that job.', fa: 'اگر جای تو بودم، برای آن شغل درخواست می‌دادم.' },
      { en: 'If we lived near the sea, we would swim every day.', fa: 'اگر نزدیک دریا زندگی می‌کردیم، هر روز شنا می‌کردیم.' },
      { en: 'She would be happier if she changed her job.', fa: 'اگر شغلش را عوض می‌کرد خوشحال‌تر بود.' },
    ],
    commonErrors: [
      { wrong: 'If I would have time, I would help you.', right: 'If I had time, I would help you.', whyFa: 'در بخش شرط if، از would استفاده نمی‌شود؛ فعل گذشتهٔ ساده می‌آید.' },
      { wrong: 'If I was you, I would go.', right: 'If I were you, I would go.', whyFa: 'در شرطی نوع دوم با be، شکل were مرسوم و درست است.' },
    ],
    questions: [
      q('If I ___ rich, I would travel the world.', ['am', 'was being', 'were', 'will be'], 'were', 'در شرطی نوع دوم با be از were استفاده می‌شود.'),
      q('If she ___ harder, she would pass the exam.', ['studies', 'studied', 'will study', 'would study'], 'studied', 'بخش شرط با گذشتهٔ ساده می‌آید: studied.'),
      q('I would help you if I ___ more time.', ['have', 'had', 'will have', 'would have'], 'had', 'بخش شرط گذشتهٔ ساده: had.'),
      q('کدام جمله درست است؟', ['If I would be you, I would accept.', 'If I were you, I would accept.', 'If I am you, I would accept.', 'If I was you, I will accept.'], 'If I were you, I would accept.', 'ساختار درست: If I were you, I would + فعل ساده.'),
    ],
  },
  {
    slug: 'reported-speech',
    titleEn: 'Reported Speech',
    titleFa: 'نقل قول غیرمستقیم',
    cefr: 'B1',
    category: 'complex',
    summaryFa: 'در نقل قول غیرمستقیم سخن کسی را بازگو می‌کنیم و زمان فعل معمولاً یک قدم به عقب می‌رود: «I am tired» → He said (that) he was tired.',
    explanationFa: 'قواعد اصلی: حال ساده → گذشتهٔ ساده، حال استمراری → گذشتهٔ استمراری، will → would، can → could، am/is/are → was/were. ضمیرها هم تغییر می‌کنند: I → he/she، my → his/her. اینجا → there، امروز → آن روز. مثال: “I will call you tomorrow,” Ali said. → Ali said he would call me the next day. سؤال‌ها: “Where do you live?” → He asked where I lived. (در سؤال غیرمستقیم ترتیب فاعل+فعل می‌شود و did حذف می‌شود).',
    rules: [
      'say/tell: He said (that) … / He told me (that) …',
      'یک قدم به عقب در زمان: am→was, will→would, can→could',
      'تغییر ضمیر: I→he/she, you→me',
      'سؤال: asked + کلمهٔ پرسشی + فاعل + فعل (بدون did)',
    ],
    examples: [
      { en: 'She said she was busy.', fa: 'او گفت که سرش شلوغ است.' },
      { en: 'He told me he would call me later.', fa: 'او به من گفت بعداً تماس می‌گیرد.' },
      { en: 'They asked where I lived.', fa: 'آن‌ها پرسیدند کجا زندگی می‌کنم.' },
    ],
    commonErrors: [
      { wrong: 'He said me that he was tired.', right: 'He told me that he was tired.', whyFa: 'say مفعول شخصی نمی‌گیرد؛ برای مفعول از tell استفاده می‌شود.' },
      { wrong: 'She asked me where did I live.', right: 'She asked me where I lived.', whyFa: 'در سؤال غیرمستقیم ترتیب فاعل + فعل است و did حذف می‌شود.' },
    ],
    questions: [
      q('“I am tired,” she said. → She said she ___ tired.', ['is', 'was', 'were', 'be'], 'was', 'حال ساده در نقل غیرمستقیم به گذشتهٔ ساده تبدیل می‌شود.'),
      q('“I will help you,” he said. → He said he ___ help me.', ['will', 'would', 'can', 'is'], 'would', 'will در نقل غیرمستقیم به would تبدیل می‌شود.'),
      q('He ___ me he was busy.', ['said', 'told', 'asked', 'spoke'], 'told', 'برای مفعول شخصی از told استفاده می‌شود.'),
      q('She asked me where I ___.', ['live', 'lived', 'did live', 'am living'], 'lived', 'در سؤال غیرمستقیم فعل به گذشته تبدیل می‌شود و did حذف می‌شود.'),
    ],
  },
  {
    slug: 'relative-clauses',
    titleEn: 'Relative Clauses (who, which, that)',
    titleFa: 'جمله‌های موصولی (who, which, that)',
    cefr: 'B1',
    category: 'complex',
    summaryFa: 'با who برای افراد، which برای اشیا و that برای هر دو، اطلاعات بیشتری به اسم اضافه می‌کنیم. در فارسی معادل «که» است اما ساختار انگلیسی متفاوت است: اسم + who/which + جمله.',
    explanationFa: 'موصولی محدودکننده: The man who lives next door is a doctor. (مردی که بغل زندگی می‌کند پزشک است). موصولی توضیحی (با ویرگول): My father, who is 60, still works. که what: نامشخص نیست. در انگلیسی، ضمیر موصولی همیشه قبل از جملهٔ وابسته می‌آید، برخلاف فارسی که «که» بعد از اسم می‌آید ولی ترتیب جملهٔ وابسته در فارسی هم بعد از اسم است — مشکل اصلی فارسی‌زبانان تکرار ضمیر است: «The man who he lives...» نادرست است؛ ضمیر تکراری لازم نیست.',
    rules: [
      'who = افراد: The teacher who helped me…',
      'which = اشیا و حیوانات: The book which I bought…',
      'that = هر دو (در موصولی محدودکننده)',
      'whose = مالکیت: The student whose phone rang…',
      'ضمیر تکراری در جملهٔ وابسته نمی‌آید',
    ],
    examples: [
      { en: 'The woman who called you is my aunt.', fa: 'زنی که به تو زنگ زد خالهٔ من است.' },
      { en: 'This is the book which I told you about.', fa: 'این همان کتابی است که درباره‌اش به تو گفتم.' },
      { en: 'The city that I grew up in is very small.', fa: 'شهری که در آن بزرگ شدم خیلی کوچک است.' },
    ],
    commonErrors: [
      { wrong: 'The man who he lives next door is a doctor.', right: 'The man who lives next door is a doctor.', whyFa: 'پس از ضمیر موصولی who، فاعل تکراری (he) نمی‌آید.' },
      { wrong: 'The book who I bought is interesting.', right: 'The book which I bought is interesting.', whyFa: 'برای اشیا از which یا that استفاده می‌شود، نه who.' },
    ],
    questions: [
      q('The woman ___ called me is my aunt.', ['which', 'who', 'whose', 'where'], 'who', 'برای افراد از who استفاده می‌شود.'),
      q('This is the book ___ I bought yesterday.', ['who', 'which', 'whose', 'whom'], 'which', 'برای اشیا از which یا that استفاده می‌شود.'),
      q('The student ___ phone rang was embarrassed.', ['who', 'which', 'whose', 'that'], 'whose', 'برای مالکیت از whose استفاده می‌شود.'),
      q('کدام جمله درست است؟', ['The man who he lives next door is a doctor.', 'The man who lives next door is a doctor.', 'The man which lives next door is a doctor.', 'The man whose lives next door is a doctor.'], 'The man who lives next door is a doctor.', 'پس از who فاعل تکراری نمی‌آید.'),
    ],
  },
  {
    slug: 'gerund-infinitive',
    titleEn: 'Gerunds & Infinitives',
    titleFa: 'اسم مصدر (ing) و مصدر با to',
    cefr: 'B1',
    category: 'verbs',
    summaryFa: 'برخی افعال با فعل ing می‌آیند (enjoy, finish, avoid) و برخی با to + فعل (want, decide, hope). برخی هر دو را می‌پذیرند، گاهی با تغییر معنا.',
    explanationFa: 'فعل + ing: enjoy, finish, avoid, mind, suggest, keep, practice, consider: I enjoy reading. / She avoids eating fast food. فعل + to: want, decide, hope, plan, need, learn, promise, agree: I want to learn English. / They decided to move. هم ing و هم to: like, love, hate, start, begin, continue (تفاوت کم). تفاوت معنایی مهم: stop doing (کار را رها کردن) در مقابل stop to do (توقف برای انجام کاری)؛ remember/forget doing (اتفاق افتاد) در مقابل to do (کاری که باید انجام شود).',
    rules: [
      'enjoy/finish/avoid/mind/suggest + ing',
      'want/decide/hope/plan/learn/promise + to + base verb',
      'stop doing = رها کردن / stop to do = توقف برای انجام',
      'remember doing = یادم هست که انجام دادم / remember to do = یادت باشد انجام دهی',
      'حرف اضافه + ing: good at cooking, interested in learning',
    ],
    examples: [
      { en: 'I enjoy listening to music.', fa: 'از گوش دادن به موسیقی لذت می‌برم.' },
      { en: 'She decided to study abroad.', fa: 'او تصمیم گرفت در خارج تحصیل کند.' },
      { en: 'Remember to lock the door.', fa: 'یادت باشد در را قفل کنی.' },
      { en: 'He stopped smoking last year.', fa: 'او سال گذشته سیگار کشیدن را ترک کرد.' },
    ],
    commonErrors: [
      { wrong: 'I enjoy to read books.', right: 'I enjoy reading books.', whyFa: 'enjoy با فعل ing می‌آید.' },
      { wrong: 'I want going home.', right: 'I want to go home.', whyFa: 'want با to + فعل ساده می‌آید.' },
      { wrong: 'I am good at cook.', right: 'I am good at cooking.', whyFa: 'بعد از حرف اضافه فعل باید ing بگیرد.' },
    ],
    questions: [
      q('I enjoy ___ to music.', ['listen', 'to listen', 'listening', 'listened'], 'listening', 'enjoy با فعل ing می‌آید.'),
      q('She wants ___ a doctor.', ['become', 'to become', 'becoming', 'became'], 'to become', 'want با to + فعل ساده می‌آید.'),
      q('He avoided ___ the question.', ['answer', 'to answer', 'answering', 'answered'], 'answering', 'avoid با فعل ing می‌آید.'),
      q('Don’t forget ___ the door.', ['locking', 'to lock', 'lock to', 'locked'], 'to lock', 'forget to do یعنی یادت نرود کاری را انجام دهی.'),
      q('She is interested in ___ English.', ['learn', 'to learn', 'learning', 'learned'], 'learning', 'بعد از حرف اضافه in فعل ing می‌گیرد.'),
    ],
  },
  {
    slug: 'third-conditional',
    titleEn: 'Third Conditional',
    titleFa: 'شرطی نوع سوم (گذشتهٔ غیرواقعی)',
    cefr: 'B1',
    category: 'conditionals',
    summaryFa: 'شرطی نوع سوم دربارهٔ اتفاق‌هایی است که در گذشته رخ نداده‌اند و افسوس یا فرض دربارهٔ آن‌ها: If + had + past participle، would have + past participle.',
    explanationFa: 'ساختار: If + had + p.p, would have + p.p. مثال: If I had studied harder, I would have passed the exam. (اگر بیشتر درس خوانده بودم، امتحان را قبول شده بودم). این ساختار برای گذشتهٔ تغییرناپذیر است. منفی: hadn’t / wouldn’t have. می‌توان could have یا might have هم به کار برد. اشتباه رایج: «If I would have studied» نادرست است؛ در بخش if از had استفاده می‌شود نه would have.',
    rules: [
      'If + had + past participle, would have + past participle',
      'در بخش if هرگز would نمی‌آید',
      'hadn’t / wouldn’t have',
      'could have / might have به‌جای would have',
    ],
    examples: [
      { en: 'If I had known the answer, I would have raised my hand.', fa: 'اگر جواب را می‌دانستم، دستم را بالا می‌بردم.' },
      { en: 'They would have arrived earlier if they had left on time.', fa: 'اگر سر وقت راه افتاده بودند، زودتر می‌رسیدند.' },
      { en: 'If you had told me, I could have helped you.', fa: 'اگر به من گفته بودی، می‌توانستم کمکت کنم.' },
    ],
    commonErrors: [
      { wrong: 'If I would have known, I would have called.', right: 'If I had known, I would have called.', whyFa: 'در بخش if شرطی نوع سوم از had + p.p استفاده می‌شود، نه would have.' },
      { wrong: 'If she had studied, she would passed.', right: 'If she had studied, she would have passed.', whyFa: 'در بخش نتیجه فعل have حتماً می‌آید: would have + p.p.' },
    ],
    questions: [
      q('If I ___ harder, I would have passed.', ['studied', 'had studied', 'have studied', 'would study'], 'had studied', 'بخش if شرطی نوع سوم: had + p.p.'),
      q('She would have come if you ___ her.', ['invited', 'had invited', 'have invited', 'would invite'], 'had invited', 'بخش if: had + p.p.'),
      q('If they had left earlier, they ___ on time.', ['would arrive', 'would have arrived', 'will arrive', 'had arrived'], 'would have arrived', 'بخش نتیجه: would have + p.p.'),
      q('کدام جمله درست است؟', ['If I would have known, I would have told you.', 'If I had known, I would have told you.', 'If I had known, I would told you.', 'If I knew, I would have told you.'], 'If I had known, I would have told you.', 'ساختار درست: If + had + p.p , would have + p.p.'),
    ],
  },
  {
    slug: 'modals-deduction',
    titleEn: 'Modals of Deduction (must be, might be, can’t be)',
    titleFa: 'افعال کمکی استنباط (must be, might be, can’t be)',
    cefr: 'B1',
    category: 'modals',
    summaryFa: 'برای حدس زدن و نتیجه‌گیری از شواهد: must be (قطعاً هست)، might/could be (شاید)، can’t be (قطعاً نیست). برای گذشته: must have + p.p، might have + p.p، can’t have + p.p.',
    explanationFa: 'حال: The lights are on. She must be at home. (چراغ‌ها روشن است؛ حتماً خانه است). She might be busy. (شاید سرش شلوغ باشد). It can’t be true. (نمی‌شود درست باشد). گذشته: He must have forgotten our meeting. (حتماً جلسه را فراموش کرده). She can’t have seen us. (نمی‌تواند ما را دیده باشد). نکته: mustn’t برای استنباط منفی به کار نمی‌رود؛ از can’t استفاده می‌شود.',
    rules: [
      'must be = قطعاً (شواهد قوی)',
      'might/could/may be = شاید',
      'can’t be = قطعاً نیست (استنباط منفی)',
      'گذشته: must/might/can’t have + past participle',
    ],
    examples: [
      { en: 'He works 12 hours a day. He must be exhausted.', fa: 'او روزی ۱۲ ساعت کار می‌کند. حتماً خسته است.' },
      { en: 'She might be in a meeting right now.', fa: 'شاید الآن در جلسه باشد.' },
      { en: 'That can’t be Ali. He’s in Tehran.', fa: 'نمی‌شود علی باشد. او در تهران است.' },
    ],
    commonErrors: [
      { wrong: 'She mustn’t be at home; the lights are off.', right: 'She can’t be at home; the lights are off.', whyFa: 'برای استنباط منفی از can’t استفاده می‌شود، نه mustn’t (که یعنی ممنوع).' },
    ],
    questions: [
      q('The lights are off. She ___ be at home.', ['must', 'can’t', 'might', 'should'], 'can’t', 'شواهد نشان می‌دهد قطعاً خانه نیست، پس can’t.'),
      q('He has three cars and a big house. He ___ be rich.', ['can’t', 'must', 'might not', 'shouldn’t'], 'must', 'شواهد قوی نشان می‌دهد حتماً پولدار است، پس must.'),
      q('She didn’t answer. She ___ be busy.', ['must', 'can’t', 'might', 'will'], 'might', 'عدم پاسخ شاید به معنی مشغول بودن است، پس might.'),
      q('He ___ have missed the train; he’s not here yet.', ['can’t', 'must', 'should', 'need'], 'must', 'استنباط قطعی در گذشته: must have + p.p.'),
    ],
  },
  {
    slug: 'so-such-too-enough',
    titleEn: 'so / such / too / enough',
    titleFa: 'ساختارهای so / such / too / enough',
    cefr: 'B1',
    category: 'sentence',
    summaryFa: 'too = بیش از حد (منفی)، enough = به اندازهٔ کافی، so + صفت/قید، such + (a/an) + صفت + اسم. جای enough بعد از صفت و پیش از اسم است.',
    explanationFa: 'too + صفت: This coffee is too hot. (خیلی داغ است، نمی‌توانم بخورم). enough بعد از صفت: He isn’t old enough to drive. enough پیش از اسم: We don’t have enough time. so + صفت/قید: It was so cold that we stayed home. such + a/an + صفت + اسم: It was such a cold day that we stayed home. too … to: She is too young to drive. ... enough to: She is old enough to drive.',
    rules: [
      'too + adj + to: too tired to study',
      'adj + enough + to: strong enough to lift it',
      'enough + noun: enough money',
      'so + adj + that / such + (a/an) + adj + noun + that',
    ],
    examples: [
      { en: 'The box is too heavy to carry.', fa: 'جعبه برای حمل کردن خیلی سنگین است.' },
      { en: 'He is not old enough to drive.', fa: 'او به اندازهٔ کافی بزرگ نیست که رانندگی کند.' },
      { en: 'It was such a beautiful day that we went to the park.', fa: 'آن‌قدر روز زیبایی بود که به پارک رفتیم.' },
    ],
    commonErrors: [
      { wrong: 'He is enough old to drive.', right: 'He is old enough to drive.', whyFa: 'enough بعد از صفت می‌آید.' },
      { wrong: 'It was so beautiful day.', right: 'It was such a beautiful day.', whyFa: 'با اسم از such استفاده می‌شود؛ so فقط با صفت/قید می‌آید.' },
    ],
    questions: [
      q('The coffee is ___ hot to drink.', ['enough', 'too', 'so', 'such'], 'too', 'too + صفت + to یعنی بیش از حد.'),
      q('She isn’t old ___ to drive.', ['enough', 'too', 'so', 'such'], 'enough', 'enough بعد از صفت می‌آید.'),
      q('It was ___ a nice day that we went out.', ['so', 'too', 'such', 'enough'], 'such', 'با اسم از such استفاده می‌شود: such a nice day.'),
      q('We don’t have ___ time.', ['enough', 'too', 'so', 'such'], 'enough', 'enough پیش از اسم می‌آید: enough time.'),
    ],
  },
  {
    slug: 'phrasal-verbs-common',
    titleEn: 'Common Phrasal Verbs',
    titleFa: 'افعال عبارتی رایج',
    cefr: 'B1',
    category: 'phrasal',
    summaryFa: 'افعال عبارتی از فعل + حرف اضافه/قید ساخته می‌شوند و معنی جدیدی می‌سازند: give up (تسلیم شدن)، look for (جستجو کردن)، turn on (روشن کردن). فارسی‌زبانان نباید معنی آن‌ها را کلمه‌به‌کلمه ترجمه کنند.',
    explanationFa: 'افعال عبارتی جداشدنی: اگر مفعول اسم باشد می‌تواند وسط یا بعد بیاید: turn on the TV / turn the TV on. اما اگر ضمیر باشد حتماً وسط می‌آید: turn it on (نه turn on it). افعال عبارتی جدانشدنی: look for, look after, deal with — مفعول نمی‌تواند جدا شود: look for it (نه look it for). معنی هر فعل عبارتی را باید به‌صورت یک واحد حفظ کرد.',
    rules: [
      'turn on/off, put on, take off, give up, find out: جداشدنی',
      'look for, look after, deal with, depend on: جدانشدنی',
      'ضمیر در افعال جداشدنی وسط می‌آید: turn it off',
      'افعال عبارتی را در بافت جمله یاد بگیرید',
    ],
    examples: [
      { en: 'Please turn off the lights when you leave.', fa: 'لطفاً وقتی می‌روی چراغ‌ها را خاموش کن.' },
      { en: 'I am looking for my glasses.', fa: 'دنبال عینکم می‌گردم.' },
      { en: 'Don’t give up; you are almost there.', fa: 'تسلیم نشو؛ تقریباً رسیده‌ای.' },
      { en: 'Can you pick me up at the airport?', fa: 'می‌توانی مرا از فرودگاه بگیری؟' },
    ],
    commonErrors: [
      { wrong: 'Turn on it.', right: 'Turn it on.', whyFa: 'ضمیر باید بین فعل و حرف اضافه در افعال جداشدنی بیاید.' },
      { wrong: 'I look it for.', right: 'I look for it.', whyFa: 'look for جدانشدنی است و مفعول بعد از آن کامل می‌آید.' },
    ],
    questions: [
      q('Please turn ___ the lights when you leave.', ['on', 'off', 'up', 'down'], 'off', 'turn off یعنی خاموش کردن.'),
      q('I’m ___ my keys. Have you seen them?', ['looking for', 'looking after', 'looking at', 'looking up'], 'looking for', 'look for یعنی جستجو کردن.'),
      q('Don’t ___ up. You can do it!', ['give', 'take', 'get', 'put'], 'give', 'give up یعنی تسلیم شدن.'),
      q('Can you turn ___ on? It’s hot in here. (the air conditioner)', ['it', 'on it', 'them', 'its'], 'it', 'در افعال جداشدنی ضمیر بین فعل و حرف اضافه می‌آید: turn it on.'),
    ],
  },

  // ═══════════════════════════════════ B2 ═══════════════════════════════════
  {
    slug: 'past-perfect',
    titleEn: 'Past Perfect',
    titleFa: 'گذشتهٔ کامل (Past Perfect)',
    cefr: 'B2',
    category: 'tenses',
    summaryFa: 'گذشتهٔ کامل برای کاری که پیش از کار دیگری در گذشته رخ داده بود به کار می‌رود: had + past participle. این زمان ترتیب دو اتفاق در گذشته را روشن می‌کند.',
    explanationFa: 'ساختار: had + past participle. مثال: When I arrived at the station, the train had left. (وقتی به ایستگاه رسیدم، قطار رفته بود). اتفاق اول (قطار رفتن) با گذشتهٔ کامل و اتفاق دوم (رسیدن) با گذشتهٔ ساده بیان می‌شود. با before, after, by the time, already, just, never. مثال: After she had finished her homework, she went out. نکته: در جمله‌هایی که before/after به‌تنهایی ترتیب را روشن می‌کنند، استفاده از گذشتهٔ کامل اختیاری است، اما در آزمون‌ها و نوشتار رسمی مرسوم است.',
    rules: [
      'had + past participle',
      'اتفاق اول در گذشته → past perfect',
      'اتفاق دوم در گذشته → past simple',
      'by the time + past simple, past perfect',
    ],
    examples: [
      { en: 'By the time we got to the cinema, the film had started.', fa: 'تا به سینما رسیدیم، فیلم شروع شده بود.' },
      { en: 'She had never seen snow before she moved to Tabriz.', fa: 'او پیش از رفتن به تبریز هرگز برف ندیده بود.' },
      { en: 'I realized I had left my phone at home.', fa: 'متوجه شدم گوشی‌ام را خانه جا گذاشته بودم.' },
    ],
    commonErrors: [
      { wrong: 'When I arrived, the train already left.', right: 'When I arrived, the train had already left.', whyFa: 'برای اتفاقی که پیش از اتفاق دیگر در گذشته رخ داده بود از گذشتهٔ کامل استفاده می‌شود.' },
      { wrong: 'She had went home.', right: 'She had gone home.', whyFa: 'بعد از had شکل past participle می‌آید: go → gone.' },
    ],
    questions: [
      q('When I arrived, the train ___ .', ['left', 'had left', 'has left', 'leaves'], 'had left', 'قطار پیش از رسیدن من رفته بود، پس گذشتهٔ کامل.'),
      q('She had ___ her homework before dinner.', ['finish', 'finished', 'finishing', 'finishes'], 'finished', 'بعد از had شکل past participle: finished.'),
      q('By the time we got there, the show ___.', ['started', 'had started', 'has started', 'starts'], 'had started', 'اتفاق اول در گذشته: had started.'),
      q('He told me he ___ that film before.', ['saw', 'had seen', 'has seen', 'sees'], 'had seen', 'در نقل قول غیرمستقیم، اتفاق قبلی‌تر با گذشتهٔ کامل.'),
    ],
  },
  {
    slug: 'wish-if-only',
    titleEn: 'Wish & If only',
    titleFa: 'آرزو با wish و if only',
    cefr: 'B2',
    category: 'conditionals',
    summaryFa: 'برای بیان آرزو دربارهٔ حال از wish + گذشتهٔ ساده (I wish I had more time) و دربارهٔ گذشته از wish + گذشتهٔ کامل (I wish I had studied more) استفاده می‌کنیم.',
    explanationFa: 'آرزو دربارهٔ حال: I wish I spoke English fluently. (ای کاش روان انگلیسی صحبت می‌کردم). با be: I wish I were taller. آرزو دربارهٔ گذشته (افسوس): I wish I had accepted that job. (ای کاش آن شغل را قبول کرده بودم). شکایت از چیزی که آزاردهنده است: I wish she wouldn’t talk so loudly. if only تأکید بیشتری دارد. اشتباه رایج: «I wish I have» نادرست است؛ بعد از wish فعل به گذشته می‌رود.',
    rules: [
      'wish + past simple (آرزو دربارهٔ حال)',
      'wish + past perfect (افسوس دربارهٔ گذشته)',
      'wish + were (برای be)',
      'wish + would (شکایت از رفتار دیگران)',
    ],
    examples: [
      { en: 'I wish I had more free time.', fa: 'ای کاش وقت آزاد بیشتری داشتم.' },
      { en: 'I wish I had started learning English earlier.', fa: 'ای کاش زودتر یادگیری انگلیسی را شروع کرده بودم.' },
      { en: 'She wishes she didn’t have to work on Fridays.', fa: 'او آرزو می‌کند مجبور نبود جمعه‌ها کار کند.' },
    ],
    commonErrors: [
      { wrong: 'I wish I have a car.', right: 'I wish I had a car.', whyFa: 'بعد از wish فعل به گذشته می‌رود، حتی اگر آرزو دربارهٔ حال باشد.' },
      { wrong: 'I wish I would have studied more.', right: 'I wish I had studied more.', whyFa: 'برای افسوس دربارهٔ گذشته از had + p.p استفاده می‌شود.' },
    ],
    questions: [
      q('I wish I ___ more time to study.', ['have', 'had', 'will have', 'having'], 'had', 'آرزو دربارهٔ حال: wish + past simple.'),
      q('I wish I ___ harder for the exam last year.', ['studied', 'had studied', 'study', 'would study'], 'had studied', 'افسوس دربارهٔ گذشته: wish + past perfect.'),
      q('She wishes she ___ taller.', ['is', 'was being', 'were', 'will be'], 'were', 'با be بعد از wish از were استفاده می‌شود.'),
      q('کدام جمله درست است؟', ['I wish I would have known.', 'I wish I had known.', 'I wish I have known.', 'I wish I knowed.'], 'I wish I had known.', 'افسوس گذشته: wish + had + p.p.'),
    ],
  },
  {
    slug: 'causatives',
    titleEn: 'Causatives (have/get something done)',
    titleFa: 'ساختار سببی (have/get something done)',
    cefr: 'B2',
    category: 'verbs',
    summaryFa: 'وقتی کاری را به شخص دیگری می‌سپاریم از have/get + مفعول + past participle استفاده می‌کنیم: I had my hair cut. (موهایم را کوتاه کردم، یعنی آرایشگر کوتاه کرد).',
    explanationFa: 'ساختار: have/get + object + past participle. مثال: She had her car repaired. (ماشینش را تعمیر کرد — تعمیرکار تعمیر کرد). I got my phone fixed. (گوشی‌ام را تعمیر کردم). برای تجربهٔ ناخوشایند: He had his wallet stolen. (کیفش دزدیده شد). تفاوت با have + مفعول + فعل ساده: I had the mechanic check the brakes. (از مکانیک خواستم ترمزها را بررسی کند). get در انگلیسی گفتاری رایج‌تر است.',
    rules: [
      'have/get + object + past participle',
      'I had my hair cut. (کسی برایم این کار را کرد)',
      'تجربهٔ ناخوشایند: She had her bag stolen.',
      'have + person + base verb: I had him fix it.',
    ],
    examples: [
      { en: 'I need to have my eyes tested.', fa: 'باید چشم‌هایم را معاینه کنم.' },
      { en: 'She got her nails done for the wedding.', fa: 'برای عروسی ناخن‌هایش را درست کرد.' },
      { en: 'They had their house painted last summer.', fa: 'تابستان گذشته خانه‌شان را رنگ کردند (رنگ‌آمیز).' },
    ],
    commonErrors: [
      { wrong: 'I cut my hair at the salon. (meant: by a hairdresser)', right: 'I had my hair cut at the salon.', whyFa: 'اگر کسی دیگر این کار را برای شما انجام داده، از ساختار سببی استفاده می‌شود.' },
      { wrong: 'She had her car repair.', right: 'She had her car repaired.', whyFa: 'در ساختار سببی فعل به شکل past participle می‌آید.' },
    ],
    questions: [
      q('I had my hair ___ yesterday.', ['cut', 'cutting', 'to cut', 'cuts'], 'cut', 'در ساختار سببی از past participle استفاده می‌شود: cut.'),
      q('She got her phone ___ last week.', ['fix', 'fixed', 'fixing', 'to fix'], 'fixed', 'get + object + past participle: fixed.'),
      q('They had their house ___ last year.', ['paint', 'painted', 'painting', 'to paint'], 'painted', 'ساختار سببی: had their house painted.'),
      q('He had his wallet ___ on the bus.', ['steal', 'stolen', 'stealing', 'stole'], 'stolen', 'تجربهٔ ناخوشایند: had his wallet stolen.'),
    ],
  },
  {
    slug: 'linkers-contrast',
    titleEn: 'Linking words: although / despite / however',
    titleFa: 'کلمات ربط: although / despite / however',
    cefr: 'B2',
    category: 'complex',
    summaryFa: 'برای بیان تضاد از although/though/even though + جمله، despite/in spite of + اسم یا ing، و however در ابتدای جمله با ویرگول استفاده می‌کنیم.',
    explanationFa: 'although + جملهٔ کامل: Although it was raining, we went out. despite/in spite of + اسم/فعل ing: Despite the rain, we went out. / In spite of being tired, he continued. however در ابتدای جملهٔ دوم (با نقطه یا ویرگول): It was raining. However, we went out. اشتباه رایج: «despite of» نادرست است؛ یا despite یا in spite of. «although» و «but» با هم در یک جمله نمی‌آیند.',
    rules: [
      'although / even though / though + clause',
      'despite / in spite of + noun / verb-ing',
      'however / nevertheless در ابتدای جمله + ویرگول',
      'although … but … نادرست است (فقط یکی)',
    ],
    examples: [
      { en: 'Although he studied hard, he didn’t pass.', fa: 'با اینکه سخت درس خواند، قبول نشد.' },
      { en: 'Despite the heavy traffic, we arrived on time.', fa: 'با وجود ترافیک سنگین، سر وقت رسیدیم.' },
      { en: 'I was tired. However, I kept studying.', fa: 'خسته بودم. با این حال، به درس خواندن ادامه دادم.' },
    ],
    commonErrors: [
      { wrong: 'Despite of the rain, we went out.', right: 'Despite the rain, we went out.', whyFa: 'despite به‌تنهایی به کار می‌رود؛ of نمی‌گیرد (in spite of درست است).' },
      { wrong: 'Although he was tired, but he continued.', right: 'Although he was tired, he continued.', whyFa: 'although و but با هم در یک جمله نمی‌آیند.' },
    ],
    questions: [
      q('___ it was cold, we went swimming.', ['Despite', 'Although', 'However', 'In spite'], 'Although', 'although + جملهٔ کامل.'),
      q('___ the bad weather, the flight left on time.', ['Although', 'Despite', 'However', 'Because'], 'Despite', 'despite + اسم (the bad weather).'),
      q('I studied all night. ___ , I still failed.', ['Although', 'Despite', 'However', 'Even though'], 'However', 'در ابتدای جملهٔ جدید با ویرگول از however استفاده می‌شود.'),
      q('He passed the exam ___ studying for only a week.', ['although', 'in spite of', 'however', 'despite of'], 'in spite of', 'in spite of + فعل ing: studying.'),
    ],
  },
  {
    slug: 'passive-advanced',
    titleEn: 'Passive with modals & perfect',
    titleFa: 'مجهول با افعال کمکی و زمان‌های کامل',
    cefr: 'B2',
    category: 'passive',
    summaryFa: 'مجهول با افعال کمکی: modal + be + past participle (can be seen, must be done)؛ حال کامل مجهول: has been + p.p؛ گذشتهٔ کامل مجهول: had been + p.p؛ آیندهٔ مجهول: will be + p.p.',
    explanationFa: 'ساختارهای کلیدی: The report must be finished today. (must be + p.p). This problem can be solved easily. (can be + p.p). The building has been renovated. (has been + p.p). The meeting had been canceled before we arrived. (had been + p.p). The results will be announced tomorrow. (will be + p.p). ساختار with being: I hate being told what to do. دقت: پس از modal، شکل be همیشه ساده است: «must been» نادرست است.',
    rules: [
      'modal + be + past participle: can be seen / must be done',
      'حال کامل مجهول: has/have been + p.p',
      'گذشتهٔ کامل مجهول: had been + p.p',
      'آیندهٔ مجهول: will be + p.p',
      'بعد از modal همیشه be ساده می‌آید (نه been)',
    ],
    examples: [
      { en: 'The problem can be solved with a simple plan.', fa: 'این مشکل با یک برنامهٔ ساده حل می‌شود.' },
      { en: 'The road has been closed for repairs.', fa: 'جاده برای تعمیرات بسته شده است.' },
      { en: 'The results will be announced next week.', fa: 'نتایج هفتهٔ آینده اعلام می‌شود.' },
    ],
    commonErrors: [
      { wrong: 'The report must been finished.', right: 'The report must be finished.', whyFa: 'بعد از modal فعل be به شکل ساده می‌آید.' },
      { wrong: 'The results will announced tomorrow.', right: 'The results will be announced tomorrow.', whyFa: 'در مجهول آینده be حتماً باید بیاید: will be + p.p.' },
    ],
    questions: [
      q('This problem can ___ easily.', ['solve', 'be solved', 'been solved', 'solving'], 'be solved', 'مجهول با modal: can + be + past participle.'),
      q('The road ___ closed for repairs.', ['has been', 'have been', 'is been', 'was being'], 'has been', 'حال کامل مجهول: has been + p.p.'),
      q('The results will ___ announced tomorrow.', ['be', 'been', 'being', 'is'], 'be', 'آیندهٔ مجهول: will be + p.p.'),
      q('The meeting had ___ canceled before we arrived.', ['be', 'been', 'being', 'is'], 'been', 'گذشتهٔ کامل مجهول: had been + p.p.'),
    ],
  },
  {
    slug: 'conditionals-mixed',
    titleEn: 'Mixed Conditionals',
    titleFa: 'شرطی‌های ترکیبی',
    cefr: 'B2',
    category: 'conditionals',
    summaryFa: 'شرطی ترکیبی وقتی به کار می‌رود که شرط در یک زمان و نتیجه در زمان دیگری باشد: شرط گذشته + نتیجهٔ حال (If I had saved money, I would be rich now) یا شرط حال + نتیجهٔ گذشته.',
    explanationFa: 'الگوی اول (گذشته → حال): If + had + p.p, would + فعل ساده. مثال: If I had studied medicine, I would be a doctor now. (اگر پزشکی خوانده بودم، الآن پزشک بودم). الگوی دوم (حال → گذشته): If + past simple, would have + p.p. مثال: If I were more careful, I wouldn’t have made that mistake. (اگر دقیق‌تر بودم، آن اشتباه را نمی‌کردم). کلمات now, today, yesterday به تشخیص زمان نتیجه کمک می‌کنند.',
    rules: [
      'گذشته → حال: If + had + p.p, would + base verb',
      'حال → گذشته: If + past simple, would have + p.p',
      'به کلمات زمانی مثل now, yesterday دقت کنید',
      'were برای حال در بخش شرط',
    ],
    examples: [
      { en: 'If I had taken that job, I would be in London now.', fa: 'اگر آن شغل را قبول کرده بودم، الآن در لندن بودم.' },
      { en: 'If she were more organized, she wouldn’t have missed the deadline.', fa: 'اگر او منظم‌تر بود، مهلت را از دست نمی‌داد.' },
    ],
    commonErrors: [
      { wrong: 'If I had studied, I would be passed the exam.', right: 'If I had studied, I would have passed the exam.', whyFa: 'وقتی نتیجه هم در گذشته است، بخش نتیجه باید would have + p.p باشد.' },
    ],
    questions: [
      q('If I had saved money, I ___ a house now.', ['would buy', 'would have bought', 'would be able to buy', 'bought'], 'would be able to buy', 'شرط گذشته + نتیجهٔ حال: would + فعل ساده.'),
      q('If I were braver, I ___ that opportunity last year.', ['would take', 'would have taken', 'took', 'will take'], 'would have taken', 'شرط حال + نتیجهٔ گذشته: would have + p.p.'),
      q('If she ___ harder, she would be at university now.', ['studied', 'had studied', 'studies', 'would study'], 'had studied', 'شرط در گذشته: had studied، نتیجه در حال.'),
    ],
  },
  {
    slug: 'inversion-emphasis',
    titleEn: 'Inversion for emphasis',
    titleFa: 'وارونگی برای تأکید',
    cefr: 'B2',
    category: 'complex',
    summaryFa: 'در انگلیسی رسمی و نوشتاری، وقتی جمله با قیدهای منفی مثل never, rarely, hardly, not only شروع شود، فعل و فاعل جابه‌جا می‌شوند (وارونگی): Never have I seen such beauty.',
    explanationFa: 'ساختار: قید منفی + فعل کمکی + فاعل + فعل اصلی. مثال: Never have I seen such a beautiful sunset. Rarely does she complain. Not only did he apologize, but he also paid for the damage. Hardly had I arrived when the phone rang. این ساختار در مکالمهٔ روزمره کم است اما در نوشتار رسمی، سخنرانی و آزمون‌های پیشرفته (IELTS, C1/C2) بسیار مهم است. بدون وارونگی: I have never seen...',
    rules: [
      'قید منفی در ابتدای جمله → وارونگی فعل کمکی و فاعل',
      'Never have I … / Rarely does he … / Not only did she …',
      'Hardly had … when …',
      'فقط در سبک رسمی و تأکیدی',
    ],
    examples: [
      { en: 'Never have I seen such a beautiful sunset.', fa: 'هرگز چنین غروب زیبایی ندیده‌ام.' },
      { en: 'Rarely does she make mistakes.', fa: 'به‌ندرت اشتباه می‌کند.' },
      { en: 'Not only did he apologize, but he also paid for the damage.', fa: 'نه‌تنها عذرخواهی کرد، بلکه هزینهٔ خسارت را هم پرداخت.' },
    ],
    commonErrors: [
      { wrong: 'Never I have seen such a thing.', right: 'Never have I seen such a thing.', whyFa: 'با قید منفی در ابتدای جمله، فعل کمکی پیش از فاعل می‌آید.' },
    ],
    questions: [
      q('Never ___ I seen such a view.', ['have', 'has', 'did', 'do'], 'have', 'وارونگی با never: Never have I seen…'),
      q('Rarely ___ she complain.', ['do', 'does', 'is', 'has'], 'does', 'با rarely فعل کمکی does پیش از فاعل می‌آید.'),
      q('Not only ___ he apologize, but he also helped.', ['did', 'does', 'has', 'was'], 'did', 'وارونگی در گذشته: Not only did he apologize…'),
    ],
  },

  // ═══════════════════════════════════ C1 ═══════════════════════════════════
  {
    slug: 'subjunctive-formal',
    titleEn: 'Subjunctive & formal structures',
    titleFa: 'وجه التزامی و ساختارهای رسمی',
    cefr: 'C1',
    category: 'complex',
    summaryFa: 'پس از افعال و صفت‌های پیشنهاد، درخواست و ضرورت (suggest, recommend, insist, demand, essential, important) در انگلیسی رسمی از فعل ساده (subjunctive) استفاده می‌شود: I suggest that he go.',
    explanationFa: 'ساختار: suggest/recommend/insist/demand/propose/request + that + فاعل + فعل ساده. مثال: The doctor recommended that she rest for a week. It is essential that every student be on time. It is important that he not be late. توجه: در انگلیسی گفتاری، often با should یا صرف عادی هم بیان می‌شود (that she should rest / that she rests)، اما در نوشتار رسمی و آزمون‌ها، شکل base verb نشانهٔ تسلط است. این ساختار شباهت زیادی به وجه التزامی فارسی («پیشنهاد می‌کنم که برود») دارد.',
    rules: [
      'suggest/recommend/insist/demand + that + subject + base verb',
      'It is essential/important/vital + that + subject + base verb',
      'منفی: that he not be / that she not go',
      'در انگلیسی گفتاری should هم رایج است',
    ],
    examples: [
      { en: 'The teacher suggested that we write a short essay.', fa: 'معلم پیشنهاد کرد که یک انشای کوتاه بنویسیم.' },
      { en: 'It is essential that every learner review regularly.', fa: 'ضروری است که هر زبان‌آموزی به‌طور منظم مرور کند.' },
      { en: 'The manager insisted that the report be sent today.', fa: 'مدیر اصرار کرد که گزارش امروز ارسال شود.' },
    ],
    commonErrors: [
      { wrong: 'I suggest that he goes home.', right: 'I suggest that he go home.', whyFa: 'در وجه التزامی رسمی، فعل به شکل ساده (base) می‌آید حتی با he/she.' },
      { wrong: 'It is important that she is on time.', right: 'It is important that she be on time.', whyFa: 'پس از It is important that از be ساده استفاده می‌شود.' },
    ],
    questions: [
      q('The doctor recommended that she ___ for two days.', ['rests', 'rest', 'rested', 'will rest'], 'rest', 'وجه التزامی: فعل ساده بعد از that.'),
      q('It is essential that every student ___ present.', ['is', 'be', 'was', 'being'], 'be', 'ساختار رسمی: It is essential that … be.'),
      q('The manager insisted that the report ___ sent today.', ['is', 'be', 'was', 'being'], 'be', 'پس از insist that از شکل ساده (be) استفاده می‌شود.'),
    ],
  },
  {
    slug: 'advanced-relative-clauses',
    titleEn: 'Advanced relative clauses (prepositions & non-defining)',
    titleFa: 'جمله‌های موصولی پیشرفته (با حرف اضافه و توضیحی)',
    cefr: 'C1',
    category: 'complex',
    summaryFa: 'در موصولی با حرف اضافه، حرف اضافه می‌تواند به ابتدای جملهٔ وابسته بیاید: The person to whom I spoke. موصولی توضیحی با ویرگول اطلاعات اضافه می‌دهد: My brother, who lives in London, is a doctor.',
    explanationFa: 'موصولی توضیحی (non-defining): با ویرگول جدا می‌شود و اطلاعات آن برای شناسایی اسم ضروری نیست: Tehran, which is the capital of Iran, has a population of over 9 million. در این نوع، that به کار نمی‌رود و ضمیر حذف نمی‌شود. موصولی با حرف اضافه (رسمی): the company for which I work / the person to whom I spoke. در سبک غیررسمی: the company I work for / the person I spoke to. whose برای مالکیت: a writer whose books are famous. where/when برای مکان و زمان: the city where I was born / the day when we met.',
    rules: [
      'توضیحی: با ویرگول، بدون that، ضمیر حذف نمی‌شود',
      'رسمی با حرف اضافه: the person to whom I spoke',
      'غیررسمی: the person I spoke to',
      'whose برای مالکیت / where برای مکان / when برای زمان',
    ],
    examples: [
      { en: 'Tehran, which is the capital of Iran, is a huge city.', fa: 'تهران، که پایتخت ایران است، شهری بسیار بزرگ است.' },
      { en: 'The colleague to whom I spoke was very helpful.', fa: 'همکاری که با او صحبت کردم بسیار کمک‌کننده بود.' },
      { en: 'I’ll never forget the day when we first met.', fa: 'هرگز روزی را که برای اولین بار همدیگر را دیدیم فراموش نمی‌کنم.' },
    ],
    commonErrors: [
      { wrong: 'My father, that is a doctor, works hard.', right: 'My father, who is a doctor, works hard.', whyFa: 'در موصولی توضیحی (با ویرگول) از that استفاده نمی‌شود.' },
    ],
    questions: [
      q('The city ___ I was born is very small.', ['which', 'where', 'when', 'who'], 'where', 'برای مکان از where استفاده می‌شود.'),
      q('This is the man ___ I spoke yesterday.', ['to whom', 'whom to', 'who to', 'that to'], 'to whom', 'در سبک رسمی حرف اضافه پیش از whom می‌آید: to whom I spoke.'),
      q('My sister, ___ lives in Shiraz, is a teacher.', ['that', 'who', 'which', 'whose'], 'who', 'موصولی توضیحی برای افراد با who و با ویرگول.'),
    ],
  },
  {
    slug: 'modals-past-speculation',
    titleEn: 'Past modals of speculation (must have, should have)',
    titleFa: 'افعال کمکی گذشته (must have, should have, could have)',
    cefr: 'C1',
    category: 'modals',
    summaryFa: 'برای حدس دربارهٔ گذشته: must have + p.p (حتماً)، might/could have + p.p (شاید)، can’t have + p.p (قطعاً نه). برای افسوس و انتقاد: should have + p.p (باید ... می‌کردم).',
    explanationFa: 'must have + p.p: She must have forgotten our appointment. (حتماً قرارمان را فراموش کرده). can’t have + p.p: He can’t have said that! (نمی‌شود چنین چیزی گفته باشد!). might/could have + p.p: They might have taken the wrong bus. should have + p.p: I should have studied more. (باید بیشتر درس می‌خواندم — افسوس). shouldn’t have: You shouldn’t have told him. needn’t have + p.p: You needn’t have bought milk; we already had some. (لازم نبود بخری).',
    rules: [
      'must have + p.p (حدس قطعی دربارهٔ گذشته)',
      'might/could have + p.p (احتمال در گذشته)',
      'can’t have + p.p (عدم امکان در گذشته)',
      'should (not) have + p.p (افسوس/انتقاد)',
      'needn’t have + p.p (لازم نبود انجام می‌داد)',
    ],
    examples: [
      { en: 'She must have missed the train.', fa: 'حتماً قطار را از دست داده است.' },
      { en: 'You should have told me earlier.', fa: 'باید زودتر به من می‌گفتی.' },
      { en: 'They can’t have finished the project so quickly.', fa: 'نمی‌شود پروژه را به این سرعت تمام کرده باشند.' },
    ],
    commonErrors: [
      { wrong: 'I should studied more.', right: 'I should have studied more.', whyFa: 'در افعال کمکی گذشته، have + p.p ضروری است.' },
      { wrong: 'She must has left.', right: 'She must have left.', whyFa: 'بعد از must در گذشته همیشه have + p.p می‌آید.' },
    ],
    questions: [
      q('I ___ studied more for the test.', ['should', 'should have', 'must', 'can'], 'should have', 'افسوس دربارهٔ گذشته: should have + p.p.'),
      q('She didn’t answer. She ___ left already.', ['must have', 'must has', 'should have', 'can have'], 'must have', 'حدس قطعی گذشته: must have + p.p.'),
      q('He ___ have said that. It’s not like him.', ['must', 'can’t', 'should', 'might'], 'can’t', 'عدم امکان: can’t have + p.p.'),
    ],
  },
  {
    slug: 'cleft-sentences',
    titleEn: 'Cleft sentences (It is … that / What … is)',
    titleFa: 'جملات شکافته برای تأکید',
    cefr: 'C1',
    category: 'complex',
    summaryFa: 'برای برجسته کردن بخش خاصی از جمله از ساختارهای شکافته استفاده می‌کنیم: It was Ali who called you. / What I need is more practice.',
    explanationFa: 'الگوی It-cleft: It + be + بخش تأکیدی + that/who + بقیهٔ جمله. مثال: It was the grammar that confused me, not the vocabulary. (این گرامر بود که مرا گیج کرد، نه واژگان). الگوی Wh-cleft: What + فاعل + فعل + be + بخش تأکیدی. مثال: What I really need is more speaking practice. / What surprised me was her accent. All (that) I want is… این ساختارها در گفتار رسمی، سخنرانی و نوشتار آکادمیک رایج‌اند.',
    rules: [
      'It + be + emphasized part + that/who + rest',
      'What + clause + be + emphasized part',
      'All (that) I need is …',
      'برای تأکید بر فاعل یا مفعول یا زمان/مکان',
    ],
    examples: [
      { en: 'It was her kindness that impressed me most.', fa: 'این مهربانی او بود که بیشتر از همه مرا تحت تأثیر قرار داد.' },
      { en: 'What I like about this city is its calm atmosphere.', fa: 'آنچه دربارهٔ این شهر دوست دارم فضای آرام آن است.' },
      { en: 'All I want is a little more time.', fa: 'تنها چیزی که می‌خواهم کمی وقت بیشتر است.' },
    ],
    commonErrors: [
      { wrong: 'What I need is more practice that.', right: 'What I need is more practice.', whyFa: 'در ساختار What … is، نیازی به that در پایان نیست.' },
    ],
    questions: [
      q('___ I need is more speaking practice.', ['That', 'What', 'It', 'Which'], 'What', 'ساختار Wh-cleft: What I need is…'),
      q('It was Ali ___ called you last night.', ['which', 'who', 'what', 'whose'], 'who', 'برای افراد در It-cleft از who استفاده می‌شود.'),
      q('It was the traffic ___ made us late.', ['who', 'that', 'what', 'when'], 'that', 'برای اشیا در It-cleft از that استفاده می‌شود.'),
    ],
  },
  {
    slug: 'participle-clauses',
    titleEn: 'Participle clauses',
    titleFa: 'عبارت‌های وابسته با اسم فاعل/مفعول',
    cefr: 'C1',
    category: 'complex',
    summaryFa: 'برای کوتاه کردن جمله‌های وابسته از عبارت‌های ing (حال) یا past participle (گذشته) استفاده می‌کنیم: Feeling tired, she went to bed. / Written in 1920, the book is still popular.',
    explanationFa: 'عبارت ing برای جمله‌های وابستهٔ معلوم: Walking home, I saw an old friend. (= While I was walking home…). عبارت past participle برای مجهول: Built in 1900, the bridge is still in use. (= The bridge, which was built in 1900…). عبارت perfect participle: Having finished the report, she went home. (= After she had finished…). توجه: فاعل دو بخش جمله باید یکی باشد؛ وگرنه جملهٔ آویزان (dangling participle) می‌سازد که خطای رایج نوشتار آکادمیک است: «Walking home, the rain started» نادرست است چون باران راه نمی‌رفت.',
    rules: [
      'verb-ing clause برای معنای معلوم/همزمان',
      'past participle clause برای معنای مجهول',
      'having + past participle برای تقدم زمانی',
      'فاعل دو جمله باید یکی باشد',
    ],
    examples: [
      { en: 'Feeling tired, she decided to go to bed early.', fa: 'چون خسته بود، تصمیم گرفت زود بخوابد.' },
      { en: 'Written in simple English, the book is perfect for beginners.', fa: 'این کتاب که به انگلیسی ساده نوشته شده برای مبتدی‌ها عالی است.' },
      { en: 'Having completed the course, he received a certificate.', fa: 'پس از تکمیل دوره، گواهی‌نامه دریافت کرد.' },
    ],
    commonErrors: [
      { wrong: 'Walking home, the rain started.', right: 'Walking home, I was caught in the rain.', whyFa: 'فاعل جملهٔ وابسته و جملهٔ اصلی باید یکی باشد؛ باران که راه نمی‌رفت.' },
    ],
    questions: [
      q('___ tired, she went to bed early.', ['Feel', 'Feeling', 'Felt', 'To feel'], 'Feeling', 'عبارت ing برای معنای معلوم: Feeling tired…'),
      q('___ in 1900, the bridge is still in use.', ['Built', 'Building', 'To build', 'Build'], 'Built', 'عبارت past participle برای معنای مجهول: Built in 1900…'),
      q('___ finished the report, she went home.', ['Have', 'Having', 'Had', 'To have'], 'Having', 'برای تقدم زمانی: Having finished…'),
    ],
  },

  // ═══════════════════════════════════ C2 ═══════════════════════════════════
  {
    slug: 'inversion-advanced-idiomatic',
    titleEn: 'Advanced inversion & emphatic structures',
    titleFa: 'وارونگی پیشرفته و ساختارهای تأکیدی',
    cefr: 'C2',
    category: 'complex',
    summaryFa: 'در زبان رسمی و ادبی، ساختارهایی مثل Under no circumstances…, Not until…, Only when…, Such was…, So + adj + be + subject از وارونگی استفاده می‌کنند.',
    explanationFa: 'قیدهای منفی و محدودکننده در ابتدای جمله وارونگی می‌سازند: Under no circumstances should you share your password. Not until I finished did I realize my mistake. Only when you lose something do you understand its value. So convincing was her argument that everyone agreed. Such was his influence that no one objected. Little did I know… / No sooner had she left than it started to rain. / Hardly had we sat down when the phone rang. این ساختارها نمرهٔ بالایی در آزمون‌هایی مثل IELTS/TOEFL دارند.',
    rules: [
      'Under no circumstances + auxiliary + subject + verb',
      'Not until + clause + auxiliary + subject + verb',
      'Only when/after + clause + inversion',
      'So + adj + be + subject + that … / Such + be + noun + that …',
      'No sooner … than / Hardly … when (با وارونگی)',
    ],
    examples: [
      { en: 'Under no circumstances should you lend your account to anyone.', fa: 'تحت هیچ شرایطی نباید حسابت را به کسی بدهی.' },
      { en: 'Not until much later did I understand what she meant.', fa: 'تا مدت‌ها بعد نفهمیدم منظورش چه بود.' },
      { en: 'So convincing was his presentation that everyone voted for it.', fa: 'ارائهٔ او آن‌قدر قانع‌کننده بود که همه به آن رأی دادند.' },
    ],
    commonErrors: [
      { wrong: 'Under no circumstances you should share it.', right: 'Under no circumstances should you share it.', whyFa: 'در ساختار با قید منفی‌ساز در ابتدای جمله، فعل کمکی قبل از فاعل می‌آید.' },
    ],
    questions: [
      q('Under no circumstances ___ you share your password.', ['you should', 'should you', 'you will', 'do you'], 'should you', 'وارونگی: قید منفی + فعل کمکی + فاعل.'),
      q('Not until later ___ the truth.', ['I found', 'did I find', 'I did find', 'found I'], 'did I find', 'Not until + وارونگی.'),
      q('So impressive ___ her speech that everyone applauded.', ['it was', 'was', 'is it', 'it is'], 'was', 'So + صفت + be + فاعل + that …'),
    ],
  },
  {
    slug: 'complex-concession-evaluation',
    titleEn: 'Nuanced concession & evaluation',
    titleFa: 'ساختارهای ظریف امتیازدهی و ارزیابی',
    cefr: 'C2',
    category: 'complex',
    summaryFa: 'برای نوشتار و گفتار سطح پیشرفته از ساختارهای ظریف مثل albeit, notwithstanding, while it is true that…, granted…, there is little doubt that، hardly, scarcely, in as much as استفاده می‌کنیم.',
    explanationFa: 'albeit + صفت/عبارت (بدون فعل): The plan was accepted, albeit with minor changes. notwithstanding + اسم (رسمی): Notwithstanding the difficulties, the project succeeded. While it is true that…, … : While it is true that technology helps, it cannot replace a good teacher. Granted, …: Granted, the test was hard, but the results were fair. there is little doubt that… / it is debatable whether… / one could argue that… این ساختارها نگرش دقیق‌تر و متعادل‌تری به متن می‌دهند و در نگارش آکادمیک و آزمون‌های سطح C2 انتظار می‌روند.',
    rules: [
      'albeit + adj/adv/noun phrase (بدون فعل)',
      'notwithstanding + noun (رسمی‌تر از despite)',
      'while it is true that…, … (امتیاز + رد جزئی)',
      'granted… / it is debatable whether… / on balance…',
      'there is little doubt that… (قطعیت بالا)',
    ],
    examples: [
      { en: 'The proposal was accepted, albeit reluctantly.', fa: 'پیشنهاد پذیرفته شد، هرچند با اکراه.' },
      { en: 'Notwithstanding the setbacks, the team delivered on time.', fa: 'با وجود موانع، تیم سر وقت تحویل داد.' },
      { en: 'While it is true that mistakes are inevitable, they are also instructive.', fa: 'هرچند درست است که اشتباه اجتناب‌ناپذیر است، اما آموزنده هم هست.' },
    ],
    commonErrors: [
      { wrong: 'The plan was accepted, albeit it was with minor changes.', right: 'The plan was accepted, albeit with minor changes.', whyFa: 'albeit با عبارت کوتاه (بدون فعل) به کار می‌رود؛ نه با جملهٔ کامل.' },
    ],
    questions: [
      q('The movie was good, ___ a bit long.', ['albeit', 'although', 'however', 'despite'], 'albeit', 'albeit + عبارت کوتاه (adj/noun phrase) بدون فعل.'),
      q('___ the rain, the ceremony went ahead.', ['Notwithstanding', 'Although', 'However', 'Even though'], 'Notwithstanding', 'notwithstanding + اسم در معنای با وجود.'),
      q('___ it is true that the task is hard, it is not impossible.', ['While', 'Despite', 'However', 'Albeit'], 'While', 'While it is true that…, … ساختار امتیازدهی متعادل.'),
    ],
  },
  {
    slug: 'discourse-cohesion',
    titleEn: 'Discourse markers & cohesion',
    titleFa: 'نشانگرهای گفتمان و انسجام متن',
    cefr: 'C2',
    category: 'complex',
    summaryFa: 'نشانگرهای گفتمان سطح پیشرفته (nonetheless, furthermore, consequently, by contrast, in hindsight, all things considered) متن را منسجم و دقیق می‌کنند.',
    explanationFa: 'افزودن: furthermore, moreover, in addition, what is more. تضاد: nonetheless, nevertheless, conversely, by contrast, on the other hand. علت و نتیجه: consequently, as a result, therefore, accordingly. ترتیب و مثال: to illustrate, for instance, notably. ارزیابی: in hindsight (با نگاه به گذشته), on balance, all things considered, to some extent, arguably. جمع‌بندی: in short, to sum up, overall, by and large. در نوشتار رسمی، این نشانگرها در ابتدای جمله با ویرگول می‌آیند و جایگزین «and/but/so» می‌شوند.',
    rules: [
      'افزایش: furthermore / moreover / in addition',
      'تضاد: nonetheless / by contrast / conversely',
      'نتیجه: consequently / accordingly / as a result',
      'ارزیابی: arguably / in hindsight / on balance',
      'جمع‌بندی: overall / by and large / to sum up',
    ],
    examples: [
      { en: 'The plan has several advantages. Nonetheless, it carries some risks.', fa: 'این طرح مزایای زیادی دارد. با این حال، ریسک‌هایی هم دارد.' },
      { en: 'In hindsight, we should have tested the system more thoroughly.', fa: 'با نگاه به گذشته، باید سیستم را دقیق‌تر آزمایش می‌کردیم.' },
      { en: 'By and large, the feedback from learners has been positive.', fa: 'در مجموع، بازخورد زبان‌آموزان مثبت بوده است.' },
    ],
    commonErrors: [
      { wrong: 'It was raining. Moreover, we went out. (wrong meaning)', right: 'It was raining. Nonetheless, we went out.', whyFa: 'moreover برای افزودن است، نه تضاد؛ در تضاد از nonetheless استفاده کنید.' },
    ],
    questions: [
      q('The task was difficult. ___ , we managed to finish it on time.', ['Moreover', 'Nonetheless', 'Furthermore', 'In addition'], 'Nonetheless', 'برای تضاد از nonetheless استفاده می‌شود.'),
      q('The costs rose sharply. ___ , the company had to raise prices.', ['Consequently', 'Similarly', 'For instance', 'Meanwhile'], 'Consequently', 'نشانگر نتیجه: consequently.'),
      q('___ , the decision seemed risky, but looking back it was right.', ['In hindsight', 'For instance', 'Moreover', 'To illustrate'], 'In hindsight', 'in hindsight یعنی با نگاه به گذشته.'),
    ],
  },
];

export const GRAMMAR_BY_SLUG: Record<string, GrammarSeed> = Object.fromEntries(GRAMMAR_TOPICS.map((g) => [g.slug, g]));

export function getGrammarTopic(slug: string): GrammarSeed | undefined {
  return GRAMMAR_BY_SLUG[slug];
}
