import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['var(--font-sans)', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      colors: {
        primary: 'var(--color-primary)',
        'primary-foreground': 'var(--color-primary-foreground)',
        cta: 'var(--color-cta)',
        'cta-foreground': 'var(--color-cta-foreground)',
        background: 'var(--color-background)',
        surface: 'var(--color-surface)',
        'surface-elevated': 'var(--color-surface-elevated)',
        input: 'var(--color-input-bg)',
        'muted-surface': 'var(--color-muted-surface)',
        border: 'var(--color-border)',
        muted: 'var(--color-muted)',
        foreground: 'var(--color-foreground)',
        success: 'var(--color-success)',
        'success-soft': 'var(--color-success-soft)',
        danger: 'var(--color-danger)',
        'danger-soft': 'var(--color-danger-soft)',
        warning: 'var(--color-warning)',
        'warning-soft': 'var(--color-warning-soft)',
      },
      fontSize: {
        // Semantic typography tokens. Each bundles size + line-height + tracking
        // + weight, sourced from CSS vars in theme.css. Edit those vars to retune
        // the global ramp; do NOT add new arbitrary text-{size} classes in
        // components — pick the closest semantic token here instead.
        'display-lg': [
          'var(--text-display-lg-size)',
          {
            lineHeight: 'var(--text-display-lg-leading)',
            letterSpacing: 'var(--text-display-lg-tracking)',
            fontWeight: 'var(--text-display-lg-weight)',
          },
        ],
        'display-md': [
          'var(--text-display-md-size)',
          {
            lineHeight: 'var(--text-display-md-leading)',
            letterSpacing: 'var(--text-display-md-tracking)',
            fontWeight: 'var(--text-display-md-weight)',
          },
        ],
        'heading-page': [
          'var(--text-heading-page-size)',
          {
            lineHeight: 'var(--text-heading-page-leading)',
            letterSpacing: 'var(--text-heading-page-tracking)',
            fontWeight: 'var(--text-heading-page-weight)',
          },
        ],
        'heading-section': [
          'var(--text-heading-section-size)',
          {
            lineHeight: 'var(--text-heading-section-leading)',
            letterSpacing: 'var(--text-heading-section-tracking)',
            fontWeight: 'var(--text-heading-section-weight)',
          },
        ],
        'heading-card': [
          'var(--text-heading-card-size)',
          {
            lineHeight: 'var(--text-heading-card-leading)',
            letterSpacing: 'var(--text-heading-card-tracking)',
            fontWeight: 'var(--text-heading-card-weight)',
          },
        ],
        'body-lg': [
          'var(--text-body-lg-size)',
          {
            lineHeight: 'var(--text-body-lg-leading)',
            letterSpacing: 'var(--text-body-lg-tracking)',
            fontWeight: 'var(--text-body-lg-weight)',
          },
        ],
        'body-md': [
          'var(--text-body-md-size)',
          {
            lineHeight: 'var(--text-body-md-leading)',
            letterSpacing: 'var(--text-body-md-tracking)',
            fontWeight: 'var(--text-body-md-weight)',
          },
        ],
        'body-sm': [
          'var(--text-body-sm-size)',
          {
            lineHeight: 'var(--text-body-sm-leading)',
            letterSpacing: 'var(--text-body-sm-tracking)',
            fontWeight: 'var(--text-body-sm-weight)',
          },
        ],
        caption: [
          'var(--text-caption-size)',
          {
            lineHeight: 'var(--text-caption-leading)',
            letterSpacing: 'var(--text-caption-tracking)',
            fontWeight: 'var(--text-caption-weight)',
          },
        ],
        overline: [
          'var(--text-overline-size)',
          {
            lineHeight: 'var(--text-overline-leading)',
            letterSpacing: 'var(--text-overline-tracking)',
            fontWeight: 'var(--text-overline-weight)',
          },
        ],
      },
      ringColor: {
        DEFAULT: 'var(--color-ring)',
      },
      ringOffsetColor: {
        background: 'var(--color-background)',
        surface: 'var(--color-surface)',
      },
      borderRadius: {
        sm: 'var(--radius-sm)',
        md: 'var(--radius-md)',
      },
    },
  },
  plugins: [],
};

export default config;
