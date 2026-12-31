"use client";

import { useRef } from "react";

// Overseerr returns a web Plex URL like
//   https://app.plex.tv/desktop#!/server/<serverId>/details?key=%2Flibrary%2Fmetadata%2F<ratingKey>
// On mobile we'd rather hand that off to the native Plex app. Two schemes
// exist; both have community docs but neither is officially spec'd:
//   • plex://preplay/?metadataKey=…&metadataType=…&server=… — the query
//     variant sometimes opens the app on Home without routing (iOS Plex
//     ignores the params on certain builds).
//   • plexappext://preplay/library/metadata/<ratingKey> — path variant
//     that routes through the app's currently-selected server. More
//     reliable when the user's phone is already signed into their Plex,
//     which is the common case for us.
// Try plexappext first; if we can't parse out a rating key, fall back
// to the query variant; if that fails too, caller lets the web URL open.
function toDeepLink(
  webUrl: string,
  mediaType: "movie" | "tv"
): string | null {
  try {
    const url = new URL(webUrl);
    // Plex's single-page app encodes everything after '#!/'
    const hash = url.hash.replace(/^#!?\/?/, "");
    const [path, qs = ""] = hash.split("?");
    const serverMatch = path.match(/server\/([^/]+)/);
    const key = new URLSearchParams(qs).get("key");
    if (!key) return null;

    // Preferred: path-based scheme, routes via currently-selected server.
    const ratingMatch = key.match(/\/library\/metadata\/(\d+)/);
    if (ratingMatch) {
      return `plexappext://preplay/library/metadata/${ratingMatch[1]}`;
    }

    // Fallback: query-based scheme (needs an explicit server id).
    if (!serverMatch) return null;
    const metadataType = mediaType === "tv" ? 2 : 1;
    return `plex://preplay/?metadataKey=${encodeURIComponent(
      key
    )}&metadataType=${metadataType}&server=${serverMatch[1]}`;
  } catch {
    return null;
  }
}

function isMobile(): boolean {
  if (typeof navigator === "undefined") return false;
  return /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
}

export default function OpenInPlex({
  plexUrl,
  mediaType,
}: {
  plexUrl: string;
  mediaType: "movie" | "tv";
}) {
  const firedRef = useRef(false);

  function handleClick(e: React.MouseEvent<HTMLAnchorElement>) {
    if (!isMobile()) return; // desktop keeps the normal web-link behaviour

    const deep = toDeepLink(plexUrl, mediaType);
    if (!deep) return; // couldn't parse — fall through to the web URL

    e.preventDefault();
    if (firedRef.current) return;
    firedRef.current = true;

    // Try the native app first. If Plex opens, iOS backgrounds Safari;
    // that hides the document, which lets us cancel the web fallback so
    // the user doesn't come back to app.plex.tv later.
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

    window.location.href = deep;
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
