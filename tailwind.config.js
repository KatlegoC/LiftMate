/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Inter Variable"', 'Inter', 'system-ui', 'sans-serif'],
        heading: ['"Inter Variable"', 'Inter', 'system-ui', 'sans-serif'],
        mono: ['"Source Code Pro Variable"', '"Source Code Pro"', 'ui-monospace', 'Menlo', 'monospace'],
      },
      colors: {
        emerald: {
          500: '#10B981',
          600: '#059669',
        },
        brand: {
          DEFAULT: '#3ecf8e',
          light: '#3ecf8e',
          soft: '#10291e',
          ring: '#30ba79',
          solid: '#006239',
          'solid-hover': '#007a47',
        },
        ink: '#ededed',
        muted: '#a0a0a0',
        dim: '#8f8f8f',
        subtle: '#c4c4c4',
        canvas: '#121212',
        band: '#151515',
        surface: '#171717',
        raised: '#1c1c1c',
        edge: '#2e2e2e',
        'edge-soft': '#242424',
        'edge-strong': '#3a3a3a',
        line: 'rgba(255, 255, 255, 0.08)',
        accent: '#f2a33a',
        wa: {
          bg: '#0b141a',
          bar: '#202c33',
          in: '#202c33',
          out: '#005c4b',
          text: '#e9edef',
          meta: '#8696a0',
          link: '#53bdeb',
          send: '#00a884',
        },
      },
      borderRadius: {
        card: '16px',
        row: '10px',
        btn: '8px',
      },
      boxShadow: {
        float: '0 12px 40px rgba(0, 0, 0, 0.5)',
      },
      fontWeight: {
        book: '450',
      },
      maxWidth: {
        site: '1280px',
        page: '1200px',
      },
      keyframes: {
        'lm-marquee': { to: { transform: 'translateX(-50%)' } },
        'lm-float': { '50%': { transform: 'translateY(-4px)' } },
        'lm-pulse': { '50%': { opacity: '0.5' } },
        'lm-fade-in': { from: { opacity: '0' }, to: { opacity: '1' } },
      },
      animation: {
        'lm-fade-in': 'lm-fade-in 0.5s ease-out both',
        'lm-marquee': 'lm-marquee 40s linear infinite',
        'lm-float': 'lm-float 3s ease-in-out infinite',
        'lm-pulse': 'lm-pulse 600ms cubic-bezier(.4,0,.6,1) infinite',
      },
    },
  },
  plugins: [],
}
