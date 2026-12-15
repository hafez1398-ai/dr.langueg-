/**
 * LINGUA AI — Pronunciation Lab content
 * Targets the sounds and patterns Persian speakers find hardest.
 */
export interface PronunciationSeed {
  id: string;
  sound: string;
  category: 'consonant' | 'vowel' | 'stress' | 'ending' | 'cluster' | 'rhythm';
  word: string;
  ipa: string;
  sentenceEn: string;
  sentenceFa: string;
  tipFa: string;
  level: 'A1' | 'A2' | 'B1' | 'B2' | 'C1';
  contrastWord?: string;
  contrastIpa?: string;
  sortOrder: number;
}

export const PRONUNCIATION_ITEMS: PronunciationSeed[] = [
  // /θ/ th voiceless
  { id: 'th-think', sound: '/θ/ — th (بی‌واک)', category: 'consonant', word: 'think', ipa: 'θɪŋk', sentenceEn: 'I think this book is very interesting.', sentenceFa: 'فکر می‌کنم این کتاب خیلی جالب است.', tipFa: 'نوک زبان را کمی بین دندان‌های بالا و پایین بگذار و هوا را از میان آن‌ها عبور بده. هرگز آن را «سینک» تلفظ نکن.', level: 'A1', contrastWord: 'sink', contrastIpa: 'sɪŋk', sortOrder: 0 },
  { id: 'th-three', sound: '/θ/ — th (بی‌واک)', category: 'consonant', word: 'three', ipa: 'θriː', sentenceEn: 'I have three English classes every week.', sentenceFa: 'من هر هفته سه کلاس انگلیسی دارم.', tipFa: 'صدای /θ/ را با «ت» فارسی اشتباه نگیر؛ «تری» نادرست است. زبان بین دندان‌ها قرار می‌گیرد.', level: 'A1', contrastWord: 'tree', contrastIpa: 'triː', sortOrder: 1 },
  { id: 'th-thank', sound: '/θ/ — th (بی‌واک)', category: 'consonant', word: 'thank', ipa: 'θæŋk', sentenceEn: 'Thank you for your help.', sentenceFa: 'از کمکت ممنونم.', tipFa: 'در «thank» زبان بین دندان‌ها می‌آید؛ صدای «س» یا «ت» نده.', level: 'A1', contrastWord: 'sank', contrastIpa: 'sæŋk', sortOrder: 2 },
  // /ð/ th voiced
  { id: 'th-this', sound: '/ð/ — th (واکدار)', category: 'consonant', word: 'this', ipa: 'ðɪs', sentenceEn: 'This is my favorite song.', sentenceFa: 'این آهنگ موردعلاقهٔ من است.', tipFa: 'مانند «ذ» فارسی است، اما نوک زبان باید بین دندان‌ها باشد. «دیس» نادرست است.', level: 'A1', contrastWord: 'dis', contrastIpa: 'dɪs', sortOrder: 3 },
  { id: 'th-mother', sound: '/ð/ — th (واکدار)', category: 'consonant', word: 'mother', ipa: 'ˈmʌðər', sentenceEn: 'My mother is a teacher.', sentenceFa: 'مادر من معلم است.', tipFa: 'در middle کلمات family و mother صدای /ð/ با نوک زبان بین دندان‌ها ساخته می‌شود.', level: 'A1', contrastWord: 'mudder', contrastIpa: 'ˈmʌdər', sortOrder: 4 },
  { id: 'th-weather', sound: '/ð/ — th (واکدار)', category: 'consonant', word: 'weather', ipa: 'ˈweðər', sentenceEn: 'The weather is nice today.', sentenceFa: 'امروز هوا خوب است.', tipFa: 'در «weather» ترکیب /w/ و /ð/ را تمرین کن؛ «ودر» نادرست است.', level: 'A2', contrastWord: 'whether', contrastIpa: 'ˈweðər', sortOrder: 5 },
  // /w/ vs /v/
  { id: 'w-water', sound: '/w/ — w', category: 'consonant', word: 'water', ipa: 'ˈwɔːtər', sentenceEn: 'Can I have a glass of water, please?', sentenceFa: 'می‌شود لطفاً یک لیوان آب داشته باشم؟', tipFa: 'برای /w/ لب‌ها را گرد کن؛ دندان‌ها نباید به لب پایین برسند. «واتر» نه «vater».', level: 'A1', contrastWord: 'vowel', contrastIpa: 'ˈvaʊəl', sortOrder: 6 },
  { id: 'w-work', sound: '/w/ — w', category: 'consonant', word: 'work', ipa: 'wɜːrk', sentenceEn: 'I work in an office every day.', sentenceFa: 'من هر روز در یک دفتر کار می‌کنم.', tipFa: 'صدای /w/ با گرد کردن لب‌ها ساخته می‌شود و /v/ با تماس دندان و لب. این دو را متفاوت تلفظ کن.', level: 'A1', contrastWord: 'very', contrastIpa: 'ˈveri', sortOrder: 7 },
  { id: 'v-very', sound: '/v/ — v', category: 'consonant', word: 'very', ipa: 'ˈveri', sentenceEn: 'She is very kind and patient.', sentenceFa: 'او خیلی مهربان و صبور است.', tipFa: 'دندان‌های بالایی را روی لب پایین قرار بده تا /v/ تلفظ شود، نه با گرد کردن لب‌ها.', level: 'A1', contrastWord: 'wary', contrastIpa: 'ˈweri', sortOrder: 8 },
  // /ɪ/ vs /iː/
  { id: 'short-i-sit', sound: '/ɪ/ — مصوت کوتاه', category: 'vowel', word: 'sit', ipa: 'sɪt', sentenceEn: 'Please sit down and relax.', sentenceFa: 'لطفاً بنشین و آرام بگیر.', tipFa: '/ɪ/ کوتاه‌تر و بازتر از «ای» فارسی است؛ نه «سیت» بلکه نزدیک به «سِت».', level: 'A1', contrastWord: 'seat', contrastIpa: 'siːt', sortOrder: 9 },
  { id: 'long-ee-seat', sound: '/iː/ — مصوت بلند', category: 'vowel', word: 'seat', ipa: 'siːt', sentenceEn: 'This seat is next to the window.', sentenceFa: 'این صندلی کنار پنجره است.', tipFa: '/iː/ بلندتر و کشیده‌تر است مثل «سیـت». با sit مقایسه کن.', level: 'A1', contrastWord: 'sit', contrastIpa: 'sɪt', sortOrder: 10 },
  { id: 'short-i-live', sound: '/ɪ/ — مصوت کوتاه', category: 'vowel', word: 'live', ipa: 'lɪv', sentenceEn: 'I live in a small apartment.', sentenceFa: 'من در یک آپارتمان کوچک زندگی می‌کنم.', tipFa: 'در live صدای /ɪ/ کوتاه است؛ «لیو» نه.', level: 'A1', contrastWord: 'leave', contrastIpa: 'liːv', sortOrder: 11 },
  { id: 'long-ee-leave', sound: '/iː/ — مصوت بلند', category: 'vowel', word: 'leave', ipa: 'liːv', sentenceEn: 'The train will leave at eight.', sentenceFa: 'قطار ساعت هشت حرکت می‌کند.', tipFa: 'leave با صدای کشیدهٔ /iː/ است و با live («زندگی کردن») فرق دارد.', level: 'A2', contrastWord: 'live', contrastIpa: 'lɪv', sortOrder: 12 },
  // /æ/ vs /e/
  { id: 'ae-cat', sound: '/æ/ — a کوتاه', category: 'vowel', word: 'cat', ipa: 'kæt', sentenceEn: 'Our cat sleeps all day.', sentenceFa: 'گربهٔ ما تمام روز می‌خوابد.', tipFa: 'دهان را بازتر کن و آرواره را پایین بیاور؛ /æ/ بین «اَ» و «آ» است.', level: 'A1', contrastWord: 'cut', contrastIpa: 'kʌt', sortOrder: 13 },
  { id: 'ae-bad', sound: '/æ/ — a کوتاه', category: 'vowel', word: 'bad', ipa: 'bæd', sentenceEn: 'The weather was really bad yesterday.', sentenceFa: 'دیروز هوا واقعاً بد بود.', tipFa: 'در bad آرواره پایین می‌آید؛ آن را شبیه «بَد» فارسی تلفظ نکن.', level: 'A2', contrastWord: 'bed', contrastIpa: 'bed', sortOrder: 14 },
  // /p/ aspiration
  { id: 'p-pen', sound: '/p/ — p با دمش هوا', category: 'consonant', word: 'pen', ipa: 'pen', sentenceEn: 'Can I borrow your pen, please?', sentenceFa: 'می‌شود لطفاً خودکارت را قرض بگیرم؟', tipFa: 'در ابتدای کلمه، /p/ باید با رها کردن ناگهانی هوا تلفظ شود؛ کاغذی جلوی دهان بگذار و حرکت آن را ببین.', level: 'A1', contrastWord: 'Ben', contrastIpa: 'ben', sortOrder: 15 },
  { id: 'p-park', sound: '/p/ — p با دمش هوا', category: 'consonant', word: 'park', ipa: 'pɑːrk', sentenceEn: 'We walk in the park every evening.', sentenceFa: 'ما هر عصر در پارک قدم می‌زنیم.', tipFa: '/p/ ابتدای کلمه با دمش هوا همراه است؛ در فارسی «پ» بدون دمش تلفظ می‌شود.', level: 'A1', contrastWord: 'bark', contrastIpa: 'bɑːrk', sortOrder: 16 },
  // Silent letters
  { id: 'silent-kn-know', sound: 'k خاموش در kn', category: 'cluster', word: 'know', ipa: 'noʊ', sentenceEn: 'I know the answer to this question.', sentenceFa: 'جواب این سؤال را می‌دانم.', tipFa: 'در know حرف k تلفظ نمی‌شود؛ «نُو» بگو نه «کنو».', level: 'A2', contrastWord: 'no', contrastIpa: 'noʊ', sortOrder: 17 },
  { id: 'silent-wr-write', sound: 'w خاموش در wr', category: 'cluster', word: 'write', ipa: 'raɪt', sentenceEn: 'Please write your name here.', sentenceFa: 'لطفاً نامت را اینجا بنویس.', tipFa: 'در write حرف w تلفظ نمی‌شود؛ «رایت» بگو نه «ورایت».', level: 'A2', contrastWord: 'right', contrastIpa: 'raɪt', sortOrder: 18 },
  // -ed endings
  { id: 'ed-worked', sound: 'پایانه -ed با /t/', category: 'ending', word: 'worked', ipa: 'wɜːrkt', sentenceEn: 'I worked late yesterday.', sentenceFa: 'دیروز تا دیروقت کار کردم.', tipFa: 'بعد از صامت‌های بی‌صدا (k, p, s, f, ch, sh) پایانهٔ -ed مثل /t/ تلفظ می‌شود: workt.', level: 'A2', contrastWord: 'work-ed', contrastIpa: 'wɜːrkɪd', sortOrder: 19 },
  { id: 'ed-played', sound: 'پایانه -ed با /d/', category: 'ending', word: 'played', ipa: 'pleɪd', sentenceEn: 'They played football in the park.', sentenceFa: 'آن‌ها در پارک فوتبال بازی کردند.', tipFa: 'بعد از مصوت و صامت‌های واکدار، -ed مثل /d/ تلفظ می‌شود: playd.', level: 'A2', contrastWord: 'play-ed', contrastIpa: 'pleɪɪd', sortOrder: 20 },
  { id: 'ed-wanted', sound: 'پایانه -ed با /ɪd/', category: 'ending', word: 'wanted', ipa: 'ˈwɑːntɪd', sentenceEn: 'She wanted a cup of tea.', sentenceFa: 'او یک فنجان چای می‌خواست.', tipFa: 'بعد از t یا d، پایانهٔ -ed یک هجای کامل /ɪd/ می‌شود: want-id.', level: 'A2', contrastWord: 'want-ed', contrastIpa: 'wɑːnt', sortOrder: 21 },
  // -s endings
  { id: 's-works', sound: 'پایانه -s با /s/', category: 'ending', word: 'works', ipa: 'wɜːrks', sentenceEn: 'My father works in a bank.', sentenceFa: 'پدرم در یک بانک کار می‌کند.', tipFa: 'بعد از صامت‌های بی‌صدا (p, t, k, f) پایانهٔ -s مثل /s/ تلفظ می‌شود: works.', level: 'A2', contrastWord: 'work-iz', contrastIpa: 'wɜːrkɪz', sortOrder: 22 },
  { id: 's-plays', sound: 'پایانه -s با /z/', category: 'ending', word: 'plays', ipa: 'pleɪz', sentenceEn: 'He plays the piano very well.', sentenceFa: 'او خیلی خوب پیانو می‌نوازد.', tipFa: 'بعد از مصوت یا صامت واکدار، -s مثل /z/ تلفظ می‌شود: playz.', level: 'A2', contrastWord: 'play-s', contrastIpa: 'pleɪs', sortOrder: 23 },
  { id: 's-watches', sound: 'پایانه -es با /ɪz/', category: 'ending', word: 'watches', ipa: 'ˈwɑːtʃɪz', sentenceEn: 'She watches movies on weekends.', sentenceFa: 'او آخر هفته‌ها فیلم تماشا می‌کند.', tipFa: 'بعد از s, z, sh, ch, x پایانهٔ -es یک هجای اضافه /ɪz/ می‌سازد: watch-iz.', level: 'A2', contrastWord: 'watch-s', contrastIpa: 'wɑːtʃs', sortOrder: 24 },
  // stress
  { id: 'stress-photograph', sound: 'تکیهٔ واژه — photograph', category: 'stress', word: 'photograph', ipa: 'ˈfoʊtəɡræf', sentenceEn: 'I took a photograph of the mountains.', sentenceFa: 'من از کوه‌ها عکس گرفتم.', tipFa: 'تکیه بر هجای اول است: PHO-to-graph. در photograph، photographer و photographic جای تکیه عوض می‌شود.', level: 'B1', contrastWord: 'photographer', contrastIpa: 'fəˈtɑːɡrəfər', sortOrder: 25 },
  { id: 'stress-photographer', sound: 'تکیهٔ واژه — photographer', category: 'stress', word: 'photographer', ipa: 'fəˈtɑːɡrəfər', sentenceEn: 'She is a professional photographer.', sentenceFa: 'او یک عکاس حرفه‌ای است.', tipFa: 'تکیه روی هجای دوم است: pho-TOG-ra-pher. تغییر تکیه با تغییر شکل کلمه را تمرین کن.', level: 'B1', contrastWord: 'photograph', contrastIpa: 'ˈfoʊtəɡræf', sortOrder: 26 },
  { id: 'stress-record', sound: 'تکیه و تفاوت اسم/فعل', category: 'stress', word: 'record', ipa: 'ˈrekərd', sentenceEn: 'Please keep a record of your progress.', sentenceFa: 'لطفاً پیشرفتت را ثبت کن.', tipFa: 'به‌عنوان اسم، تکیه روی هجای اول است (RE-cord)؛ به‌عنوان فعل روی هجای دوم (re-CORD).', level: 'B2', contrastWord: 'record (verb)', contrastIpa: 'rɪˈkɔːrd', sortOrder: 27 },
  // Linking / connected speech
  { id: 'link-turn-on', sound: 'پیوستگی کلمات — linking', category: 'rhythm', word: 'turn it on', ipa: 'tɜːrn ɪt ɑːn', sentenceEn: 'Turn it on, please.', sentenceFa: 'لطفاً روشنش کن.', tipFa: 'در گفتار طبیعی، کلمات به هم می‌چسبند: «tur-ni-ton». کلمه‌به‌کلمه و جدا جدا تلفظ نکن.', level: 'B1', contrastWord: 'turning on', contrastIpa: 'tɜːrnɪŋ ɑːn', sortOrder: 28 },
  { id: 'link-not-at-all', sound: 'پیوستگی کلمات — linking', category: 'rhythm', word: 'not at all', ipa: 'nɑːt æt ɔːl', sentenceEn: 'Thank you! — Not at all.', sentenceFa: 'ممنون! — خواهش می‌کنم.', tipFa: 'سه کلمه در گفتار طبیعی به هم می‌پیوندند: «no-ta-tall».', level: 'B1', contrastWord: 'no tall', contrastIpa: 'noʊ tɔːl', sortOrder: 29 },
  // /h/ 
  { id: 'h-hotel', sound: '/h/ — h', category: 'consonant', word: 'hotel', ipa: 'hoʊˈtel', sentenceEn: 'Our hotel is near the beach.', sentenceFa: 'هتل ما نزدیک ساحل است.', tipFa: 'حرف h در ابتدای کلمه با یک نفس ملایم تلفظ می‌شود؛ آن را حذف نکن («otel» نادرست است).', level: 'A2', contrastWord: 'otel', contrastIpa: 'oʊˈtel', sortOrder: 30 },
  // /r/ American vs Persian
  { id: 'r-water-american', sound: '/r/ — r در پایان کلمه', category: 'consonant', word: 'water', ipa: 'ˈwɔːtər', sentenceEn: 'The water is very cold.', sentenceFa: 'آب خیلی سرد است.', tipFa: 'در انگلیسی آمریکایی، r پایان کلمه کمی کشیده تلفظ می‌شود: wa-ter. در انگلیسی بریتانیایی حذف می‌شود.', level: 'B1', contrastWord: 'watt-uh', contrastIpa: 'ˈwɒtə', sortOrder: 31 },
  // /ŋ/
  { id: 'ng-think', sound: '/ŋ/ — ng', category: 'consonant', word: 'thinking', ipa: 'ˈθɪŋkɪŋ', sentenceEn: 'I am thinking about the test.', sentenceFa: 'به امتحان فکر می‌کنم.', tipFa: 'صدای /ŋ/ در پشت دهان ساخته می‌شود؛ در thinking دو بار تکرار شده است: thin-king.', level: 'A2', contrastWord: 'thinkin’', contrastIpa: 'ˈθɪŋkɪn', sortOrder: 32 },
  // sentence rhythm
  { id: 'rhythm-sentence', sound: 'ریتم جمله — sentence rhythm', category: 'rhythm', word: 'I want to go to the park.', ipa: 'aɪ wɑːnə ɡoʊ tə ðə pɑːrk', sentenceEn: 'I want to go to the park this afternoon.', sentenceFa: 'می‌خواهم امروز بعدازظهر به پارک بروم.', tipFa: 'در انگلیسی، کلمات دستوری (to, the, a) کوتاه و کم‌رنگ تلفظ می‌شوند: «I wanna go t’ the park».', level: 'B1', contrastWord: 'I want to go', contrastIpa: 'aɪ wɑːnt tuː ɡoʊ', sortOrder: 33 },
];

export const PRONUNCIATION_SOUNDS = [
  { sound: '/θ/ th', labelFa: 'صدای th بی‌واک', tipFa: 'نوک زبان بین دندان‌ها — think, three, thank' },
  { sound: '/ð/ th', labelFa: 'صدای th واکدار', tipFa: 'مانند «ذ» با زبان بین دندان‌ها — this, mother, weather' },
  { sound: '/w/ vs /v/', labelFa: 'تفاوت w و v', tipFa: 'w با لب گرد، v با دندان روی لب — water, very' },
  { sound: '/ɪ/ vs /iː/', labelFa: 'مصوت کوتاه و بلند', tipFa: 'sit در برابر seat؛ live در برابر leave' },
  { sound: '/æ/', labelFa: 'صدای a کوتاه', tipFa: 'دهان بازتر — cat, bad, happy' },
  { sound: '/p/', labelFa: 'p با دمش هوا', tipFa: 'رها کردن ناگهانی هوا — pen, park' },
  { sound: 'stress', labelFa: 'تکیهٔ واژه', tipFa: 'جای تکیه معنا را عوض می‌کند — REcord / reCORD' },
  { sound: 'ending', labelFa: 'پایانه‌های -ed و -s', tipFa: 'سه تلفظ متفاوت برای هر پایانه' },
  { sound: 'rhythm', labelFa: 'ریتم و پیوستگی', tipFa: 'کلمات در گفتار طبیعی به هم می‌پیوندند' },
];
