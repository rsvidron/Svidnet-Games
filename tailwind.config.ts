import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        bg: {
          DEFAULT: "#0a0a0f",
          raised: "#141418",
          muted: "#1d1d22",
        },
        fg: {
          DEFAULT: "#f5f1e8",
          muted: "#8f8a80",
        },
        brand: {
          DEFAULT: "#ef2b2b",
          strong: "#c81c1c",
        },
        wrestling: {
          DEFAULT: "#ef2b2b",
          ink: "#8c0d0d",
        },
        gold: {
          DEFAULT: "#ffb800",
          strong: "#e09900",
        },
        movie: "#3fb8c4",
      },
      fontFamily: {
        sans: ["var(--font-inter)", "ui-sans-serif", "system-ui", "sans-serif"],
        display: ["var(--font-anton)", "'Impact'", "sans-serif"],
      },
      letterSpacing: {
        poster: "0.02em",
      },
      backgroundImage: {
        "poster-fallback":
          "linear-gradient(135deg, #8c0d0d 0%, #ef2b2b 50%, #ffb800 120%)",
        "grain":
          "radial-gradient(circle at 20% 10%, rgba(255,184,0,0.06), transparent 40%), radial-gradient(circle at 80% 70%, rgba(239,43,43,0.08), transparent 45%)",
      },
    },
  },
  plugins: [],
};

export default config;
