import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // Neutral dark surfaces, cool gray tint (Overseerr-ish).
        bg: {
          DEFAULT: "#0d0f14",
          raised: "#161922",
          muted: "#1d212b",
          hover: "#242836",
        },
        fg: {
          DEFAULT: "#f3f4f6",
          muted: "#9ca3af",
          subtle: "#6b7280",
        },
        border: {
          DEFAULT: "#262a36",
          strong: "#363b4a",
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
          "linear-gradient(to bottom, rgba(13,15,20,0) 0%, rgba(13,15,20,0.55) 55%, rgba(13,15,20,0.95) 85%, #0d0f14 100%)",
      },
    },
  },
  plugins: [],
};

export default config;
