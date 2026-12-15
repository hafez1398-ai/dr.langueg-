/**
 * Persian-language utilities — numbers, characters, half-space (نیم‌فاصله) and text normalization.
 * All user-facing Persian strings should pass through these helpers where relevant.
 */

const FA_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
const AR_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];

/** Convert Western digits in a string to Persian digits. */
export function toPersianDigits(input: string | number): string {
  return String(input).replace(/[0-9]/g, (d) => FA_DIGITS[Number(d)]);
}

/** Convert Persian/Arabic digits to Western digits (for parsing & storage). */
export function toEnglishDigits(input: string | number): string {
  let s = String(input);
  FA_DIGITS.forEach((d, i) => {
    s = s.replaceAll(d, String(i));
  });
  AR_DIGITS.forEach((d, i) => {
    s = s.replaceAll(d, String(i));
  });
  return s;
}

/** Format a number with thousand separators and Persian digits. */
export function formatFaNumber(n: number): string {
  return toPersianDigits(n.toLocaleString('en-US'));
}

/** Parse a numeric string that may contain Persian digits. Returns NaN when invalid. */
export function parseLocalizedNumber(input: string | number | null | undefined): number {
  if (input === null || input === undefined) return NaN;
  const cleaned = toEnglishDigits(String(input)).replace(/[,\s٬]/g, '').trim();
  if (cleaned === '') return NaN;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : NaN;
}

/**
 * Normalize Persian text:
 *  - Arabic ي/ك → Persian ی/ک
 *  - remove tatweel (ـ)
 *  - convert Arabic diacritics/hez to standard
 *  - normalize ZWNJ and spaces
 */
export function normalizePersian(text: string): string {
  if (!text) return '';
  let s = text;
  // Arabic variants → Persian
  s = s.replace(/ي/g, 'ی').replace(/ى/g, 'ی').replace(/ك/g, 'ک').replace(/ة/g, 'ه').replace(/أ|إ|ٱ/g, 'ا').replace(/ؤ/g, 'و');
  // Arabic-Indic digits → Persian
  AR_DIGITS.forEach((d, i) => {
    s = s.replaceAll(d, FA_DIGITS[i]);
  });
  // Remove tatweel & harakat
  s = s.replace(/[\u0640\u064B-\u0652\u0670]/g, '');
  // Normalize ZWNJ spacing: remove spaces around ZWNJ
  s = s.replace(/\s*\u200c\s*/g, '\u200c');
  // Collapse multiple spaces
  s = s.replace(/[ \t]+/g, ' ');
  return s.trim();
}

/**
 * Apply common half-space (نیم‌فاصله) rules to Persian text:
 *  - می/نمی prefixes → می‌ / نمی‌
 *  - ها plural suffix on long words
 *  - تر/ترین comparative suffixes
 *  - common compound words
 */
export function applyHalfSpaces(text: string): string {
  let s = normalizePersian(text);
  const rules: Array<[RegExp, string]> = [
    [/(^|\s)(ن?می)\s+(?=[آ-ی])/g, '$1$2\u200c'],
    [/([آ-ی])ها(ی|یی|یم|یت|یش|یمان|یتان|یشان)?(?=\s|$|[،.!؟:؛])/g, '$1\u200cها$2'],
    [/([آ-ی])تر(ین)?(?=\s|$|[،.!؟:؛])/g, '$1\u200cتر$2'],
    [/([آ-ی])های(?=\s|$|[،.!؟:؛])/g, '$1\u200cهای'],
    [/(^|\s)به\s+(?![\u0600-\u06FF]{1,2}\s)(?=[آ-ی]{3,})/g, '$1به\u200c'],
    [/بی\s+(?=[آ-ی]{3,})/g, 'بی\u200c'],
    [/(^|\s)هم\s+(?=[آ-ی]{3,})/g, '$1هم\u200c'],
  ];
  for (const [re, rep] of rules) s = s.replace(re, rep);
  return s;
}

/** Simple heuristic: does a string contain Persian characters? */
export function isPersian(text: string): boolean {
  return /[\u0600-\u06FF]/.test(text);
}

/** English letter ratio — used to guess whether a learner replied in English. */
export function englishRatio(text: string): number {
  const letters = text.replace(/[^A-Za-z\u0600-\u06FF]/g, '');
  if (!letters.length) return 0;
  const en = (letters.match(/[A-Za-z]/g) || []).length;
  return en / letters.length;
}

/** Convert English number words to a human Persian list style ("۳ مورد"). */
export function faList(items: string[]): string {
  if (items.length === 0) return '';
  if (items.length === 1) return items[0];
  return items.slice(0, -1).join('، ') + ' و ' + items[items.length - 1];
}

/** Persian ordinal names for questions/sections. */
export function faOrdinal(n: number): string {
  const words = ['اول', 'دوم', 'سوم', 'چهارم', 'پنجم', 'ششم', 'هفتم', 'هشتم', 'نهم', 'دهم'];
  if (n >= 1 && n <= words.length) return words[n - 1];
  return `${toPersianDigits(n)}م`;
}

/** Relative time in Persian ("۲ ساعت پیش"). */
export function timeAgoFa(date: Date | string): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  const diff = Math.max(0, Date.now() - d.getTime());
  const min = Math.floor(diff / 60000);
  if (min < 1) return 'همین حالا';
  if (min < 60) return `${toPersianDigits(min)} دقیقه پیش`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${toPersianDigits(h)} ساعت پیش`;
  const days = Math.floor(h / 24);
  if (days < 30) return `${toPersianDigits(days)} روز پیش`;
  const months = Math.floor(days / 30);
  return `${toPersianDigits(months)} ماه پیش`;
}

/** Format a date as a Persian-friendly date using the Gregorian calendar with Persian digits. */
export function formatFaDate(date: Date | string, opts: Intl.DateTimeFormatOptions = { month: 'long', day: 'numeric' }): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  try {
    return new Intl.DateTimeFormat('fa-IR-u-ca-persian', opts).format(d);
  } catch {
    return d.toISOString().slice(0, 10);
  }
}

/** Weekday name in Persian for a YYYY-MM-DD key. */
export function weekdayFa(dayKey: string): string {
  try {
    const d = new Date(dayKey + 'T12:00:00Z');
    return new Intl.DateTimeFormat('fa-IR', { weekday: 'short' }).format(d);
  } catch {
    return dayKey;
  }
}

/** Compact short date "۱۲ آذر" for charts. */
export function shortDateFa(dayKey: string): string {
  try {
    const d = new Date(dayKey + 'T12:00:00Z');
    return new Intl.DateTimeFormat('fa-IR-u-ca-persian', { month: 'numeric', day: 'numeric' }).format(d);
  } catch {
    return dayKey;
  }
}
