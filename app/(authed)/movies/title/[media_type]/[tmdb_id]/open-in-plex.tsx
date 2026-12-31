"use client";

// Open in Plex — different strategy per platform:
//
// • Desktop: use Overseerr's `app.plex.tv/desktop#!/server/…/details?key=…`
//   URL. That routes to the user's own server and the specific item.
//
// • Mobile: use the `watch.plex.tv/{movie|show}/<slug>` URL if we were
//   able to resolve one via Plex Discover. Plex iOS has registered a
//   Universal Link handler for watch.plex.tv, so a plain <a> tap in
//   Safari opens the Plex native app straight on the title — no URL
//   scheme hacks, no fallback timer, no "app opens on Home" problem.
//   If Discover didn't find a match (rare for mainstream content),
//   fall back to a `plex://preplay?…` scheme that at least opens the
//   app.

import { useRef } from "react";

function isMobile(): boolean {
  if (typeof navigator === "undefined") return false;
  return /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
}

function toSchemeFallback(
  webUrl: string,
  mediaType: "movie" | "tv"
): string | null {
  try {
    const url = new URL(webUrl);
    const hash = url.hash.replace(/^#!?\/?/, "");
    const [path, qs = ""] = hash.split("?");
    const serverMatch = path.match(/server\/([^/]+)/);
    const key = new URLSearchParams(qs).get("key");
    if (!serverMatch || !key) return null;
    const metadataType = mediaType === "tv" ? 2 : 1;
    return `plex://preplay/?metadataKey=${encodeURIComponent(
      key
    )}&metadataType=${metadataType}&server=${serverMatch[1]}`;
  } catch {
    return null;
  }
}

export default function OpenInPlex({
  plexUrl,
  watchUrl,
  mediaType,
}: {
  plexUrl: string;
  watchUrl: string | null;
  mediaType: "movie" | "tv";
}) {
  const firedRef = useRef(false);

  // The href that actually loads is picked at render:
  //   • Mobile + watchUrl → the Universal Link (iOS Plex app handles it)
  //   • Everything else → Overseerr's web Plex URL
  // We can't rely on isMobile() during SSR (no navigator), so always
  // render the desktop href and swap on click.
  function handleClick(e: React.MouseEvent<HTMLAnchorElement>) {
    if (!isMobile()) return; // desktop: let the link open normally
    if (firedRef.current) return;
    firedRef.current = true;

    if (watchUrl) {
      // Let Safari take watch.plex.tv — iOS intercepts and hands it to
      // the Plex app. Nothing else to do.
      e.preventDefault();
      window.location.href = watchUrl;
      return;
    }

    // No watch URL — try the plex:// scheme as a best-effort fallback.
    const scheme = toSchemeFallback(plexUrl, mediaType);
    if (!scheme) return; // let the web URL open
    e.preventDefault();

    // If the Plex app opens, iOS backgrounds Safari; cancel the web
    // fallback so coming back later doesn't land on app.plex.tv.
    const timeoutId = window.setTimeout(() => {
      window.location.href = plexUrl;
    }, 1500);
    const cancel = () => {
      window.clearTimeout(timeoutId);
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("pagehide", cancel);
      window.removeEventListener("blur", cancel);
    };
    const onVis = () => {
      if (document.hidden) cancel();
    };
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("pagehide", cancel);
    window.addEventListener("blur", cancel);
    window.location.href = scheme;
  }

  return (
    <a
      href={plexUrl}
      onClick={handleClick}
      target="_blank"
      rel="noopener noreferrer"
      className="btn-primary w-full py-1.5 sm:py-2 text-xs sm:text-sm"
    >
      Open in Plex
    </a>
  );
}
