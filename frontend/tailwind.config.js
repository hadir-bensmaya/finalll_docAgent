/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["Inter", "system-ui", "sans-serif"],
        mono: ["JetBrains Mono", "monospace"],
      },
      colors: {
        aether: {
          bg: "#060913",
          sidebar: "#090D1A",
          card: "#0D1326",
          cardHover: "#121A33",
          indigo: "#6366F1",
          violet: "#8B5CF6",
          cyan: "#38BDF8",
          emerald: "#10B981",
          amber: "#F59E0B",
          rose: "#F43F5E",
        },
      },
      boxShadow: {
        "aether-glow": "0 0 28px -6px rgba(99, 102, 241, 0.45)",
        "aether-card": "0 8px 32px rgba(2, 6, 23, 0.55)",
      },
    },
  },
  plugins: [],
};
