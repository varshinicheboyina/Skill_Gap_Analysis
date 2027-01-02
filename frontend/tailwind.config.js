/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        sb: {
          bg: '#0B1120',
          secondary: '#111B2E',
          card: '#152238',
          'card-hover': '#192944',
          teal: '#16C7B7',
          'teal-dim': '#0FA396',
          indigo: '#8B7CFF',
          text: '#F4F7FB',
          muted: '#94A3B8',
          border: 'rgba(148, 163, 184, 0.14)',
          'border-strong': 'rgba(148, 163, 184, 0.24)',
          warn: '#F59E0B',
          danger: '#F43F5E',
        },
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      borderRadius: {
        card: '16px',
        control: '10px',
      },
      boxShadow: {
        card: '0 8px 32px rgba(4, 9, 20, 0.35)',
        'glow-teal': '0 0 0 1px rgba(22, 199, 183, 0.35), 0 10px 30px -10px rgba(22, 199, 183, 0.3)',
        elevated: '0 20px 50px rgba(3, 8, 18, 0.55)',
      },
    },
  },
  plugins: [],
};
