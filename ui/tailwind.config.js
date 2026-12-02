import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));

const token = (name) => `rgb(var(${name}) / <alpha-value>)`;

/** @type {import('tailwindcss').Config} */
export default {
  content: [
    join(here, 'index.html'),
    join(here, 'src/**/*.{ts,tsx}'),
  ],
  darkMode: ['selector', '[data-theme="dark"]'],
  theme: {
    extend: {
      colors: {
        bg:         token('--bg'),
        surface:    token('--surface'),
        raised:     token('--raised'),
        band:       token('--band'),
        line:       token('--line'),
        'line-soft': token('--line-soft'),

        ink: {
          DEFAULT: token('--ink'),
          80:      token('--ink-80'),
          60:      token('--ink-60'),
          40:      token('--ink-40'),
          20:      token('--ink-20'),
          10:      token('--ink-10'),
          5:       token('--ink-5'),
        },

        blue: {
          DEFAULT: token('--blue'),
          dim:     token('--blue-dim'),
          soft:    token('--blue-soft'),
        },
        crimson: {
          DEFAULT: token('--crimson'),
          soft:    token('--crimson-soft'),
        },
        salmon: {
          DEFAULT: token('--salmon'),
          soft:    token('--salmon-soft'),
          deep:    token('--salmon-deep'),
        },
        mint: {
          DEFAULT: token('--mint'),
          soft:    token('--mint-soft'),
          deep:    token('--mint-deep'),
        },
        grape: {
          DEFAULT: token('--grape'),
          soft:    token('--grape-soft'),
        },
      },
      fontFamily: {
        display: ['"General Sans"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        body:    ['Satoshi', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        mono:    ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      fontSize: {
        xxs: ['11px', { lineHeight: '14px' }],
        xs:  ['12px', { lineHeight: '16px' }],
        sm:  ['13px', { lineHeight: '18px' }],
        base:['14px', { lineHeight: '20px' }],
        lg:  ['16px', { lineHeight: '22px' }],
        xl:  ['18px', { lineHeight: '24px' }],
        '2xl':['22px',{ lineHeight: '28px' }],
        '3xl':['26px',{ lineHeight: '32px' }],
      },
      letterSpacing: {
        label:   '0.10em',
        heading: '-0.015em',
      },
      borderRadius: {
        xs:  '4px',
        sm:  '6px',
        DEFAULT: '8px',
        md:  '10px',
        lg:  '12px',
      },
      boxShadow: {
        xs:   '0 1px 0 rgb(var(--shadow) / 0.04)',
        sm:   '0 1px 2px rgb(var(--shadow) / 0.08), 0 1px 0 rgb(var(--shadow) / 0.04)',
        md:   '0 8px 24px -12px rgb(var(--shadow) / 0.18), 0 2px 4px rgb(var(--shadow) / 0.08)',
        lg:   '0 20px 60px -20px rgb(var(--shadow) / 0.30), 0 8px 24px -12px rgb(var(--shadow) / 0.16)',
        glow: '0 0 0 1px rgb(var(--blue) / 0.4), 0 8px 32px -8px rgb(var(--blue) / 0.5)',
      },
      keyframes: {
        'subtle-float': {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%':      { transform: 'translateY(-2px)' },
        },
      },
    },
  },
  plugins: [],
};
