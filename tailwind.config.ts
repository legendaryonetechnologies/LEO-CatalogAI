/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        // Warm white, charcoal, electric magenta design system
        canvas: {
          DEFAULT: 'var(--bg-canvas)',
          subtle: 'var(--bg-subtle)',
          card: 'var(--bg-card)',
          elevated: 'var(--bg-elevated)',
        },
        ink: {
          DEFAULT: 'var(--text-primary)',
          secondary: 'var(--text-secondary)',
          muted: 'var(--text-muted)',
          inverse: 'var(--text-inverse)',
        },
        line: {
          DEFAULT: 'var(--border-default)',
          strong: 'var(--border-strong)',
        },
        magenta: {
          50: '#fff0f7',
          100: '#ffe3f1',
          200: '#ffc7e3',
          300: '#ff99cc',
          400: '#ff5cad',
          500: '#e6007a',
          600: '#cc006c',
          700: '#a80058',
          800: '#8a0049',
          900: '#72003d',
          950: '#450022',
        },
        charcoal: {
          50: '#f6f6f7',
          100: '#e2e2e5',
          200: '#c5c5ca',
          300: '#9fa0a8',
          400: '#7b7c86',
          500: '#60616b',
          600: '#4c4d55',
          700: '#3f3f46',
          800: '#27272a',
          900: '#1c1c1f',
          950: '#111113',
        },
        warm: {
          50: '#fcfbf9',
          100: '#f7f5f0',
          200: '#eeebe3',
          300: '#e0dbd0',
          400: '#cbc4b5',
        },
      },
      fontFamily: {
        sans: ['"Inter"', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
        display: ['"Plus Jakarta Sans"', '"Inter"', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      boxShadow: {
        soft: '0 1px 2px rgba(17, 17, 19, 0.04), 0 2px 8px rgba(17, 17, 19, 0.04)',
        card: '0 1px 3px rgba(17, 17, 19, 0.05), 0 6px 20px rgba(17, 17, 19, 0.04)',
        popover: '0 12px 32px rgba(17, 17, 19, 0.14)',
      },
    },
  },
  plugins: [],
};
