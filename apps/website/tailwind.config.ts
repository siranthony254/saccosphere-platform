import type { Config } from 'tailwindcss'

const config: Config = {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: '#0C0E26',
        indigo: '#262C5E',
        violet: {
          DEFAULT: '#6D27DA',
          light: '#C3A5FF',
        },
        accent: {
          DEFAULT: '#E99A36',
          dark: '#884607',
        },
        muted: '#A7A8BC',
        ink: {
          DEFAULT: '#0C0E26',
          soft: '#464B70',
        },
        surface: '#F8F7FF',
        rule: 'rgba(109,39,218,0.15)',
      },
      fontFamily: {
        serif: ['var(--font-dm-serif)', 'Georgia', 'serif'],
        sans: ['var(--font-inter)', 'system-ui', 'sans-serif'],
      },
      maxWidth: {
        page: '860px',
        wide: '1120px',
      },
      borderRadius: {
        card: '14px',
        tile: '16px',
      },
      keyframes: {
        pulseDot: {
          '0%, 100%': { opacity: '1' },
          '50%': { opacity: '0.4' },
        },
      },
      animation: {
        'pulse-dot': 'pulseDot 2s ease-in-out infinite',
      },
    },
  },
  plugins: [],
}

export default config
