import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      colors: {
        background: 'var(--tb-background)',
        surface: 'var(--tb-surface)',
        'surface-2': 'var(--tb-surface-2)',
        raised: 'var(--tb-raised)',
        line: 'var(--tb-line)',
        ink: 'var(--tb-ink)',
        muted: 'var(--tb-muted)',
        'muted-2': 'var(--tb-muted-2)',
        accent: 'var(--tb-accent)',
        'accent-hover': 'var(--tb-accent-hover)',
        'accent-700': 'var(--tb-accent-700)',
        'accent-soft': 'var(--tb-accent-soft)',
        'accent-line': 'var(--tb-accent-line)',
        'accent-ink': 'var(--tb-accent-ink)',
        good: 'var(--tb-good)',
        'good-50': 'var(--tb-good-50)',
        'good-100': 'var(--tb-good-100)',
        'good-700': 'var(--tb-good-700)',
        warn: 'var(--tb-warn)',
        'warn-50': 'var(--tb-warn-50)',
        'warn-100': 'var(--tb-warn-100)',
        'warn-700': 'var(--tb-warn-700)',
        bad: 'var(--tb-bad)',
        'bad-50': 'var(--tb-bad-50)',
        'bad-100': 'var(--tb-bad-100)',
        'bad-700': 'var(--tb-bad-700)',
      },
      borderColor: {
        soft: 'var(--tb-border-soft)',
      },
      boxShadow: {
        focus: '0 0 0 3px color-mix(in srgb, var(--tb-accent) 22%, transparent)',
        card: '0 2px 8px rgba(0,0,0,0.04), 0 1px 2px rgba(0,0,0,0.02)',
        'card-lift': '0 6px 16px rgba(0,0,0,0.06), 0 2px 4px rgba(0,0,0,0.03)',
      },
      borderRadius: {
        sm: '6px',
        md: '8px',
      },
    },
  },
  plugins: [],
};

export default config;
