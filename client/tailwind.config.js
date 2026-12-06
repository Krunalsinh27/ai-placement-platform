/** @type {import('tailwindcss').Config} */
const brand = {
  50: '#effaf8',
  100: '#d3f3ee',
  200: '#a8e6dd',
  300: '#72d2c8',
  400: '#3fb8ae',
  500: '#1f9b94',
  600: '#167e7b',
  700: '#146564',
  800: '#145151',
  900: '#134343',
};

export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        brand,
        primary: brand,
      },
      fontFamily: {
        sans: ['"Public Sans"', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
    },
  },
  plugins: [],
}
