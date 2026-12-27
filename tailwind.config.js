/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Inter Variable"', 'Inter', 'Arial', 'sans-serif'],
        heading: ['"Manrope Variable"', 'Manrope', 'Arial', 'sans-serif'],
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
          'solid-hover': '#007a48',
        },
        ink: '#ededed',
        muted: '#a0a0a0',
        subtle: '#c4c4c4',
        canvas: '#121212',
        surface: '#171717',
        raised: '#1f1f1f',
        line: 'rgba(255, 255, 255, 0.08)',
      },
      fontWeight: {
        book: '450',
      },
      maxWidth: {
        site: '1280px',
      },
      keyframes: {
        'lm-marquee': { to: { transform: 'translateX(-50%)' } },
        'lm-float': { '50%': { transform: 'translateY(-4px)' } },
        'lm-pulse': { '50%': { opacity: '0.5' } },
      },
      animation: {
        'lm-marquee': 'lm-marquee 40s linear infinite',
        'lm-float': 'lm-float 3s ease-in-out infinite',
        'lm-pulse': 'lm-pulse 600ms cubic-bezier(.4,0,.6,1) infinite',
      },
    },
  },
  plugins: [],
}
