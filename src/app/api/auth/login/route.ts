import { getDb } from '@/lib/db';
import { createSessionToken, setSessionCookie, verifyPassword, type Role } from '@/lib/auth';
import { fail, ok, readJson, enforceRateLimit, withPublic } from '@/lib/api';

export const runtime = 'nodejs';

interface Body {
  email?: string;
  password?: string;
}

export const POST = withPublic(async ({ req }) => {
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local';
  enforceRateLimit(`login:${ip}`, 20, 60_000, 'تلاش‌های ورود بیش از حد مجاز است.');

  const body = await readJson<Body>(req);
  const email = (body.email || '').trim().toLowerCase();
  const password = body.password || '';
  if (!email || !password) return fail('ایمیل و رمز عبور را وارد کنید.');

  const db = getDb();
  const user = db.prepare(`SELECT id, email, name, role, level, password_hash, status, token_version FROM users WHERE lower(email) = ?`).get(email) as
    | { id: number; email: string; name: string; role: Role; level: string; password_hash: string; status: string; token_version: number | null }
    | undefined;

  if (!user || !verifyPassword(password, user.password_hash)) {
    return fail('ایمیل یا رمز عبور نادرست است.', 401);
  }
  if (user.status !== 'active') {
    return fail('حساب کاربری شما غیرفعال شده است. با پشتیبانی تماس بگیرید.', 403);
  }

  const token = await createSessionToken({ id: user.id, email: user.email, name: user.name, role: user.role, level: user.level, tv: Number(user.token_version || 0) });
  const res = ok({ id: user.id, name: user.name, email: user.email, role: user.role, level: user.level, token });
  setSessionCookie(res, token, req);
  return res;
});
