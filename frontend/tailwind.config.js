/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{vue,js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        primary: {
          50: '#fdf2f8',
          100: '#fce7f3',
          200: '#fbcfe8',
          300: '#f9a8d4',
          400: '#f472b6',
          500: '#ec4899',
          600: '#db2777',
          700: '#be185d',
          800: '#9d174d',
          900: '#831843',
          950: '#500724',
        },
        minio: {
          50: '#f7f5ff',
          100: '#f0ebff',
          200: '#e4daff',
          300: '#d1bcff',
          400: '#b894ff',
          500: '#9d68ff',
          600: '#8b3dff',
          700: '#7c24ed',
          800: '#6820c7',
          900: '#561ba3',
          950: '#360d6f',
        }
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
}
