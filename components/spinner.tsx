import { Loader2 } from "lucide-react";

type Size = "xs" | "sm" | "md" | "lg";

const sizeClass: Record<Size, string> = {
  xs: "w-3 h-3",
  sm: "w-4 h-4",
  md: "w-5 h-5",
  lg: "w-8 h-8",
};

/**
 * A single visible "something is loading" affordance. Lucide's Loader2
 * already has the spin keyframes baked into Tailwind via `animate-spin`;
 * we just pick a size and a color token so callers don't repeat the
 * same three classes.
 */
export default function Spinner({
  size = "sm",
  className = "",
}: {
  size?: Size;
  className?: string;
}) {
  return (
    <Loader2
      className={`${sizeClass[size]} animate-spin ${className}`}
      aria-hidden
    />
  );
}
