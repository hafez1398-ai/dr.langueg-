'use client';

/**
 * Last-resort error boundary for failures in the root layout itself. It cannot
 * rely on app CSS variables or providers, so it carries its own inline styles.
 */
export default function GlobalError({ error }: { error: Error & { digest?: string } }) {
  return (
    <html lang="fa" dir="rtl">
      <body style={{ margin: 0, fontFamily: 'system-ui, Tahoma, sans-serif', background: '#f6f7fb', color: '#111827' }}>
        <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 16 }}>
          <div style={{ maxWidth: 420, width: '100%', background: '#fff', borderRadius: 20, padding: 32, textAlign: 'center', boxShadow: '0 10px 40px rgba(15,23,42,.08)' }}>
            <div style={{ fontSize: 44, fontWeight: 900, color: '#4562f0' }}>خطا</div>
            <h1 style={{ margin: '12px 0 8px', fontSize: 20, fontWeight: 800 }}>برنامه با خطای غیرمنتظره مواجه شد</h1>
            <p style={{ margin: 0, fontSize: 14, lineHeight: 1.9, color: '#6b7280' }}>
              صفحه را دوباره بارگذاری کن. اگر مشکل ادامه داشت، چند دقیقهٔ دیگر سر بزن؛ پیشرفت یادگیری‌ات محفوظ است.
            </p>
            {error?.digest ? <p style={{ marginTop: 12, fontSize: 10, color: '#9ca3af', direction: 'ltr' }}>{error.digest}</p> : null}
            <a href="/" style={{ display: 'inline-block', marginTop: 24, padding: '10px 20px', borderRadius: 12, background: '#4562f0', color: '#fff', textDecoration: 'none', fontWeight: 700 }}>
              بازگشت به صفحهٔ اصلی
            </a>
          </div>
        </div>
      </body>
    </html>
  );
}
