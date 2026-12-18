'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import { BookOpen, Search, Plus, Pencil, Trash2, Save, Eye, EyeOff, Languages, SpellCheck, BookText, AudioLines, Layers, ChevronDown, Check, ListTree, X } from 'lucide-react';
import { apiGet, apiPost } from '@/lib/client-api';
import { useToast } from '@/components/toast';
import { PageHeader, Spinner, Modal, EmptyState, Tabs, LevelBadge } from '@/components/ui';
import { SectionEditorModal } from '@/components/admin/section-editor';
import { toPersianDigits } from '@/lib/persian';
import { cn } from '@/lib/utils';

type ContentType = 'vocab' | 'grammar' | 'story' | 'pronunciation' | 'courses';

interface VocabRow { id: number; word: string; ipa: string; meaningFa: string; definitionEn: string; partOfSpeech: string; exampleEn: string; exampleFa: string; level: string; category: string; imageKey: string; isCustom?: boolean }
interface GrammarRow { id: number; slug: string; titleEn: string; titleFa: string; cefr: string; category: string; summaryFa: string; questionCount?: number; isCustom?: boolean }
interface StoryRow { id: string; titleEn: string; titleFa: string; level: string; summaryFa: string; xp: number; estimatedMinutes: number; isPublished: boolean; isCustom?: boolean }
interface PronRow { id: string; sound: string; category: string; word: string; ipa: string; sentenceEn: string; sentenceFa?: string; tipFa: string; level: string; contrastWord?: string; contrastIpa?: string; isCustom?: boolean }
interface LessonRow { id: string; titleFa: string; titleEn: string; subtitleFa: string; type: string; cefr: string; estimatedMinutes: number; xp: number; sortOrder: number; isPublished: boolean; isCustom?: boolean; sectionCount?: number }
interface UnitRow { id: string; titleFa: string; titleEn: string; descriptionFa: string; icon: string; sortOrder: number; isPublished: boolean; lessons: LessonRow[] }
interface CourseRow { id: string; cefr: string; titleFa: string; titleEn: string; descriptionFa: string; color: string; icon: string; sortOrder: number; isPublished: boolean; units: UnitRow[] }
interface ContentResponse { type: string; total: number; page: number; pages: number; items: Array<Record<string, unknown>> }

const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
const TABS: Array<{ id: ContentType; label: string; icon: React.ReactNode }> = [
  { id: 'vocab', label: 'واژگان', icon: <Languages className="h-4 w-4" /> },
  { id: 'grammar', label: 'گرامر', icon: <SpellCheck className="h-4 w-4" /> },
  { id: 'story', label: 'داستان‌ها', icon: <BookText className="h-4 w-4" /> },
  { id: 'pronunciation', label: 'تلفظ', icon: <AudioLines className="h-4 w-4" /> },
  { id: 'courses', label: 'دوره‌ها و درس‌ها', icon: <Layers className="h-4 w-4" /> },
];

const emptyVocab = { word: '', ipa: '', meaningFa: '', definitionEn: '', partOfSpeech: 'noun', exampleEn: '', exampleFa: '', level: 'A1', category: 'general', imageKey: 'sparkles' };

interface QDraft { prompt: string; promptFa: string; options: string[]; answerIndex: number; explanationFa: string }
const emptyQ = (): QDraft => ({ prompt: '', promptFa: 'گزینهٔ درست را انتخاب کن', options: ['', ''], answerIndex: 0, explanationFa: '' });

interface GrammarForm { titleEn: string; titleFa: string; cefr: string; category: string; summaryFa: string; explanationFa: string; rules: string; questions: QDraft[] }
const emptyGrammar: GrammarForm = { titleEn: '', titleFa: '', cefr: 'A1', category: 'tenses', summaryFa: '', explanationFa: '', rules: '', questions: [] };

interface StoryForm { titleEn: string; titleFa: string; level: string; summaryFa: string; coverKey: string; xp: number; estimatedMinutes: number; isPublished: boolean; paragraphs: Array<{ en: string; fa: string }>; vocab: Array<{ word: string; meaningFa: string }>; questions: QDraft[] }
const emptyStory: StoryForm = { titleEn: '', titleFa: '', level: 'A1', summaryFa: '', coverKey: 'book', xp: 30, estimatedMinutes: 6, isPublished: true, paragraphs: [{ en: '', fa: '' }], vocab: [], questions: [] };

interface PronForm { sound: string; category: string; word: string; ipa: string; sentenceEn: string; sentenceFa: string; tipFa: string; level: string; contrastWord: string; contrastIpa: string }
const emptyPron: PronForm = { sound: '', category: 'consonant', word: '', ipa: '', sentenceEn: '', sentenceFa: '', tipFa: '', level: 'A1', contrastWord: '', contrastIpa: '' };

/** Reusable question-list editor (options as lines, answer index picked by radio). */
function QuestionsEditor({ questions, onChange }: { questions: QDraft[]; onChange: (q: QDraft[]) => void }) {
  const patch = (i: number, p: Partial<QDraft>) => onChange(questions.map((q, idx) => (idx === i ? { ...q, ...p } : q)));
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <label className="label mb-0">سؤال‌ها ({toPersianDigits(questions.length)})</label>
        <button type="button" onClick={() => onChange([...questions, emptyQ()])} className="btn-soft btn-sm"><Plus className="h-3.5 w-3.5" /> سؤال</button>
      </div>
      {questions.map((q, i) => (
        <div key={i} className="space-y-2 rounded-xl border bg-[var(--bg-soft)] p-3">
          <div className="flex items-center justify-between">
            <p className="text-xs font-bold">سؤال {toPersianDigits(i + 1)}</p>
            <button type="button" onClick={() => onChange(questions.filter((_, idx) => idx !== i))} className="grid h-6 w-6 place-items-center rounded-md bg-rose-500/10 text-rose-500"><Trash2 className="h-3 w-3" /></button>
          </div>
          <input value={q.prompt} onChange={(e) => patch(i, { prompt: e.target.value })} className="input en" dir="ltr" placeholder="She ___ a teacher." />
          <input value={q.promptFa} onChange={(e) => patch(i, { promptFa: e.target.value })} className="input" placeholder="صورت فارسی سؤال (اختیاری)" />
          <div className="space-y-1.5">
            {q.options.map((o, oi) => (
              <div key={oi} className="flex items-center gap-2">
                <input type="radio" name={`ans-${i}`} checked={q.answerIndex === oi} onChange={() => patch(i, { answerIndex: oi })} className="h-4 w-4 accent-brand-500" title="پاسخ درست" />
                <input value={o} onChange={(e) => patch(i, { options: q.options.map((x, xi) => (xi === oi ? e.target.value : x)) })} className="input en flex-1" dir="ltr" placeholder={`گزینهٔ ${toPersianDigits(oi + 1)}`} />
                {q.options.length > 2 ? <button type="button" onClick={() => patch(i, { options: q.options.filter((_, xi) => xi !== oi), answerIndex: Math.min(q.answerIndex, q.options.length - 2) })} className="grid h-6 w-6 place-items-center rounded-md bg-[var(--bg)] text-[var(--fg-muted)]"><X className="h-3 w-3" /></button> : null}
              </div>
            ))}
            <button type="button" onClick={() => patch(i, { options: [...q.options, ''] })} className="btn-ghost btn-sm"><Plus className="h-3 w-3" /> گزینه</button>
          </div>
          <input value={q.explanationFa} onChange={(e) => patch(i, { explanationFa: e.target.value })} className="input" placeholder="توضیح پاسخ درست" />
        </div>
      ))}
      {questions.length === 0 ? <p className="rounded-xl border border-dashed p-3 text-center text-[11px] text-[var(--fg-muted)]">سؤالی اضافه نشده است (اختیاری).</p> : null}
    </div>
  );
}

export default function AdminContentPage() {
  const { success, error: toastError } = useToast();
  const [tab, setTab] = useState<ContentType>('vocab');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState<ContentResponse | null>(null);
  const [courses, setCourses] = useState<CourseRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [vocabModal, setVocabModal] = useState<{ open: boolean; editing: VocabRow | null }>({ open: false, editing: null });
  const [vocabForm, setVocabForm] = useState({ ...emptyVocab });
  const [grammarModal, setGrammarModal] = useState<{ open: boolean; editing: GrammarRow | null }>({ open: false, editing: null });
  const [grammarForm, setGrammarForm] = useState<GrammarForm>({ ...emptyGrammar });
  const [storyModal, setStoryModal] = useState<{ open: boolean; editing: StoryRow | null }>({ open: false, editing: null });
  const [storyForm, setStoryForm] = useState<StoryForm>({ ...emptyStory });
  const [pronModal, setPronModal] = useState<{ open: boolean; editing: PronRow | null }>({ open: false, editing: null });
  const [pronForm, setPronForm] = useState<PronForm>({ ...emptyPron });
  const [lessonModal, setLessonModal] = useState<{ open: boolean; editing: LessonRow | null }>({ open: false, editing: null });
  const [lessonForm, setLessonForm] = useState({ titleFa: '', titleEn: '', subtitleFa: '', type: 'visual', cefr: 'A1', estimatedMinutes: 8, xp: 20 });
  const [newLessonFor, setNewLessonFor] = useState<{ unitId: string; courseId: string } | null>(null);
  const [newUnitFor, setNewUnitFor] = useState<string | null>(null);
  const [newUnitName, setNewUnitName] = useState('');
  const [sectionsFor, setSectionsFor] = useState<{ id: string; titleFa: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [openCourse, setOpenCourse] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const load = useCallback(async (opts: { tab?: ContentType; q?: string; page?: number } = {}) => {
    setLoading(true);
    try {
      const t = opts.tab ?? tab;
      if (t === 'courses') {
        const d = await apiGet<{ courses: CourseRow[] }>('/api/admin/courses');
        setCourses(d.courses);
        if (!openCourse && d.courses.length) setOpenCourse(d.courses[0].id);
      } else {
        const p = new URLSearchParams();
        p.set('type', t);
        const qq = opts.q ?? q;
        if (qq.trim()) p.set('q', qq.trim());
        p.set('page', String(opts.page ?? page));
        const d = await apiGet<ContentResponse>(`/api/admin/content?${p.toString()}`);
        setData(d);
      }
    } catch (e) {
      toastError('خطا', e instanceof Error ? e.message : '');
    } finally {
      setLoading(false);
    }
  }, [tab, q, page, openCourse, toastError]);

  useEffect(() => { setPage(1); load({ tab, page: 1 }); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [tab]);

  const onSearch = (v: string) => {
    setQ(v);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => { setPage(1); load({ page: 1, q: v }); }, 350);
  };

  const reload = () => load({});

  // ───── Vocab actions ─────
  const openNewVocab = () => { setVocabForm({ ...emptyVocab }); setVocabModal({ open: true, editing: null }); };
  const openEditVocab = (v: VocabRow) => {
    setVocabForm({ word: v.word, ipa: v.ipa, meaningFa: v.meaningFa, definitionEn: v.definitionEn, partOfSpeech: v.partOfSpeech, exampleEn: v.exampleEn, exampleFa: v.exampleFa, level: v.level, category: v.category, imageKey: v.imageKey });
    setVocabModal({ open: true, editing: v });
  };
  const saveVocab = async () => {
    if (!vocabForm.word.trim() || !vocabForm.meaningFa.trim()) { toastError('ناقص', 'واژه و معنی فارسی الزامی است.'); return; }
    setSaving(true);
    try {
      await apiPost('/api/admin/content', { type: 'vocab', action: vocabModal.editing ? 'update' : 'create', id: vocabModal.editing?.id, data: vocabForm });
      success(vocabModal.editing ? 'واژه به‌روز شد' : 'واژه اضافه شد', vocabForm.word);
      setVocabModal({ open: false, editing: null });
      reload();
    } catch (e) {
      toastError('خطا', e instanceof Error ? e.message : '');
    } finally { setSaving(false); }
  };
  const deleteVocab = async (v: VocabRow) => {
    if (!confirm(`واژهٔ «${v.word}» حذف شود؟`)) return;
    try {
      await apiPost('/api/admin/content', { type: 'vocab', action: 'delete', id: v.id });
      success('واژه حذف شد', v.word);
      reload();
    } catch (e) { toastError('خطا', e instanceof Error ? e.message : ''); }
  };

  // ───── Grammar actions ─────
  const openNewGrammar = () => { setGrammarForm({ ...emptyGrammar, questions: [emptyQ()] }); setGrammarModal({ open: true, editing: null }); };
  const openEditGrammar = async (g: GrammarRow) => {
    setSaving(true);
    try {
      const d = await apiPost<{ item: Record<string, unknown> }>('/api/admin/content', { type: 'grammar', action: 'get', id: g.id });
      const it = d.item;
      const qs = Array.isArray(it.questions) ? (it.questions as Array<Record<string, unknown>>) : [];
      setGrammarForm({
        titleEn: String(it.title_en || ''), titleFa: String(it.title_fa || ''), cefr: String(it.cefr || 'A1'), category: String(it.category || 'tenses'),
        summaryFa: String(it.summary_fa || ''), explanationFa: String(it.explanation_fa || ''),
        rules: Array.isArray(it.rules) ? (it.rules as string[]).join('\n') : '',
        questions: qs.map((qq) => ({ prompt: String(qq.prompt || ''), promptFa: String(qq.promptFa || ''), options: Array.isArray(qq.options) ? (qq.options as string[]).map(String) : ['', ''], answerIndex: Number(qq.answerIndex ?? 0), explanationFa: String(qq.explanationFa || '') })),
      });
      setGrammarModal({ open: true, editing: g });
    } catch (e) { toastError('خطا', e instanceof Error ? e.message : ''); }
    finally { setSaving(false); }
  };
  const saveGrammar = async () => {
    if (!grammarForm.titleFa.trim() || !grammarForm.titleEn.trim()) { toastError('ناقص', 'عنوان فارسی و انگلیسی الزامی است.'); return; }
    for (const qq of grammarForm.questions) {
      if (!qq.prompt.trim() || qq.options.some((o) => !o.trim()) || qq.answerIndex >= qq.options.length) { toastError('ناقص', 'همهٔ سؤال‌ها باید متن، گزینه‌های پرشده و پاسخ درست داشته باشند.'); return; }
    }
    setSaving(true);
    try {
      const payload = {
        titleEn: grammarForm.titleEn, titleFa: grammarForm.titleFa, cefr: grammarForm.cefr, category: grammarForm.category,
        summaryFa: grammarForm.summaryFa, explanationFa: grammarForm.explanationFa,
        rules: grammarForm.rules.split('\n').map((r) => r.trim()).filter(Boolean),
        questions: grammarForm.questions,
      };
      await apiPost('/api/admin/content', { type: 'grammar', action: grammarModal.editing ? 'update' : 'create', id: grammarModal.editing?.id, data: payload });
      success(grammarModal.editing ? 'موضوع گرامری به‌روز شد' : 'موضوع گرامری ساخته شد', grammarForm.titleFa);
      setGrammarModal({ open: false, editing: null });
      reload();
    } catch (e) { toastError('خطا', e instanceof Error ? e.message : ''); }
    finally { setSaving(false); }
  };
  const deleteGrammar = async (g: GrammarRow) => {
    if (!confirm(`موضوع «${g.titleFa}» و سؤال‌هایش حذف شوند؟`)) return;
    try {
      await apiPost('/api/admin/content', { type: 'grammar', action: 'delete', id: g.id });
      success('موضوع گرامری حذف شد', g.titleFa);
      reload();
    } catch (e) { toastError('خطا', e instanceof Error ? e.message : ''); }
  };

  // ───── Story actions ─────
  const openNewStory = () => { setStoryForm({ ...emptyStory, paragraphs: [{ en: '', fa: '' }] }); setStoryModal({ open: true, editing: null }); };
  const openEditStory = async (s: StoryRow) => {
    setSaving(true);
    try {
      const d = await apiPost<{ item: Record<string, unknown> }>('/api/admin/content', { type: 'story', action: 'get', id: s.id });
      const it = d.item;
      setStoryForm({
        titleEn: String(it.title_en || ''), titleFa: String(it.title_fa || ''), level: String(it.level || 'A1'), summaryFa: String(it.summary_fa || ''),
        coverKey: String(it.cover_key || 'book'), xp: Number(it.xp ?? 30), estimatedMinutes: Number(it.estimated_minutes ?? 6), isPublished: Boolean(it.is_published),
        paragraphs: Array.isArray(it.paragraphs) && (it.paragraphs as unknown[]).length ? (it.paragraphs as Array<{ en: string; fa: string }>) : [{ en: '', fa: '' }],
        vocab: Array.isArray(it.vocab) ? (it.vocab as Array<{ word: string; meaningFa: string }>) : [],
        questions: Array.isArray(it.questions) ? (it.questions as Array<Record<string, unknown>>).map((qq) => ({ prompt: String(qq.prompt || ''), promptFa: '', options: Array.isArray(qq.options) ? (qq.options as string[]).map(String) : ['', ''], answerIndex: Number(qq.answerIndex ?? 0), explanationFa: String(qq.explanationFa || '') })) : [],
      });
      setStoryModal({ open: true, editing: s });
    } catch (e) { toastError('خطا', e instanceof Error ? e.message : ''); }
    finally { setSaving(false); }
  };
  const saveStory = async () => {
    const paragraphs = storyForm.paragraphs.filter((p) => p.en.trim());
    if (!storyForm.titleFa.trim() || !storyForm.titleEn.trim() || !paragraphs.length) { toastError('ناقص', 'عنوان‌ها و حداقل یک پاراگراف انگلیسی الزامی است.'); return; }
    for (const qq of storyForm.questions) {
      if (!qq.prompt.trim() || qq.options.some((o) => !o.trim()) || qq.answerIndex >= qq.options.length) { toastError('ناقص', 'سؤال‌های داستان باید متن، گزینه‌های پرشده و پاسخ درست داشته باشند.'); return; }
    }
    setSaving(true);
    try {
      await apiPost('/api/admin/content', {
        type: 'story', action: storyModal.editing ? 'update' : 'create', id: storyModal.editing?.id,
        data: {
          titleEn: storyForm.titleEn, titleFa: storyForm.titleFa, level: storyForm.level, summaryFa: storyForm.summaryFa, coverKey: storyForm.coverKey,
          xp: storyForm.xp, estimatedMinutes: storyForm.estimatedMinutes, isPublished: storyForm.isPublished,
          paragraphs, vocab: storyForm.vocab.filter((v) => v.word.trim()), questions: storyForm.questions.map((qq) => ({ ...qq, explanationFa: qq.explanationFa || '' })),
        },
      });
      success(storyModal.editing ? 'داستان به‌روز شد' : 'داستان ساخته شد', storyForm.titleFa);
      setStoryModal({ open: false, editing: null });
      reload();
    } catch (e) { toastError('خطا', e instanceof Error ? e.message : ''); }
    finally { setSaving(false); }
  };
  const toggleStory = async (s: StoryRow) => {
    try {
      await apiPost('/api/admin/content', { type: 'story', action: 'toggle', id: s.id });
      success(s.isPublished ? 'داستان از انتشار خارج شد' : 'داستان منتشر شد', s.titleFa);
      reload();
    } catch (e) { toastError('خطا', e instanceof Error ? e.message : ''); }
  };
  const deleteStory = async (s: StoryRow) => {
    if (!confirm(`داستان «${s.titleFa}» حذف شود؟ پیشرفت زبان‌آموزان برای این داستان هم حذف می‌شود.`)) return;
    try {
      await apiPost('/api/admin/content', { type: 'story', action: 'delete', id: s.id });
      success('داستان حذف شد', s.titleFa);
      reload();
    } catch (e) { toastError('خطا', e instanceof Error ? e.message : ''); }
  };

  // ───── Pronunciation actions ─────
  const openNewPron = () => { setPronForm({ ...emptyPron }); setPronModal({ open: true, editing: null }); };
  const openEditPron = (p: PronRow) => {
    setPronForm({ sound: p.sound, category: p.category, word: p.word, ipa: p.ipa, sentenceEn: p.sentenceEn || '', sentenceFa: p.sentenceFa || '', tipFa: p.tipFa || '', level: p.level, contrastWord: p.contrastWord || '', contrastIpa: p.contrastIpa || '' });
    setPronModal({ open: true, editing: p });
  };
  const savePron = async () => {
    if (!pronForm.sound.trim() || !pronForm.word.trim()) { toastError('ناقص', 'صدا و واژه الزامی است.'); return; }
    setSaving(true);
    try {
      await apiPost('/api/admin/content', { type: 'pronunciation', action: pronModal.editing ? 'update' : 'create', id: pronModal.editing?.id, data: pronForm });
      success(pronModal.editing ? 'آیتم تلفظ به‌روز شد' : 'آیتم تلفظ اضافه شد', pronForm.word);
      setPronModal({ open: false, editing: null });
      reload();
    } catch (e) { toastError('خطا', e instanceof Error ? e.message : ''); }
    finally { setSaving(false); }
  };
  const deletePron = async (p: PronRow) => {
    if (!confirm(`آیتم تلفظ «${p.word}» حذف شود؟`)) return;
    try {
      await apiPost('/api/admin/content', { type: 'pronunciation', action: 'delete', id: p.id });
      success('آیتم تلفظ حذف شد', p.word);
      reload();
    } catch (e) { toastError('خطا', e instanceof Error ? e.message : ''); }
  };

  // ───── Course actions ─────
  const courseAction = async (body: Record<string, unknown>, msg: string) => {
    try {
      await apiPost('/api/admin/courses', body);
      success(msg);
      await load({ tab: 'courses' });
    } catch (e) { toastError('خطا', e instanceof Error ? e.message : ''); }
  };
  const toggleLesson = (l: LessonRow) => courseAction({ action: 'toggle-lesson', id: l.id }, l.isPublished ? 'درس از انتشار خارج شد' : 'درس منتشر شد');
  const deleteLesson = (l: LessonRow) => { if (confirm(`درس «${l.titleFa}» حذف شود؟ این عمل برگشت‌پذیر نیست.`)) courseAction({ action: 'delete-lesson', id: l.id }, 'درس حذف شد'); };
  const openNewLesson = (unitId: string, courseId: string) => {
    setNewLessonFor({ unitId, courseId });
    setLessonForm({ titleFa: '', titleEn: '', subtitleFa: '', type: 'visual', cefr: 'A1', estimatedMinutes: 8, xp: 20 });
    setLessonModal({ open: true, editing: null });
  };
  const openEditLesson = (l: LessonRow) => {
    setNewLessonFor(null);
    setLessonForm({ titleFa: l.titleFa, titleEn: l.titleEn, subtitleFa: l.subtitleFa, type: l.type, cefr: l.cefr, estimatedMinutes: l.estimatedMinutes, xp: l.xp });
    setLessonModal({ open: true, editing: l });
  };
  const saveLesson = async () => {
    if (!lessonForm.titleFa.trim()) { toastError('ناقص', 'عنوان درس الزامی است.'); return; }
    setSaving(true);
    try {
      if (lessonModal.editing) {
        await apiPost('/api/admin/courses', { action: 'update-lesson', id: lessonModal.editing.id, ...lessonForm, titleEn: lessonForm.titleEn || lessonForm.titleFa });
      } else if (newLessonFor) {
        await apiPost('/api/admin/courses', { action: 'create-lesson', unitId: newLessonFor.unitId, courseId: newLessonFor.courseId, ...lessonForm, titleEn: lessonForm.titleEn || lessonForm.titleFa });
      }
      success(lessonModal.editing ? 'درس به‌روز شد' : 'درس ساخته شد', lessonForm.titleFa);
      setLessonModal({ open: false, editing: null });
      setNewLessonFor(null);
      await load({ tab: 'courses' });
    } catch (e) { toastError('خطا', e instanceof Error ? e.message : ''); }
    finally { setSaving(false); }
  };
  const createUnit = async (courseId: string) => {
    if (!newUnitName.trim()) return;
    await courseAction({ action: 'create-unit', courseId, titleFa: newUnitName.trim(), titleEn: newUnitName.trim() }, 'واحد جدید ساخته شد');
    setNewUnitFor(null); setNewUnitName('');
  };

  const newBtn = (() => {
    if (tab === 'vocab') return { label: 'واژهٔ جدید', onClick: openNewVocab };
    if (tab === 'grammar') return { label: 'موضوع گرامری جدید', onClick: openNewGrammar };
    if (tab === 'story') return { label: 'داستان جدید', onClick: openNewStory };
    if (tab === 'pronunciation') return { label: 'آیتم تلفظ جدید', onClick: openNewPron };
    return null;
  })();

  return (
    <div>
      <PageHeader title="مدیریت محتوا (CMS)" subtitle="واژگان، گرامر، داستان‌ها، تمرین‌های تلفظ و بخش‌های درس‌ها را مدیریت کن" icon={<BookOpen className="h-6 w-6" />} />

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Tabs tabs={TABS.map((t) => ({ id: t.id, label: t.label, icon: t.icon }))} value={tab} onChange={(v) => setTab(v)} />
        {newBtn ? <button onClick={newBtn.onClick} className="btn-primary btn-sm"><Plus className="h-4 w-4" /> {newBtn.label}</button> : null}
      </div>

      {tab !== 'courses' ? (
        <div className="relative mb-4">
          <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--fg-subtle)]" />
          <input value={q} onChange={(e) => onSearch(e.target.value)} className="input pr-10" placeholder={tab === 'vocab' ? 'جستجوی واژه یا معنی…' : tab === 'grammar' ? 'جستجوی موضوع گرامری…' : 'جستجو…'} disabled={tab === 'story' || tab === 'pronunciation'} />
        </div>
      ) : null}

      {loading ? (
        <div className="space-y-2">{Array.from({ length: 6 }).map((_, i) => <div key={i} className="skeleton h-16 rounded-2xl" />)}</div>
      ) : tab === 'vocab' && data ? (
        <>
          <div className="mb-2 text-xs text-[var(--fg-muted)]">{toPersianDigits(data.total)} واژه</div>
          <div className="card overflow-hidden">
            <div className="hidden border-b bg-[var(--bg-soft)] px-4 py-2.5 text-[11px] font-bold text-[var(--fg-muted)] md:grid md:grid-cols-12 md:gap-2">
              <span className="col-span-3">واژه</span><span className="col-span-3">معنی فارسی</span><span className="col-span-1">سطح</span><span className="col-span-3">مثال</span><span className="col-span-2 text-left">عملیات</span>
            </div>
            <div className="divide-y">
              {(data.items as unknown as VocabRow[]).map((v) => (
                <div key={v.id} className="grid gap-2 px-4 py-3 md:grid-cols-12 md:items-center">
                  <div className="col-span-3 min-w-0">
                    <p className="en truncate text-sm font-bold" dir="ltr">{v.word} <span className="text-[11px] font-normal text-[var(--fg-muted)]">/{v.ipa}/</span></p>
                    <p className="text-[10px] text-[var(--fg-muted)]">{v.category} · {v.partOfSpeech}{v.isCustom ? ' · سفارشی' : ''}</p>
                  </div>
                  <p className="col-span-3 truncate text-sm">{v.meaningFa}</p>
                  <div className="col-span-1"><LevelBadge level={v.level} /></div>
                  <p className="en-block col-span-3 truncate text-xs text-[var(--fg-muted)]" dir="ltr">{v.exampleEn}</p>
                  <div className="col-span-2 flex justify-end gap-1.5 md:justify-start">
                    <button onClick={() => openEditVocab(v)} className="grid h-8 w-8 place-items-center rounded-lg bg-brand-500/10 text-brand-600 hover:bg-brand-500/20 dark:text-brand-300" title="ویرایش"><Pencil className="h-3.5 w-3.5" /></button>
                    <button onClick={() => deleteVocab(v)} className="grid h-8 w-8 place-items-center rounded-lg bg-rose-500/10 text-rose-500 hover:bg-rose-500/20" title="حذف"><Trash2 className="h-3.5 w-3.5" /></button>
                  </div>
                </div>
              ))}
            </div>
          </div>
          {data.pages > 1 ? (
            <div className="mt-5 flex items-center justify-center gap-2">
              <button onClick={() => { const p = Math.max(1, page - 1); setPage(p); load({ page: p }); }} disabled={page <= 1} className="btn-ghost btn-sm">قبلی</button>
              <span className="px-3 text-xs font-bold text-[var(--fg-muted)]">صفحهٔ {toPersianDigits(page)} از {toPersianDigits(data.pages)}</span>
              <button onClick={() => { const p = Math.min(data.pages, page + 1); setPage(p); load({ page: p }); }} disabled={page >= data.pages} className="btn-ghost btn-sm">بعدی</button>
            </div>
          ) : null}
        </>
      ) : tab === 'grammar' && data ? (
        <div className="card divide-y overflow-hidden">
          {(data.items as unknown as GrammarRow[]).map((g) => (
            <div key={g.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <LevelBadge level={g.cefr} /><p className="truncate text-sm font-bold">{g.titleFa}</p>
                  {typeof g.questionCount === 'number' ? <span className="badge bg-[var(--bg-soft)] text-[10px] text-[var(--fg-muted)]">{toPersianDigits(g.questionCount)} سؤال</span> : null}
                  {g.isCustom ? <span className="badge bg-violet-500/10 text-[10px] text-violet-600 dark:text-violet-300">سفارشی</span> : null}
                </div>
                <p className="en-block truncate text-xs text-[var(--fg-muted)]" dir="ltr">{g.titleEn} · {g.category} · {g.slug}</p>
                <p className="mt-0.5 truncate text-[11px] text-[var(--fg-muted)]">{g.summaryFa}</p>
              </div>
              <div className="flex items-center gap-1.5">
                <button onClick={() => openEditGrammar(g)} className="btn-soft btn-sm"><Pencil className="h-3.5 w-3.5" /> ویرایش</button>
                <button onClick={() => deleteGrammar(g)} className="grid h-8 w-8 place-items-center rounded-lg bg-rose-500/10 text-rose-500 hover:bg-rose-500/20" title="حذف"><Trash2 className="h-3.5 w-3.5" /></button>
              </div>
            </div>
          ))}
          {data.items.length === 0 ? <p className="p-6 text-center text-xs text-[var(--fg-muted)]">موضوعی پیدا نشد.</p> : null}
        </div>
      ) : tab === 'story' && data ? (
        <div className="space-y-2">
          {(data.items as unknown as StoryRow[]).map((s) => (
            <div key={s.id} className="card flex flex-wrap items-center justify-between gap-3 p-4">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <LevelBadge level={s.level} />
                  <p className="text-sm font-bold">{s.titleFa}</p>
                  <span className={cn('badge text-[10px]', s.isPublished ? 'bg-accent-500/10 text-accent-600 dark:text-accent-400' : 'bg-slate-500/10 text-slate-500')}>{s.isPublished ? 'منتشرشده' : 'پیش‌نویس'}</span>
                  {s.isCustom ? <span className="badge bg-violet-500/10 text-[10px] text-violet-600 dark:text-violet-300">سفارشی</span> : null}
                </div>
                <p className="en-block text-xs text-[var(--fg-muted)]" dir="ltr">{s.titleEn}</p>
                <p className="mt-1 text-[11px] text-[var(--fg-muted)]">{s.summaryFa}</p>
                <p className="mt-1 text-[10px] text-[var(--fg-subtle)]">{toPersianDigits(s.xp)} XP · {toPersianDigits(s.estimatedMinutes)} دقیقه</p>
              </div>
              <div className="flex items-center gap-1.5">
                <button onClick={() => openEditStory(s)} className="btn-soft btn-sm"><Pencil className="h-3.5 w-3.5" /> ویرایش</button>
                <button onClick={() => toggleStory(s)} className={cn('btn btn-sm', s.isPublished ? 'btn-ghost' : 'btn-accent')}>
                  {s.isPublished ? <><EyeOff className="h-3.5 w-3.5" /> خروج از انتشار</> : <><Eye className="h-3.5 w-3.5" /> انتشار</>}
                </button>
                <button onClick={() => deleteStory(s)} className="grid h-8 w-8 place-items-center rounded-lg bg-rose-500/10 text-rose-500 hover:bg-rose-500/20" title="حذف"><Trash2 className="h-3.5 w-3.5" /></button>
              </div>
            </div>
          ))}
          {data.items.length === 0 ? <div className="card p-6 text-center text-xs text-[var(--fg-muted)]">هنوز داستانی ثبت نشده است.</div> : null}
        </div>
      ) : tab === 'pronunciation' && data ? (
        <div className="card divide-y overflow-hidden">
          {(data.items as unknown as PronRow[]).map((p) => (
            <div key={p.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5">
              <div className="min-w-0 flex-1">
                <p className="en text-sm font-bold" dir="ltr">{p.word} <span className="text-[11px] font-normal text-[var(--fg-muted)]">/{p.ipa}/ · {p.sound}</span></p>
                <p className="en-block truncate text-[11px] text-[var(--fg-muted)]" dir="ltr">{p.sentenceEn}</p>
                {p.tipFa ? <p className="mt-0.5 truncate text-[11px] text-[var(--fg-muted)]">{p.tipFa}</p> : null}
              </div>
              <div className="flex items-center gap-1.5">
                <LevelBadge level={p.level} />
                <span className="badge bg-[var(--bg-soft)] text-[10px] text-[var(--fg-muted)]">{p.category}</span>
                <button onClick={() => openEditPron(p)} className="grid h-8 w-8 place-items-center rounded-lg bg-brand-500/10 text-brand-600 hover:bg-brand-500/20 dark:text-brand-300" title="ویرایش"><Pencil className="h-3.5 w-3.5" /></button>
                <button onClick={() => deletePron(p)} className="grid h-8 w-8 place-items-center rounded-lg bg-rose-500/10 text-rose-500 hover:bg-rose-500/20" title="حذف"><Trash2 className="h-3.5 w-3.5" /></button>
              </div>
            </div>
          ))}
          {data.items.length === 0 ? <p className="p-6 text-center text-xs text-[var(--fg-muted)]">آیتمی ثبت نشده است.</p> : null}
        </div>
      ) : tab === 'courses' ? (
        courses.length === 0 ? <EmptyState icon={<Layers className="h-8 w-8" />} title="دوره‌ای وجود ندارد" description="دوره‌ای در پایگاه داده ثبت نشده است." /> : (
        <div className="space-y-3">
          {courses.map((c) => {
            const open = openCourse === c.id;
            return (
              <div key={c.id} className="card overflow-hidden">
                <button onClick={() => setOpenCourse(open ? null : c.id)} className="flex w-full items-center justify-between gap-3 p-4 text-right transition hover:bg-black/[.015] dark:hover:bg-white/[.02]">
                  <div className="flex items-center gap-3">
                    <span className="grid h-10 w-10 place-items-center rounded-xl text-white" style={{ background: c.color }}>
                      <BookOpen className="h-5 w-5" />
                    </span>
                    <div>
                      <div className="flex items-center gap-2"><p className="text-sm font-bold">{c.titleFa}</p><LevelBadge level={c.cefr} /></div>
                      <p className="text-[11px] text-[var(--fg-muted)]">{toPersianDigits(c.units.length)} واحد · {toPersianDigits(c.units.reduce((s, u) => s + u.lessons.length, 0))} درس</p>
                    </div>
                  </div>
                  <ChevronDown className={cn('h-5 w-5 text-[var(--fg-subtle)] transition-transform', open && 'rotate-180')} />
                </button>
                {open ? (
                  <div className="space-y-3 border-t bg-[var(--bg-soft)]/60 p-4">
                    {c.units.map((u) => (
                      <div key={u.id} className="card-soft overflow-hidden">
                        <div className="flex items-center justify-between gap-2 border-b px-3 py-2.5">
                          <div>
                            <p className="text-sm font-bold">{u.titleFa}</p>
                            <p className="text-[11px] text-[var(--fg-muted)]">{u.descriptionFa}</p>
                          </div>
                          <button onClick={() => openNewLesson(u.id, c.id)} className="btn-soft btn-sm"><Plus className="h-3.5 w-3.5" /> درس جدید</button>
                        </div>
                        <div className="divide-y">
                          {u.lessons.map((l) => (
                            <div key={l.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5">
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-2">
                                  <p className={cn('truncate text-xs font-bold', !l.isPublished && 'text-[var(--fg-muted)] line-through')}>{l.titleFa}</p>
                                  {!l.isPublished ? <span className="badge bg-slate-500/10 text-[9px] text-slate-500">پیش‌نویس</span> : null}
                                  {l.isCustom ? <span className="badge bg-violet-500/10 text-[9px] text-violet-600 dark:text-violet-300">سفارشی</span> : null}
                                </div>
                                <p className="en-block truncate text-[10px] text-[var(--fg-muted)]" dir="ltr">{l.id} · {l.type} · {toPersianDigits(l.estimatedMinutes)} دقیقه · {toPersianDigits(l.xp)} XP{typeof l.sectionCount === 'number' ? ` · ${l.sectionCount} sections` : ''}</p>
                              </div>
                              <div className="flex items-center gap-1.5">
                                <button onClick={() => setSectionsFor({ id: l.id, titleFa: l.titleFa })} className="btn-soft btn-sm" title="ویرایش بخش‌ها"><ListTree className="h-3.5 w-3.5" /> بخش‌ها</button>
                                <button onClick={() => openEditLesson(l)} className="grid h-7 w-7 place-items-center rounded-lg bg-brand-500/10 text-brand-600 hover:bg-brand-500/20 dark:text-brand-300" title="ویرایش"><Pencil className="h-3.5 w-3.5" /></button>
                                <button onClick={() => toggleLesson(l)} className="grid h-7 w-7 place-items-center rounded-lg bg-amber-500/10 text-amber-600 hover:bg-amber-500/20" title={l.isPublished ? 'خروج از انتشار' : 'انتشار'}>{l.isPublished ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}</button>
                                <button onClick={() => deleteLesson(l)} className="grid h-7 w-7 place-items-center rounded-lg bg-rose-500/10 text-rose-500 hover:bg-rose-500/20" title="حذف"><Trash2 className="h-3.5 w-3.5" /></button>
                              </div>
                            </div>
                          ))}
                          {u.lessons.length === 0 ? <p className="px-3 py-3 text-[11px] text-[var(--fg-muted)]">درسی در این واحد نیست.</p> : null}
                        </div>
                      </div>
                    ))}
                    {newUnitFor === c.id ? (
                      <div className="flex flex-col gap-2 rounded-xl border border-dashed p-3 sm:flex-row sm:items-center">
                        <input value={newUnitName} onChange={(e) => setNewUnitName(e.target.value)} className="input flex-1" placeholder="عنوان واحد جدید (فارسی)" autoFocus onKeyDown={(e) => { if (e.key === 'Enter') createUnit(c.id); }} />
                        <button onClick={() => createUnit(c.id)} className="btn-primary btn-sm"><Check className="h-4 w-4" /> ساخت واحد</button>
                        <button onClick={() => { setNewUnitFor(null); setNewUnitName(''); }} className="btn-ghost btn-sm">انصراف</button>
                      </div>
                    ) : (
                      <button onClick={() => { setNewUnitFor(c.id); setNewUnitName(''); }} className="btn-soft btn-sm"><Plus className="h-4 w-4" /> افزودن واحد جدید</button>
                    )}
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
        )
      ) : null}

      {/* Vocab modal */}
      <Modal open={vocabModal.open} onClose={() => setVocabModal({ open: false, editing: null })} title={vocabModal.editing ? `ویرایش واژه «${vocabModal.editing.word}»` : 'افزودن واژهٔ جدید'} size="lg">
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div><label className="label">واژهٔ انگلیسی *</label><input value={vocabForm.word} onChange={(e) => setVocabForm((f) => ({ ...f, word: e.target.value }))} className="input en" dir="ltr" /></div>
            <div><label className="label">تلفظ IPA</label><input value={vocabForm.ipa} onChange={(e) => setVocabForm((f) => ({ ...f, ipa: e.target.value }))} className="input en" dir="ltr" placeholder="ˈwɔːtər" /></div>
            <div><label className="label">معنی فارسی *</label><input value={vocabForm.meaningFa} onChange={(e) => setVocabForm((f) => ({ ...f, meaningFa: e.target.value }))} className="input" /></div>
            <div><label className="label">نقش دستوری</label>
              <select value={vocabForm.partOfSpeech} onChange={(e) => setVocabForm((f) => ({ ...f, partOfSpeech: e.target.value }))} className="input">
                {['noun', 'verb', 'adjective', 'adverb', 'preposition', 'phrase', 'pronoun', 'conjunction'].map((p) => <option key={p} value={p}>{p}</option>)}
              </select>
            </div>
            <div className="sm:col-span-2"><label className="label">تعریف انگلیسی</label><input value={vocabForm.definitionEn} onChange={(e) => setVocabForm((f) => ({ ...f, definitionEn: e.target.value }))} className="input en" dir="ltr" /></div>
            <div className="sm:col-span-2"><label className="label">مثال انگلیسی</label><input value={vocabForm.exampleEn} onChange={(e) => setVocabForm((f) => ({ ...f, exampleEn: e.target.value }))} className="input en" dir="ltr" /></div>
            <div className="sm:col-span-2"><label className="label">ترجمهٔ مثال</label><input value={vocabForm.exampleFa} onChange={(e) => setVocabForm((f) => ({ ...f, exampleFa: e.target.value }))} className="input" /></div>
            <div><label className="label">سطح CEFR</label>
              <select value={vocabForm.level} onChange={(e) => setVocabForm((f) => ({ ...f, level: e.target.value }))} className="input">{LEVELS.map((l) => <option key={l} value={l}>{l}</option>)}</select>
            </div>
            <div><label className="label">دسته‌بندی</label><input value={vocabForm.category} onChange={(e) => setVocabForm((f) => ({ ...f, category: e.target.value }))} className="input" placeholder="مثلاً food, travel" /></div>
            <div className="sm:col-span-2"><label className="label">کلید تصویر (ایموجی)</label><input value={vocabForm.imageKey} onChange={(e) => setVocabForm((f) => ({ ...f, imageKey: e.target.value }))} className="input en" dir="ltr" placeholder="water, cat, book …" /></div>
          </div>
          <div className="flex gap-2">
            <button onClick={() => setVocabModal({ open: false, editing: null })} className="btn-ghost flex-1">انصراف</button>
            <button onClick={saveVocab} disabled={saving} className="btn-primary flex-1">{saving ? <Spinner className="h-4 w-4" /> : <Save className="h-4 w-4" />} ذخیره</button>
          </div>
        </div>
      </Modal>

      {/* Grammar modal */}
      <Modal open={grammarModal.open} onClose={() => setGrammarModal({ open: false, editing: null })} title={grammarModal.editing ? `ویرایش «${grammarModal.editing.titleFa}»` : 'موضوع گرامری جدید'} size="xl">
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div><label className="label">عنوان فارسی *</label><input value={grammarForm.titleFa} onChange={(e) => setGrammarForm((f) => ({ ...f, titleFa: e.target.value }))} className="input" /></div>
            <div><label className="label">عنوان انگلیسی *</label><input value={grammarForm.titleEn} onChange={(e) => setGrammarForm((f) => ({ ...f, titleEn: e.target.value }))} className="input en" dir="ltr" /></div>
            <div><label className="label">سطح CEFR</label>
              <select value={grammarForm.cefr} onChange={(e) => setGrammarForm((f) => ({ ...f, cefr: e.target.value }))} className="input">{LEVELS.map((l) => <option key={l} value={l}>{l}</option>)}</select>
            </div>
            <div><label className="label">دسته</label><input value={grammarForm.category} onChange={(e) => setGrammarForm((f) => ({ ...f, category: e.target.value }))} className="input en" dir="ltr" placeholder="tenses, verbs, …" /></div>
            <div className="sm:col-span-2"><label className="label">خلاصه فارسی</label><textarea value={grammarForm.summaryFa} onChange={(e) => setGrammarForm((f) => ({ ...f, summaryFa: e.target.value }))} rows={2} className="input resize-none" /></div>
            <div className="sm:col-span-2"><label className="label">توضیح کامل</label><textarea value={grammarForm.explanationFa} onChange={(e) => setGrammarForm((f) => ({ ...f, explanationFa: e.target.value }))} rows={4} className="input resize-none" /></div>
            <div className="sm:col-span-2"><label className="label">قاعده‌ها <span className="text-[10px] font-normal text-[var(--fg-subtle)]">(هر خط یک قاعده)</span></label><textarea value={grammarForm.rules} onChange={(e) => setGrammarForm((f) => ({ ...f, rules: e.target.value }))} rows={3} className="input resize-none" /></div>
          </div>
          <QuestionsEditor questions={grammarForm.questions} onChange={(qs) => setGrammarForm((f) => ({ ...f, questions: qs }))} />
          <div className="flex gap-2">
            <button onClick={() => setGrammarModal({ open: false, editing: null })} className="btn-ghost flex-1">انصراف</button>
            <button onClick={saveGrammar} disabled={saving} className="btn-primary flex-1">{saving ? <Spinner className="h-4 w-4" /> : <Save className="h-4 w-4" />} ذخیره</button>
          </div>
        </div>
      </Modal>

      {/* Story modal */}
      <Modal open={storyModal.open} onClose={() => setStoryModal({ open: false, editing: null })} title={storyModal.editing ? `ویرایش داستان «${storyModal.editing.titleFa}»` : 'داستان جدید'} size="xl">
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div><label className="label">عنوان فارسی *</label><input value={storyForm.titleFa} onChange={(e) => setStoryForm((f) => ({ ...f, titleFa: e.target.value }))} className="input" /></div>
            <div><label className="label">عنوان انگلیسی *</label><input value={storyForm.titleEn} onChange={(e) => setStoryForm((f) => ({ ...f, titleEn: e.target.value }))} className="input en" dir="ltr" /></div>
            <div><label className="label">سطح</label>
              <select value={storyForm.level} onChange={(e) => setStoryForm((f) => ({ ...f, level: e.target.value }))} className="input">{LEVELS.map((l) => <option key={l} value={l}>{l}</option>)}</select>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div><label className="label">تصویر</label><input value={storyForm.coverKey} onChange={(e) => setStoryForm((f) => ({ ...f, coverKey: e.target.value }))} className="input en" dir="ltr" placeholder="cat" /></div>
              <div><label className="label">XP</label><input type="number" min={0} max={200} value={storyForm.xp} onChange={(e) => setStoryForm((f) => ({ ...f, xp: Number(e.target.value) }))} className="input" /></div>
              <div><label className="label">دقیقه</label><input type="number" min={1} max={120} value={storyForm.estimatedMinutes} onChange={(e) => setStoryForm((f) => ({ ...f, estimatedMinutes: Number(e.target.value) }))} className="input" /></div>
            </div>
            <div className="sm:col-span-2"><label className="label">خلاصه فارسی</label><textarea value={storyForm.summaryFa} onChange={(e) => setStoryForm((f) => ({ ...f, summaryFa: e.target.value }))} rows={2} className="input resize-none" /></div>
            <label className="flex items-center gap-2 text-xs font-bold sm:col-span-2">
              <input type="checkbox" checked={storyForm.isPublished} onChange={(e) => setStoryForm((f) => ({ ...f, isPublished: e.target.checked }))} className="h-4 w-4 accent-brand-500" /> منتشر شود (برای زبان‌آموزان قابل مشاهده باشد)
            </label>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="label mb-0">پاراگراف‌ها ({toPersianDigits(storyForm.paragraphs.length)})</label>
              <button type="button" onClick={() => setStoryForm((f) => ({ ...f, paragraphs: [...f.paragraphs, { en: '', fa: '' }] }))} className="btn-soft btn-sm"><Plus className="h-3.5 w-3.5" /> پاراگراف</button>
            </div>
            {storyForm.paragraphs.map((p, i) => (
              <div key={i} className="space-y-1.5 rounded-xl border bg-[var(--bg-soft)] p-3">
                <div className="flex items-center justify-between"><p className="text-xs font-bold">پاراگراف {toPersianDigits(i + 1)}</p>
                  {storyForm.paragraphs.length > 1 ? <button type="button" onClick={() => setStoryForm((f) => ({ ...f, paragraphs: f.paragraphs.filter((_, idx) => idx !== i) }))} className="grid h-6 w-6 place-items-center rounded-md bg-rose-500/10 text-rose-500"><Trash2 className="h-3 w-3" /></button> : null}
                </div>
                <textarea value={p.en} onChange={(e) => setStoryForm((f) => ({ ...f, paragraphs: f.paragraphs.map((x, xi) => (xi === i ? { ...x, en: e.target.value } : x)) }))} rows={2} className="input resize-none en" dir="ltr" placeholder="English paragraph…" />
                <textarea value={p.fa} onChange={(e) => setStoryForm((f) => ({ ...f, paragraphs: f.paragraphs.map((x, xi) => (xi === i ? { ...x, fa: e.target.value } : x)) }))} rows={2} className="input resize-none" placeholder="ترجمهٔ فارسی (اختیاری)" />
              </div>
            ))}
          </div>

          <QuestionsEditor questions={storyForm.questions} onChange={(qs) => setStoryForm((f) => ({ ...f, questions: qs }))} />

          <div className="flex gap-2">
            <button onClick={() => setStoryModal({ open: false, editing: null })} className="btn-ghost flex-1">انصراف</button>
            <button onClick={saveStory} disabled={saving} className="btn-primary flex-1">{saving ? <Spinner className="h-4 w-4" /> : <Save className="h-4 w-4" />} ذخیره</button>
          </div>
        </div>
      </Modal>

      {/* Pronunciation modal */}
      <Modal open={pronModal.open} onClose={() => setPronModal({ open: false, editing: null })} title={pronModal.editing ? `ویرایش «${pronModal.editing.word}»` : 'آیتم تلفظ جدید'} size="md">
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div><label className="label">صدا *</label><input value={pronForm.sound} onChange={(e) => setPronForm((f) => ({ ...f, sound: e.target.value }))} className="input" placeholder="/θ/ — th" /></div>
            <div><label className="label">دسته</label>
              <select value={pronForm.category} onChange={(e) => setPronForm((f) => ({ ...f, category: e.target.value }))} className="input">
                {['consonant', 'vowel', 'stress', 'intonation'].map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div><label className="label">واژهٔ نمونه *</label><input value={pronForm.word} onChange={(e) => setPronForm((f) => ({ ...f, word: e.target.value }))} className="input en" dir="ltr" placeholder="think" /></div>
            <div><label className="label">آوانگاری IPA</label><input value={pronForm.ipa} onChange={(e) => setPronForm((f) => ({ ...f, ipa: e.target.value }))} className="input en" dir="ltr" placeholder="θɪŋk" /></div>
            <div className="sm:col-span-2"><label className="label">جملهٔ انگلیسی</label><input value={pronForm.sentenceEn} onChange={(e) => setPronForm((f) => ({ ...f, sentenceEn: e.target.value }))} className="input en" dir="ltr" /></div>
            <div className="sm:col-span-2"><label className="label">ترجمهٔ جمله</label><input value={pronForm.sentenceFa} onChange={(e) => setPronForm((f) => ({ ...f, sentenceFa: e.target.value }))} className="input" /></div>
            <div className="sm:col-span-2"><label className="label">نکتهٔ تلفظ</label><textarea value={pronForm.tipFa} onChange={(e) => setPronForm((f) => ({ ...f, tipFa: e.target.value }))} rows={3} className="input resize-none" /></div>
            <div><label className="label">سطح</label>
              <select value={pronForm.level} onChange={(e) => setPronForm((f) => ({ ...f, level: e.target.value }))} className="input">{LEVELS.map((l) => <option key={l} value={l}>{l}</option>)}</select>
            </div>
            <div><label className="label">واژهٔ متضاد</label><input value={pronForm.contrastWord} onChange={(e) => setPronForm((f) => ({ ...f, contrastWord: e.target.value }))} className="input en" dir="ltr" placeholder="sink" /></div>
            <div className="sm:col-span-2"><label className="label">آوانگاری واژهٔ متضاد</label><input value={pronForm.contrastIpa} onChange={(e) => setPronForm((f) => ({ ...f, contrastIpa: e.target.value }))} className="input en" dir="ltr" placeholder="sɪŋk" /></div>
          </div>
          <div className="flex gap-2">
            <button onClick={() => setPronModal({ open: false, editing: null })} className="btn-ghost flex-1">انصراف</button>
            <button onClick={savePron} disabled={saving} className="btn-primary flex-1">{saving ? <Spinner className="h-4 w-4" /> : <Save className="h-4 w-4" />} ذخیره</button>
          </div>
        </div>
      </Modal>

      {/* Lesson modal */}
      <Modal open={lessonModal.open} onClose={() => { setLessonModal({ open: false, editing: null }); setNewLessonFor(null); }} title={lessonModal.editing ? `ویرایش درس «${lessonModal.editing.titleFa}»` : 'ساخت درس جدید'} size="md">
        <div className="space-y-4">
          <div><label className="label">عنوان فارسی *</label><input value={lessonForm.titleFa} onChange={(e) => setLessonForm((f) => ({ ...f, titleFa: e.target.value }))} className="input" /></div>
          <div><label className="label">عنوان انگلیسی</label><input value={lessonForm.titleEn} onChange={(e) => setLessonForm((f) => ({ ...f, titleEn: e.target.value }))} className="input en" dir="ltr" /></div>
          <div><label className="label">زیرعنوان فارسی</label><input value={lessonForm.subtitleFa} onChange={(e) => setLessonForm((f) => ({ ...f, subtitleFa: e.target.value }))} className="input" /></div>
          <div className="grid gap-4 sm:grid-cols-3">
            <div><label className="label">نوع درس</label>
              <select value={lessonForm.type} onChange={(e) => setLessonForm((f) => ({ ...f, type: e.target.value }))} className="input">
                {[['visual', 'تصویری'], ['grammar', 'گرامر'], ['listening', 'شنیداری'], ['speaking', 'گفتاری'], ['review', 'مرور']].map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </div>
            <div><label className="label">سطح</label>
              <select value={lessonForm.cefr} onChange={(e) => setLessonForm((f) => ({ ...f, cefr: e.target.value }))} className="input">{LEVELS.map((l) => <option key={l} value={l}>{l}</option>)}</select>
            </div>
            <div><label className="label">زمان (دقیقه)</label><input type="number" min={2} max={60} value={lessonForm.estimatedMinutes} onChange={(e) => setLessonForm((f) => ({ ...f, estimatedMinutes: Number(e.target.value) }))} className="input" /></div>
          </div>
          <div><label className="label">XP</label><input type="number" min={5} max={200} value={lessonForm.xp} onChange={(e) => setLessonForm((f) => ({ ...f, xp: Number(e.target.value) }))} className="input" /></div>
          {!lessonModal.editing ? <p className="rounded-xl bg-amber-500/10 p-3 text-[11px] leading-6 text-amber-700 dark:text-amber-300">درس جدید با یک بخش مقدماتی ساخته می‌شود؛ بعد از ساخت، با دکمهٔ «بخش‌ها» محتوای تعاملی کامل درس را اضافه کن.</p> : null}
          <div className="flex gap-2">
            <button onClick={() => { setLessonModal({ open: false, editing: null }); setNewLessonFor(null); }} className="btn-ghost flex-1">انصراف</button>
            <button onClick={saveLesson} disabled={saving} className="btn-primary flex-1">{saving ? <Spinner className="h-4 w-4" /> : <Save className="h-4 w-4" />} ذخیره</button>
          </div>
        </div>
      </Modal>

      {/* Lesson section editor */}
      <SectionEditorModal
        open={!!sectionsFor}
        lessonId={sectionsFor?.id ?? null}
        lessonTitle={sectionsFor?.titleFa}
        onClose={() => setSectionsFor(null)}
        onSaved={() => load({ tab: 'courses' })}
      />
    </div>
  );
}
