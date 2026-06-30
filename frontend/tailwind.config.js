/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // Neutral scale (Linear/Vercel-like). The UI is overwhelmingly neutral.
        canvas: "#fbfbfa", // off-white app background
        surface: "#ffffff", // cards
        ink: {
          DEFAULT: "#1c1c1e",
          900: "#0a0a0a",
          800: "#1c1c1e",
          700: "#3a3a3c",
          600: "#545456",
          500: "#6e6e73",
          400: "#8e8e93",
          300: "#aeaeb2",
          200: "#c7c7cc",
          100: "#e5e5ea",
          50: "#f2f2f4",
        },
        line: "#ececec", // hairline borders
        // The single accent: blue. Used for buttons, progress, selection, links.
        accent: {
          DEFAULT: "#2563eb",
          fg: "#ffffff",
          600: "#2563eb",
          500: "#3b82f6",
          400: "#60a5fa",
          50: "#eff6ff",
          100: "#dbeafe",
        },
        // Semantic — used sparingly and only for status.
        success: { DEFAULT: "#16a34a", soft: "#dcfce7", 50: "#f0fdf4" },
        warn: { DEFAULT: "#d97706", soft: "#fef3c7", 50: "#fffbeb" },
        danger: { DEFAULT: "#dc2626", soft: "#fee2e2", 50: "#fef2f2" },
      },
      borderRadius: { xl: "12px", "2xl": "16px" },
      fontFamily: {
        sans: [
          "Inter",
          "-apple-system",
          "BlinkMacSystemFont",
          "Segoe UI",
          "Roboto",
          "Helvetica Neue",
          "Arial",
          "sans-serif",
        ],
        mono: ["JetBrains Mono", "SF Mono", "Menlo", "Consolas", "monospace"],
      },
      fontSize: {
        "2xs": ["11px", "16px"],
      },
      boxShadow: {
        // Very light, premium elevations.
        card: "0 1px 2px rgba(16,24,40,0.04), 0 1px 3px rgba(16,24,40,0.06)",
        pop: "0 4px 12px rgba(16,24,40,0.08), 0 2px 4px rgba(16,24,40,0.04)",
        drawer: "-8px 0 24px rgba(16,24,40,0.08)",
      },
      keyframes: {
        "fade-in": { from: { opacity: "0" }, to: { opacity: "1" } },
        "fade-up": {
          from: { opacity: "0", transform: "translateY(4px)" },
          to: { opacity: "1", transform: "translateY(0)" },
        },
        "slide-in-right": {
          from: { transform: "translateX(100%)" },
          to: { transform: "translateX(0)" },
        },
        "pulse-soft": {
          "0%, 100%": { opacity: "1" },
          "50%": { opacity: "0.55" },
        },
        dash: { to: { "stroke-dashoffset": "-12" } },
        flow: { to: { "background-position": "200% 0" } },
      },
      animation: {
        "fade-in": "fade-in 150ms ease-out",
        "fade-up": "fade-up 150ms ease-out",
        "slide-in-right": "slide-in-right 200ms cubic-bezier(0.16,1,0.3,1)",
        "pulse-soft": "pulse-soft 1.4s ease-in-out infinite",
        dash: "dash 0.6s linear infinite",
        flow: "flow 1.2s linear infinite",
      },
    },
  },
  plugins: [],
};
