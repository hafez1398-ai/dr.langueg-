import type { Metadata, Viewport } from 'next';
import { connection } from 'next/server';
import './globals.css';
import { ThemeProvider } from '@/components/theme-provider';
import { ToastProvider } from '@/components/toast';
import { FullscreenProvider } from '@/components/fullscreen-provider';
import { PersianVoiceProvider } from '@/components/persian-voice-provider';
import { getDb, safeJson } from '@/lib/db';
import { resolveSiteBrand } from '@/lib/site-brand';

/** The platform name/tagline comes from admin settings (falls back to LINGUA AI). */
function metadataBrand() {
  try {
    const row = getDb().prepare(`SELECT value_json FROM settings WHERE key = 'site'`).get() as { value_json: string } | undefined;
    return resolveSiteBrand(safeJson<Record<string, unknown>>(row?.value_json, {}));
  } catch {
    return resolveSiteBrand(null);
  }
}

export async function generateMetadata(): Promise<Metadata> {
  // The platform name is stored in the database, so the title must be rendered
  // per request (otherwise a static build would freeze the old name).
  try {
    await connection();
  } catch {
    /* not inside a request scope (e.g. build-time prerender) */
  }
  const brand = metadataBrand();
  return {
    title: {
      default: `${brand.titleFa} — ${brand.taglineFa}`,
      template: `%s | ${brand.titleFa}`,
    },
    description:
      'پلتفرم هوشمند یادگیری زبان انگلیسی برای فارسی‌زبانان: یادگیری تصویری، مکالمه با هوش مصنوعی، آزمایشگاه تلفظ، مرور فاصله‌دار و برنامهٔ یادگیری اختصاصی.',
    keywords: ['آموزش زبان انگلیسی', 'یادگیری انگلیسی', 'هوش مصنوعی', 'مکالمه انگلیسی', brand.titleFa],
    applicationName: brand.titleFa,
  };
}

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f6f7fb' },
    { media: '(prefers-color-scheme: dark)', color: '#0b0e1a' },
  ],
  width: 'device-width',
  initialScale: 1,
};

const themeScript = `
(function(){
  try {
    var t = localStorage.getItem('lingua-theme');
    if (t === 'dark' || (!t && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
      document.documentElement.classList.add('dark');
    }
  } catch(e){}
})();
`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fa" dir="rtl" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-screen antialiased">
        <ThemeProvider>
          <ToastProvider>
            <FullscreenProvider>
              <PersianVoiceProvider>{children}</PersianVoiceProvider>
            </FullscreenProvider>
          </ToastProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
