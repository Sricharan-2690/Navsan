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
        raised: 'var(--tb-raised)',
        line: 'var(--tb-line)',
        ink: 'var(--tb-ink)',
        muted: 'var(--tb-muted)',
        accent: 'var(--tb-accent)',
        'accent-hover': 'var(--tb-accent-hover)',
        'accent-soft': 'var(--tb-accent-soft)',
        'accent-line': 'var(--tb-accent-line)',
        'accent-ink': 'var(--tb-accent-ink)',
        good: 'var(--tb-good)',
        warn: 'var(--tb-warn)',
        bad: 'var(--tb-bad)',
      },
      boxShadow: {
        focus: '0 0 0 3px color-mix(in srgb, var(--tb-accent) 22%, transparent)',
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
