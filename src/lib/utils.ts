import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}

export function round(n: number, digits = 0): number {
  const f = 10 ** digits;
  return Math.round(n * f) / f;
}

export function pct(n: number, total: number): number {
  if (!total) return 0;
  return clamp(Math.round((n / total) * 100), 0, 100);
}

export function uid(prefix = ''): string {
  const rand = Math.random().toString(36).slice(2, 9);
  return `${prefix}${Date.now().toString(36)}${rand}`;
}

export function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function sample<T>(arr: T[], n: number): T[] {
  return shuffle(arr).slice(0, n);
}

export function pick<T>(arr: T[], seed?: number): T {
  if (seed === undefined) return arr[Math.floor(Math.random() * arr.length)];
  return arr[Math.abs(Math.floor(seed)) % arr.length];
}

export function truncate(s: string, len: number): string {
  if (s.length <= len) return s;
  return s.slice(0, len - 1) + '…';
}

export function formatMinutes(mins: number): string {
  const m = Math.round(mins);
  if (m < 60) return `${m} دقیقه`;
  const h = Math.floor(m / 60);
  const r = m % 60;
  return r ? `${h} ساعت و ${r} دقیقه` : `${h} ساعت`;
}

export function dateKey(d: Date | string): string {
  const date = typeof d === 'string' ? new Date(d) : d;
  return date.toISOString().slice(0, 10);
}

export function addDays(date: Date, days: number): Date {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

/** Returns dates (YYYY-MM-DD) for the last N days, oldest first. */
export function lastNDays(n: number, from: Date = new Date()): string[] {
  const out: string[] = [];
  for (let i = n - 1; i >= 0; i--) out.push(dateKey(addDays(from, -i)));
  return out;
}

/** Map English CEFR codes to display labels. */
export const CEFR_LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'] as const;
export type Cefr = (typeof CEFR_LEVELS)[number];

export const CEFR_META: Record<Cefr, { fa: string; en: string; color: string; gradient: string; descFa: string }> = {
  A1: {
    fa: 'مبتدی',
    en: 'Beginner',
    color: '#12b98f',
    gradient: 'from-emerald-400 to-teal-500',
    descFa: 'اولین کلمات و جمله‌های ساده برای معرفی خود و موقعیت‌های روزمره',
  },
  A2: {
    fa: 'پایه',
    en: 'Elementary',
    color: '#0ea5e9',
    gradient: 'from-sky-400 to-blue-500',
    descFa: 'گفتگو دربارهٔ خانواده، خرید، کارهای روزانه و سفرهای کوتاه',
  },
  B1: {
    fa: 'میانی',
    en: 'Intermediate',
    color: '#4562f0',
    gradient: 'from-indigo-400 to-blue-600',
    descFa: 'بیان نظر، توصیف تجربه‌ها و مدیریت مکالمات آشنا در کار و تحصیل',
  },
  B2: {
    fa: 'میانی بالا',
    en: 'Upper Intermediate',
    color: '#8b5cf6',
    gradient: 'from-violet-400 to-purple-600',
    descFa: 'گفتگوی روان و دقیق دربارهٔ موضوعات متنوع و نوشتن متون پیچیده',
  },
  C1: {
    fa: 'پیشرفته',
    en: 'Advanced',
    color: '#ec4899',
    gradient: 'from-pink-400 to-rose-600',
    descFa: 'استفادهٔ انعطاف‌پذیر و مؤثر از زبان برای اهداف اجتماعی، تحصیلی و حرفه‌ای',
  },
  C2: {
    fa: 'تسلط کامل',
    en: 'Mastery',
    color: '#f59e0b',
    gradient: 'from-amber-400 to-orange-500',
    descFa: 'درک و بیان effortless تقریباً هر آنچه می‌شنود یا می‌خواند',
  },
};

export function levelIndex(level: string): number {
  const i = CEFR_LEVELS.indexOf(level as Cefr);
  return i < 0 ? 0 : i;
}

export function nextLevel(level: string): Cefr | null {
  const i = levelIndex(level);
  return i < CEFR_LEVELS.length - 1 ? CEFR_LEVELS[i + 1] : null;
}

export function prevLevel(level: string): Cefr | null {
  const i = levelIndex(level);
  return i > 0 ? CEFR_LEVELS[i - 1] : null;
}

export const SKILL_META: Record<string, { fa: string; icon: string; color: string }> = {
  vocab: { fa: 'واژگان', icon: 'languages', color: '#4562f0' },
  grammar: { fa: 'گرامر', icon: 'spell-check', color: '#8b5cf6' },
  listening: { fa: 'شنیداری', icon: 'headphones', color: '#0ea5e9' },
  speaking: { fa: 'گفتاری', icon: 'mic', color: '#12b98f' },
  reading: { fa: 'درک مطلب', icon: 'book-open', color: '#f59e0b' },
  pronunciation: { fa: 'تلفظ', icon: 'audio-lines', color: '#ec4899' },
  writing: { fa: 'نوشتاری', icon: 'pen-line', color: '#f97316' },
};

export const SKILLS = ['vocab', 'grammar', 'listening', 'speaking', 'reading', 'pronunciation'] as const;
export type Skill = (typeof SKILLS)[number];
