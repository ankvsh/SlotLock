/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          navy: '#0B132B',      // Primary background, sidebar
          card: '#1C2541',      // Card surfaces
          accent: '#3F37C9',    // Purple accent for CTAs
          highlight: '#5BC0BE', // Cyan highlight for live/active states
          orange: '#F77F00',    // Orange highlights for maintenance/alerts
          slate: '#3A506B',     // Text muted / borders
          text: '#F4F5F6',      // White-ish text
        }
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'monospace'],
      },
    },
  },
  plugins: [],
};
