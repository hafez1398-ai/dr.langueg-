'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { User, Save, Lock, Target, Clock, TrendingUp, Check, Sun, Moon, Volume2, Play, Languages, RotateCcw, ShieldAlert } from 'lucide-react';
import { apiGet, apiPost, apiPut } from '@/lib/client-api';
import { useToast } from '@/components/toast';
import { useTheme } from '@/components/theme-provider';
import { PageHeader, Spinner, Avatar, LevelBadge, ProgressBar, Modal } from '@/components/ui';
import { toPersianDigits, formatFaDate } from '@/lib/persian';
import { speak, listEnglishVoices } from '@/lib/speech';
import { usePersianVoice } from '@/components/persian-voice-provider';
import {  cn, CEFR_META, type Cefr , formatMinutes } from '@/lib/utils';

interface ProfileUser {
  id: number; email: string; name: string; role: string; avatar_color: string; level: string; placement_level: string | null;
  plan: string; daily_goal_minutes: number; created_at: string;
}
interface ProfileInfo { native_language: string; learning_goal: string; interests: string; occupation: string; weekly_hours: number; onboarding_completed: number; settings_json?: string }
interface LevelResetResponse { level: string; previousLevel: string; previousBaseline: string; resetAt: string }
interface ProfileResponse { user: ProfileUser; profile: ProfileInfo | null }

const AVATAR_COLORS = ['#4562f0', '#12b98f', '#f59e0b', '#ec4899', '#8b5cf6', '#0ea5e9', '#ef4444', '#14b8a6'];
const GOALS = ['سفر و گردشگری', 'شغل و مصاحبهٔ کاری', 'تحصیل و دانشگاه', 'مهاجرت', 'مکالمهٔ روزمره', 'کسب‌وکار'];
const GOAL_VALUES: Record<string, string> = { 'سفر و گردشگری': 'travel', 'شغل و مصاحبهٔ کاری': 'career', 'تحصیل و دانشگاه': 'study', 'مهاجرت': 'immigration', 'مکالمهٔ روزمره': 'daily', 'کسب‌وکار': 'business' };
const DAILY_GOALS = [5, 10, 15, 20, 30, 45, 60];
const PLAN_FA: Record<string, string> = { free: 'رایگان', pro: 'حرفه‌ای', premium: 'ویژه' };

export default function ProfilePage() {
  const { success, error: toastError, info } = useToast();
  const { theme, toggle } = useTheme();
  const persianVoice = usePersianVoice();
  const [data, setData] = useState<ProfileResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState('');
  const [color, setColor] = useState('#4562f0');
  const [goalMinutes, setGoalMinutes] = useState(15);
  const [goal, setGoal] = useState('');
  const [occupation, setOccupation] = useState('');
  const [interests, setInterests] = useState('');
  const [weeklyHours, setWeeklyHours] = useState(5);
  const [nativeLanguage, setNativeLanguage] = useState('fa');
  const [curPw, setCurPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [changingPw, setChangingPw] = useState(false);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedVoice, setSelectedVoice] = useState('');
  const [resetOpen, setResetOpen] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [resetAt, setResetAt] = useState<string | null>(null);

  useEffect(() => {
    apiGet<ProfileResponse>('/api/profile')
      .then((d) => {
        setData(d);
        setName(d.user.name);
        setColor(d.user.avatar_color);
        setGoalMinutes(d.user.daily_goal_minutes);
        setGoal(d.profile?.learning_goal || '');
        setOccupation(d.profile?.occupation || '');
        setInterests(d.profile?.interests || '');
        setWeeklyHours(d.profile?.weekly_hours || 5);
        setNativeLanguage(d.profile?.native_language || 'fa');
        try {
          const settings = JSON.parse(d.profile?.settings_json || '{}') as { levelReset?: { at?: string } };
          setResetAt(settings.levelReset?.at || null);
        } catch {
          setResetAt(null);
        }
      })
      .catch((e) => toastError('خطا', e instanceof Error ? e.message : ''))
      .finally(() => setLoading(false));
    const t = setTimeout(() => setVoices(listEnglishVoices()), 500);
    let saved = '';
    try {
      saved = (typeof window !== 'undefined' ? localStorage.getItem('lingua-voice') : null) || '';
    } catch {
      /* storage blocked (sandboxed iframe) — use the default voice */
    }
    setSelectedVoice(saved);
    return () => clearTimeout(t);
  }, [toastError]);

  const saveProfile = async () => {
    setSaving(true);
    try {
      await apiPut('/api/profile', {
        name, avatarColor: color, dailyGoalMinutes: goalMinutes,
        learningGoal: goal === 'سفر و گردشگری' || goal === 'شغل و مصاحبهٔ کاری' || goal === 'تحصیل و دانشگاه' || goal === 'مهاجرت' || goal === 'مکالمهٔ روزمره' || goal === 'کسب‌وکار' ? GOAL_VALUES[goal] : goal,
        occupation, interests, weeklyHours, nativeLanguage,
      });
      success('پروفایل ذخیره شد', 'تغییراتت اعمال شد.');
      const d = await apiGet<ProfileResponse>('/api/profile');
      setData(d);
      // Tell the app shell (header + sidebar) to re-read the user so the new
      // display name shows immediately instead of after a page reload.
      try {
        window.dispatchEvent(new CustomEvent('lingua:profile-updated'));
      } catch {
        /* ignore */
      }
    } catch (e) {
      toastError('خطا در ذخیره', e instanceof Error ? e.message : '');
    } finally {
      setSaving(false);
    }
  };

  const changePassword = async () => {
    if (newPw !== confirmPw) { toastError('عدم تطابق', 'رمز عبور جدید و تکرار آن یکسان نیستند.'); return; }
    setChangingPw(true);
    try {
      await apiPut('/api/profile', { currentPassword: curPw, newPassword: newPw });
      success('رمز عبور تغییر کرد', 'از این پس با رمز جدید وارد شو.');
      setCurPw(''); setNewPw(''); setConfirmPw('');
    } catch (e) {
      toastError('خطا', e instanceof Error ? e.message : '');
    } finally {
      setChangingPw(false);
    }
  };

  const saveVoice = (v: string) => {
    setSelectedVoice(v);
    try { localStorage.setItem('lingua-voice', v); } catch { /* ignore */ }
    if (v) speak('Hello! This is your selected English voice.', { rate: 0.9, voiceName: v });
    info('صدای انتخابی ذخیره شد', v ? `صدای «${v}» برای پخش صداها استفاده می‌شود.` : 'صدای پیش‌فرض مرورگر استفاده می‌شود.');
  };

  const resetLevel = async () => {
    setResetting(true);
    try {
      const res = await apiPost<LevelResetResponse>('/api/level/reset');
      setResetOpen(false);
      setResetAt(res.resetAt);
      success('سطحت به A1 برگشت 🌱', 'از صفر شروع می‌کنی. سابقهٔ فعالیت و امتیازهایت محفوظ است، اما فقط تمرین جدید از این لحظه سطح را بالا می‌برد.');
      const d = await apiGet<ProfileResponse>('/api/profile');
      setData(d);
      try {
        window.dispatchEvent(new CustomEvent('lingua:profile-updated'));
      } catch {
        /* ignore */
      }
    } catch (e) {
      toastError('خطا در بازنشانی سطح', e instanceof Error ? e.message : '');
    } finally {
      setResetting(false);
    }
  };

  if (loading) return <div className="grid min-h-[50vh] place-items-center"><Spinner className="h-8 w-8 text-brand-500" /></div>;
  if (!data) return <div className="card p-8 text-center text-sm text-[var(--fg-muted)]">اطلاعات پروفایل در دسترس نیست.</div>;

  const u = data.user;
  const meta = CEFR_META[u.level as Cefr] || CEFR_META.A1;
  const goalIsPreset = Object.keys(GOAL_VALUES).includes(goal);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader title="پروفایل و تنظیمات" subtitle="اطلاعات حساب، اهداف یادگیری، صدای انگلیسی و امنیت" icon={<User className="h-6 w-6" />} />

      {/* Identity card */}
      <div className="card flex flex-col items-center gap-4 p-5 text-center sm:flex-row sm:text-right">
        <Avatar name={name || u.name} color={color} size={72} />
        <div className="flex-1">
          <h2 className="text-lg font-black">{name || u.name}</h2>
          <p className="en text-xs text-[var(--fg-muted)]" dir="ltr">{u.email}</p>
          <div className="mt-2 flex flex-wrap justify-center gap-2 sm:justify-start">
            <LevelBadge level={u.level} />
            <span className="badge bg-[var(--bg-soft)] text-[var(--fg-muted)]">{meta.fa}</span>
            <span className="badge bg-brand-500/10 text-brand-600 dark:text-brand-300">اشتراک: {PLAN_FA[u.plan] || u.plan}</span>
            <span className="badge bg-[var(--bg-soft)] text-[var(--fg-muted)]">عضو از {formatFaDate(u.created_at, { year: 'numeric', month: 'long' })}</span>
          </div>
        </div>
        <Link href="/pricing" className="btn-soft btn-sm">مدیریت اشتراک</Link>
      </div>

      {/* Basic info */}
      <section className="card p-5">
        <h3 className="mb-4 text-sm font-bold">اطلاعات شخصی</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label">نام نمایشی</label>
            <input value={name} onChange={(e) => setName(e.target.value)} className="input" maxLength={60} />
          </div>
          <div>
            <label className="label">رنگ آواتار</label>
            <div className="flex flex-wrap gap-2 pt-1">
              {AVATAR_COLORS.map((c) => (
                <button key={c} onClick={() => setColor(c)} className={cn('grid h-9 w-9 place-items-center rounded-full transition', color === c && 'ring-4 ring-brand-500/25')} style={{ background: c }} aria-label={`رنگ ${c}`}>
                  {color === c ? <Check className="h-4 w-4 text-white" /> : null}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Learning preferences */}
      <section className="card p-5">
        <h3 className="mb-4 flex items-center gap-2 text-sm font-bold"><Target className="h-4 w-4 text-brand-500" /> ترجیحات یادگیری</h3>
        <div className="space-y-4">
          <div>
            <label className="label">هدف روزانهٔ من</label>
            <div className="flex flex-wrap gap-2">
              {DAILY_GOALS.map((g) => (
                <button key={g} onClick={() => setGoalMinutes(g)} className={cn('rounded-xl px-4 py-2 text-sm font-bold transition', goalMinutes === g ? 'bg-brand-600 text-white shadow' : 'bg-[var(--bg-soft)] text-[var(--fg-muted)] hover:bg-brand-500/10')}>
                  {toPersianDigits(g)} دقیقه
                </button>
              ))}
            </div>
            <p className="mt-2 text-[11px] text-[var(--fg-muted)]">برنامهٔ روزانهٔ تو بر اساس این عدد تنظیم می‌شود — می‌توانی هر وقت خواستی تغییرش بدهی.</p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label">هدف من از یادگیری انگلیسی</label>
              <select value={goal} onChange={(e) => setGoal(e.target.value)} className="input">
                <option value="">انتخاب کن…</option>
                {GOALS.map((g) => <option key={g} value={g}>{g}</option>)}
                {goal && !goalIsPreset && goal !== '' ? <option value={goal}>{goal}</option> : null}
              </select>
            </div>
            <div>
              <label className="label">شغل / رشته</label>
              <input value={occupation} onChange={(e) => setOccupation(e.target.value)} className="input" placeholder="مثلاً مهندس نرم‌افزار" maxLength={100} />
            </div>
            <div>
              <label className="label">زبان مادری</label>
              <select value={nativeLanguage} onChange={(e) => setNativeLanguage(e.target.value)} className="input">
                <option value="fa">فارسی</option>
                <option value="en">انگلیسی</option>
                <option value="ar">عربی</option>
                <option value="tr">ترکی</option>
                <option value="other">سایر</option>
              </select>
            </div>
            <div>
              <label className="label">ساعت مطالعه در هفته: {toPersianDigits(weeklyHours)} ساعت</label>
              <input type="range" min={1} max={20} value={weeklyHours} onChange={(e) => setWeeklyHours(Number(e.target.value))} className="mt-2 w-full" />
            </div>
          </div>

          <div>
            <label className="label">علاقه‌مندی‌ها (برای شخصی‌سازی مثال‌ها و سناریوها)</label>
            <textarea value={interests} onChange={(e) => setInterests(e.target.value)} rows={2} className="input resize-none" placeholder="مثلاً فناوری، فوتبال، سفر، آشپزی…" maxLength={300} />
          </div>
        </div>

        <button onClick={saveProfile} disabled={saving} className="btn-primary mt-5">
          {saving ? <Spinner className="h-4 w-4" /> : <Save className="h-4 w-4" />} ذخیرهٔ تغییرات
        </button>
      </section>

      {/* Display & voice */}
      <section className="card p-5">
        <h3 className="mb-4 text-sm font-bold">ظاهر و صدا</h3>
        <div className="flex items-center justify-between rounded-xl bg-[var(--bg-soft)] p-3.5">
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-500/10 text-brand-500">{theme === 'dark' ? <Moon className="h-5 w-5" /> : <Sun className="h-5 w-5" />}</span>
            <div>
              <p className="text-sm font-bold">حالت {theme === 'dark' ? 'تاریک' : 'روشن'}</p>
              <p className="text-[11px] text-[var(--fg-muted)]">ظاهر برنامه را تغییر بده</p>
            </div>
          </div>
          <button onClick={toggle} className="btn-ghost btn-sm">تغییر حالت</button>
        </div>

        <div className="mt-3 rounded-xl bg-[var(--bg-soft)] p-3.5">
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-accent-500/10 text-accent-500"><Volume2 className="h-5 w-5" /></span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold">صدای انگلیسی (پخش صداها)</p>
              <p className="text-[11px] text-[var(--fg-muted)]">صدای مرورگر که برای تلفظ واژه‌ها و جمله‌ها استفاده می‌شود</p>
            </div>
          </div>
          {voices.length > 0 ? (
            <div className="mt-3 flex flex-col gap-2 sm:flex-row">
              <select value={selectedVoice} onChange={(e) => saveVoice(e.target.value)} className="input en flex-1" dir="ltr">
                <option value="">صدای پیش‌فرض مرورگر</option>
                {voices.map((v) => <option key={v.name} value={v.name}>{v.name} ({v.lang})</option>)}
              </select>
              <button onClick={() => speak('Practice makes perfect. Listen and repeat.', { rate: 0.9, voiceName: selectedVoice || undefined })} className="btn-soft"><Play className="h-4 w-4" /> آزمایش صدا</button>
            </div>
          ) : (
            <p className="mt-2 text-[11px] text-[var(--fg-subtle)]">مرورگر تو صدای انگلیسی قابل انتخابی ندارد یا هنوز بارگذاری نشده است. Chrome یا Edge صدای بهتری دارند.</p>
          )}
        </div>

        <div className="mt-3 rounded-xl bg-[var(--bg-soft)] p-3.5">
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-500/10 text-brand-500"><Languages className="h-5 w-5" /></span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold">پخش فارسی معنی واژه‌ها</p>
              <p className="text-[11px] text-[var(--fg-muted)]">با انتخاب هر واژه، معنی فارسی آن با صدای فارسی خوانده می‌شود (قابل روشن/خاموش کردن از هر صفحه با دکمهٔ «فارسی» در نوار بالا)</p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={persianVoice.enabled}
              aria-label="پخش فارسی معنی واژه‌ها"
              onClick={() => {
                if (!persianVoice.supported) {
                  toastError('پخش صدا پشتیبانی نمی‌شود', 'مرورگر تو از خواندن متن با صدا پشتیبانی نمی‌کند.');
                  return;
                }
                if (!persianVoice.enabled && !persianVoice.available) {
                  toastError('صدای فارسی در دسترس نیست', 'مرورگر تو هنوز صدای فارسی ندارد. در Chrome/Edge می‌توانی از تنظیمات سیستم یک صدای فارسی اضافه کنی.');
                  return;
                }
                const next = !persianVoice.enabled;
                persianVoice.setEnabled(next);
                if (next) info('پخش فارسی معنی روشن شد', 'هر واژه‌ای که انتخاب کنی، معنی فارسی‌اش خوانده می‌شود.');
                else info('پخش فارسی معنی خاموش شد', 'دیگر معنی فارسی واژه‌ها به‌صورت خودکار خوانده نمی‌شود.');
              }}
              data-persian-voice-profile-toggle=""
              data-persian-voice-state={!persianVoice.supported ? 'unsupported' : !persianVoice.available && !persianVoice.enabled ? 'no-voice' : persianVoice.enabled ? 'on' : 'off'}
              className={cn(
                'relative inline-flex h-7 w-12 shrink-0 items-center rounded-full p-1 transition-colors',
                persianVoice.enabled ? 'bg-brand-500' : 'bg-[var(--border)]',
                !persianVoice.supported && 'opacity-50',
              )}
            >
              <span className={cn('h-5 w-5 rounded-full bg-white shadow transition-transform', persianVoice.enabled ? '-translate-x-5' : 'translate-x-0')} />
            </button>
          </div>
          {persianVoice.supported && !persianVoice.available ? (
            <p className="mt-2 text-[11px] text-[var(--fg-subtle)]">مرورگر تو در حال حاضر صدای فارسی ندارد؛ قابلیت بی‌صدا می‌ماند تا صدای فارسی نصب شود (Chrome یا Edge با زبان فارسی سیستم توصیه می‌شود).</p>
          ) : null}
          {!persianVoice.supported ? (
            <p className="mt-2 text-[11px] text-[var(--fg-subtle)]">مرورگر تو از پخش صدا (Text-to-Speech) پشتیبانی نمی‌کند.</p>
          ) : null}
        </div>
      </section>

      {/* Start from zero */}
      <section className="card p-5" data-level-reset-card="">
        <h3 className="mb-1 flex items-center gap-2 text-sm font-bold"><RotateCcw className="h-4 w-4 text-brand-500" /> شروع از صفر (سطح A1)</h3>
        <p className="text-xs leading-6 text-[var(--fg-muted)]">
          اگر می‌خواهی از سطح مبتدی و از نو شروع کنی، اینجا سطحت را به A1 برمی‌گردانیم. امتیاز، نشان‌ها و سابقهٔ فعالیتت
          محفوظ می‌ماند؛ اما از این لحظه سطحت روی A1 می‌ماند و فقط با تمرین واقعیِ جدید بالا می‌رود. با هر بار ورود یا خروج
          از برنامه هم خودش تغییر نمی‌کند.
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <span className="badge bg-[var(--bg-soft)] text-[var(--fg-muted)]">
            سطح فعلی: <b className="en">{u.level}</b>
            {u.placement_level ? <> · پایهٔ تعیین سطح: <b className="en">{u.placement_level}</b></> : null}
          </span>
          {resetAt ? (
            <span className="text-[11px] text-[var(--fg-muted)]">آخرین بازنشانی: {formatFaDate(resetAt, { year: 'numeric', month: 'long', day: 'numeric' })}</span>
          ) : null}
        </div>
        <button
          onClick={() => setResetOpen(true)}
          className="btn-soft mt-4 text-xs"
          data-level-reset-open=""
        >
          <RotateCcw className="h-4 w-4" /> بازنشانی سطح به A1 و شروع از صفر
        </button>
      </section>

      {/* Security */}
      <section className="card p-5">
        <h3 className="mb-4 flex items-center gap-2 text-sm font-bold"><Lock className="h-4 w-4 text-rose-500" /> تغییر رمز عبور</h3>
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="label">رمز عبور فعلی</label>
            <input type="password" value={curPw} onChange={(e) => setCurPw(e.target.value)} className="input" autoComplete="current-password" />
          </div>
          <div>
            <label className="label">رمز عبور جدید</label>
            <input type="password" value={newPw} onChange={(e) => setNewPw(e.target.value)} className="input" autoComplete="new-password" />
          </div>
          <div>
            <label className="label">تکرار رمز جدید</label>
            <input type="password" value={confirmPw} onChange={(e) => setConfirmPw(e.target.value)} className="input" autoComplete="new-password" />
          </div>
        </div>
        <p className="mt-2 text-[11px] text-[var(--fg-muted)]">رمز باید حداقل ۸ کاراکتر و شامل حرف بزرگ، حرف کوچک و عدد باشد.</p>
        <button onClick={changePassword} disabled={!curPw || !newPw || changingPw} className="btn-ghost mt-4">
          {changingPw ? <Spinner className="h-4 w-4" /> : <Lock className="h-4 w-4" />} تغییر رمز عبور
        </button>
      </section>

      <div className="grid gap-3 sm:grid-cols-3">
        <Link href="/progress" className="btn-soft"><TrendingUp className="h-4 w-4" /> تحلیل پیشرفت</Link>
        <Link href="/placement" className="btn-soft"><Target className="h-4 w-4" /> آزمون تعیین سطح</Link>
        <Link href="/dashboard" className="btn-ghost"><Clock className="h-4 w-4" /> داشبورد</Link>
      </div>

      <Modal
        open={resetOpen}
        onClose={() => { if (!resetting) setResetOpen(false); }}
        title="بازنشانی سطح به A1"
        footer={
          <>
            <button onClick={() => setResetOpen(false)} disabled={resetting} className="btn-ghost">انصراف</button>
            <button onClick={resetLevel} disabled={resetting} className="btn-danger" data-level-reset-confirm="">
              {resetting ? <Spinner className="h-4 w-4" /> : <RotateCcw className="h-4 w-4" />} بله، از صفر شروع کن
            </button>
          </>
        }
      >
        <div className="flex items-start gap-3 text-sm leading-7">
          <ShieldAlert className="mt-1 h-5 w-5 shrink-0 text-amber-500" />
          <div>
            <p className="font-bold">سطح فعلی تو ({u.level}) به A1 برمی‌گردد.</p>
            <p className="mt-2 text-xs leading-6 text-[var(--fg-muted)]">
              • تسلط مهارت‌هایت صفر می‌شود و شواهد قبلی دیگر برای سطح حساب نمی‌شود.<br />
              • امتیاز، نشان‌ها و سابقهٔ فعالیتت باقی می‌ماند.<br />
              • سطحت روی A1 ثابت می‌ماند و با بستن/باز کردن برنامه جلو نمی‌رود؛ فقط تمرین واقعیِ جدید آن را بالا می‌برد.
            </p>
          </div>
        </div>
      </Modal>
    </div>
  );
}
