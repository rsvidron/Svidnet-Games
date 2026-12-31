"use client";

import { useRef } from "react";

// Overseerr returns a web Plex URL like
//   https://app.plex.tv/desktop#!/server/<serverId>/details?key=%2Flibrary%2Fmetadata%2F<ratingKey>
// On mobile we'd rather hand that off to the native Plex app via its
// `plex://` scheme. Parse the server id + metadata key out of the web
// URL to build `plex://preplay/?metadataKey=…&server=…`; if the app is
// installed iOS/Android will swallow the scheme and open straight to
// the title. If not installed the scheme silently fails, so we set a
// short timeout to fall back to the regular web URL.
function toDeepLink(webUrl: string): string | null {
  try {
    const url = new URL(webUrl);
    // Plex's single-page app encodes everything after '#!/'
    const hash = url.hash.replace(/^#!?\/?/, "");
    const [path, qs = ""] = hash.split("?");
    const serverMatch = path.match(/server\/([^/]+)/);
    const key = new URLSearchParams(qs).get("key");
    if (!serverMatch || !key) return null;
    return `plex://preplay/?metadataKey=${encodeURIComponent(
      key
    )}&server=${serverMatch[1]}`;
  } catch {
    return null;
  }
}

function isMobile(): boolean {
  if (typeof navigator === "undefined") return false;
  return /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
}

export default function OpenInPlex({ plexUrl }: { plexUrl: string }) {
  const firedRef = useRef(false);

  function handleClick(e: React.MouseEvent<HTMLAnchorElement>) {
    if (!isMobile()) return; // desktop keeps the normal web-link behaviour

    const deep = toDeepLink(plexUrl);
    if (!deep) return; // couldn't parse — fall through to the web URL

    e.preventDefault();
    if (firedRef.current) return;
    firedRef.current = true;

    // Try the native app first. If it opens, the page is backgrounded
    // and the fallback never runs; if it doesn't, Safari stays here
    // and we send them to the web Plex after a short beat.
    window.location.href = deep;
    window.setTimeout(() => {
      window.location.href = plexUrl;
    }, 1500);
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
