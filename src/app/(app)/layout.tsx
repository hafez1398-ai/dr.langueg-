import { getSessionUser } from '@/lib/auth';
import { getDb, safeJson } from '@/lib/db';
import { AppShell } from '@/components/app-shell';
import { AuthGate } from '@/components/auth-gate';
import { Wrench } from 'lucide-react';

function maintenanceEnabled(): boolean {
  try {
    const row = getDb().prepare(`SELECT value_json FROM settings WHERE key = 'site'`).get() as { value_json: string } | undefined;
    const site = safeJson<{ maintenanceMode?: boolean; maintenance?: boolean; supportEmail?: string }>(row?.value_json, {});
    return Boolean(site.maintenanceMode) || Boolean(site.maintenance);
  } catch {
    return false;
  }
}

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  // Server can only see the cookie; if it's missing, AuthGate verifies a
  // Bearer token from sessionStorage (cookie-less preview contexts).
  const user = await getSessionUser();
  if (!user) {
    return (
      <AuthGate initialUser={null}>
        <AppShell>{children}</AppShell>
      </AuthGate>
    );
  }
  if (user.role !== 'admin' && maintenanceEnabled()) {
    return (
      <div className="grid min-h-screen place-items-center bg-[var(--bg)] px-4">
        <div className="card w-full max-w-md p-8 text-center">
          <span className="mx-auto mb-4 grid h-16 w-16 place-items-center rounded-2xl bg-amber-500/15 text-amber-600 dark:text-amber-400">
            <Wrench className="h-8 w-8" />
          </span>
          <h1 className="text-xl font-extrabold">سیستم در حال به‌روزرسانی است</h1>
          <p className="mt-2 text-sm leading-7 text-[var(--fg-muted)]">
            {user.name} عزیز، پلتفرم موقتاً برای بهبود سرویس در حال نگهداری است. چند دقیقهٔ دیگر دوباره سر بزن؛ پیشرفت یادگیری‌ات محفوظ است.
          </p>
          <a href="/login" className="btn-soft mt-6 w-full">بازگشت به صفحهٔ ورود</a>
        </div>
      </div>
    );
  }
  return (
    <AuthGate initialUser={{ id: user.id, name: user.name, email: user.email, role: user.role }}>
      <AppShell>{children}</AppShell>
    </AuthGate>
  );
}
