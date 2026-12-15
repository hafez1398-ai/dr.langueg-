/**
 * LINGUA AI — Course curriculum (A1 → C2)
 * Courses → Units → Lessons. Each lesson is a compact definition (vocabulary
 * keys, grammar topic, sentences, dialogue); `buildSections()` expands it into
 * concrete interactive sections stored in `lesson_sections`.
 */
import { getVocab, VOCABULARY, type VocabSeed } from './vocabulary';
import { getGrammarTopic } from './grammar';

export interface CourseSeed {
  id: string;
  cefr: 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2';
  titleFa: string;
  titleEn: string;
  descriptionFa: string;
  color: string;
  icon: string;
  sortOrder: number;
}

export interface UnitSeed {
  id: string;
  courseId: string;
  titleFa: string;
  titleEn: string;
  descriptionFa: string;
  icon: string;
  sortOrder: number;
}

export interface SentencePair {
  en: string;
  fa: string;
}

export interface DialogueLine {
  speaker: string;
  en: string;
  fa: string;
}

export interface LessonSeed {
  id: string;
  unitId: string;
  courseId: string;
  titleFa: string;
  titleEn: string;
  subtitleFa: string;
  type: 'visual' | 'grammar' | 'listening' | 'speaking' | 'review';
  cefr: 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2';
  estimatedMinutes: number;
  xp: number;
  sortOrder: number;
  tags: string[];
  vocab: string[];
  grammarSlug?: string;
  sentences: SentencePair[];
  speak?: SentencePair;
  dialogue?: DialogueLine[];
  note?: { titleFa: string; bodyFa: string };
}

export const COURSES: CourseSeed[] = [
  { id: 'a1', cefr: 'A1', titleFa: 'سطح A1 — مبتدی', titleEn: 'Beginner', descriptionFa: 'اولین قدم‌ها: معرفی خود، خانواده، غذا، خانه و کارهای روزمره با جمله‌های کوتاه و تصویری.', color: '#12b98f', icon: 'sprout', sortOrder: 0 },
  { id: 'a2', cefr: 'A2', titleFa: 'سطح A2 — پایه', titleEn: 'Elementary', descriptionFa: 'گفتگو دربارهٔ خرید، سفر، سلامت و کار؛ زمان‌های گذشته و آینده و مقایسه‌ها.', color: '#0ea5e9', icon: 'compass', sortOrder: 1 },
  { id: 'b1', cefr: 'B1', titleFa: 'سطح B1 — میانی', titleEn: 'Intermediate', descriptionFa: 'بیان نظر، تجربه‌ها و برنامه‌ها؛ حال کامل، شرطی‌ها، مجهول و جملات موصولی.', color: '#4562f0', icon: 'rocket', sortOrder: 2 },
  { id: 'b2', cefr: 'B2', titleFa: 'سطح B2 — میانی بالا', titleEn: 'Upper Intermediate', descriptionFa: 'گفتگوی روان دربارهٔ کار، تحصیل و مسائل اجتماعی؛ ساختارهای پیچیده و واژگان دقیق.', color: '#8b5cf6', icon: 'gem', sortOrder: 3 },
  { id: 'c1', cefr: 'C1', titleFa: 'سطح C1 — پیشرفته', titleEn: 'Advanced', descriptionFa: 'بیان انعطاف‌پذیر و دقیق ایده‌های پیچیده؛ ساختارهای رسمی، وارونگی و نگارش آکادمیک.', color: '#ec4899', icon: 'crown', sortOrder: 4 },
  { id: 'c2', cefr: 'C2', titleFa: 'سطح C2 — تسلط کامل', titleEn: 'Mastery', descriptionFa: 'تسلط نزدیک به بومی: ظرافت‌های معنایی، اصطلاحات، ساختارهای ادبی و گفتمان پیچیده.', color: '#f59e0b', icon: 'trophy', sortOrder: 5 },
];

export const UNITS: UnitSeed[] = [
  // A1
  { id: 'a1-u1', courseId: 'a1', titleFa: 'من و اطرافیانم', titleEn: 'Me and My People', descriptionFa: 'معرفی خود، خانواده و دوستان با تصویر و صدای طبیعی', icon: 'users', sortOrder: 0 },
  { id: 'a1-u2', courseId: 'a1', titleFa: 'غذا و خرید روزمره', titleEn: 'Food and Shopping', descriptionFa: 'کلمات غذا، رستوران و خرید با تمرین شنیداری', icon: 'utensils', sortOrder: 1 },
  { id: 'a1-u3', courseId: 'a1', titleFa: 'خانه و وسایل', titleEn: 'Home and Things', descriptionFa: 'اتاق‌ها، وسایل خانه و رنگ‌ها با تمرین تصویری', icon: 'home', sortOrder: 2 },
  { id: 'a1-u4', courseId: 'a1', titleFa: 'شهر و طبیعت', titleEn: 'City and Nature', descriptionFa: 'مکان‌های شهر، حیوانات و آب‌وهوا', icon: 'trees', sortOrder: 3 },
  // A2
  { id: 'a2-u1', courseId: 'a2', titleFa: 'سفر و تعطیلات', titleEn: 'Travel and Holidays', descriptionFa: 'فرودگاه، هتل، قطار و پرسیدن مسیر', icon: 'plane', sortOrder: 0 },
  { id: 'a2-u2', courseId: 'a2', titleFa: 'کار و زندگی روزمره', titleEn: 'Work and Daily Life', descriptionFa: 'شغل‌ها، جلسه‌ها، عادت‌ها و برنامه‌ها', icon: 'briefcase', sortOrder: 1 },
  { id: 'a2-u3', courseId: 'a2', titleFa: 'سلامت و احساس‌ها', titleEn: 'Health and Feelings', descriptionFa: 'بیماری، ورزش، احساسات و مراجعه به پزشک', icon: 'heart-pulse', sortOrder: 2 },
  // B1
  { id: 'b1-u1', courseId: 'b1', titleFa: 'تجربه و دستاورد', titleEn: 'Experience and Achievement', descriptionFa: 'حال کامل، تجربه‌ها و اهداف شغلی', icon: 'target', sortOrder: 0 },
  { id: 'b1-u2', courseId: 'b1', titleFa: 'دانش، فناوری و محیط زیست', titleEn: 'Knowledge, Tech and Environment', descriptionFa: 'آموزش، پژوهش، فناوری و محیط زیست', icon: 'globe', sortOrder: 1 },
  { id: 'b1-u3', courseId: 'b1', titleFa: 'ارتباط واقعی', titleEn: 'Real Communication', descriptionFa: 'مکالمه در سفر، فروشگاه، دانشگاه و محل کار', icon: 'messages-square', sortOrder: 2 },
  // B2
  { id: 'b2-u1', courseId: 'b2', titleFa: 'کار حرفه‌ای', titleEn: 'Professional Life', descriptionFa: 'واژگان حرفه‌ای، مذاکره و ارائه', icon: 'line-chart', sortOrder: 0 },
  { id: 'b2-u2', courseId: 'b2', titleFa: 'تحلیل و بیان دقیق', titleEn: 'Analysis and Precision', descriptionFa: 'استدلال، شرطی‌های پیشرفته و اصطلاحات', icon: 'microscope', sortOrder: 1 },
  // C1
  { id: 'c1-u1', courseId: 'c1', titleFa: 'بیان اندیشه‌های پیچیده', titleEn: 'Expressing Complex Ideas', descriptionFa: 'ساختارهای رسمی، وجه التزامی و جملات شکافته', icon: 'lightbulb', sortOrder: 0 },
  { id: 'c1-u2', courseId: 'c1', titleFa: 'زبان آکادمیک و حرفه‌ای', titleEn: 'Academic and Professional Language', descriptionFa: 'نگارش منسجم، استدلال و ارائهٔ حرفه‌ای', icon: 'graduation-cap', sortOrder: 1 },
  // C2
  { id: 'c2-u1', courseId: 'c2', titleFa: 'ظرافت‌های تسلط', titleEn: 'Mastery Nuances', descriptionFa: 'وارونگی ادبی، نشانگرهای گفتمان و واژگان ظریف', icon: 'sparkles', sortOrder: 0 },
];

export const LESSONS: LessonSeed[] = [
  // ═══════════════════════════════ A1 · Unit 1 ═══════════════════════════════
  {
    id: 'a1-u1-l1', unitId: 'a1-u1', courseId: 'a1', titleFa: 'سلام! من ...', titleEn: 'Hello! I am ...', subtitleFa: 'معرفی خود و دیگران با am / is / are',
    type: 'visual', cefr: 'A1', estimatedMinutes: 7, xp: 20, sortOrder: 0, tags: ['intro', 'to-be'],
    vocab: ['friend', 'teacher', 'student', 'family'],
    grammarSlug: 'present-simple-be',
    sentences: [
      { en: 'I am a student.', fa: 'من دانشجو هستم.' },
      { en: 'She is my teacher.', fa: 'او معلم من است.' },
      { en: 'They are my friends.', fa: 'آن‌ها دوستان من هستند.' },
    ],
    speak: { en: 'Hello! My name is Ali. I am a student.', fa: 'سلام! اسم من علی است. من دانشجو هستم.' },
    dialogue: [
      { speaker: 'Alex', en: 'Hi! What is your name?', fa: 'سلام! اسم تو چیست؟' },
      { speaker: 'You', en: 'My name is Sara. I am a student.', fa: 'اسم من سارا است. من دانشجو هستم.' },
      { speaker: 'Alex', en: 'Nice to meet you, Sara!', fa: 'از آشنایی با تو خوشحالم، سارا!' },
    ],
  },
  {
    id: 'a1-u1-l2', unitId: 'a1-u1', courseId: 'a1', titleFa: 'خانوادهٔ من', titleEn: 'My Family', subtitleFa: 'اعضای خانواده و ضمیرهای ملکی',
    type: 'visual', cefr: 'A1', estimatedMinutes: 8, xp: 20, sortOrder: 1, tags: ['family'],
    vocab: ['mother', 'father', 'brother', 'sister', 'child'],
    grammarSlug: 'pronouns-possessives',
    sentences: [
      { en: 'This is my mother.', fa: 'این مادر من است.' },
      { en: 'My father works in a bank.', fa: 'پدرم در یک بانک کار می‌کند.' },
      { en: 'I have one brother and two sisters.', fa: 'من یک برادر و دو خواهر دارم.' },
    ],
    speak: { en: 'This is my family. I have one brother and two sisters.', fa: 'این خانوادهٔ من است. من یک برادر و دو خواهر دارم.' },
    dialogue: [
      { speaker: 'Emma', en: 'Do you have any brothers or sisters?', fa: 'برادر یا خواهری داری؟' },
      { speaker: 'You', en: 'Yes, I have one brother and two sisters.', fa: 'بله، من یک برادر و دو خواهر دارم.' },
      { speaker: 'Emma', en: 'That is a big family!', fa: 'این خانوادهٔ بزرگی است!' },
    ],
  },
  {
    id: 'a1-u1-l3', unitId: 'a1-u1', courseId: 'a1', titleFa: 'شغل‌ها و افراد', titleEn: 'Jobs and People', subtitleFa: 'حروف تعریف a/an و معرفی شغل‌ها',
    type: 'grammar', cefr: 'A1', estimatedMinutes: 8, xp: 22, sortOrder: 2, tags: ['jobs', 'articles'],
    vocab: ['doctor', 'teacher', 'student', 'friend'],
    grammarSlug: 'articles-a-an-the',
    sentences: [
      { en: 'She is a doctor.', fa: 'او پزشک است.' },
      { en: 'My brother is an engineer.', fa: 'برادرم مهندس است.' },
      { en: 'I am a student at a university.', fa: 'من دانشجوی یک دانشگاه هستم.' },
    ],
    speak: { en: 'My mother is a teacher and my father is a doctor.', fa: 'مادرم معلم است و پدرم پزشک است.' },
  },
  {
    id: 'a1-u1-l4', unitId: 'a1-u1', courseId: 'a1', titleFa: 'مرور واحد اول', titleEn: 'Unit 1 Review', subtitleFa: 'سنجش سریع واژگان و ساختارهای واحد اول',
    type: 'review', cefr: 'A1', estimatedMinutes: 6, xp: 25, sortOrder: 3, tags: ['review'],
    vocab: ['mother', 'father', 'friend', 'teacher', 'doctor'],
    sentences: [
      { en: 'He is my best friend.', fa: 'او بهترین دوست من است.' },
      { en: 'We are from Iran.', fa: 'ما اهل ایران هستیم.' },
    ],
  },

  // ═══════════════════════════════ A1 · Unit 2 ═══════════════════════════════
  {
    id: 'a1-u2-l1', unitId: 'a1-u2', courseId: 'a1', titleFa: 'غذا و نوشیدنی', titleEn: 'Food and Drink', subtitleFa: 'واژگان غذا با تصویر و صدا',
    type: 'visual', cefr: 'A1', estimatedMinutes: 8, xp: 20, sortOrder: 0, tags: ['food'],
    vocab: ['apple', 'bread', 'water', 'milk', 'rice', 'egg'],
    grammarSlug: 'plurals',
    sentences: [
      { en: 'I eat an apple every morning.', fa: 'هر صبح یک سیب می‌خورم.' },
      { en: 'We drink tea after dinner.', fa: 'ما بعد از شام چای می‌نوشیم.' },
      { en: 'There are two eggs on the table.', fa: 'دو تخم‌مرغ روی میز است.' },
    ],
    speak: { en: 'For breakfast, I eat bread with cheese and drink tea.', fa: 'برای صبحانه نان با پنیر می‌خورم و چای می‌نوشم.' },
  },
  {
    id: 'a1-u2-l2', unitId: 'a1-u2', courseId: 'a1', titleFa: 'در رستوران', titleEn: 'At the Restaurant', subtitleFa: 'سفارش غذا با there is / there are و حال ساده',
    type: 'visual', cefr: 'A1', estimatedMinutes: 8, xp: 22, sortOrder: 1, tags: ['restaurant'],
    vocab: ['restaurant', 'chicken', 'tea', 'coffee', 'breakfast', 'dinner'],
    grammarSlug: 'there-is-are',
    sentences: [
      { en: 'There is a nice restaurant near my house.', fa: 'نزدیک خانهٔ من رستوران خوبی هست.' },
      { en: 'I want chicken and rice, please.', fa: 'لطفاً مرغ و برنج می‌خواهم.' },
      { en: 'There are many people in the restaurant.', fa: 'افراد زیادی در رستوران هستند.' },
    ],
    speak: { en: 'Can I have chicken and rice, please?', fa: 'می‌توانم لطفاً مرغ و برنج داشته باشم؟' },
    dialogue: [
      { speaker: 'Waiter', en: 'Good evening! What would you like?', fa: 'عصر بخیر! چه میل دارید؟' },
      { speaker: 'You', en: 'I would like chicken and rice, please.', fa: 'لطفاً مرغ و برنج می‌خواهم.' },
      { speaker: 'Waiter', en: 'Anything to drink?', fa: 'چیزی برای نوشیدن؟' },
      { speaker: 'You', en: 'A cup of tea, please.', fa: 'یک فنجان چای، لطفاً.' },
    ],
  },
  {
    id: 'a1-u2-l3', unitId: 'a1-u2', courseId: 'a1', titleFa: 'خرید کردن', titleEn: 'At the Shop', subtitleFa: 'قیمت، اندازه و پرداخت',
    type: 'speaking', cefr: 'A1', estimatedMinutes: 8, xp: 22, sortOrder: 2, tags: ['shopping'],
    vocab: ['shop', 'money', 'price', 'cheap', 'expensive', 'buy'],
    sentences: [
      { en: 'How much is this bag?', fa: 'قیمت این کیف چقدر است؟' },
      { en: 'This shirt is too expensive.', fa: 'این پیراهن خیلی گران است.' },
      { en: 'I want to buy a new phone.', fa: 'می‌خواهم یک گوشی جدید بخرم.' },
    ],
    speak: { en: 'Excuse me, how much is this bag?', fa: 'ببخشید، قیمت این کیف چقدر است؟' },
  },
  {
    id: 'a1-u2-l4', unitId: 'a1-u2', courseId: 'a1', titleFa: 'مرور واحد دوم', titleEn: 'Unit 2 Review', subtitleFa: 'تمرین ترکیبی غذا، خرید و جمع اسم‌ها',
    type: 'review', cefr: 'A1', estimatedMinutes: 6, xp: 25, sortOrder: 3, tags: ['review'],
    vocab: ['apple', 'water', 'restaurant', 'money', 'expensive'],
    sentences: [
      { en: 'There are three apples in the bag.', fa: 'سه سیب در کیف است.' },
      { en: 'I usually drink coffee in the morning.', fa: 'من معمولاً صبح‌ها قهوه می‌نوشم.' },
    ],
  },

  // ═══════════════════════════════ A1 · Unit 3 ═══════════════════════════════
  {
    id: 'a1-u3-l1', unitId: 'a1-u3', courseId: 'a1', titleFa: 'خانهٔ من', titleEn: 'My House', subtitleFa: 'اتاق‌ها و وسایل خانه',
    type: 'visual', cefr: 'A1', estimatedMinutes: 8, xp: 20, sortOrder: 0, tags: ['home'],
    vocab: ['house', 'door', 'window', 'table', 'chair', 'bed', 'kitchen'],
    sentences: [
      { en: 'Our house has a big kitchen.', fa: 'خانهٔ ما آشپزخانهٔ بزرگی دارد.' },
      { en: 'The keys are on the table.', fa: 'کلیدها روی میز هستند.' },
      { en: 'Please close the window.', fa: 'لطفاً پنجره را ببند.' },
    ],
    speak: { en: 'This is my house. It has a big kitchen and two bedrooms.', fa: 'این خانهٔ من است. یک آشپزخانهٔ بزرگ و دو اتاق‌خواب دارد.' },
  },
  {
    id: 'a1-u3-l2', unitId: 'a1-u3', courseId: 'a1', titleFa: 'رنگ‌ها و وسایل', titleEn: 'Colors and Things', subtitleFa: 'صفت + اسم برای توصیف اشیا',
    type: 'visual', cefr: 'A1', estimatedMinutes: 7, xp: 20, sortOrder: 1, tags: ['colors'],
    vocab: ['red', 'blue', 'green', 'yellow', 'black', 'white', 'pen', 'book', 'phone', 'computer'],
    sentences: [
      { en: 'I have a red pen.', fa: 'من یک خودکار قرمز دارم.' },
      { en: 'Her phone is black.', fa: 'گوشی او سیاه است.' },
      { en: 'This book is very good.', fa: 'این کتاب خیلی خوب است.' },
    ],
    speak: { en: 'I have a blue bag and a white computer.', fa: 'من یک کیف آبی و یک رایانهٔ سفید دارم.' },
  },
  {
    id: 'a1-u3-l3', unitId: 'a1-u3', courseId: 'a1', titleFa: 'زمان و روزها', titleEn: 'Time and Days', subtitleFa: 'حروف اضافهٔ in / on / at',
    type: 'grammar', cefr: 'A1', estimatedMinutes: 8, xp: 22, sortOrder: 2, tags: ['time', 'prepositions'],
    vocab: ['morning', 'night', 'today', 'tomorrow', 'clock'],
    grammarSlug: 'prepositions-time-place',
    sentences: [
      { en: 'I study English every morning.', fa: 'من هر صبح انگلیسی می‌خوانم.' },
      { en: 'We have a class at 5 o’clock on Monday.', fa: 'ما ساعت ۵ روز دوشنبه کلاس داریم.' },
      { en: 'Good night! See you tomorrow.', fa: 'شب بخیر! فردا می‌بینمت.' },
    ],
    speak: { en: 'I get up at seven o’clock every morning.', fa: 'من هر صبح ساعت هفت بیدار می‌شوم.' },
  },

  // ═══════════════════════════════ A1 · Unit 4 ═══════════════════════════════
  {
    id: 'a1-u4-l1', unitId: 'a1-u4', courseId: 'a1', titleFa: 'در شهر', titleEn: 'In the City', subtitleFa: 'مکان‌های شهر و پرسیدن آدرس',
    type: 'visual', cefr: 'A1', estimatedMinutes: 8, xp: 20, sortOrder: 0, tags: ['city'],
    vocab: ['city', 'street', 'park', 'hospital', 'school', 'shop', 'car'],
    sentences: [
      { en: 'The bank is on the other side of the street.', fa: 'بانک در آن طرف خیابان است.' },
      { en: 'There is a park near my school.', fa: 'نزدیک مدرسه‌ام پارکی هست.' },
      { en: 'My father drives a small car.', fa: 'پدرم یک ماشین کوچک می‌راند.' },
    ],
    speak: { en: 'Excuse me, where is the hospital?', fa: 'ببخشید، بیمارستان کجاست؟' },
  },
  {
    id: 'a1-u4-l2', unitId: 'a1-u4', courseId: 'a1', titleFa: 'طبیعت و حیوانات', titleEn: 'Nature and Animals', subtitleFa: 'خورشید، باران، درخت و حیوانات',
    type: 'visual', cefr: 'A1', estimatedMinutes: 8, xp: 20, sortOrder: 1, tags: ['nature'],
    vocab: ['sun', 'rain', 'tree', 'flower', 'cat', 'dog', 'bird', 'fish'],
    sentences: [
      { en: 'The sun rises in the east.', fa: 'خورشید از شرق طلوع می‌کند.' },
      { en: 'Our cat sleeps all day.', fa: 'گربهٔ ما تمام روز می‌خوابد.' },
      { en: 'A bird is singing outside my window.', fa: 'پرنده‌ای بیرون پنجره‌ام آواز می‌خواند.' },
    ],
    speak: { en: 'I like cats and dogs. My favourite animal is a bird.', fa: 'من گربه و سگ را دوست دارم. حیوان موردعلاقه‌ام پرنده است.' },
  },
  {
    id: 'a1-u4-l3', unitId: 'a1-u4', courseId: 'a1', titleFa: 'کارهای روزمره', titleEn: 'Everyday Actions', subtitleFa: 'فعل‌های حال ساده و قیدهای تکرار',
    type: 'grammar', cefr: 'A1', estimatedMinutes: 8, xp: 22, sortOrder: 2, tags: ['verbs', 'present-simple'],
    vocab: ['eat', 'drink', 'go', 'come', 'see', 'speak', 'read', 'write', 'work', 'live', 'like', 'want'],
    grammarSlug: 'present-simple',
    sentences: [
      { en: 'I live in a small apartment.', fa: 'من در یک آپارتمان کوچک زندگی می‌کنم.' },
      { en: 'She works in a hospital.', fa: 'او در یک بیمارستان کار می‌کند.' },
      { en: 'They speak English every day.', fa: 'آن‌ها هر روز انگلیسی صحبت می‌کنند.' },
    ],
    speak: { en: 'I live in Tehran and I work in an office.', fa: 'من در تهران زندگی می‌کنم و در یک دفتر کار می‌کنم.' },
  },
  {
    id: 'a1-u4-l4', unitId: 'a1-u4', courseId: 'a1', titleFa: 'آزمون پایان سطح A1', titleEn: 'A1 Final Review', subtitleFa: 'مرور جامع همهٔ ساختارهای A1',
    type: 'review', cefr: 'A1', estimatedMinutes: 8, xp: 35, sortOrder: 3, tags: ['review', 'exam'],
    vocab: ['city', 'sun', 'happy', 'big', 'good', 'new'],
    sentences: [
      { en: 'I am happy today.', fa: 'امروز خوشحالم.' },
      { en: 'She can speak English very well.', fa: 'او می‌تواند خیلی خوب انگلیسی صحبت کند.' },
      { en: 'My brother goes to school by bus.', fa: 'برادرم با اتوبوس به مدرسه می‌رود.' },
    ],
  },

  // ═══════════════════════════════ A2 · Unit 1 ═══════════════════════════════
  {
    id: 'a2-u1-l1', unitId: 'a2-u1', courseId: 'a2', titleFa: 'در فرودگاه', titleEn: 'At the Airport', subtitleFa: 'بلیت، گذرنامه، بار و پرواز',
    type: 'visual', cefr: 'A2', estimatedMinutes: 8, xp: 25, sortOrder: 0, tags: ['travel'],
    vocab: ['airport', 'ticket', 'passport', 'luggage', 'train', 'station', 'arrive'],
    sentences: [
      { en: 'We arrived at the airport two hours early.', fa: 'ما دو ساعت زودتر به فرودگاه رسیدیم.' },
      { en: 'Don’t forget your passport!', fa: 'گذرنامه‌ات را فراموش نکن!' },
      { en: 'The train leaves at 8:30.', fa: 'قطار ساعت ۸:۳۰ حرکت می‌کند.' },
    ],
    speak: { en: 'Here is my passport. I have one suitcase.', fa: 'این هم پاسپورت من. یک چمدان دارم.' },
    dialogue: [
      { speaker: 'Agent', en: 'May I see your passport, please?', fa: 'لطفاً پاسپورتتان را ببینم.' },
      { speaker: 'You', en: 'Here you are. I am flying to London.', fa: 'بفرمایید. من به لندن پرواز می‌کنم.' },
      { speaker: 'Agent', en: 'Are you checking any bags?', fa: 'چمدانی برای تحویل دارید؟' },
      { speaker: 'You', en: 'Yes, I have one suitcase.', fa: 'بله، یک چمدان دارم.' },
    ],
  },
  {
    id: 'a2-u1-l2', unitId: 'a2-u1', courseId: 'a2', titleFa: 'در هتل', titleEn: 'At the Hotel', subtitleFa: 'رزرو، امکانات و اقامت',
    type: 'visual', cefr: 'A2', estimatedMinutes: 8, xp: 25, sortOrder: 1, tags: ['hotel'],
    vocab: ['hotel', 'reservation', 'journey', 'map', 'holiday', 'weekend'],
    grammarSlug: 'adverbs-frequency',
    sentences: [
      { en: 'I have a reservation for two nights.', fa: 'من برای دو شب رزرو دارم.' },
      { en: 'Our hotel is near the beach.', fa: 'هتل ما نزدیک ساحل است.' },
      { en: 'We usually travel at the weekend.', fa: 'ما معمولاً آخر هفته‌ها سفر می‌کنیم.' },
    ],
    speak: { en: 'Hello, I have a reservation for two nights.', fa: 'سلام، من برای دو شب رزرو دارم.' },
  },
  {
    id: 'a2-u1-l3', unitId: 'a2-u1', courseId: 'a2', titleFa: 'پرسیدن مسیر', titleEn: 'Asking for Directions', subtitleFa: 'مسیر پرسیدن و آدرس دادن',
    type: 'speaking', cefr: 'A2', estimatedMinutes: 8, xp: 25, sortOrder: 2, tags: ['directions'],
    vocab: ['street', 'map', 'city', 'station'],
    grammarSlug: 'can-cant-ability',
    sentences: [
      { en: 'Excuse me, how do I get to the station?', fa: 'ببخشید، چطور به ایستگاه بروم؟' },
      { en: 'Is it far from here?', fa: 'از اینجا دور است؟' },
      { en: 'Go straight and turn left at the bank.', fa: 'مستقیم برو و کنار بانک به چپ بپیچ.' },
    ],
    speak: { en: 'Excuse me, how do I get to the city museum?', fa: 'ببخشید، چطور به موزهٔ شهر بروم؟' },
  },
  {
    id: 'a2-u1-l4', unitId: 'a2-u1', courseId: 'a2', titleFa: 'گذشتهٔ ساده در سفر', titleEn: 'Past Simple Travel Stories', subtitleFa: 'تعریف کردن سفر گذشته',
    type: 'grammar', cefr: 'A2', estimatedMinutes: 8, xp: 28, sortOrder: 3, tags: ['past-simple'],
    vocab: ['visit', 'travel', 'arrive', 'forget', 'remember'],
    grammarSlug: 'past-simple',
    sentences: [
      { en: 'I visited my grandparents last week.', fa: 'هفتهٔ گذشته به دیدن پدربزرگ و مادربزرگم رفتم.' },
      { en: 'We went to Isfahan two years ago.', fa: 'ما دو سال پیش به اصفهان رفتیم.' },
      { en: 'She didn’t answer the phone.', fa: 'او به تلفن جواب نداد.' },
    ],
    speak: { en: 'Last summer, I went to the north with my family.', fa: 'تابستان گذشته با خانواده‌ام به شمال رفتم.' },
  },

  // ═══════════════════════════════ A2 · Unit 2 ═══════════════════════════════
  {
    id: 'a2-u2-l1', unitId: 'a2-u2', courseId: 'a2', titleFa: 'کار و شغل', titleEn: 'Work and Jobs', subtitleFa: 'جلسه، مدیر، حقوق و مصاحبه',
    type: 'visual', cefr: 'A2', estimatedMinutes: 8, xp: 25, sortOrder: 0, tags: ['work'],
    vocab: ['meeting', 'office', 'manager', 'salary', 'interview', 'experience', 'skill'],
    sentences: [
      { en: 'The meeting starts at ten o’clock.', fa: 'جلسه ساعت ده شروع می‌شود.' },
      { en: 'She has three years of experience in teaching.', fa: 'او سه سال تجربه در تدریس دارد.' },
      { en: 'I have a job interview tomorrow.', fa: 'فردا مصاحبهٔ شغلی دارم.' },
    ],
    speak: { en: 'I work in an office. My manager is very supportive.', fa: 'من در یک دفتر کار می‌کنم. مدیرم خیلی حمایتگر است.' },
  },
  {
    id: 'a2-u2-l2', unitId: 'a2-u2', courseId: 'a2', titleFa: 'برنامه و آینده', titleEn: 'Plans and Future', subtitleFa: 'will، going to و حال استمراری برای آینده',
    type: 'grammar', cefr: 'A2', estimatedMinutes: 8, xp: 28, sortOrder: 1, tags: ['future'],
    vocab: ['tomorrow', 'weekend', 'holiday', 'invite', 'visit'],
    grammarSlug: 'future-will-going-to',
    sentences: [
      { en: 'We are going to buy a new house next year.', fa: 'ما سال آینده قرار است خانهٔ جدیدی بخریم.' },
      { en: 'I think it will be a sunny day tomorrow.', fa: 'فکر می‌کنم فردا روز آفتابی خواهد بود.' },
      { en: 'They are going to visit us on Friday.', fa: 'آن‌ها جمعه به دیدن ما می‌آیند.' },
    ],
    speak: { en: 'This weekend, I am going to visit my family.', fa: 'این آخر هفته قرار است به دیدن خانواده‌ام بروم.' },
  },
  {
    id: 'a2-u2-l3', unitId: 'a2-u2', courseId: 'a2', titleFa: 'زندگی روزمره', titleEn: 'Daily Life', subtitleFa: 'عادت‌ها با used to و افعال عبارتی',
    type: 'grammar', cefr: 'A2', estimatedMinutes: 8, xp: 26, sortOrder: 2, tags: ['habits'],
    vocab: ['habit', 'hobby', 'weekend', 'clean', 'neighbor', 'apartment', 'cook'],
    grammarSlug: 'used-to',
    sentences: [
      { en: 'I used to live in a small village.', fa: 'قبلاً در یک روستای کوچک زندگی می‌کردم.' },
      { en: 'My mother cooks delicious food.', fa: 'مادرم غذای خوشمزه می‌پزد.' },
      { en: 'Our neighbor helped us move the furniture.', fa: 'همسایه‌مان به ما در جابه‌جایی وسایل کمک کرد.' },
    ],
    speak: { en: 'I used to play football every day, but now I go to the gym.', fa: 'قبلاً هر روز فوتبال بازی می‌کردم، اما حالا به باشگاه می‌روم.' },
  },
  {
    id: 'a2-u2-l4', unitId: 'a2-u2', courseId: 'a2', titleFa: 'مرور واحد کار', titleEn: 'Work Unit Review', subtitleFa: 'تمرین ترکیبی شغل، آینده و گذشته',
    type: 'review', cefr: 'A2', estimatedMinutes: 6, xp: 28, sortOrder: 3, tags: ['review'],
    vocab: ['office', 'meeting', 'salary', 'schedule'],
    sentences: [
      { en: 'If you study every day, you will improve quickly.', fa: 'اگر هر روز درس بخوانی، سریع پیشرفت می‌کنی.' },
      { en: 'She didn’t come to the meeting yesterday.', fa: 'او دیروز به جلسه نیامد.' },
    ],
  },

  // ═══════════════════════════════ A2 · Unit 3 ═══════════════════════════════
  {
    id: 'a2-u3-l1', unitId: 'a2-u3', courseId: 'a2', titleFa: 'سلامت و بدن', titleEn: 'Health and Body', subtitleFa: 'بیماری، دارو و ورزش',
    type: 'visual', cefr: 'A2', estimatedMinutes: 8, xp: 25, sortOrder: 0, tags: ['health'],
    vocab: ['healthy', 'medicine', 'headache', 'tired', 'sick', 'exercise', 'hand', 'eye', 'head'],
    grammarSlug: 'modals-advice',
    sentences: [
      { en: 'You should see a doctor.', fa: 'بهتر است به پزشک مراجعه کنی.' },
      { en: 'I have a bad headache today.', fa: 'امروز سردرد بدی دارم.' },
      { en: 'Eating vegetables keeps you healthy.', fa: 'خوردن سبزیجات تو را سالم نگه می‌دارد.' },
    ],
    speak: { en: 'I have a headache. I should take some medicine.', fa: 'سردرد دارم. بهتر است کمی دارو بخورم.' },
  },
  {
    id: 'a2-u3-l2', unitId: 'a2-u3', courseId: 'a2', titleFa: 'احساس‌ها', titleEn: 'Feelings', subtitleFa: 'بیان احساسات با be + صفت',
    type: 'visual', cefr: 'A2', estimatedMinutes: 7, xp: 24, sortOrder: 1, tags: ['feelings'],
    vocab: ['hungry', 'thirsty', 'angry', 'worried', 'excited', 'bored', 'nervous', 'proud'],
    sentences: [
      { en: 'I am worried about the exam.', fa: 'من نگران امتحان هستم.' },
      { en: 'The kids are excited about the trip.', fa: 'بچه‌ها از سفر هیجان‌زده‌اند.' },
      { en: 'I always get nervous before speaking English.', fa: 'من همیشه قبل از انگلیسی حرف زدن مضطرب می‌شوم.' },
    ],
    speak: { en: 'I am proud of my progress in English.', fa: 'من به پیشرفتم در انگلیسی افتخار می‌کنم.' },
  },
  {
    id: 'a2-u3-l3', unitId: 'a2-u3', courseId: 'a2', titleFa: 'مقایسه و توصیف', titleEn: 'Comparing Things', subtitleFa: 'تفضیلی و عالی + اسم‌های قابل شمارش',
    type: 'grammar', cefr: 'A2', estimatedMinutes: 8, xp: 28, sortOrder: 2, tags: ['comparatives'],
    vocab: ['big', 'small', 'fast', 'slow', 'easy', 'hard', 'beautiful'],
    grammarSlug: 'comparatives-superlatives',
    sentences: [
      { en: 'This book is more interesting than that one.', fa: 'این کتاب از آن یکی جالب‌تر است.' },
      { en: 'Mount Damavand is the highest mountain in Iran.', fa: 'دماوند بلندترین کوه ایران است.' },
      { en: 'My English is getting better every day.', fa: 'انگلیسی من هر روز بهتر می‌شود.' },
    ],
    speak: { en: 'Tehran is bigger than Shiraz, but Isfahan is more beautiful.', fa: 'تهران از شیراز بزرگ‌تر است، اما اصفهان زیباتر است.' },
  },

  // ═══════════════════════════════ B1 · Unit 1 ═══════════════════════════════
  {
    id: 'b1-u1-l1', unitId: 'b1-u1', courseId: 'b1', titleFa: 'تجربه‌های من', titleEn: 'My Experiences', subtitleFa: 'حال کامل برای بیان تجربه‌ها',
    type: 'grammar', cefr: 'B1', estimatedMinutes: 9, xp: 30, sortOrder: 0, tags: ['present-perfect'],
    vocab: ['achieve', 'improve', 'progress', 'success', 'experience', 'challenge'],
    grammarSlug: 'present-perfect',
    sentences: [
      { en: 'I have never been to Japan.', fa: 'من هرگز در ژاپن نبوده‌ام.' },
      { en: 'She has lived in Tehran for ten years.', fa: 'او ده سال است در تهران زندگی می‌کند.' },
      { en: 'Have you finished your homework yet?', fa: 'هنوز تکالیفت را تمام نکرده‌ای؟' },
    ],
    speak: { en: 'I have studied English for three years, and I have made real progress.', fa: 'من سه سال است انگلیسی می‌خوانم و پیشرفت واقعی کرده‌ام.' },
  },
  {
    id: 'b1-u1-l2', unitId: 'b1-u1', courseId: 'b1', titleFa: 'هدف‌ها و مسیر شغلی', titleEn: 'Goals and Career', subtitleFa: 'واژگان کار، تعهد و موفقیت',
    type: 'visual', cefr: 'B1', estimatedMinutes: 8, xp: 28, sortOrder: 1, tags: ['career'],
    vocab: ['opportunity', 'responsible', 'reliable', 'confident', 'deadline', 'effort', 'strategy', 'solution', 'benefit', 'impact'],
    sentences: [
      { en: 'This job is a great opportunity to grow.', fa: 'این شغل فرصت خوبی برای رشد است.' },
      { en: 'The deadline for the report is Friday.', fa: 'مهلت گزارش جمعه است.' },
      { en: 'Learning a language takes time and effort.', fa: 'یادگیری زبان زمان و تلاش می‌خواهد.' },
    ],
    speak: { en: 'My goal is to speak English confidently at work.', fa: 'هدف من این است که در محل کار با اعتمادبه‌نفس انگلیسی صحبت کنم.' },
  },
  {
    id: 'b1-u1-l3', unitId: 'b1-u1', courseId: 'b1', titleFa: 'آرزوها و شرطی‌ها', titleEn: 'Wishes and Conditionals', subtitleFa: 'شرطی نوع اول و دوم در موقعیت‌های واقعی',
    type: 'grammar', cefr: 'B1', estimatedMinutes: 9, xp: 32, sortOrder: 2, tags: ['conditionals'],
    vocab: ['recommend', 'suggest', 'encourage', 'avoid', 'prefer', 'realize'],
    grammarSlug: 'second-conditional',
    sentences: [
      { en: 'If I were you, I would apply for that job.', fa: 'اگر جای تو بودم، برای آن شغل درخواست می‌دادم.' },
      { en: 'If we lived near the sea, we would swim every day.', fa: 'اگر نزدیک دریا زندگی می‌کردیم، هر روز شنا می‌کردیم.' },
      { en: 'If you study every day, you will improve quickly.', fa: 'اگر هر روز درس بخوانی، سریع پیشرفت می‌کنی.' },
    ],
    speak: { en: 'If I had more time, I would study English every day.', fa: 'اگر وقت بیشتری داشتم، هر روز انگلیسی می‌خواندم.' },
  },
  {
    id: 'b1-u1-l4', unitId: 'b1-u1', courseId: 'b1', titleFa: 'مرور تجربه و دستاورد', titleEn: 'Experience Review', subtitleFa: 'تمرین ترکیبی حال کامل و گذشتۀ کامل',
    type: 'review', cefr: 'B1', estimatedMinutes: 7, xp: 30, sortOrder: 3, tags: ['review'],
    vocab: ['achieve', 'opportunity', 'deadline', 'effort'],
    grammarSlug: 'past-perfect',
    sentences: [
      { en: 'By the time we arrived, the film had started.', fa: 'تا ما رسیدیم، فیلم شروع شده بود.' },
      { en: 'I realized I had left my phone at home.', fa: 'متوجه شدم گوشی‌ام را خانه جا گذاشته بودم.' },
    ],
  },

  // ═══════════════════════════════ B1 · Unit 2 ═══════════════════════════════
  {
    id: 'b1-u2-l1', unitId: 'b1-u2', courseId: 'b1', titleFa: 'آموزش و پژوهش', titleEn: 'Education and Research', subtitleFa: 'دانشگاه، مدرک و یادگیری',
    type: 'visual', cefr: 'B1', estimatedMinutes: 8, xp: 28, sortOrder: 0, tags: ['education'],
    vocab: ['research', 'knowledge', 'education', 'degree', 'university', 'attend', 'explain', 'describe', 'discuss'],
    sentences: [
      { en: 'Reading widens your knowledge of the world.', fa: 'خواندن دانش تو را از جهان گسترده می‌کند.' },
      { en: 'She has a degree in computer science.', fa: 'او مدرک علوم رایانه دارد.' },
      { en: 'All students must attend the review session.', fa: 'همهٔ دانشجویان باید در جلسهٔ مرور شرکت کنند.' },
    ],
    speak: { en: 'I am studying at university, and I am learning English for research.', fa: 'من در دانشگاه درس می‌خوانم و برای پژوهش انگلیسی یاد می‌گیرم.' },
  },
  {
    id: 'b1-u2-l2', unitId: 'b1-u2', courseId: 'b1', titleFa: 'فناوری و محیط زیست', titleEn: 'Technology and Environment', subtitleFa: 'دستگاه‌ها، انرژی و آلودگی',
    type: 'visual', cefr: 'B1', estimatedMinutes: 8, xp: 28, sortOrder: 1, tags: ['environment'],
    vocab: ['environment', 'pollution', 'recycle', 'climate', 'energy', 'technology', 'device', 'software'],
    sentences: [
      { en: 'Technology helps us learn languages faster.', fa: 'فناوری به ما کمک می‌کند زبان‌ها را سریع‌تر یاد بگیریم.' },
      { en: 'We must protect the environment for future generations.', fa: 'باید محیط زیست را برای نسل‌های آینده محافظت کنیم.' },
      { en: 'Solar energy is clean and renewable.', fa: 'انرژی خورشیدی پاک و تجدیدپذیر است.' },
    ],
    speak: { en: 'We should recycle more paper, glass and plastic.', fa: 'بهتر است کاغذ، شیشه و پلاستیک بیشتری بازیافت کنیم.' },
  },
  {
    id: 'b1-u2-l3', unitId: 'b1-u2', courseId: 'b1', titleFa: 'ارتباط مؤثر', titleEn: 'Effective Communication', subtitleFa: 'نقل قول غیرمستقیم، موصولی و افعال عبارتی',
    type: 'grammar', cefr: 'B1', estimatedMinutes: 9, xp: 30, sortOrder: 2, tags: ['reported-speech'],
    vocab: ['issue', 'challenge', 'depend on', 'look for', 'deal with', 'find out', 'give up'],
    grammarSlug: 'phrasal-verbs-common',
    sentences: [
      { en: 'Please turn off the lights when you leave.', fa: 'لطفاً وقتی می‌روی چراغ‌ها را خاموش کن.' },
      { en: 'I am looking for my glasses.', fa: 'دنبال عینکم می‌گردم.' },
      { en: 'Don’t give up; you are almost there.', fa: 'تسلیم نشو؛ تقریباً رسیده‌ای.' },
    ],
    speak: { en: 'Don’t give up. I will help you deal with this problem.', fa: 'تسلیم نشو. به تو کمک می‌کنم با این مشکل کنار بیایی.' },
  },

  // ═══════════════════════════════ B1 · Unit 3 ═══════════════════════════════
  {
    id: 'b1-u3-l1', unitId: 'b1-u3', courseId: 'b1', titleFa: 'موقعیت‌های واقعی سفر', titleEn: 'Real-life Travel Situations', subtitleFa: 'مکالمه در فرودگاه، هتل و رستوران',
    type: 'speaking', cefr: 'B1', estimatedMinutes: 9, xp: 30, sortOrder: 0, tags: ['speaking'],
    vocab: ['journey', 'reservation', 'airport', 'hotel'],
    grammarSlug: 'present-perfect-continuous',
    sentences: [
      { en: 'I have been planning this trip for months.', fa: 'ماه‌هاست که در حال برنامه‌ریزی این سفر هستم.' },
      { en: 'We have been waiting for the bus since 8 o’clock.', fa: 'از ساعت ۸ منتظر اتوبوس هستیم.' },
      { en: 'It has been raining since morning.', fa: 'از صبح باران می‌بارد.' },
    ],
    speak: { en: 'We have been waiting for the bus for twenty minutes.', fa: 'بیست دقیقه است که منتظر اتوبوس هستیم.' },
  },
  {
    id: 'b1-u3-l2', unitId: 'b1-u3', courseId: 'b1', titleFa: 'شخصیت و رفتار', titleEn: 'Character and Behaviour', subtitleFa: 'لغات توصیف شخصیت',
    type: 'visual', cefr: 'B1', estimatedMinutes: 8, xp: 28, sortOrder: 1, tags: ['character'],
    vocab: ['grateful', 'disappointed', 'frustrated', 'anxious', 'curious', 'generous', 'patient', 'polite', 'honest'],
    sentences: [
      { en: 'I am grateful for your help.', fa: 'بابت کمکت سپاسگزارم.' },
      { en: 'Be patient; learning takes time.', fa: 'صبور باش؛ یادگیری زمان می‌برد.' },
      { en: 'Curious learners ask lots of questions.', fa: 'زبان‌آموزان کنجکاو سؤال‌های زیادی می‌پرسند.' },
    ],
    speak: { en: 'My best friend is generous, patient and very honest.', fa: 'بهترین دوستم سخاوتمند، صبور و بسیار صادق است.' },
  },

  // ═══════════════════════════════ B2 · Unit 1 ═══════════════════════════════
  {
    id: 'b2-u1-l1', unitId: 'b2-u1', courseId: 'b2', titleFa: 'واژگان حرفه‌ای', titleEn: 'Professional Vocabulary', subtitleFa: 'کلمات کلیدی محیط کار و کسب‌وکار',
    type: 'visual', cefr: 'B2', estimatedMinutes: 9, xp: 35, sortOrder: 0, tags: ['business'],
    vocab: ['efficient', 'ambitious', 'consistent', 'significant', 'essential', 'crucial', 'flexible', 'innovative', 'competitive', 'sustainable'],
    sentences: [
      { en: 'Consistent daily practice is the key to fluency.', fa: 'تمرین پیوستهٔ روزانه کلید روانی زبان است.' },
      { en: 'There was a significant improvement in his writing.', fa: 'در نوشتار او بهبود چشمگیری دیده شد.' },
      { en: 'The job market is very competitive.', fa: 'بازار کار بسیار رقابتی است.' },
    ],
    speak: { en: 'Consistent practice and clear goals are essential for success.', fa: 'تمرین پیوسته و هدف‌های روشن برای موفقیت ضروری است.' },
  },
  {
    id: 'b2-u1-l2', unitId: 'b2-u1', courseId: 'b2', titleFa: 'جلسه و مذاکره', titleEn: 'Meetings and Negotiation', subtitleFa: 'افعال کلیدی مذاکره و ارائه',
    type: 'visual', cefr: 'B2', estimatedMinutes: 9, xp: 35, sortOrder: 1, tags: ['negotiation'],
    vocab: ['persuade', 'negotiate', 'emphasize', 'clarify', 'evaluate', 'analyze', 'perspective', 'consequence', 'assumption', 'evidence'],
    grammarSlug: 'passive-advanced',
    sentences: [
      { en: 'The results will be announced next week.', fa: 'نتایج هفتهٔ آینده اعلام می‌شود.' },
      { en: 'The report must be finished today.', fa: 'گزارش باید امروز تمام شود.' },
      { en: 'We negotiated a better price with the supplier.', fa: 'با تأمین‌کننده بر سر قیمت بهتری مذاکره کردیم.' },
    ],
    speak: { en: 'I would like to emphasize the importance of clear communication.', fa: 'می‌خواهم بر اهمیت ارتباط روشن تأکید کنم.' },
  },
  {
    id: 'b2-u1-l3', unitId: 'b2-u1', courseId: 'b2', titleFa: 'تصمیم‌گیری و استدلال', titleEn: 'Decision-making', subtitleFa: 'شرطی‌های پیشرفته و ساختارهای استدلال',
    type: 'grammar', cefr: 'B2', estimatedMinutes: 9, xp: 36, sortOrder: 2, tags: ['conditionals'],
    vocab: ['strategy', 'anticipate', 'prioritize', 'implement', 'maintain', 'overcome', 'accomplish', 'contribute', 'demonstrate'],
    grammarSlug: 'third-conditional',
    sentences: [
      { en: 'If I had known the answer, I would have raised my hand.', fa: 'اگر جواب را می‌دانستم، دستم را بالا می‌بردم.' },
      { en: 'If you had told me, I could have helped you.', fa: 'اگر به من گفته بودی، می‌توانستم کمکت کنم.' },
      { en: 'If she had studied harder, she would have passed the exam.', fa: 'اگر بیشتر درس خوانده بود، امتحان را قبول شده بود.' },
    ],
    speak: { en: 'If I had started earlier, I would have finished by now.', fa: 'اگر زودتر شروع کرده بودم، تا حالا تمام کرده بودم.' },
  },
  {
    id: 'b2-u1-l4', unitId: 'b2-u1', courseId: 'b2', titleFa: 'زبان دقیق و پیچیده', titleEn: 'Precision in Language', subtitleFa: 'جمله‌های موصولی، سببی و وارونگی',
    type: 'grammar', cefr: 'B2', estimatedMinutes: 9, xp: 36, sortOrder: 3, tags: ['complex'],
    vocab: ['comprehensive', 'inevitable', 'reluctant', 'sophisticated'],
    grammarSlug: 'causatives',
    sentences: [
      { en: 'I had my hair cut yesterday.', fa: 'دیروز موهایم را کوتاه کردم.' },
      { en: 'She got her phone fixed last week.', fa: 'هفتهٔ گذشته گوشی‌اش را تعمیر کرد.' },
      { en: 'They had their house painted last year.', fa: 'سال گذشته خانه‌شان را رنگ کردند.' },
    ],
    speak: { en: 'Never have I seen such a beautiful city.', fa: 'هرگز چنین شهر زیبایی ندیده‌ام.' },
  },

  // ═══════════════════════════════ B2 · Unit 2 ═══════════════════════════════
  {
    id: 'b2-u2-l1', unitId: 'b2-u2', courseId: 'b2', titleFa: 'اصطلاحات کاربردی', titleEn: 'Everyday Idioms', subtitleFa: 'اصطلاح‌هایی که در مکالمهٔ طبیعی می‌شنوی',
    type: 'visual', cefr: 'B2', estimatedMinutes: 8, xp: 34, sortOrder: 0, tags: ['idioms'],
    vocab: ['break the ice', 'piece of cake', 'once in a blue moon', 'on the same page', 'hit the books', 'make up your mind', 'get the hang of'],
    sentences: [
      { en: 'The first exercise was a piece of cake.', fa: 'تمرین اول مثل آب خوردن بود.' },
      { en: 'We go to the cinema once in a blue moon.', fa: 'ما به‌ندرت به سینما می‌رویم.' },
      { en: 'Before we start, let’s make sure we are on the same page.', fa: 'قبل از شروع، مطمئن شویم هم‌نظر هستیم.' },
    ],
    speak: { en: 'After a week, I got the hang of the past tense.', fa: 'بعد از یک هفته، زمان گذشته را یاد گرفتم.' },
  },
  {
    id: 'b2-u2-l2', unitId: 'b2-u2', courseId: 'b2', titleFa: 'روابط منطقی جمله‌ها', titleEn: 'Linking Ideas', subtitleFa: 'although، despite، however و شرطی‌های ترکیبی',
    type: 'grammar', cefr: 'B2', estimatedMinutes: 9, xp: 36, sortOrder: 1, tags: ['linkers'],
    vocab: ['impact', 'issue', 'benefit'],
    grammarSlug: 'linkers-contrast',
    sentences: [
      { en: 'Although he studied hard, he didn’t pass.', fa: 'با اینکه سخت درس خواند، قبول نشد.' },
      { en: 'Despite the heavy traffic, we arrived on time.', fa: 'با وجود ترافیک سنگین، سر وقت رسیدیم.' },
      { en: 'I was tired. However, I kept studying.', fa: 'خسته بودم. با این حال، به درس خواندن ادامه دادم.' },
    ],
    speak: { en: 'Although English is difficult, I enjoy learning it.', fa: 'با اینکه انگلیسی دشوار است، از یادگیری‌اش لذت می‌برم.' },
  },
  {
    id: 'b2-u2-l3', unitId: 'b2-u2', courseId: 'b2', titleFa: 'مرور سطح B2', titleEn: 'B2 Review', subtitleFa: 'سنجش جامع ساختارهای پیشرفته',
    type: 'review', cefr: 'B2', estimatedMinutes: 8, xp: 38, sortOrder: 2, tags: ['review'],
    vocab: ['efficient', 'significant', 'negotiate', 'assumption', 'evidence', 'break the ice'],
    sentences: [
      { en: 'The benefits of spaced repetition have been demonstrated by research.', fa: 'مزایای تکرار فاصله‌دار در پژوهش‌ها نشان داده شده است.' },
      { en: 'If she had planned better, she wouldn’t have missed the deadline.', fa: 'اگر بهتر برنامه‌ریزی کرده بود، مهلت را از دست نمی‌داد.' },
    ],
  },

  // ═══════════════════════════════ C1 · Unit 1 ═══════════════════════════════
  {
    id: 'c1-u1-l1', unitId: 'c1-u1', courseId: 'c1', titleFa: 'واژگان اندیشهٔ پیچیده', titleEn: 'Vocabulary for Complex Thought', subtitleFa: 'صفت‌ها و افعال دقیق برای بیان ایده‌های ظریف',
    type: 'visual', cefr: 'C1', estimatedMinutes: 10, xp: 40, sortOrder: 0, tags: ['advanced'],
    vocab: ['articulate', 'coherent', 'compelling', 'meticulous', 'pragmatic', 'resilient', 'versatile', 'profound', 'subtle', 'ambiguous'],
    sentences: [
      { en: 'She is an articulate speaker who explains complex ideas simply.', fa: 'او گوینده‌ای فصیح است که ایده‌های پیچیده را ساده توضیح می‌دهد.' },
      { en: 'There is a subtle difference between “say” and “tell”.', fa: 'تفاوت ظریفی بین say و tell وجود دارد.' },
      { en: 'Learning a second language has a profound effect on the brain.', fa: 'یادگیری زبان دوم تأثیر عمیقی بر مغز دارد.' },
    ],
    speak: { en: 'A coherent argument needs clear evidence and a logical structure.', fa: 'یک استدلال منسجم به شواهد روشن و ساختار منطقی نیاز دارد.' },
  },
  {
    id: 'c1-u1-l2', unitId: 'c1-u1', courseId: 'c1', titleFa: 'افعال تحلیلی', titleEn: 'Analytical Verbs', subtitleFa: 'دقیق‌تر نوشتن و استدلال کردن',
    type: 'visual', cefr: 'C1', estimatedMinutes: 10, xp: 40, sortOrder: 1, tags: ['advanced'],
    vocab: ['deteriorate', 'exacerbate', 'mitigate', 'advocate', 'scrutinize', 'streamline', 'leverage', 'alleviate', 'corroborate'],
    sentences: [
      { en: 'Short daily reviews mitigate forgetting.', fa: 'مرورهای کوتاه روزانه فراموشی را کاهش می‌دهند.' },
      { en: 'Several studies corroborate the benefits of immersion.', fa: 'چندین پژوهش مزایای غوطه‌وری را تأیید می‌کند.' },
      { en: 'Many teachers advocate learning through context.', fa: 'بسیاری از معلمان از یادگیری در بافت حمایت می‌کنند.' },
    ],
    speak: { en: 'We should leverage technology to mitigate the effects of forgetting.', fa: 'باید از فناوری بهره ببریم تا اثرات فراموشی را کاهش دهیم.' },
  },
  {
    id: 'c1-u1-l3', unitId: 'c1-u1', courseId: 'c1', titleFa: 'ساختارهای رسمی', titleEn: 'Formal Structures', subtitleFa: 'وجه التزامی، موصولی پیشرفته و مکاشفه‌ای',
    type: 'grammar', cefr: 'C1', estimatedMinutes: 10, xp: 42, sortOrder: 2, tags: ['subjunctive'],
    vocab: ['artificial', 'unprecedented', 'viable', 'tangible'],
    grammarSlug: 'subjunctive-formal',
    sentences: [
      { en: 'The doctor recommended that she rest for a week.', fa: 'پزشک توصیه کرد که او یک هفته استراحت کند.' },
      { en: 'It is essential that every learner review regularly.', fa: 'ضروری است که هر زبان‌آموزی به‌طور منظم مرور کند.' },
      { en: 'The manager insisted that the report be sent today.', fa: 'مدیر اصرار کرد که گزارش امروز ارسال شود.' },
    ],
    speak: { en: 'It is essential that we clarify the objectives before we begin.', fa: 'ضروری است که پیش از شروع، اهداف را روشن کنیم.' },
  },
  {
    id: 'c1-u1-l4', unitId: 'c1-u1', courseId: 'c1', titleFa: 'تأکید و بلاغت', titleEn: 'Emphasis and Rhetoric', subtitleFa: 'ساختارهای شکافته، وارونگی و وابسته‌ها',
    type: 'grammar', cefr: 'C1', estimatedMinutes: 10, xp: 42, sortOrder: 3, tags: ['cleft'],
    vocab: ['eloquent', 'candid', 'diligent', 'nuanced', 'skeptical', 'daunting', 'paramount'],
    grammarSlug: 'cleft-sentences',
    sentences: [
      { en: 'It was her kindness that impressed me most.', fa: 'این مهربانی او بود که بیشتر از همه مرا تحت تأثیر قرار داد.' },
      { en: 'What I like about this city is its calm atmosphere.', fa: 'آنچه دربارهٔ این شهر دوست دارم فضای آرام آن است.' },
      { en: 'Never have I seen such a beautiful sunset.', fa: 'هرگز چنین غروب زیبایی ندیده‌ام.' },
    ],
    speak: { en: 'What I need most is more speaking practice with native speakers.', fa: 'بیشتر از همه به تمرین گفتاری بیشتر با بومی‌زبان‌ها نیاز دارم.' },
  },

  // ═══════════════════════════════ C1 · Unit 2 ═══════════════════════════════
  {
    id: 'c1-u2-l1', unitId: 'c1-u2', courseId: 'c1', titleFa: 'نگارش آکادمیک', titleEn: 'Academic Writing', subtitleFa: 'عبارت‌های وابسته و انسجام متن',
    type: 'grammar', cefr: 'C1', estimatedMinutes: 10, xp: 42, sortOrder: 0, tags: ['academic'],
    vocab: ['evidence', 'perspective', 'strategy', 'assumption', 'consequence'],
    grammarSlug: 'participle-clauses',
    sentences: [
      { en: 'Feeling tired, she decided to go to bed early.', fa: 'چون خسته بود، تصمیم گرفت زود بخوابد.' },
      { en: 'Written in simple English, the book is perfect for beginners.', fa: 'این کتاب که به انگلیسی ساده نوشته شده برای مبتدی‌ها عالی است.' },
      { en: 'Having completed the course, he received a certificate.', fa: 'پس از تکمیل دوره، گواهی‌نامه دریافت کرد.' },
    ],
    speak: { en: 'Having analyzed the data, the researchers reached a clear conclusion.', fa: 'پس از تحلیل داده‌ها، پژوهشگران به نتیجه‌ای روشن رسیدند.' },
  },
  {
    id: 'c1-u2-l2', unitId: 'c1-u2', courseId: 'c1', titleFa: 'حدس و ارزیابی در گذشته', titleEn: 'Speculating about the Past', subtitleFa: 'must have, should have, could have',
    type: 'grammar', cefr: 'C1', estimatedMinutes: 10, xp: 42, sortOrder: 1, tags: ['modals'],
    vocab: ['arguably', 'notably', 'plausible'],
    grammarSlug: 'modals-past-speculation',
    sentences: [
      { en: 'She must have missed the train.', fa: 'حتماً قطار را از دست داده است.' },
      { en: 'You should have told me earlier.', fa: 'باید زودتر به من می‌گفتی.' },
      { en: 'They can’t have finished the project so quickly.', fa: 'نمی‌شود پروژه را به این سرعت تمام کرده باشند.' },
    ],
    speak: { en: 'I should have started learning English years ago.', fa: 'باید سال‌ها پیش یادگیری انگلیسی را شروع می‌کردم.' },
  },
  {
    id: 'c1-u2-l3', unitId: 'c1-u2', courseId: 'c1', titleFa: 'مرور سطح C1', titleEn: 'C1 Review', subtitleFa: 'سنجش جامع زبان آکادمیک و حرفه‌ای',
    type: 'review', cefr: 'C1', estimatedMinutes: 9, xp: 45, sortOrder: 2, tags: ['review'],
    vocab: ['articulate', 'mitigate', 'corroborate', 'nuanced', 'unprecedented'],
    sentences: [
      { en: 'It is essential that the argument be supported by evidence.', fa: 'ضروری است که استدلال با شواهد پشتیبانی شود.' },
      { en: 'Not only did she apologize, but she also offered a solution.', fa: 'نه‌تنها عذرخواهی کرد، بلکه راه‌حلی هم ارائه داد.' },
    ],
  },

  // ═══════════════════════════════ C2 · Unit 1 ═══════════════════════════════
  {
    id: 'c2-u1-l1', unitId: 'c2-u1', courseId: 'c2', titleFa: 'واژگان سطح تسلط', titleEn: 'Mastery Vocabulary', subtitleFa: 'واژه‌های دقیق و کم‌کاربرد برای بیان ظرافت‌ها',
    type: 'visual', cefr: 'C2', estimatedMinutes: 10, xp: 45, sortOrder: 0, tags: ['mastery'],
    vocab: ['quintessential', 'ubiquitous', 'ephemeral', 'serendipity', 'idiosyncrasy', 'unequivocal', 'reticent', 'magnanimous', 'scrupulous', 'tenacious', 'astute', 'tacit', 'insidious'],
    sentences: [
      { en: 'English is ubiquitous on the internet.', fa: 'انگلیسی در اینترنت همه‌جا حاضر است.' },
      { en: 'Tenacious learners reach fluency despite setbacks.', fa: 'زبان‌آموزان سرسخت با وجود موانع به روانی می‌رسند.' },
      { en: 'There was a tacit agreement to speak only English in class.', fa: 'توافق ناگفته‌ای بود که در کلاس فقط انگلیسی صحبت شود.' },
    ],
    speak: { en: 'Her unequivocal answer left no room for doubt.', fa: 'پاسخ قطعی او جایی برای شک باقی نگذاشت.' },
  },
  {
    id: 'c2-u1-l2', unitId: 'c2-u1', courseId: 'c2', titleFa: 'وارونگی و امتیازدهی پیشرفته', titleEn: 'Advanced Inversion and Concession', subtitleFa: 'ساختارهای ادبی و نوشتار رسمی سطح C2',
    type: 'grammar', cefr: 'C2', estimatedMinutes: 10, xp: 48, sortOrder: 1, tags: ['inversion'],
    vocab: ['juxtapose', 'obfuscate', 'corroborate', 'albeit', 'notwithstanding'],
    grammarSlug: 'inversion-advanced-idiomatic',
    sentences: [
      { en: 'Under no circumstances should you lend your account to anyone.', fa: 'تحت هیچ شرایطی نباید حسابت را به کسی بدهی.' },
      { en: 'So convincing was his presentation that everyone voted for it.', fa: 'ارائهٔ او آن‌قدر قانع‌کننده بود که همه به آن رأی دادند.' },
      { en: 'Not until much later did I understand what she meant.', fa: 'تا مدت‌ها بعد نفهمیدم منظورش چه بود.' },
    ],
    speak: { en: 'Not only did the plan succeed, but it also changed the way we work.', fa: 'نه‌تنها طرح موفق شد، بلکه روش کار ما را هم تغییر داد.' },
  },
  {
    id: 'c2-u1-l3', unitId: 'c2-u1', courseId: 'c2', titleFa: 'گفتمان و انسجام', titleEn: 'Discourse and Cohesion', subtitleFa: 'نشانگرهای گفتمان برای نوشتار و گفتار منسجم',
    type: 'grammar', cefr: 'C2', estimatedMinutes: 10, xp: 48, sortOrder: 2, tags: ['discourse'],
    vocab: ['eloquent', 'profound', 'subtle', 'ambiguous'],
    grammarSlug: 'discourse-cohesion',
    sentences: [
      { en: 'The plan has several advantages. Nonetheless, it carries some risks.', fa: 'این طرح مزایای زیادی دارد. با این حال، ریسک‌هایی هم دارد.' },
      { en: 'In hindsight, we should have tested the system more thoroughly.', fa: 'با نگاه به گذشته، باید سیستم را دقیق‌تر آزمایش می‌کردیم.' },
      { en: 'By and large, the feedback from learners has been positive.', fa: 'در مجموع، بازخورد زبان‌آموزان مثبت بوده است.' },
    ],
    speak: { en: 'All things considered, the benefits outweigh the drawbacks.', fa: 'با در نظر گرفتن همه‌چیز، مزایا بر معایب می‌چربد.' },
  },
];

// ───────────────────────────── Section builder ─────────────────────────────

export interface LessonSection {
  kind: string;
  payload: Record<string, unknown>;
  sortOrder: number;
}

function splitWords(sentence: string): string[] {
  return sentence.replace(/([.,!?;:])/g, ' $1 ').split(/\s+/).filter(Boolean);
}

/** Deterministic pseudo-shuffle so builds are reproducible. */
function seededShuffle<T>(arr: T[], seed: number): T[] {
  const a = [...arr];
  let s = seed;
  for (let i = a.length - 1; i > 0; i--) {
    s = (s * 9301 + 49297) % 233280;
    const j = Math.floor((s / 233280) * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function hashStr(str: string): number {
  let h = 0;
  for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) % 100000;
  return h;
}

function vocabCardPayload(v: VocabSeed) {
  return {
    word: v.word,
    ipa: v.ipa,
    meaningFa: v.meaningFa,
    exampleEn: v.exampleEn,
    exampleFa: v.exampleFa,
    imageKey: v.imageKey,
    level: v.level,
    partOfSpeech: v.pos,
    synonyms: v.synonyms ?? [],
    antonyms: v.antonyms ?? [],
    audioText: v.word,
  };
}

/**
 * Expand a LessonSeed into concrete interactive sections.
 * Order: intro → vocab cards → image choice → listening → sentence building →
 * grammar note → fill-blank → speaking → dialogue → outro.
 */
export function buildSections(lesson: LessonSeed): LessonSection[] {
  const sections: LessonSection[] = [];
  let order = 0;
  const add = (kind: string, payload: Record<string, unknown>) => sections.push({ kind, payload, sortOrder: order++ });

  const vocab = lesson.vocab.map((w) => getVocab(w)).filter(Boolean) as VocabSeed[];
  const grammar = lesson.grammarSlug ? getGrammarTopic(lesson.grammarSlug) : undefined;

  add('info', {
    titleFa: `به درس «${lesson.titleFa}» خوش آمدی`,
    bodyFa:
      `در این درس ${vocab.length} واژهٔ کلیدی، ${lesson.sentences.length} ساختار جمله` +
      (grammar ? ` و گرامر «${grammar.titleFa}»` : '') +
      ' را از طریق تصویر، صدا و تمرین یاد می‌گیری. آماده‌ای؟',
  });

  // 1) Vocabulary cards (picture + word + sound)
  for (const v of vocab.slice(0, 6)) {
    add('vocab_card', vocabCardPayload(v));
  }

  // 2) Image → word choice (choose the picture that matches the English word)
  for (const v of vocab.slice(0, 4)) {
    const others = seededShuffle(
      vocab.filter((o) => o.word !== v.word),
      hashStr(v.word),
    ).slice(0, 2);
    const distractors = others.length >= 2 ? others : VOCAB_FALLBACK_DISTRACTORS(v, vocab);
    const options = seededShuffle(
      [v, ...distractors].map((o) => ({ word: o.word, imageKey: o.imageKey })),
      hashStr(v.word + 'opt'),
    );
    add('image_choose', {
      prompt: 'کدام تصویر با این واژه مطابقت دارد؟',
      target: { word: v.word, imageKey: v.imageKey, meaningFa: v.meaningFa },
      options,
      answerIndex: options.findIndex((o) => o.word === v.word),
      explanationFa: `${v.word} یعنی «${v.meaningFa}».`,
    });
  }

  // 3) Listening → choose the word you hear
  for (const v of vocab.slice(0, 3)) {
    const pool = seededShuffle([...vocab, ...listeningDistractors(v.level)].filter((o) => o.word !== v.word), hashStr(v.word + 'listen'));
    const distractors = pool.slice(0, 2);
    const options = seededShuffle([v.word, ...distractors.map((d) => d.word)], hashStr(v.word + 'lopt'));
    add('listen_choose', {
      prompt: 'به صدا گوش بده و واژه‌ای را که می‌شنوی انتخاب کن.',
      audioText: v.word,
      options,
      answerIndex: options.indexOf(v.word),
      translationFa: v.meaningFa,
      explanationFa: `${v.word} /${v.ipa}/ یعنی «${v.meaningFa}».`,
    });
  }

  // 4) Build the sentence
  for (const s of lesson.sentences.slice(0, 3)) {
    const tokens = splitWords(s.en);
    const shuffled = seededShuffle(tokens, hashStr(s.en));
    // ensure not already in the correct order
    if (shuffled.join(' ') === tokens.join(' ')) shuffled.reverse();
    add('build_sentence', {
      promptFa: 'واژه‌ها را مرتب کن تا جملهٔ درست ساخته شود.',
      translation: s.fa,
      tokens: shuffled,
      answer: tokens,
      explanationFa: `جملهٔ درست: «${s.en}»`,
    });
  }

  // 5) Grammar note (discovery-style)
  if (grammar) {
    add('grammar_note', {
      slug: grammar.slug,
      titleFa: grammar.titleFa,
      titleEn: grammar.titleEn,
      summaryFa: grammar.summaryFa,
      rules: grammar.rules.slice(0, 4),
      examples: grammar.examples.slice(0, 3),
      commonErrors: grammar.commonErrors.slice(0, 2),
    });
    // fill in the blank from the grammar questions
    for (const gq of grammar.questions.slice(0, 2)) {
      const options = seededShuffle(gq.options, hashStr(gq.prompt));
      add('fill_blank', {
        sentence: gq.prompt,
        promptFa: gq.promptFa || 'گزینهٔ درست را انتخاب کن.',
        options,
        answerIndex: options.indexOf(gq.answer),
        explanationFa: gq.explanationFa,
      });
    }
  } else if (lesson.sentences.length) {
    // fill blank on the first sentence by hiding a keyword
    const s = lesson.sentences[0];
    const tokens = splitWords(s.en);
    const hideIdx = tokens.findIndex((t) => t.length > 3 && /^[A-Za-z]+$/.test(t));
    if (hideIdx >= 0) {
      const answer = tokens[hideIdx];
      const sentence = tokens.map((t, i) => (i === hideIdx ? '___' : t)).join(' ').replace(/ ([.,!?;:])/g, '$1');
      const distractors = seededShuffle(
        ['never', 'always', 'very', 'many'].filter((d) => d !== answer.toLowerCase()),
        hashStr(s.en + 'blank'),
      ).slice(0, 3);
      const options = seededShuffle([answer, ...distractors], hashStr(s.en + 'bopt'));
      add('fill_blank', {
        sentence,
        promptFa: 'جای خالی را با گزینهٔ درست کامل کن.',
        options,
        answerIndex: options.indexOf(answer),
        explanationFa: `جملهٔ کامل: «${s.en}» — ${s.fa}`,
      });
    }
  }

  // 6) Dialogue (read + listen)
  if (lesson.dialogue?.length) {
    add('dialogue', {
      titleFa: 'گفتگوی نمونه',
      lines: lesson.dialogue,
      tipFa: 'ابتدا به گفتگو گوش بده، سپس هر نقش را با صدای بلند تکرار کن.',
    });
  }

  // 7) Speaking practice
  const speak = lesson.speak || lesson.sentences[lesson.sentences.length - 1];
  if (speak) {
    add('speak', {
      text: speak.en,
      translationFa: speak.fa,
      tipFa: /th/i.test(speak.en)
        ? 'صدای th را با قرار دادن نوک زبان بین دندان‌ها تلفظ کن.'
        : /w/i.test(speak.en)
          ? 'در صدای /w/ لب‌ها را گرد کن.'
          : 'اول آرام گوش بده، بعد با همان لحن تکرار کن (Shadowing).',
    });
  }

  add('info', {
    titleFa: 'درس تمام شد! 🎉',
    bodyFa: 'واژه‌های این درس به صف مرور هوشمند اضافه شدند و بر اساس عملکردت، برنامهٔ فردا به‌روز شد.',
  });

  return sections;
}

const DISTRACTOR_POOL: VocabSeed[] = [
  getVocab('book')!, getVocab('water')!, getVocab('city')!, getVocab('happy')!, getVocab('table')!,
  getVocab('friend')!, getVocab('school')!, getVocab('sun')!, getVocab('phone')!, getVocab('apple')!,
];

function VOCAB_FALLBACK_DISTRACTORS(v: VocabSeed, vocab: VocabSeed[]): VocabSeed[] {
  const pool = [...vocab, ...DISTRACTOR_POOL].filter((o) => o.word !== v.word);
  const unique = new Map<string, VocabSeed>();
  for (const p of pool) if (!unique.has(p.word) && p.imageKey !== v.imageKey) unique.set(p.word, p);
  return [...unique.values()].slice(0, 2);
}

function listeningDistractors(_level: string): VocabSeed[] {
  return DISTRACTOR_POOL;
}

/** Extra questions used for topic quizzes / final exams (derived from vocab + grammar). */
export function buildQuizFromLesson(lesson: LessonSeed): Array<{
  kind: string; skill: string; cefr: string; prompt: string; promptFa: string;
  options: string[]; answer: string; explanationFa: string; audioText?: string;
}> {
  const out: Array<{ kind: string; skill: string; cefr: string; prompt: string; promptFa: string; options: string[]; answer: string; explanationFa: string; audioText?: string }> = [];
  const vocab = lesson.vocab.map((w) => getVocab(w)).filter(Boolean) as VocabSeed[];

  for (const v of vocab.slice(0, 3)) {
    const others = seededShuffle(VOCABULARY_POOL().filter((o) => o.word !== v.word && o.imageKey !== v.imageKey), hashStr(v.word + 'quiz')).slice(0, 3);
    const options = seededShuffle([v.meaningFa, ...others.map((o) => o.meaningFa)], hashStr(v.word + 'qopt'));
    out.push({
      kind: 'mcq', skill: 'vocab', cefr: lesson.cefr,
      prompt: `معنی واژهٔ «${v.word}» کدام است؟`,
      promptFa: 'معنی درست را انتخاب کن',
      options, answer: v.meaningFa,
      explanationFa: `${v.word} /${v.ipa}/ یعنی «${v.meaningFa}». مثال: ${v.exampleEn}`,
    });
  }
  for (const v of vocab.slice(2, 4)) {
    const options = seededShuffle([v.word, ...seededShuffle(VOCABULARY_POOL().filter((o) => o.word !== v.word), hashStr(v.word + 'lq')).slice(0, 3).map((o) => o.word)], hashStr(v.word + 'lqopt'));
    out.push({
      kind: 'listen', skill: 'listening', cefr: lesson.cefr,
      prompt: 'به صدا گوش بده و واژهٔ درست را انتخاب کن.',
      promptFa: 'کدام واژه را شنیدی؟',
      options, answer: v.word,
      audioText: v.word,
      explanationFa: `${v.word} یعنی «${v.meaningFa}».`,
    });
  }
  if (lesson.grammarSlug) {
    const g = getGrammarTopic(lesson.grammarSlug);
    if (g) {
      for (const q of g.questions.slice(0, 2)) {
        out.push({
          kind: 'mcq', skill: 'grammar', cefr: lesson.cefr,
          prompt: q.prompt, promptFa: q.promptFa || 'گزینهٔ درست را انتخاب کن',
          options: seededShuffle(q.options, hashStr(q.prompt + 'gq')),
          answer: q.answer, explanationFa: q.explanationFa,
        });
      }
    }
  }
  return out;
}

function VOCABULARY_POOL(): VocabSeed[] {
  return VOCABULARY;
}

export function getLessonSeed(id: string): LessonSeed | undefined {
  return LESSONS.find((l) => l.id === id);
}
