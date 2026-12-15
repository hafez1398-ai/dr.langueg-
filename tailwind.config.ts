import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: 'class',
  content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Vazirmatn Variable', 'Inter Variable', 'system-ui', 'sans-serif'],
        en: ['Inter Variable', 'system-ui', 'sans-serif'],
        fa: ['Vazirmatn Variable', 'Tahoma', 'sans-serif'],
      },
      colors: {
        brand: {
          50: '#eef4ff',
          100: '#dce6ff',
          200: '#bccfff',
          300: '#93aeff',
          400: '#6787fb',
          500: '#4562f0',
          600: '#3145d9',
          700: '#2837b0',
          800: '#25318c',
          900: '#232f6f',
          950: '#161c42',
        },
        accent: {
          50: '#ecfdf8',
          100: '#d1faee',
          200: '#a7f3dc',
          300: '#6ee7c5',
          400: '#35d2a9',
          500: '#12b98f',
          600: '#079474',
          700: '#0a775f',
          800: '#0c5e4d',
          900: '#0c4d40',
        },
        gold: {
          400: '#fbbf24',
          500: '#f59e0b',
          600: '#d97706',
        },
        surface: {
          light: '#ffffff',
          soft: '#f6f7fb',
          dark: '#0e1120',
          darkSoft: '#151a2e',
          darkCard: '#1a2038',
        },
      },
      boxShadow: {
        soft: '0 4px 24px -6px rgba(30, 41, 99, 0.12)',
        card: '0 1px 2px rgba(16,24,40,.04), 0 8px 24px -8px rgba(16,24,40,.10)',
        glow: '0 0 0 1px rgba(69,98,240,.18), 0 8px 32px -8px rgba(69,98,240,.35)',
        darkCard: '0 1px 2px rgba(0,0,0,.3), 0 12px 32px -12px rgba(0,0,0,.5)',
      },
      borderRadius: {
        '2xl': '1rem',
        '3xl': '1.5rem',
        '4xl': '2rem',
      },
      keyframes: {
        'fade-up': {
          '0%': { opacity: '0', transform: 'translateY(10px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        'fade-in': {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        'pop': {
          '0%': { transform: 'scale(.92)', opacity: '0' },
          '60%': { transform: 'scale(1.03)', opacity: '1' },
          '100%': { transform: 'scale(1)' },
        },
        'pulse-ring': {
          '0%': { transform: 'scale(.9)', opacity: '0.7' },
          '70%': { transform: 'scale(1.45)', opacity: '0' },
          '100%': { transform: 'scale(1.45)', opacity: '0' },
        },
        shimmer: {
          '0%': { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' },
        },
        float: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-8px)' },
        },
      },
      animation: {
        'fade-up': 'fade-up .5s cubic-bezier(.2,.8,.2,1) both',
        'fade-in': 'fade-in .4s ease both',
        pop: 'pop .35s cubic-bezier(.2,.8,.2,1) both',
        'pulse-ring': 'pulse-ring 1.5s cubic-bezier(.2,.8,.2,1) infinite',
        shimmer: 'shimmer 1.8s linear infinite',
        float: 'float 5s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};

export default config;
