/** Client-safe helpers (no server imports). */

export function dailyPlanIcon(kind: string): string {
  switch (kind) {
    case 'review': return 'rotate-ccw';
    case 'lesson': return 'book-open';
    case 'grammar': return 'spell-check';
    case 'conversation': return 'messages-square';
    case 'pronunciation': return 'audio-lines';
    case 'story': return 'book';
    case 'quiz': return 'list-checks';
    case 'placement': return 'target';
    default: return 'sparkles';
  }
}

export function planKindLabel(kind: string): string {
  switch (kind) {
    case 'review': return 'مرور';
    case 'lesson': return 'درس';
    case 'grammar': return 'گرامر';
    case 'conversation': return 'مکالمه';
    case 'pronunciation': return 'تلفظ';
    case 'story': return 'داستان';
    case 'quiz': return 'تمرین';
    case 'placement': return 'تعیین سطح';
    default: return 'فعالیت';
  }
}

export function skillLabel(skill: string): string {
  const map: Record<string, string> = {
    vocab: 'واژگان', grammar: 'گرامر', listening: 'شنیداری', speaking: 'گفتاری', reading: 'درک مطلب', pronunciation: 'تلفظ', writing: 'نوشتاری',
  };
  return map[skill] || skill;
}

/** Normalize English sentence for comparison (strip punctuation/case). */
export function normalizeSentence(text: string): string {
  return text.toLowerCase().replace(/[.,!?;:'"]/g, '').replace(/\s+/g, ' ').trim();
}

/** Shuffle array client-side (Fisher-Yates). */
export function clientShuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function scoreColor(score: number): string {
  if (score >= 85) return '#12b98f';
  if (score >= 70) return '#4562f0';
  if (score >= 50) return '#f59e0b';
  return '#ef4444';
}

export function scoreLabelFa(score: number): string {
  if (score >= 90) return 'فوق‌العاده';
  if (score >= 80) return 'عالی';
  if (score >= 65) return 'خوب';
  if (score >= 50) return 'قابل قبول';
  return 'نیاز به تمرین';
}

/** Best available English TTS voice preference order (client-side heuristic). */
export const PREFERRED_VOICE_HINTS = ['Google US English', 'Samantha', 'Microsoft Aria', 'Microsoft Jenny', 'Daniel', 'Alex'];
