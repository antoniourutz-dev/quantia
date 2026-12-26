/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      // Existing utility names preserve state variants across the shell, study and test modules.
      colors: {
        indigo: {50: '#ebfaf6', 100: '#d5f5ec', 200: '#a9eadb', 300: '#73dac8', 400: '#37c0ab', 500: '#008477', 600: '#00766c', 700: '#00645e', 800: '#0a524f', 900: '#103f41', 950: '#082c32'},
        slate: {50: '#f4f8fa', 100: '#edf3f6', 200: '#dce6ec', 300: '#bed0da', 400: '#8ca3b5', 500: '#596f83', 600: '#445e74', 700: '#304c65', 800: '#1b3b55', 900: '#102d4b', 950: '#0b2037'},
      },
      fontFamily: {
        sans: ['Plus Jakarta Sans', 'Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'sans-serif'],
      },
      boxShadow: {
        '2xs': '0 1px 0 0 rgba(15, 23, 42, 0.04)',
        xs: '0 1px 2px 0 rgba(15, 23, 42, 0.06)',
        premium: '0 20px 25px -5px rgba(15, 23, 42, 0.06), 0 8px 10px -6px rgba(15, 23, 42, 0.05)',
      },
    },
  },
  plugins: [],
};
