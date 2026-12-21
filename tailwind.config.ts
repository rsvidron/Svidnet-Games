import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        bg: {
          DEFAULT: "#0f0f1a",
          raised: "#171727",
          muted: "#1f1f33",
        },
        fg: {
          DEFAULT: "#e6e6f0",
          muted: "#9a9ab0",
        },
        brand: {
          DEFAULT: "#7c5cff",
          strong: "#5b3fe0",
        },
        wrestling: "#e0434a",
        movie: "#3fb8c4",
      },
      fontFamily: {
        sans: ["'Inter'", "ui-sans-serif", "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [],
};

export default config;
