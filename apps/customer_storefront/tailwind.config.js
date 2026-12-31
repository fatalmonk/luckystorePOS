/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: ['selector', '[data-theme="dark"], html.dark, .dark'],
  content: [
    './app/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        warm: {
          bg: 'var(--color-paper)',
          surface: 'var(--color-surface)',
          fg: 'var(--color-foreground)',
          muted: 'var(--color-muted)',
          dim: 'var(--color-dim)',
          border: 'var(--color-border)',
          'border-light': 'var(--color-border-light)',
          'image-well': 'var(--color-image-well)',
          'image-well-border': 'var(--color-image-well-border)',
          accent: 'var(--color-accent)',
          'accent-hover': 'var(--color-accent-hover)',
          'accent-ghost': 'var(--color-accent-ghost)',
          'accent-text': 'var(--color-accent-text)',
          'accent-ink': 'var(--color-accent-ink)',
          'focus-ring': 'var(--color-focus-ring)',
          'accent-muted': 'var(--color-accent-muted)',
          'accent-dark': 'var(--color-accent-dark)',
          success: 'var(--color-success)',
          'success-text': 'var(--color-success-text)',
          'success-bg': 'var(--color-success-bg)',
          warning: 'var(--color-warning)',
          'warning-bg': 'var(--color-warning-bg)',
          danger: 'var(--color-danger)',
          'danger-text': 'var(--color-danger-text)',
          'danger-bg': 'var(--color-danger-bg)',
        },
      },
      fontFamily: {
        display: ['var(--font-display)'],
        body: ['var(--font-body)'],
        mono: ['var(--font-mono)'],
      },
      borderRadius: {
        'warm-sm': 'var(--radius-sm)',
        'warm-md': 'var(--radius-md)',
        'warm-lg': 'var(--radius-lg)',
        'warm-xl': 'var(--radius-xl)',
        'warm-control': 'var(--radius-control)',
        'warm-card': 'var(--radius-card)',
        'warm-panel': 'var(--radius-panel)',
        'warm-sheet': 'var(--radius-sheet)',
        'warm-gallery': 'var(--radius-gallery)',
      },
      boxShadow: {
        'warm-sm': 'var(--shadow-sm)',
        'warm-md': 'var(--shadow-md)',
        'warm-lg': 'var(--shadow-lg)',
        'warm-rest': 'var(--shadow-warm-rest)',
        'warm-hover': 'var(--shadow-warm-hover)',
        'warm-card-rest': 'var(--shadow-card-rest)',
        'warm-card-hover': 'var(--shadow-card-hover)',
        'warm-panel': 'var(--shadow-panel)',
        'warm-accent': 'var(--shadow-button-accent)',
        'search-focus': 'var(--shadow-search-focus)',
      },
    },
  },
  plugins: [
    function ({ addUtilities }) {
      const newUtilities = {
        '.text-label-md': {
          fontSize: '0.875rem',
          fontWeight: 'bold',
        },
        '.text-body-sm': {
          fontSize: '0.875rem',
        },
        '.text-label-sm': {
          fontSize: 'var(--text-xs)',
        },
      }
      addUtilities(newUtilities, ['responsive', 'hover'])
    },
  ],
}
