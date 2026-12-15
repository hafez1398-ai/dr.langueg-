/**
 * LINGUA AI — Interactive graded stories (A1 → C1)
 */
export interface StoryParagraph {
  en: string;
  fa: string;
}

export interface StoryQuestion {
  prompt: string;
  options: string[];
  answerIndex: number;
  explanationFa: string;
}

export interface StorySeed {
  id: string;
  titleEn: string;
  titleFa: string;
  level: 'A1' | 'A2' | 'B1' | 'B2' | 'C1';
  summaryFa: string;
  coverKey: string;
  paragraphs: StoryParagraph[];
  vocab: Array<{ word: string; meaningFa: string }>;
  questions: StoryQuestion[];
  xp: number;
  estimatedMinutes: number;
  sortOrder: number;
}

export const STORIES: StorySeed[] = [
  {
    id: 'lost-cat',
    titleEn: 'The Lost Cat',
    titleFa: 'گربهٔ گم‌شده',
    level: 'A1',
    summaryFa: 'سارا گربه‌اش را پیدا نمی‌کند. او در خانه و پارک دنبالش می‌گردد و در پایان دوست تازه‌ای پیدا می‌کند.',
    coverKey: 'cat',
    xp: 25,
    estimatedMinutes: 5,
    sortOrder: 0,
    paragraphs: [
      { en: 'Sara has a small cat. His name is Milo. He is white and very friendly.', fa: 'سارا یک گربهٔ کوچک دارد. اسمش میلو است. او سفید و خیلی مهربان است.' },
      { en: 'One morning, Sara cannot find Milo. She looks under the bed and behind the door. “Where is he?” she thinks.', fa: 'یک صبح، سارا میلو را پیدا نمی‌کند. زیر تخت و پشت در را نگاه می‌کند. با خودش فکر می‌کند: «او کجاست؟»' },
      { en: 'She goes to the park near her house. She sees a boy with a white cat. “That is Milo!” she says.', fa: 'او به پارک نزدیک خانه‌اش می‌رود. پسری را با یک گربهٔ سفید می‌بیند. می‌گوید: «آن میلو است!»' },
      { en: 'The boy smiles. “I found him in the street. He was hungry.” Sara is happy. Now Milo has a new friend, too.', fa: 'پسر لبخند می‌زند. «او را در خیابان پیدا کردم. گرسنه بود.» سارا خوشحال است. حالا میلو یک دوست جدید هم دارد.' },
    ],
    vocab: [
      { word: 'lost', meaningFa: 'گم‌شده' },
      { word: 'friendly', meaningFa: 'مهربان، خوش‌برخورد' },
      { word: 'find', meaningFa: 'پیدا کردن' },
      { word: 'hungry', meaningFa: 'گرسنه' },
    ],
    questions: [
      { prompt: 'What is the name of Sara’s cat?', options: ['Milo', 'Max', 'Luna', 'Snow'], answerIndex: 0, explanationFa: 'در پاراگراف اول آمده است: His name is Milo.' },
      { prompt: 'What color is Milo?', options: ['Black', 'Brown', 'White', 'Grey'], answerIndex: 2, explanationFa: 'متن می‌گوید: He is white and very friendly.' },
      { prompt: 'Where does Sara find Milo?', options: ['At school', 'In the park', 'In the garden', 'At the shop'], answerIndex: 1, explanationFa: 'او به پارک می‌رود و میلو را آنجا می‌بیند.' },
      { prompt: 'Who has Milo in the park?', options: ['A teacher', 'A girl', 'A boy', 'Sara’s mother'], answerIndex: 2, explanationFa: 'در متن آمده: She sees a boy with a white cat.' },
    ],
  },
  {
    id: 'trip-to-north',
    titleEn: 'A Trip to the North',
    titleFa: 'سفری به شمال',
    level: 'A2',
    summaryFa: 'علی و دوستانش برای تعطیلات به شمال ایران می‌روند؛ باران، جنگل و یک شب به‌یادماندنی در انتظار آن‌هاست.',
    coverKey: 'travel',
    xp: 30,
    estimatedMinutes: 6,
    sortOrder: 1,
    paragraphs: [
      { en: 'Last summer, Ali and his friends decided to travel to the north of Iran. They went by car and spent four hours on the road.', fa: 'تابستان گذشته، علی و دوستانش تصمیم گرفتند به شمال ایران سفر کنند. آن‌ها با ماشین رفتند و چهار ساعت در جاده بودند.' },
      { en: 'When they arrived, it was raining. The green mountains looked beautiful in the rain. They stayed in a small hotel near the sea.', fa: 'وقتی رسیدند، باران می‌بارید. کوه‌های سبز در باران زیبا به نظر می‌رسیدند. آن‌ها در هتل کوچکی نزدیک دریا ماندند.' },
      { en: 'In the evening, they walked in the forest and drank hot tea. Ali took many photos of the fog and the trees.', fa: 'عصر در جنگل قدم زدند و چای داغ نوشیدند. علی عکس‌های زیادی از مه و درختان گرفت.' },
      { en: 'On the last day, the sun came out. “We will come back next year,” said Ali. Everyone agreed.', fa: 'روز آخر، خورشید بیرون آمد. علی گفت: «سال آینده برمی‌گردیم.» همه موافقت کردند.' },
    ],
    vocab: [
      { word: 'decide', meaningFa: 'تصمیم گرفتن' },
      { word: 'forest', meaningFa: 'جنگل' },
      { word: 'fog', meaningFa: 'مه' },
      { word: 'agree', meaningFa: 'موافقت کردن' },
    ],
    questions: [
      { prompt: 'How did Ali and his friends travel?', options: ['By train', 'By plane', 'By car', 'By bus'], answerIndex: 2, explanationFa: 'متن می‌گوید: They went by car.' },
      { prompt: 'What was the weather like when they arrived?', options: ['Sunny', 'Rainy', 'Snowy', 'Windy'], answerIndex: 1, explanationFa: 'در متن آمده: When they arrived, it was raining.' },
      { prompt: 'Where did they stay?', options: ['In a camp', 'At a friend’s house', 'In a small hotel', 'In a cabin'], answerIndex: 2, explanationFa: 'متن می‌گوید: They stayed in a small hotel near the sea.' },
      { prompt: 'What did they do in the evening?', options: ['Swam in the sea', 'Walked in the forest', 'Watched a film', 'Cooked dinner'], answerIndex: 1, explanationFa: 'عصر در جنگل قدم زدند و چای داغ نوشیدند.' },
    ],
  },
  {
    id: 'the-interview',
    titleEn: 'The Interview',
    titleFa: 'مصاحبه',
    level: 'B1',
    summaryFa: 'مریم برای اولین مصاحبهٔ شغلی‌اش می‌رود. با وجود استرس، با اعتمادبه‌نفس پاسخ می‌دهد و درسی مهم دربارهٔ خودباوری می‌گیرد.',
    coverKey: 'briefcase',
    xp: 35,
    estimatedMinutes: 7,
    sortOrder: 2,
    paragraphs: [
      { en: 'Maryam had wanted to work at a design studio for years. When she finally received an invitation for an interview, she could not sleep the night before.', fa: 'مریم سال‌ها بود که می‌خواست در یک استودیوی طراحی کار کند. وقتی سرانجام دعوت‌نامهٔ مصاحبه را دریافت کرد، شب قبلش نتوانست بخوابد.' },
      { en: 'The next morning, she arrived twenty minutes early. While she was waiting, she repeated to herself: “I have prepared well. I deserve this chance.”', fa: 'صبح روز بعد، بیست دقیقه زودتر رسید. وقتی منتظر بود، با خودش تکرار می‌کرد: «خوب آماده شده‌ام. این فرصت را شایسته‌ام.»' },
      { en: 'The manager asked her about her experience and her favorite project. Maryam spoke clearly and honestly. She even admitted that she was nervous, and the manager smiled.', fa: 'مدیر دربارهٔ تجربه و پروژهٔ موردعلاقه‌اش از او پرسید. مریم واضح و صادقانه صحبت کرد. حتی اعتراف کرد که مضطرب است و مدیر لبخند زد.' },
      { en: 'A week later, she got the job. “Being honest about my fears made me stronger,” she realized later.', fa: 'یک هفته بعد، شغل را گرفت. بعدها متوجه شد: «صادق بودن دربارهٔ ترس‌هایم مرا قوی‌تر کرد.»' },
    ],
    vocab: [
      { word: 'invitation', meaningFa: 'دعوت‌نامه' },
      { word: 'deserve', meaningFa: 'شایسته بودن' },
      { word: 'admit', meaningFa: 'اعتراف کردن' },
      { word: 'realize', meaningFa: 'پی بردن' },
    ],
    questions: [
      { prompt: 'Where did Maryam want to work?', options: ['At a bank', 'At a design studio', 'At a school', 'At a hospital'], answerIndex: 1, explanationFa: 'متن می‌گوید: wanted to work at a design studio.' },
      { prompt: 'How early did she arrive?', options: ['Five minutes early', 'Ten minutes early', 'Twenty minutes early', 'One hour early'], answerIndex: 2, explanationFa: 'متن می‌گوید: she arrived twenty minutes early.' },
      { prompt: 'What did she admit during the interview?', options: ['That she was nervous', 'That she had no experience', 'That she was late', 'That she disliked the studio'], answerIndex: 0, explanationFa: 'او اعتراف کرد که مضطرب است: She even admitted that she was nervous.' },
      { prompt: 'What is the main lesson of the story?', options: ['Interviews are easy', 'Experience is not important', 'Being honest about your feelings can make you stronger', 'You should never feel nervous'], answerIndex: 2, explanationFa: 'جملهٔ پایانی داستان: Being honest about my fears made me stronger.' },
    ],
  },
  {
    id: 'the-forgotten-language',
    titleEn: 'The Forgotten Language',
    titleFa: 'زبان فراموش‌شده',
    level: 'B2',
    summaryFa: 'یک معمار بازنشسته کشف می‌کند دفترچه‌ای قدیمی از عمویش پر از واژه‌های یک زبان باران‌ساز است؛ سفری برای زنده‌کردن آن آغاز می‌شود.',
    coverKey: 'book',
    xp: 40,
    estimatedMinutes: 8,
    sortOrder: 3,
    paragraphs: [
      { en: 'In the attic of his grandfather’s house, Kamran found a notebook that had been hidden for decades. Its pages were filled with strange words and small drawings of clouds and rivers.', fa: 'کامران در زیرشیروانی خانهٔ پدربزرگش دفترچه‌ای یافت که دهه‌ها پنهان مانده بود. صفحه‌هایش از واژه‌های عجیب و نقاشی‌های کوچک ابر و رودخانه پر بود.' },
      { en: 'His great-uncle had been a linguist who studied the dialects of the mountains. “A language dies only when nobody remembers it,” he had written on the first page.', fa: 'عموی پدرش زبان‌شناسی بود که گویش‌های کوهستان را مطالعه می‌کرد. در صفحهٔ اول نوشته بود: «زبان تنها زمانی می‌میرد که کسی آن را به یاد نیاورد.»' },
      { en: 'Determined to understand the notebook, Kamran travelled to three remote villages. Although the elders could not read the drawings, they recognized many of the words.', fa: 'کامران با عزمی راسخ برای فهمیدن دفترچه به سه روستای دورافتاده سفر کرد. با اینکه ریش‌سفیدان نمی‌توانستند نقاشی‌ها را بخوانند، بسیاری از واژه‌ها را شناختند.' },
      { en: 'By the end of the summer, he had recorded hours of songs and stories. The language was not dead after all; it had simply been waiting for someone to listen.', fa: 'تا پایان تابستان، ساعت‌ها آواز و داستان ضبط کرده بود. زبان در واقع نمرده بود؛ فقط منتظر کسی بود که گوش کند.' },
    ],
    vocab: [
      { word: 'attic', meaningFa: 'زیرشیروانی' },
      { word: 'decade', meaningFa: 'دهه' },
      { word: 'linguist', meaningFa: 'زبان‌شناس' },
      { word: 'remote', meaningFa: 'دورافتاده' },
      { word: 'recognize', meaningFa: 'شناختن' },
    ],
    questions: [
      { prompt: 'What did Kamran find in the attic?', options: ['A map', 'A notebook', 'A painting', 'A letter'], answerIndex: 1, explanationFa: 'متن می‌گوید: Kamran found a notebook.' },
      { prompt: 'What was his great-uncle’s job?', options: ['A teacher', 'A historian', 'A linguist', 'A painter'], answerIndex: 2, explanationFa: 'عموی پدرش زبان‌شناس بود: had been a linguist.' },
      { prompt: 'Why did Kamran travel to the villages?', options: ['To visit his family', 'To understand the notebook', 'To sell the drawings', 'To find a new job'], answerIndex: 1, explanationFa: 'او برای فهمیدن دفترچه به سه روستا سفر کرد.' },
      { prompt: 'What does the end of the story suggest?', options: ['The language was truly gone', 'The notebook was fake', 'The language could still be preserved', 'The elders refused to help'], answerIndex: 2, explanationFa: 'پایان داستان نشان می‌دهد زبان نمرده و می‌توان آن را زنده نگه داشت.' },
    ],
  },
  {
    id: 'the-grammar-of-silence',
    titleEn: 'The Grammar of Silence',
    titleFa: 'دستور زبان سکوت',
    level: 'C1',
    summaryFa: 'یک مترجم هم‌زمان در کنفرانسی بین‌المللی متوجه می‌شود آنچه ترجمه نمی‌شود، گاهی مهم‌تر از آن چیزی است که گفته می‌شود.',
    coverKey: 'globe',
    xp: 45,
    estimatedMinutes: 9,
    sortOrder: 4,
    paragraphs: [
      { en: 'For fifteen years, Leila had interpreted between English and Persian at international conferences. She was celebrated for her precision, yet she often felt that something essential escaped every translation.', fa: 'لیلا پانزده سال در کنفرانس‌های بین‌المللی میان انگلیسی و فارسی ترجمهٔ هم‌زمان انجام داده بود. او به دقتش شهره بود، اما اغلب احساس می‌کرد چیزی ضروری از هر ترجمه می‌گریزد.' },
      { en: 'During a panel on diplomacy, a delegate paused for several seconds before answering a difficult question. Leila, awaiting words that never came, suddenly understood the pause itself was the message.', fa: 'در نشستی دربارهٔ دیپلماسی، نماینده‌ای چند ثانیه پیش از پاسخ به پرسشی دشوار سکوت کرد. لیلا که در انتظار کلماتی بود که نیامد، ناگهان دریافت خودِ آن سکوت پیام است.' },
      { en: 'Afterwards, she wrote an essay arguing that interpreters should translate silences as carefully as sentences. Not everything meaningful, she claimed, is spoken aloud.', fa: 'پس از آن مقاله‌ای نوشت و استدلال کرد که مترجمان باید سکوت‌ها را به همان دقت جمله‌ها ترجمه کنند. به ادعای او، هر چیز معناداری با صدای بلند گفته نمی‌شود.' },
      { en: 'Her colleagues were skeptical at first, but her essay eventually became required reading in interpretation programs across the country.', fa: 'همکارانش در ابتدا شکاک بودند، اما مقاله‌اش سرانجام به خواندنی ضروری در برنامه‌های آموزش ترجمهٔ هم‌زمان در سراسر کشور تبدیل شد.' },
    ],
    vocab: [
      { word: 'interpret', meaningFa: 'ترجمهٔ هم‌زمان کردن، تفسیر کردن' },
      { word: 'precision', meaningFa: 'دقت' },
      { word: 'delegate', meaningFa: 'نماینده' },
      { word: 'skeptical', meaningFa: 'شکاک' },
      { word: 'required reading', meaningFa: 'متن ضروریِ مطالعه' },
    ],
    questions: [
      { prompt: 'What was Leila known for?', options: ['Her speed', 'Her precision', 'Her humor', 'Her writing style'], answerIndex: 1, explanationFa: 'متن می‌گوید: She was celebrated for her precision.' },
      { prompt: 'What did she realize during the panel?', options: ['The delegate was lying', 'Silence itself can carry meaning', 'Translation is impossible', 'The panel was too long'], answerIndex: 1, explanationFa: 'او دریافت خودِ مکث و سکوت پیام است.' },
      { prompt: 'What was her colleagues’ first reaction to her essay?', options: ['They loved it', 'They were skeptical', 'They ignored it', 'They disagreed angrily'], answerIndex: 1, explanationFa: 'متن می‌گوید: Her colleagues were skeptical at first.' },
      { prompt: 'Which sentence best captures the theme?', options: ['Interpreters must speak faster', 'Not everything meaningful is spoken aloud', 'Conferences are unnecessary', 'Silence means confusion'], answerIndex: 1, explanationFa: 'جملهٔ کلیدی متن: Not everything meaningful is spoken aloud.' },
    ],
  },
];
