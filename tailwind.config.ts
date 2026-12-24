import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        canvas: "var(--bg-canvas)",
        card: "var(--bg-card)",
        card2: "var(--bg-card2)",
        ink: "var(--text-ink)",
        muted: "var(--text-muted)",
        line: "var(--border-line)",
        brand: {
          DEFAULT: "#15803D",
          dark: "#14532D",
          light: "#DCFCE7",
          volt: "#B9F227",
        },
      },
      boxShadow: {
        soft: "0 1px 3px rgba(15, 23, 42, 0.05), 0 4px 16px rgba(15, 23, 42, 0.04)",
        card: "0 2px 8px rgba(15, 23, 42, 0.06)",
      },
    },
  },
  plugins: [],
};
export default config;
