'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Target,
  LayoutDashboard, BookOpen, Languages, SpellCheck, MessagesSquare, AudioLines, Bot, BookText, BarChart3, User,
  Bell, Menu, X, LogOut, Shield, GraduationCap, Dumbbell, ClipboardList, Settings, ChevronLeft,
} from 'lucide-react';
import { Logo, useSiteBrand } from '@/components/logo';
import { Avatar } from '@/components/ui';
import { ThemeToggle } from '@/components/theme-provider';
import { FullscreenToggle } from '@/components/fullscreen-provider';
import { PersianVoiceToggle } from '@/components/persian-voice-toggle';
import { apiGet, apiPost } from '@/lib/client-api';
import { clearAuthToken } from '@/lib/auth-client';
import { toPersianDigits, timeAgoFa } from '@/lib/persian';
import { cn } from '@/lib/utils';

interface Me {
  user: { id: number; name: string; email: string; role: string; avatar_color: string; level: string; xp: number; streak: number; plan: string };
  unreadNotifications: number;
}

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string;
}

const STUDENT_NAV: Array<{ section: string; items: NavItem[] }> = [
  { section: 'یادگیری', items: [
    { href: '/dashboard', label: 'داشبورد', icon: LayoutDashboard },
    { href: '/placement', label: 'آزمون تعیین سطح', icon: Target },
    { href: '/courses', label: 'دوره‌ها و درس‌ها', icon: BookOpen },
    { href: '/vocabulary', label: 'واژگان', icon: Languages },
    { href: '/grammar', label: 'گرامر', icon: SpellCheck },
    { href: '/practice', label: 'تمرین هوشمند', icon: Dumbbell },
    { href: '/stories', label: 'داستان‌ها', icon: BookText },
  ]},
  { section: 'مهارت‌ها', items: [
    { href: '/conversation', label: 'آزمایشگاه مکالمه', icon: MessagesSquare, badge: 'AI' },
    { href: '/pronunciation', label: 'آزمایشگاه تلفظ', icon: AudioLines },
    { href: '/tutor', label: 'معلم هوشمند', icon: Bot, badge: 'AI' },
  ]},
  { section: 'من', items: [
    { href: '/progress', label: 'پیشرفت و تحلیل', icon: BarChart3 },
    { href: '/classes', label: 'کلاس‌های من', icon: ClipboardList },
    { href: '/profile', label: 'پروفایل', icon: User },
  ]},
];

const TEACHER_NAV: Array<{ section: string; items: NavItem[] }> = [
  { section: 'تدریس', items: [
    { href: '/teacher', label: 'کلاس‌ها و زبان‌آموزان', icon: GraduationCap },
  ]},
];

const ADMIN_NAV: Array<{ section: string; items: NavItem[] }> = [
  { section: 'مدیریت', items: [
    { href: '/admin', label: 'نمای کلی', icon: Shield },
    { href: '/admin/users', label: 'کاربران', icon: User },
    { href: '/admin/content', label: 'مدیریت محتوا', icon: BookOpen },
    { href: '/admin/analytics', label: 'تحلیل یادگیری', icon: BarChart3 },
    { href: '/admin/ai', label: 'عملکرد هوش مصنوعی', icon: Bot },
    { href: '/admin/classes', label: 'کلاس‌ها و طرح‌ها', icon: GraduationCap },
    { href: '/admin/settings', label: 'تنظیمات سیستم', icon: Settings },
  ]},
];

interface NotificationItem { id: number; titleFa: string; bodyFa: string; kind: string; isRead: boolean; createdAt: string }

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const brand = useSiteBrand();
  const [me, setMe] = useState<Me | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifs, setNotifs] = useState<NotificationItem[]>([]);
  const [unread, setUnread] = useState(0);
  const [announcement, setAnnouncement] = useState('');
  const [maintenance, setMaintenance] = useState(false);
  const [features, setFeatures] = useState<Record<string, boolean>>({});
  const [announceDismissed, setAnnounceDismissed] = useState(false);

  const loadMe = useCallback(async () => {
    try {
      const data = await apiGet<Me>('/api/auth/me');
      setMe(data);
      setUnread(data.unreadNotifications);
    } catch {
      /* handled by apiFetch on 401 */
    }
  }, []);

  useEffect(() => {
    loadMe();
    apiGet<{ site: { announcementFa?: string; maintenanceMode?: boolean }; registrationOpen: boolean; features: Record<string, boolean> }>('/api/site-config')
      .then((d) => {
        setAnnouncement(d.site?.announcementFa || '');
        setMaintenance(Boolean(d.site?.maintenanceMode));
        setFeatures(d.features || {});
      })
      .catch(() => {});
  }, [loadMe]);

  // Profile edits (e.g. the display name) happen on another page — refresh the
  // header/sidebar identity as soon as the profile page announces a change, so
  // the old name never lingers after "ذخیرهٔ تغییرات".
  useEffect(() => {
    const onProfileUpdated = () => { loadMe(); };
    window.addEventListener('lingua:profile-updated', onProfileUpdated);
    return () => window.removeEventListener('lingua:profile-updated', onProfileUpdated);
  }, [loadMe]);

  useEffect(() => {
    setMobileOpen(false);
    setNotifOpen(false);
  }, [pathname]);

  const openNotifs = async () => {
    setNotifOpen((v) => !v);
    if (!notifOpen) {
      try {
        const data = await apiGet<{ notifications: NotificationItem[]; unread: number }>('/api/notifications');
        setNotifs(data.notifications);
        setUnread(data.unread);
      } catch {
        /* ignore */
      }
    }
  };

  const markAllRead = async () => {
    try {
      await apiPost('/api/notifications', { action: 'read-all' });
      setNotifs((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnread(0);
    } catch {
      /* ignore */
    }
  };

  const logout = async () => {
    try {
      await apiPost('/api/auth/logout');
    } catch {
      /* ignore */
    }
    clearAuthToken();
    // Full navigation so the server renders /login with the cleared cookie.
    window.location.replace('/login');
  };

  const role = me?.user.role || 'student';
  const hiddenHrefs = new Set<string>();
  if (features.conversationLab === false) hiddenHrefs.add('/conversation');
  if (features.pronunciationLab === false) hiddenHrefs.add('/pronunciation');
  if (features.aiTutor === false) hiddenHrefs.add('/tutor');
  if (features.stories === false) hiddenHrefs.add('/stories');
  if (features.classes === false) hiddenHrefs.add('/classes');
  const filterNav = (groups: Array<{ section: string; items: NavItem[] }>) =>
    groups.map((g) => ({ section: g.section, items: g.items.filter((it) => !hiddenHrefs.has(it.href)) })).filter((g) => g.items.length > 0);
  // For admin, keep learning nav available under a "learning" section but put management first
  const sections = filterNav(role === 'student'
    ? STUDENT_NAV
    : role === 'teacher'
      ? [...STUDENT_NAV.slice(0, 1), ...TEACHER_NAV, ...STUDENT_NAV.slice(1)]
      : [...ADMIN_NAV, ...TEACHER_NAV, ...STUDENT_NAV]);

  return (
    <div className="flex min-h-screen bg-[var(--bg)]">
      {/* Sidebar (desktop) */}
      <aside className="sticky top-0 hidden h-screen w-[268px] shrink-0 flex-col border-l bg-[var(--bg-soft)] lg:flex">
        <div className="px-5 pb-4 pt-6">
          <Logo size="md" href="/dashboard" />
        </div>
        <nav className="flex-1 space-y-5 overflow-y-auto px-3 pb-4">
          {sections.map((sec) => (
            <div key={sec.section}>
              <p className="mb-1.5 px-3 text-[11px] font-bold uppercase tracking-wide text-[var(--fg-subtle)]">{sec.section}</p>
              <div className="space-y-0.5">
                {sec.items.map((it) => {
                  const active = pathname === it.href || (it.href !== '/dashboard' && pathname.startsWith(it.href + '/')) || (it.href === '/admin' && pathname === '/admin');
                  const Icon = it.icon;
                  return (
                    <Link
                      key={it.href}
                      href={it.href}
                      className={cn(
                        'group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all',
                        active ? 'bg-brand-600 text-white shadow-glow' : 'text-[var(--fg-muted)] hover:bg-black/[.04] hover:text-[var(--fg)] dark:hover:bg-white/[.06]',
                      )}
                    >
                      <Icon className={cn('h-[18px] w-[18px] shrink-0', active ? 'text-white' : 'text-[var(--fg-subtle)] group-hover:text-brand-500')} />
                      <span className="flex-1">{it.label}</span>
                      {it.badge ? (
                        <span className={cn('badge text-[9px]', active ? 'bg-white/20 text-white' : 'bg-accent-500/15 text-accent-600 dark:text-accent-400')}>{it.badge}</span>
                      ) : null}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>
        <div className="border-t p-3">
          {me ? (
            <div className="flex items-center gap-3 rounded-xl p-2">
              <Avatar name={me.user.name} color={me.user.avatar_color} size={38} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-[var(--fg)]">{me.user.name}</p>
                <p className="text-[11px] text-[var(--fg-muted)]">
                  {me.user.role === 'admin' ? 'مدیر سیستم' : me.user.role === 'teacher' ? 'معلم' : 'زبان‌آموز'} · سطح {me.user.level}
                </p>
              </div>
              <button onClick={logout} title="خروج" aria-label="خروج از حساب" className="rounded-lg p-2 text-[var(--fg-subtle)] transition hover:bg-rose-500/10 hover:text-rose-500">
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <div className="skeleton h-12 w-full" />
          )}
        </div>
      </aside>

      {/* Mobile sidebar */}
      <AnimatePresence>
        {mobileOpen ? (
          <>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-40 bg-slate-950/50 backdrop-blur-sm lg:hidden" onClick={() => setMobileOpen(false)} />
            <motion.aside
              initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }} transition={{ type: 'spring', damping: 28, stiffness: 300 }}
              className="fixed inset-y-0 right-0 z-50 flex w-[290px] max-w-[86vw] flex-col border-l bg-[var(--bg-soft)] lg:hidden"
            >
              <div className="flex items-center justify-between px-5 pb-3 pt-5">
                <Logo size="sm" href="/dashboard" />
                <button onClick={() => setMobileOpen(false)} className="rounded-lg p-2 text-[var(--fg-muted)]" aria-label="بستن منو">
                  <X className="h-5 w-5" />
                </button>
              </div>
              <nav className="flex-1 space-y-5 overflow-y-auto px-3 pb-4">
                {sections.map((sec) => (
                  <div key={sec.section}>
                    <p className="mb-1.5 px-3 text-[11px] font-bold uppercase tracking-wide text-[var(--fg-subtle)]">{sec.section}</p>
                    <div className="space-y-0.5">
                      {sec.items.map((it) => {
                        const active = pathname === it.href || (it.href !== '/dashboard' && pathname.startsWith(it.href + '/'));
                        const Icon = it.icon;
                        return (
                          <Link key={it.href} href={it.href} className={cn('flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium', active ? 'bg-brand-600 text-white' : 'text-[var(--fg-muted)]')}>
                            <Icon className="h-[18px] w-[18px]" />
                            <span className="flex-1">{it.label}</span>
                          </Link>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </nav>
              <div className="border-t p-3">
                <button onClick={logout} className="btn-danger w-full">
                  <LogOut className="h-4 w-4" /> خروج از حساب
                </button>
              </div>
            </motion.aside>
          </>
        ) : null}
      </AnimatePresence>

      {/* Main */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Topbar */}
        <header className="sticky top-0 z-30 border-b bg-[var(--bg-soft)]/85 backdrop-blur-xl">
          <div className="mx-auto flex h-16 w-full max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
            <div className="flex items-center gap-2">
              <button onClick={() => setMobileOpen(true)} className="rounded-xl border p-2 text-[var(--fg-muted)] lg:hidden" aria-label="باز کردن منو">
                <Menu className="h-5 w-5" />
              </button>
              <Link href="/dashboard" className="lg:hidden">
                <Logo size="sm" href={null} withText={false} />
              </Link>
              <div className="hidden items-center gap-2 text-sm text-[var(--fg-muted)] sm:flex">
                {me ? (
                  <>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-orange-500/10 px-3 py-1 text-xs font-bold text-orange-600 dark:text-orange-400">
                      🔥 {toPersianDigits(me.user.streak)} روز پیوسته
                    </span>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-500/10 px-3 py-1 text-xs font-bold text-brand-600 dark:text-brand-300">
                      ⚡ {toPersianDigits(me.user.xp.toLocaleString('en-US'))} XP
                    </span>
                    <span className="hidden rounded-full bg-[var(--bg-card)] px-3 py-1 text-xs font-semibold text-[var(--fg-muted)] ring-1 ring-[var(--border)] md:inline-flex">
                      سطح {me.user.level}
                    </span>
                  </>
                ) : null}
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <PersianVoiceToggle />
              <FullscreenToggle />
              <ThemeToggle />
              <div className="relative">
                <button onClick={openNotifs} className="relative inline-flex h-10 w-10 items-center justify-center rounded-xl border bg-[var(--bg-card)] text-[var(--fg-muted)] transition hover:text-brand-500" aria-label="اعلان‌ها">
                  <Bell className="h-[18px] w-[18px]" />
                  {unread > 0 ? (
                    <span className="absolute -left-1 -top-1 grid h-5 min-w-[20px] place-items-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">
                      {toPersianDigits(unread)}
                    </span>
                  ) : null}
                </button>
                <AnimatePresence>
                  {notifOpen ? (
                    <>
                      <div className="fixed inset-0 z-30" onClick={() => setNotifOpen(false)} />
                      <motion.div
                        initial={{ opacity: 0, y: -8, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -8, scale: 0.98 }}
                        className="absolute left-0 top-12 z-40 w-[340px] max-w-[88vw] overflow-hidden rounded-2xl border bg-[var(--bg-card)] shadow-2xl"
                      >
                        <div className="flex items-center justify-between border-b px-4 py-3">
                          <p className="text-sm font-bold">اعلان‌ها</p>
                          <button onClick={markAllRead} className="text-xs font-semibold text-brand-600 hover:underline dark:text-brand-300">همه خوانده شد</button>
                        </div>
                        <div className="max-h-80 overflow-y-auto">
                          {notifs.length === 0 ? (
                            <p className="px-4 py-8 text-center text-sm text-[var(--fg-muted)]">اعلانی وجود ندارد.</p>
                          ) : (
                            notifs.map((n) => (
                              <div key={n.id} className={cn('border-b px-4 py-3 last:border-0', !n.isRead && 'bg-brand-500/[.04]')}>
                                <p className="text-sm font-semibold text-[var(--fg)]">{n.titleFa}</p>
                                {n.bodyFa ? <p className="mt-0.5 text-xs leading-5 text-[var(--fg-muted)]">{n.bodyFa}</p> : null}
                                <p className="mt-1 text-[10px] text-[var(--fg-subtle)]">{timeAgoFa(n.createdAt)}</p>
                              </div>
                            ))
                          )}
                        </div>
                      </motion.div>
                    </>
                  ) : null}
                </AnimatePresence>
              </div>
              {me ? (
                <Link href="/profile" className="ml-1 inline-flex items-center gap-2 rounded-xl border bg-[var(--bg-card)] p-1 pl-3 transition hover:border-brand-300">
                  <span className="hidden text-xs font-semibold text-[var(--fg)] sm:inline">{me.user.name}</span>
                  <Avatar name={me.user.name} color={me.user.avatar_color} size={32} />
                </Link>
              ) : null}
            </div>
          </div>
        </header>

        {announcement && !announceDismissed ? (
          <div className="border-b bg-gradient-to-l from-brand-600 to-accent-600 px-4 py-2.5 text-center text-xs font-semibold text-white sm:px-6">
            <span>📢 {announcement}</span>
            <button onClick={() => setAnnounceDismissed(true)} className="mr-3 rounded-full bg-white/20 px-2 py-0.5 text-[10px] font-bold hover:bg-white/30">بستن</button>
          </div>
        ) : null}
        {maintenance && role !== 'admin' ? (
          <div className="border-b border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-center text-xs font-semibold text-amber-700 dark:text-amber-300 sm:px-6">
            🛠️ سیستم در حال به‌روزرسانی و نگهداری است؛ ممکن است بعضی بخش‌ها موقتاً در دسترس نباشند.
          </div>
        ) : null}
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-8">{children}</main>

        <footer className="border-t bg-[var(--bg-soft)] px-4 py-4 text-center text-xs text-[var(--fg-subtle)]">
          <span className="en">{brand.titleFa}</span> — ساخته‌شده برای یادگیری هوشمند انگلیسی فارسی‌زبانان
        </footer>
      </div>
    </div>
  );
}

export function BackLink({ href, label }: { href: string; label: string }) {
  return (
    <Link href={href} className="mb-4 inline-flex items-center gap-1 text-sm font-medium text-[var(--fg-muted)] transition hover:text-brand-600">
      <ChevronLeft className="h-4 w-4 rotate-180" />
      {label}
    </Link>
  );
}
