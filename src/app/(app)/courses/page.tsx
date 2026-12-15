'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { Lock, CheckCircle2, PlayCircle, Clock, Zap, BookOpen, ChevronDown, Sparkles } from 'lucide-react';
import { apiGet } from '@/lib/client-api';
import { DynIcon } from '@/components/icons';
import { ProgressBar, ProgressRing, PageHeader } from '@/components/ui';
import { toPersianDigits } from '@/lib/persian';
import { levelIndex } from '@/lib/utils';

interface Lesson { id: string; titleFa: string; titleEn: string; subtitleFa: string; type: string; estimatedMinutes: number; xp: number; tags: string[]; status: string; score: number }
interface Unit { id: string; titleFa: string; titleEn: string; descriptionFa: string; icon: string; lessons: Lesson[]; completedCount: number; totalCount: number }
interface Course { id: string; cefr: string; titleFa: string; titleEn: string; descriptionFa: string; color: string; icon: string; units: Unit[]; totalLessons: number; completedCount: number; progressPercent: number; isCurrent: boolean }

const TYPE_LABEL: Record<string, string> = { visual: 'تصویری', grammar: 'گرامر', listening: 'شنیداری', speaking: 'گفتاری', review: 'مرور' };

export default function CoursesPage() {
  const [courses, setCourses] = useState<Course[]>([]);
  const [currentLevel, setCurrentLevel] = useState('A1');
  const [openCourse, setOpenCourse] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiGet<{ courses: Course[]; currentLevel: string }>('/api/courses')
      .then((d) => {
        setCourses(d.courses);
        setCurrentLevel(d.currentLevel);
        const cur = d.courses.find((c) => c.isCurrent);
        setOpenCourse(cur?.id || d.courses[0]?.id || null);
      })
      .catch(() => setCourses([]))
      .finally(() => setLoading(false));
  }, []);

  const curIdx = levelIndex(currentLevel);

  return (
    <div>
      <PageHeader
        title="دوره‌ها و درس‌ها"
        subtitle="مسیر کامل یادگیری از A1 تا C2 — درس‌ها را به ترتیب کامل کن یا هر درس را آزادانه تمرین کن"
        icon={<BookOpen className="h-6 w-6" />}
      />

      {loading ? (
        <div className="space-y-4">
          {[0, 1, 2].map((i) => <div key={i} className="skeleton h-40 rounded-3xl" />)}
        </div>
      ) : (
        <div className="space-y-5">
          {courses.map((course, ci) => {
            const locked = levelIndex(course.cefr) > curIdx + 1;
            const open = openCourse === course.id;
            return (
              <motion.section key={course.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: ci * 0.05 }} className="card overflow-hidden">
                <button
                  onClick={() => setOpenCourse(open ? null : course.id)}
                  className="flex w-full flex-col gap-4 p-5 text-right transition hover:bg-black/[.015] dark:hover:bg-white/[.02] sm:flex-row sm:items-center"
                >
                  <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl text-white shadow-md" style={{ background: `linear-gradient(135deg, ${course.color}, ${course.color}bb)` }}>
                    <DynIcon name={course.icon} className="h-7 w-7" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-base font-extrabold sm:text-lg">{course.titleFa}</h2>
                      <span className="en badge text-[10px] font-bold text-white" style={{ background: course.color }}>{course.cefr}</span>
                      {course.isCurrent ? <span className="badge bg-brand-500/10 text-brand-600 dark:text-brand-300"><Sparkles className="h-3 w-3" /> سطح فعلی تو</span> : null}
                      {locked ? <span className="badge bg-slate-500/10 text-slate-500"><Lock className="h-3 w-3" /> برای مطالعهٔ آزاد باز است</span> : null}
                      {course.completedCount === course.totalLessons && course.totalLessons > 0 ? <span className="badge bg-accent-500/10 text-accent-600 dark:text-accent-400"><CheckCircle2 className="h-3 w-3" /> تکمیل‌شده</span> : null}
                    </div>
                    <p className="mt-1 text-xs leading-6 text-[var(--fg-muted)]">{course.descriptionFa}</p>
                    <div className="mt-2.5 flex items-center gap-3">
                      <ProgressBar value={course.progressPercent} className="max-w-xs" color={`linear-gradient(90deg, ${course.color}, ${course.color}99)`} />
                      <span className="shrink-0 text-[11px] font-semibold text-[var(--fg-muted)]">{toPersianDigits(course.completedCount)} از {toPersianDigits(course.totalLessons)} درس</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 sm:flex-col sm:gap-2">
                    <ProgressRing value={course.progressPercent} size={56} stroke={6} color={course.color}>
                      <span className="text-[11px] font-bold">{toPersianDigits(course.progressPercent)}٪</span>
                    </ProgressRing>
                    <ChevronDown className={`h-5 w-5 text-[var(--fg-subtle)] transition-transform ${open ? 'rotate-180' : ''}`} />
                  </div>
                </button>

                {open ? (
                  <div className="border-t bg-[var(--bg-soft)]/60 p-4 sm:p-5">
                    <div className="space-y-4">
                      {course.units.map((unit) => (
                        <div key={unit.id} className="card-soft overflow-hidden">
                          <div className="flex items-center justify-between gap-3 border-b px-4 py-3">
                            <div className="flex items-center gap-3">
                              <span className="grid h-9 w-9 place-items-center rounded-xl text-white" style={{ background: course.color }}>
                                <DynIcon name={unit.icon} className="h-4 w-4" />
                              </span>
                              <div>
                                <p className="text-sm font-bold">{unit.titleFa}</p>
                                <p className="text-[11px] text-[var(--fg-muted)]">{unit.descriptionFa}</p>
                              </div>
                            </div>
                            <span className="badge shrink-0 bg-[var(--bg-card)] text-[10px] text-[var(--fg-muted)] ring-1 ring-[var(--border)]">{toPersianDigits(unit.completedCount)}/{toPersianDigits(unit.totalCount)}</span>
                          </div>
                          <div className="grid gap-2 p-3 sm:grid-cols-2">
                            {unit.lessons.map((lesson) => {
                              const done = lesson.status === 'completed';
                              const inProgress = lesson.status === 'in_progress';
                              return (
                                <Link
                                  key={lesson.id}
                                  href={`/lessons/${lesson.id}`}
                                  className={`group flex items-center gap-3 rounded-xl border p-3 transition-all hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-soft ${done ? 'bg-accent-500/[.05]' : 'bg-[var(--bg-card)]'}`}
                                >
                                  <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${done ? 'bg-accent-500 text-white' : inProgress ? 'bg-brand-600 text-white' : 'bg-[var(--bg-soft)] text-[var(--fg-subtle)] ring-1 ring-[var(--border)]'}`}>
                                    {done ? <CheckCircle2 className="h-5 w-5" /> : <PlayCircle className="h-5 w-5" />}
                                  </span>
                                  <div className="min-w-0 flex-1">
                                    <div className="flex items-center gap-1.5">
                                      <p className="truncate text-sm font-bold">{lesson.titleFa}</p>
                                      {lesson.type !== 'visual' ? <span className="badge shrink-0 bg-violet-500/10 text-[9px] text-violet-600 dark:text-violet-400">{TYPE_LABEL[lesson.type] || lesson.type}</span> : null}
                                    </div>
                                    <p className="en-block truncate text-[11px] text-[var(--fg-muted)]">{lesson.titleEn}</p>
                                    <div className="mt-1 flex items-center gap-2 text-[10px] text-[var(--fg-subtle)]">
                                      <span className="inline-flex items-center gap-0.5"><Clock className="h-3 w-3" /> {toPersianDigits(lesson.estimatedMinutes)} دقیقه</span>
                                      <span className="inline-flex items-center gap-0.5"><Zap className="h-3 w-3" /> {toPersianDigits(lesson.xp)} XP</span>
                                      {done && lesson.score ? <span className="font-bold text-accent-600 dark:text-accent-400">نمره: {toPersianDigits(Math.round(lesson.score))}٪</span> : null}
                                    </div>
                                  </div>
                                </Link>
                              );
                            })}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}
              </motion.section>
            );
          })}
        </div>
      )}
    </div>
  );
}
