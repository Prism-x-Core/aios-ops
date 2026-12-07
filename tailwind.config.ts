import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: ["class"],
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        bg: "var(--bg)",
        surface: {
          1: "var(--surface-1)",
          2: "var(--surface-2)",
          3: "var(--surface-3)",
        },
        border: {
          DEFAULT: "var(--border)",
          strong: "var(--border-strong)",
        },
        ink: {
          DEFAULT: "var(--text)",
          muted: "var(--text-muted)",
          faint: "var(--text-faint)",
        },
        neon: {
          DEFAULT: "#00FF6A",
          hover: "#22E07A",
          deep: "#0B3D1F",
        },
        sem: {
          ok: "#00FF6A",
          warn: "#FFB020",
          danger: "#FF4D4F",
          info: "#38BDF8",
          neutral: "#7C8B82",
        },
      },
      fontFamily: {
        display: ["var(--font-display)", "system-ui", "sans-serif"],
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "monospace"],
      },
      borderRadius: {
        ops: "6px",
        panel: "8px",
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
};

export default config;
