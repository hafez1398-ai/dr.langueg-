/**
 * LINGUA AI — Gamification, plans and tutor quick-prompts
 */
export const ACHIEVEMENTS = [
  { id: 'first-steps', titleFa: 'اولین قدم', descriptionFa: 'اولین فعالیت یادگیری خود را کامل کردی.', icon: 'footprints', xp: 10, conditionKind: 'lessons_completed', conditionValue: 1, sortOrder: 0 },
  { id: 'placement-done', titleFa: 'سطح‌شناس', descriptionFa: 'آزمون تعیین سطح هوشمند را کامل کردی.', icon: 'target', xp: 20, conditionKind: 'placement_done', conditionValue: 1, sortOrder: 1 },
  { id: 'five-lessons', titleFa: 'پنج درس', descriptionFa: 'پنج درس را کامل کردی.', icon: 'book-open-check', xp: 25, conditionKind: 'lessons_completed', conditionValue: 5, sortOrder: 2 },
  { id: 'twenty-lessons', titleFa: 'دانش‌آموز کوشا', descriptionFa: 'بیست درس را کامل کردی.', icon: 'graduation-cap', xp: 50, conditionKind: 'lessons_completed', conditionValue: 20, sortOrder: 3 },
  { id: 'vocab-25', titleFa: 'واژه‌آموز', descriptionFa: '۲۵ واژه را به واژگانت اضافه کردی.', icon: 'languages', xp: 20, conditionKind: 'vocab_learned', conditionValue: 25, sortOrder: 4 },
  { id: 'vocab-100', titleFa: 'گنجینهٔ واژگان', descriptionFa: '۱۰۰ واژه را یاد گرفتی.', icon: 'library', xp: 50, conditionKind: 'vocab_learned', conditionValue: 100, sortOrder: 5 },
  { id: 'master-20', titleFa: 'بیست واژهٔ تسلط‌یافته', descriptionFa: '۲۰ واژه را به مرحلهٔ تسلط رساندی.', icon: 'gem', xp: 40, conditionKind: 'vocab_mastered', conditionValue: 20, sortOrder: 6 },
  { id: 'streak-3', titleFa: 'سه روز پیوسته', descriptionFa: 'سه روز پیاپی تمرین کردی.', icon: 'flame', xp: 15, conditionKind: 'streak_days', conditionValue: 3, sortOrder: 7 },
  { id: 'streak-7', titleFa: 'هفتهٔ آتشین', descriptionFa: 'هفت روز پیاپی تمرین کردی.', icon: 'flame', xp: 35, conditionKind: 'streak_days', conditionValue: 7, sortOrder: 8 },
  { id: 'streak-30', titleFa: 'استمرار طلایی', descriptionFa: 'سی روز پیاپی تمرین کردی.', icon: 'crown', xp: 100, conditionKind: 'streak_days', conditionValue: 30, sortOrder: 9 },
  { id: 'first-conversation', titleFa: 'اولین مکالمه', descriptionFa: 'اولین جلسهٔ مکالمهٔ خود را کامل کردی.', icon: 'messages-square', xp: 25, conditionKind: 'conversations', conditionValue: 1, sortOrder: 10 },
  { id: 'ten-conversations', titleFa: 'مکالمه‌گر', descriptionFa: '۱۰ جلسهٔ مکالمه را کامل کردی.', icon: 'mic', xp: 60, conditionKind: 'conversations', conditionValue: 10, sortOrder: 11 },
  { id: 'pronunciation-10', titleFa: 'تمرین تلفظ', descriptionFa: '۱۰ تمرین تلفظ انجام دادی.', icon: 'audio-lines', xp: 20, conditionKind: 'pronunciation', conditionValue: 10, sortOrder: 12 },
  { id: 'first-story', titleFa: 'قصه‌خوان', descriptionFa: 'اولین داستان را کامل خواندی.', icon: 'book-open', xp: 20, conditionKind: 'stories', conditionValue: 1, sortOrder: 13 },
  { id: 'all-stories', titleFa: 'کتابخانهٔ داستان', descriptionFa: 'همهٔ داستان‌ها را کامل کردی.', icon: 'library', xp: 60, conditionKind: 'stories', conditionValue: 5, sortOrder: 14 },
  { id: 'xp-500', titleFa: 'پانصد امتیاز', descriptionFa: '۵۰۰ امتیاز تجربه جمع کردی.', icon: 'star', xp: 30, conditionKind: 'xp_total', conditionValue: 500, sortOrder: 15 },
  { id: 'xp-2000', titleFa: 'دو هزار امتیاز', descriptionFa: '۲۰۰۰ امتیاز تجربه جمع کردی.', icon: 'sparkles', xp: 80, conditionKind: 'xp_total', conditionValue: 2000, sortOrder: 16 },
  { id: 'grammar-5', titleFa: 'گرامردان', descriptionFa: '۵ موضوع گرامری را تمرین کردی.', icon: 'spell-check', xp: 25, conditionKind: 'grammar_topics', conditionValue: 5, sortOrder: 17 },
  { id: 'accuracy-80', titleFa: 'دقت بالا', descriptionFa: 'دقت پاسخ‌هایت به ۸۰٪ رسید.', icon: 'check-check', xp: 30, conditionKind: 'accuracy', conditionValue: 80, sortOrder: 18 },
];

export const PLANS = [
  { id: 'free', nameFa: 'رایگان', priceToman: 0, durationDays: 0, features: ['همهٔ درس‌های سطح پایه', 'مرور هوشمند واژگان', 'معلم هوشمند (سهمیهٔ روزانه)', '۳ سناریوی مکالمه'], sortOrder: 0 },
  { id: 'pro', nameFa: 'حرفه‌ای', priceToman: 290000, durationDays: 30, features: ['همهٔ سطوح A1 تا C2', 'مکالمهٔ نامحدود با AI', 'تحلیل تلفظ پیشرفته', 'برنامهٔ یادگیری اختصاصی', 'گزارش‌های تحلیلی کامل'], sortOrder: 1 },
  { id: 'premium', nameFa: 'ویژه', priceToman: 590000, durationDays: 90, features: ['همهٔ امکانات حرفه‌ای', 'کلاس‌های گروهی با معلم', 'پشتیبانی اولویت‌دار', 'محتوای تخصصی مشاغل', 'گواهی پایان سطح'], sortOrder: 2 },
];

export const TUTOR_QUICK_PROMPTS = [
  'امروز چه تمرینی برایم مناسب است؟',
  'حال ساده را به فارسی توضیح بده',
  'تفاوت since و for چیست؟',
  'معنی reliable چیست؟',
  'یک جملهٔ انگلیسی می‌نویسم، اصلاحش کن',
  'چطور تلفظ th را درست کنم؟',
  'برای مصاحبهٔ شغلی چه جمله‌هایی یاد بگیرم؟',
  'چطور لغت‌ها را فراموش نکنم؟',
];
