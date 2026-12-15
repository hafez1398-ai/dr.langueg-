import { getDb, safeJson } from '@/lib/db';
import { createSessionToken, hashPassword, setSessionCookie, validateEmail, validatePassword } from '@/lib/auth';
import { fail, ok, readJson, enforceRateLimit, withPublic } from '@/lib/api';
import { ensureSkillRows } from '@/lib/learning/engine';
import { addNotification } from '@/lib/learning/engine';
import { levelIndex } from '@/lib/utils';

export const runtime = 'nodejs';

interface Body {
  name?: string;
  email?: string;
  password?: string;
  goal?: string;
  dailyGoalMinutes?: number;
}

export const POST = withPublic(async ({ req }) => {
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local';
  enforceRateLimit(`register:${ip}`, 10, 60_000);

  const body = await readJson<Body>(req);
  const name = (body.name || '').trim();
  const email = (body.email || '').trim().toLowerCase();
  const password = body.password || '';

  if (name.length < 2) return fail('نام باید حداقل ۲ کاراکتر باشد.');
  if (!validateEmail(email)) return fail('ایمیل واردشده معتبر نیست.');
  const pwErr = validatePassword(password);
  if (pwErr) return fail(pwErr);

  const db = getDb();
  const limitsRow = db.prepare(`SELECT value_json FROM settings WHERE key = 'limits'`).get() as { value_json: string } | undefined;
  const limits = safeJson<{ registrationOpen?: boolean }>(limitsRow?.value_json, {});
  if (limits.registrationOpen === false) {
    return fail('ثبت‌نام موقتاً بسته است. لطفاً بعداً دوباره تلاش کنید.', 403);
  }
  const exists = db.prepare(`SELECT id FROM users WHERE lower(email) = ?`).get(email);
  if (exists) return fail('این ایمیل قبلاً ثبت شده است. وارد شوید یا ایمیل دیگری انتخاب کنید.', 409);

  const colors = ['#4562f0', '#12b98f', '#8b5cf6', '#f59e0b', '#0ea5e9', '#ec4899', '#f97316'];
  const color = colors[Math.floor(Math.random() * colors.length)];
  const dailyGoal = [10, 15, 20, 30, 45].includes(Number(body.dailyGoalMinutes)) ? Number(body.dailyGoalMinutes) : 15;

  const info = db
    .prepare(`INSERT INTO users (email, password_hash, name, role, avatar_color, daily_goal_minutes) VALUES (?,?,?, 'student', ?, ?)`)
    .run(email, hashPassword(password), name, color, dailyGoal);
  const userId = Number(info.lastInsertRowid);

  db.prepare(`INSERT INTO profiles (user_id, learning_goal, onboarding_completed) VALUES (?, ?, 0)`).run(userId, body.goal || 'conversation');
  ensureSkillRows(db, userId);
  addNotification(db, userId, 'به LINGUA AI خوش آمدی! 👋', 'برای شروع، آزمون تعیین سطح هوشمند را انجام بده تا مسیر اختصاصی‌ات ساخته شود.', 'system');

  const token = await createSessionToken({ id: userId, email, name, role: 'student', level: 'A1' });
  const res = ok({ id: userId, name, email, role: 'student', level: 'A1', levelIndex: levelIndex('A1'), token }, { status: 201 });
  setSessionCookie(res, token, req);
  return res;
});
