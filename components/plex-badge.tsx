import { Check } from "lucide-react";
import type { MediaStatus } from "@/lib/overseerr";

// Small corner overlay on a poster that says "this is on Plex" at a glance.
// Only renders for AVAILABLE and PARTIALLY_AVAILABLE — Downloading / Pending
// states clutter a browse grid and the title page covers them in full.
//
// The parent must be `position: relative` (poster-link already is).
export default function PlexBadge({
  status,
  size = "sm",
}: {
  status: MediaStatus | null | undefined;
  size?: "sm" | "md";
}) {
  if (status !== "AVAILABLE" && status !== "PARTIALLY_AVAILABLE") return null;

  const dot = size === "md" ? "w-6 h-6" : "w-5 h-5";
  const icon = size === "md" ? "w-3.5 h-3.5" : "w-3 h-3";
  const color =
    status === "AVAILABLE"
      ? "bg-success text-white"
      : "bg-warning text-black";
  const label =
    status === "AVAILABLE" ? "On Plex" : "Partially on Plex";

  return (
    <div
      className={`absolute top-1.5 right-1.5 ${dot} rounded-full ${color} ring-2 ring-bg flex items-center justify-center shadow-pop pointer-events-none`}
      title={label}
      aria-label={label}
    >
      <Check className={icon} strokeWidth={3} />
    </div>
  );
}
