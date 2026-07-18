import type { Config } from 'tailwindcss';

/**
 * Calm, high-contrast theme for behavioral health.
 * Soft surfaces, readable type, clear primary actions.
 */
const config: Config = {
  content: [
    './app/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        clarity: {
          bg: '#0c1222',
          surface: '#141c2e',
          elevated: '#1c263c',
          card: '#182235',
          border: '#2d3b55',
          borderSoft: '#243149',
          text: '#f1f5f9',
          muted: '#94a3b8',
          faint: '#64748b',
          primary: '#5ec8f2',
          primaryDark: '#2ba4d9',
          primarySoft: 'rgba(94, 200, 242, 0.12)',
          success: '#4ade80',
          successSoft: 'rgba(74, 222, 128, 0.12)',
          warning: '#fbbf24',
          warningSoft: 'rgba(251, 191, 36, 0.12)',
          danger: '#f87171',
          dangerSoft: 'rgba(248, 113, 113, 0.12)',
          focus: '#c4b5fd',
          accent: '#a78bfa',
        },
      },
      fontFamily: {
        sans: [
          'ui-sans-serif',
          'system-ui',
          '-apple-system',
          'Segoe UI',
          'Roboto',
          'Helvetica Neue',
          'Arial',
          'sans-serif',
        ],
      },
      boxShadow: {
        card: '0 8px 32px rgba(0, 0, 0, 0.28)',
        soft: '0 2px 12px rgba(0, 0, 0, 0.2)',
        glow: '0 0 40px rgba(94, 200, 242, 0.15)',
      },
      borderRadius: {
        '2xl': '1rem',
        '3xl': '1.25rem',
      },
      minHeight: {
        touch: '48px',
      },
      minWidth: {
        touch: '48px',
      },
      maxWidth: {
        content: '42rem',
        shell: '48rem',
      },
    },
  },
  plugins: [],
};

export default config;
