'use client';

import { useState, useEffect, useCallback } from 'react';
import { Plus, Trash2, ArrowUp, ArrowDown, Save, X, Eye, EyeOff, ListChecks } from 'lucide-react';
import { apiGet, apiPost } from '@/lib/client-api';
import { useToast } from '@/components/toast';
import { Modal, Spinner } from '@/components/ui';
import { toPersianDigits } from '@/lib/persian';
import { cn } from '@/lib/utils';

export interface SectionDraft {
  id?: number;
  kind: string;
  payload: Record<string, unknown>;
}

export interface KindField {
  key: string;
  labelFa: string;
  type: 'text' | 'textarea' | 'number' | 'select' | 'switch' | 'list' | 'json';
  options?: string[];
  placeholder?: string;
  required?: boolean;
}

export interface KindInfo {
  kind: string;
  labelFa: string;
  descriptionFa: string;
  graded: boolean;
  fields: KindField[];
}

const KIND_ICON: Record<string, string> = {
  info: '📘', vocab_card: '🃏', image_choose: '🖼️', listen_choose: '🎧', build_sentence: '🧩',
  grammar_note: '📐', fill_blank: '✏️', dialogue: '💬', speak: '🎙️',
};

/** Read/write a possibly dotted field key on a payload object. */
function getPath(obj: Record<string, unknown>, key: string): unknown {
  if (!key.includes('.')) return obj[key];
  return key.split('.').reduce<unknown>((acc, part) => (acc && typeof acc === 'object' ? (acc as Record<string, unknown>)[part] : undefined), obj);
}

function setPath(obj: Record<string, unknown>, key: string, value: unknown): Record<string, unknown> {
  if (!key.includes('.')) return { ...obj, [key]: value };
  const [head, ...rest] = key.split('.');
  const child = (obj[head] && typeof obj[head] === 'object' ? obj[head] : {}) as Record<string, unknown>;
  return { ...obj, [head]: setPath(child, rest.join('.'), value) };
}

function defaultPayload(kind: string): Record<string, unknown> {
  switch (kind) {
    case 'info': return { titleFa: '', bodyFa: '' };
    case 'vocab_card': return { word: '', ipa: '', meaningFa: '', imageKey: 'sparkles', exampleEn: '', exampleFa: '' };
    case 'image_choose': return { prompt: 'کدام تصویر با این واژه مطابقت دارد؟', target: { word: '', imageKey: 'sparkles', meaningFa: '' }, options: [{ word: '', imageKey: 'sparkles' }, { word: '', imageKey: 'sparkles' }], answerIndex: 0, explanationFa: '' };
    case 'listen_choose': return { prompt: 'به صدا گوش بده و واژه‌ای را که می‌شنوی انتخاب کن.', audioText: '', options: ['', ''], answerIndex: 0, translationFa: '', explanationFa: '' };
    case 'build_sentence': return { promptFa: 'واژه‌ها را مرتب کن تا جملهٔ درست ساخته شود.', translation: '', tokens: [], answer: [], explanationFa: '' };
    case 'grammar_note': return { titleFa: '', titleEn: '', summaryFa: '', rules: [], examples: [], commonErrors: [] };
    case 'fill_blank': return { sentence: '', promptFa: 'جای خالی را با گزینهٔ درست کامل کن.', options: ['', ''], answerIndex: 0, explanationFa: '' };
    case 'dialogue': return { titleFa: 'گفتگوی نمونه', lines: [{ speaker: 'A', en: '', fa: '' }], tipFa: '' };
    case 'speak': return { text: '', translationFa: '', tipFa: '' };
    default: return {};
  }
}

/** Convert an arbitrary payload value to editable text for JSON/object fields. */
function pretty(v: unknown): string {
  try { return JSON.stringify(v ?? null, null, 2); } catch { return ''; }
}

function parseLoose(text: string): { ok: true; value: unknown } | { ok: false } {
  try { return { ok: true, value: JSON.parse(text) }; } catch { return { ok: false }; }
}

interface Props {
  open: boolean;
  lessonId: string | null;
  lessonTitle?: string;
  onClose: () => void;
  onSaved?: () => void;
}

/**
 * Lesson-section editor — lets an admin add, remove, reorder and edit every
 * section of a lesson (all 9 kinds), validating payloads live against the
 * same rules the server enforces (`src/lib/cms.ts`).
 */
export function SectionEditorModal({ open, lessonId, lessonTitle, onClose, onSaved }: Props) {
  const { success, error: toastError } = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [sections, setSections] = useState<SectionDraft[]>([]);
  const [kinds, setKinds] = useState<KindInfo[]>([]);
  const [active, setActive] = useState<number>(0);
  const [adding, setAdding] = useState(false);
  const [rawMode, setRawMode] = useState(false);
  const [rawText, setRawText] = useState('{}');
  const [rawErr, setRawErr] = useState('');

  const load = useCallback(async () => {
    if (!lessonId) return;
    setLoading(true);
    try {
      const d = await apiGet<{ sections: Array<{ id: number; kind: string; payload: Record<string, unknown> }>; kinds: KindInfo[] }>(`/api/admin/courses?lessonId=${encodeURIComponent(lessonId)}`);
      setSections(d.sections.map((s) => ({ id: s.id, kind: s.kind, payload: s.payload })));
      setKinds(d.kinds || []);
      setActive(0);
    } catch (e) {
      toastError('خطا', e instanceof Error ? e.message : '');
    } finally {
      setLoading(false);
    }
  }, [lessonId, toastError]);

  useEffect(() => { if (open && lessonId) load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [open, lessonId]);

  const kindInfo = (kind: string): KindInfo | undefined => kinds.find((k) => k.kind === kind);
  const current = sections[active];

  useEffect(() => {
    if (rawMode && current) { setRawText(pretty(current.payload)); setRawErr(''); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rawMode, active]);

  const updatePayload = (key: string, value: unknown) => {
    setSections((list) => list.map((s, i) => (i === active ? { ...s, payload: setPath(s.payload, key, value) } : s)));
  };

  const move = (i: number, dir: -1 | 1) => {
    const j = i + dir;
    if (j < 0 || j >= sections.length) return;
    setSections((list) => { const copy = [...list]; [copy[i], copy[j]] = [copy[j], copy[i]]; return copy; });
    setActive((a) => (a === i ? j : a === j ? i : a));
  };

  const remove = (i: number) => {
    setSections((list) => list.filter((_, idx) => idx !== i));
    setActive((a) => Math.max(0, a >= i ? a - 1 : a));
  };

  const add = (kind: string) => {
    setSections((list) => [...list, { kind, payload: defaultPayload(kind) }]);
    setActive(sections.length);
    setAdding(false);
  };

  const applyRaw = () => {
    const parsed = parseLoose(rawText);
    if (!parsed.ok || !parsed.value || typeof parsed.value !== 'object' || Array.isArray(parsed.value)) {
      setRawErr('JSON معتبر نیست (باید یک شیء باشد).');
      return;
    }
    setSections((list) => list.map((s, i) => (i === active ? { ...s, payload: parsed.value as Record<string, unknown> } : s)));
    setRawErr('');
  };

  const save = async () => {
    if (!lessonId) return;
    if (!sections.length) { toastError('ناقص', 'درس باید حداقل یک بخش داشته باشد.'); return; }
    setSaving(true);
    try {
      const res = await apiPost<{ sections: number }>('/api/admin/courses', { action: 'update-sections', id: lessonId, sections });
      success('بخش‌های درس ذخیره شد', `${toPersianDigits(res.sections)} بخش`);
      onSaved?.();
      onClose();
    } catch (e) {
      toastError('خطا در ذخیرهٔ بخش‌ها', e instanceof Error ? e.message : '');
    } finally {
      setSaving(false);
    }
  };

  const renderField = (f: KindField) => {
    if (!current) return null;
    const info = kindInfo(current.kind);
    const value = getPath(current.payload, f.key);
    if (f.type === 'textarea') {
      return (
        <div key={f.key}>
          <label className="label">{f.labelFa}{f.required ? ' *' : ''}</label>
          <textarea value={String(value ?? '')} onChange={(e) => updatePayload(f.key, e.target.value)} rows={3} className="input resize-none" placeholder={f.placeholder} />
        </div>
      );
    }
    if (f.type === 'number') {
      return (
        <div key={f.key}>
          <label className="label">{f.labelFa}{f.required ? ' *' : ''}</label>
          <input type="number" min={0} value={Number(value ?? 0)} onChange={(e) => updatePayload(f.key, Number(e.target.value))} className="input" />
        </div>
      );
    }
    if (f.type === 'list') {
      const arr = Array.isArray(value) ? (value as unknown[]).map(String) : [];
      return (
        <div key={f.key}>
          <label className="label">{f.labelFa}{f.required ? ' *' : ''} <span className="text-[10px] font-normal text-[var(--fg-subtle)]">(هر خط یک مورد)</span></label>
          <textarea value={arr.join('\n')} onChange={(e) => updatePayload(f.key, e.target.value.split('\n').map((x) => x.trim()).filter((x) => x.length > 0))} rows={Math.min(6, Math.max(2, arr.length + 1))} className="input resize-none font-mono text-xs" placeholder={f.placeholder} />
        </div>
      );
    }
    if (f.type === 'json') {
      const text = pretty(value);
      return (
        <div key={f.key}>
          <label className="label">{f.labelFa}{f.required ? ' *' : ''} <span className="text-[10px] font-normal text-[var(--fg-subtle)]">(JSON)</span></label>
          <JsonField initial={text} onValid={(v) => updatePayload(f.key, v)} onInvalid={() => {}} />
        </div>
      );
    }
    if (f.type === 'select') {
      return (
        <div key={f.key}>
          <label className="label">{f.labelFa}</label>
          <select value={String(value ?? '')} onChange={(e) => updatePayload(f.key, e.target.value)} className="input">
            {(f.options || []).map((o) => <option key={o} value={o}>{o}</option>)}
          </select>
        </div>
      );
    }
    return (
      <div key={f.key}>
        <label className="label">{f.labelFa}{f.required ? ' *' : ''}</label>
        <input value={String(value ?? '')} onChange={(e) => updatePayload(f.key, e.target.value)} className={cn('input', f.key.toLowerCase().endsWith('en') || ['word', 'ipa', 'audioText', 'sentence', 'text', 'target.word'].includes(f.key) ? 'en' : '')} dir={['word', 'ipa', 'audioText', 'sentence', 'text', 'target.word', 'titleEn'].includes(f.key) ? 'ltr' : 'rtl'} placeholder={f.placeholder} />
      </div>
    );
  };

  return (
    <Modal open={open} onClose={onClose} title={`ویرایش بخش‌های درس${lessonTitle ? ` «${lessonTitle}»` : ''}`} size="xl">
      {loading ? (
        <div className="grid place-items-center py-16"><Spinner className="h-7 w-7 text-brand-500" /></div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-[260px_1fr]">
          {/* Section list */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold text-[var(--fg-muted)]">{toPersianDigits(sections.length)} بخش</p>
              <button onClick={() => setAdding((v) => !v)} className="btn-soft btn-sm"><Plus className="h-3.5 w-3.5" /> افزودن</button>
            </div>
            {adding ? (
              <div className="space-y-1 rounded-xl border border-dashed bg-[var(--bg-soft)] p-2">
                {kinds.map((k) => (
                  <button key={k.kind} onClick={() => add(k.kind)} className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-right text-xs transition hover:bg-[var(--bg)]">
                    <span>{KIND_ICON[k.kind] || '•'}</span>
                    <span className="flex-1 font-bold">{k.labelFa}</span>
                    {k.graded ? <span className="badge bg-brand-500/10 text-[9px] text-brand-600 dark:text-brand-300">نمره‌دار</span> : null}
                  </button>
                ))}
                <button onClick={() => setAdding(false)} className="btn-ghost btn-sm w-full"><X className="h-3.5 w-3.5" /> بستن</button>
              </div>
            ) : null}
            <div className="max-h-[52vh] space-y-1.5 overflow-y-auto">
              {sections.map((s, i) => {
                const info = kindInfo(s.kind);
                return (
                  <div key={`${s.id ?? 'new'}-${i}`} className={cn('rounded-xl border p-2 transition', i === active ? 'border-brand-500 bg-brand-500/5' : 'border-transparent bg-[var(--bg-soft)]')}>
                    <button onClick={() => { setActive(i); setRawMode(false); }} className="flex w-full items-start gap-2 text-right">
                      <span className="mt-0.5 text-sm">{KIND_ICON[s.kind] || '•'}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-xs font-bold">{toPersianDigits(i + 1)}. {info?.labelFa || s.kind}</span>
                        <span className="block truncate text-[10px] text-[var(--fg-muted)]">{String(getPath(s.payload, 'titleFa') || getPath(s.payload, 'word') || getPath(s.payload, 'text') || getPath(s.payload, 'prompt') || getPath(s.payload, 'sentence') || '—')}</span>
                      </span>
                      {info?.graded ? <ListChecks className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-500" /> : null}
                    </button>
                    <div className="mt-1.5 flex items-center gap-1">
                      <button onClick={() => move(i, -1)} disabled={i === 0} className="grid h-6 w-6 place-items-center rounded-md bg-[var(--bg)] text-[var(--fg-muted)] disabled:opacity-30" title="بالا"><ArrowUp className="h-3 w-3" /></button>
                      <button onClick={() => move(i, 1)} disabled={i === sections.length - 1} className="grid h-6 w-6 place-items-center rounded-md bg-[var(--bg)] text-[var(--fg-muted)] disabled:opacity-30" title="پایین"><ArrowDown className="h-3 w-3" /></button>
                      <button onClick={() => remove(i)} className="grid h-6 w-6 place-items-center rounded-md bg-rose-500/10 text-rose-500" title="حذف"><Trash2 className="h-3 w-3" /></button>
                    </div>
                  </div>
                );
              })}
              {sections.length === 0 ? <p className="p-3 text-center text-[11px] text-[var(--fg-muted)]">بخشی وجود ندارد. یک بخش اضافه کن.</p> : null}
            </div>
          </div>

          {/* Editor */}
          <div className="min-w-0">
            {current ? (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[var(--bg-soft)] px-3 py-2">
                  <div>
                    <p className="text-sm font-bold">{KIND_ICON[current.kind]} {kindInfo(current.kind)?.labelFa || current.kind}</p>
                    <p className="text-[11px] text-[var(--fg-muted)]">{kindInfo(current.kind)?.descriptionFa}</p>
                  </div>
                  <button onClick={() => { setRawMode((v) => !v); setRawErr(''); }} className="btn-ghost btn-sm">
                    {rawMode ? <><EyeOff className="h-3.5 w-3.5" /> فرم</> : <><Eye className="h-3.5 w-3.5" /> JSON خام</>}
                  </button>
                </div>

                {rawMode ? (
                  <div className="space-y-2">
                    <textarea value={rawText} onChange={(e) => setRawText(e.target.value)} rows={16} className="input resize-none font-mono text-xs" dir="ltr" />
                    {rawErr ? <p className="text-[11px] font-bold text-rose-500">{rawErr}</p> : null}
                    <button onClick={applyRaw} className="btn-soft btn-sm">اعمال JSON</button>
                  </div>
                ) : (
                  <div className="grid gap-3 sm:grid-cols-2">
                    {(kindInfo(current.kind)?.fields || [{ key: 'payload', labelFa: 'داده', type: 'json' as const }]).map((f) => (
                      <div key={f.key} className={f.type === 'textarea' || f.type === 'json' || f.type === 'list' ? 'sm:col-span-2' : ''}>
                        {renderField(f)}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="grid h-full place-items-center rounded-xl border border-dashed p-8 text-center text-xs text-[var(--fg-muted)]">
                یک بخش را انتخاب کن یا با «افزودن» بخش جدید بساز.
              </div>
            )}
          </div>

          <div className="flex flex-wrap gap-2 border-t pt-3 lg:col-span-2">
            <button onClick={onClose} className="btn-ghost flex-1">انصراف</button>
            <button onClick={save} disabled={saving} className="btn-primary flex-1">
              {saving ? <Spinner className="h-4 w-4" /> : <Save className="h-4 w-4" />} ذخیرهٔ بخش‌های درس
            </button>
          </div>
        </div>
      )}
    </Modal>
  );
}

/** JSON textarea that only pushes upward when the text parses. */
function JsonField({ initial, onValid, onInvalid }: { initial: string; onValid: (v: unknown) => void; onInvalid: () => void }) {
  const [text, setText] = useState(initial);
  const [bad, setBad] = useState(false);
  useEffect(() => { setText(initial); setBad(false); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [initial]);
  return (
    <div>
      <textarea
        value={text}
        rows={Math.min(10, Math.max(3, text.split('\n').length))}
        onChange={(e) => {
          const v = e.target.value;
          setText(v);
          const parsed = parseLoose(v);
          if (parsed.ok) { setBad(false); onValid(parsed.value); } else { setBad(true); onInvalid(); }
        }}
        className={cn('input resize-none font-mono text-xs', bad && 'border-rose-500')}
        dir="ltr"
      />
      {bad ? <p className="mt-1 text-[10px] font-bold text-rose-500">JSON نامعتبر است — تا اصلاح نشود ذخیره نمی‌شود.</p> : null}
    </div>
  );
}
