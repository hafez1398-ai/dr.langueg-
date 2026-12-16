import type { Metadata, Viewport } from 'next';
import './globals.css';
import { ThemeProvider } from '@/components/theme-provider';
import { ToastProvider } from '@/components/toast';
import { FullscreenProvider } from '@/components/fullscreen-provider';
import { PersianVoiceProvider } from '@/components/persian-voice-provider';

export const metadata: Metadata = {
  title: {
    default: 'LINGUA AI — اکوسیستم هوشمند یادگیری انگلیسی',
    template: '%s | LINGUA AI',
  },
  description:
    'پلتفرم هوشمند یادگیری زبان انگلیسی برای فارسی‌زبانان: یادگیری تصویری، مکالمه با هوش مصنوعی، آزمایشگاه تلفظ، مرور فاصله‌دار و برنامهٔ یادگیری اختصاصی.',
  keywords: ['آموزش زبان انگلیسی', 'یادگیری انگلیسی', 'هوش مصنوعی', 'مکالمه انگلیسی', 'LINGUA AI'],
  applicationName: 'LINGUA AI',
};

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
