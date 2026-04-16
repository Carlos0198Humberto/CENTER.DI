/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        primary: {
          50:  '#eef3fb',
          100: '#d5e2f5',
          200: '#abc5ea',
          300: '#81a8df',
          400: '#578bd4',
          500: '#2d6ec9',
          600: '#1e5aa8',
          700: '#1e3a5f',
          800: '#162c49',
          900: '#0e1d33',
        },
        accent: {
          50:  '#fff7ed',
          100: '#ffedd5',
          200: '#fed7aa',
          300: '#fdba74',
          400: '#fb923c',
          500: '#f97316',
          600: '#ea6a00',
          700: '#c2570a',
        },
        success: {
          500: '#22c55e',
          600: '#16a34a',
        },
      },
      fontFamily: {
        sans: ['Nunito', 'Inter', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
