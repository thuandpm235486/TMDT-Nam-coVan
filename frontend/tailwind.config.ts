import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./features/**/*.{ts,tsx}", "./shared/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["Tahoma", "Geneva", "sans-serif"],
        serif: ["var(--font-serif)", "Georgia", "serif"],
      },
      colors: {
        brand: { DEFAULT: "#15803d", dark: "#166534" },
        mushroom: { DEFAULT: "#8B261D", dark: "#5C1812", soft: "#F4E8E1" },
        cream: { DEFAULT: "#FAF4E6", deep: "#F1E5CF" },
        copper: { DEFAULT: "#A46B32", light: "#E4BE73" },
        forest: { DEFAULT: "#193B38", dark: "#10292B" },
      },
    },
  },
  plugins: [],
};
export default config;
