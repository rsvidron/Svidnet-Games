import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // Warm-dark editorial surfaces — the whole app now shares the
        // landing + Home palette. Shifting the tokens here once lets
        // pages we haven't individually restyled (admin, settings,
        // profile, library, …) pick up the warm bg + cream text for
        // free, so nothing reads half-warm, half-cool mid-navigation.
        bg: {
          DEFAULT: "#0F0D0A",
          raised: "#1A1612",
          muted: "#221D17",
          hover: "#2A241D",
        },
        fg: {
          DEFAULT: "#F2EDE3",
          muted: "#B8AFA0",
          subtle: "#807867",
        },
        border: {
          DEFAULT: "#2E2820",
          strong: "#3A332A",
        },
        // Primary UI accent — brand orange, pulled from the logo
        // (octagon star + play triangle + underline-E). Was indigo
        // before the brand mark landed.
        accent: {
          DEFAULT: "#f08a1a",
          strong: "#d97112",
          soft: "#f8a855",
        },
        // Semantic colors.
        success: "#10b981",
        warning: "#f59e0b",
        danger: "#ef4444",
        // Sub-app theming (unchanged where it matters).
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
        serif: ["var(--font-fraunces)", "'Times New Roman'", "serif"],
      },
      letterSpacing: {
        poster: "0.02em",
      },
      boxShadow: {
        card: "0 1px 2px 0 rgba(0, 0, 0, 0.3), 0 4px 16px -4px rgba(0, 0, 0, 0.4)",
        pop: "0 10px 32px -8px rgba(240, 138, 26, 0.38)",
      },
      backgroundImage: {
        "poster-fallback":
          "linear-gradient(135deg, #5a2b00 0%, #f08a1a 60%, #ffcf6b 120%)",
        "hero-fade":
          "linear-gradient(to bottom, rgba(15,13,10,0) 0%, rgba(15,13,10,0.55) 55%, rgba(15,13,10,0.95) 85%, #0F0D0A 100%)",
      },
    },
  },
  plugins: [],
};

export default config;
