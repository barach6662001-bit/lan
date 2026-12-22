import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        obsidian: "#090D0B",
        surface: "#111815",
        surface2: "#17211C",
        volt: "#CEFA4D",
        bone: "#F3F3EC",
        muted: "#8A9990",
      },
    },
  },
  plugins: [],
};

export default config;
