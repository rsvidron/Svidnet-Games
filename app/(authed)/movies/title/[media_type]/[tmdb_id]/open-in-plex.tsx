"use client";

import { useRef } from "react";

// Overseerr returns a web Plex URL like
//   https://app.plex.tv/desktop#!/server/<serverId>/details?key=%2Flibrary%2Fmetadata%2F<ratingKey>
// On mobile we send that through the `plex://` URL scheme so the native
// app takes it. Format per community docs:
//   plex://preplay/?metadataKey=…&metadataType=…&server=…
// Note: the current iOS Plex app opens on Home even with a valid payload
// — that's a known limitation, not our bug. The scheme at least surfaces
// the right app rather than Plex web in Safari. (plexappext:// is
// Android-only — iOS throws "address invalid" on it.)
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
    if (!serverMatch || !key) return null;
    // 1 = movie, 2 = show in Plex's metadata type enum.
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
