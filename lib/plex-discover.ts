// Resolve a title to its watch.plex.tv canonical URL by hitting Plex's
// public Discover search endpoint. The watch URL is the one shape that
// Plex iOS has registered as a Universal Link, so tapping it in Safari
// (or any other app) opens the Plex native app straight on the title.
//
// Endpoint is unauthenticated. It returns the canonical slug Plex uses
// for its own share links (same as what the "Share" button in the Plex
// app produces), so we don't have to guess a slug from the title.

type Kind = "movie" | "show";

type SearchResp = {
  MediaContainer?: {
    SearchResults?: Array<{
      SearchResult?: Array<{
        Metadata?: {
          type?: string;
          title?: string;
          year?: number;
          slug?: string;
        };
      }>;
    }>;
  };
};

type CacheEntry = { url: string | null; expiresAt: number };
const cache = new Map<string, CacheEntry>();
const TTL_MS = 24 * 60 * 60 * 1000; // a day; slugs effectively never change

function kindFor(mediaType: "movie" | "tv"): Kind {
  return mediaType === "tv" ? "show" : "movie";
}

export async function getPlexWatchUrl(
  title: string,
  year: number | null,
  mediaType: "movie" | "tv"
): Promise<string | null> {
  const kind = kindFor(mediaType);
  const key = `${kind}:${title.toLowerCase()}:${year ?? ""}`;
  const now = Date.now();
  const hit = cache.get(key);
  if (hit && hit.expiresAt > now) return hit.url;

  try {
    const qs = new URLSearchParams({
      query: title,
      // Discover uses "tv" for shows on the search side even though the
      // result's `type` and the eventual URL path both say "show".
      searchTypes: kind === "show" ? "tv" : "movies",
      searchProviders: "discover",
      limit: "10",
    });
    const res = await fetch(
      `https://discover.provider.plex.tv/library/search?${qs}`,
      { headers: { Accept: "application/json" }, next: { revalidate: 3600 } }
    );
    if (!res.ok) throw new Error(`Plex discover ${res.status}`);
    const data = (await res.json()) as SearchResp;

    const candidates =
      data.MediaContainer?.SearchResults?.flatMap(
        (r) => r.SearchResult ?? []
      )
        .map((r) => r.Metadata)
        .filter((m): m is NonNullable<typeof m> => !!m?.slug) ?? [];

    // Prefer: same type + same year + same title. Fall back progressively.
    const titleLc = title.toLowerCase();
    const sameKind = candidates.filter((m) => m.type === kind);
    const match =
      sameKind.find(
        (m) =>
          (year ? m.year === year : true) &&
          m.title?.toLowerCase() === titleLc
      ) ??
      sameKind.find((m) => year && m.year === year) ??
      sameKind[0];

    const url = match?.slug
      ? `https://watch.plex.tv/${kind}/${match.slug}`
      : null;
    cache.set(key, { url, expiresAt: now + TTL_MS });
    return url;
  } catch {
    // Treat failure as "no watch link"; the caller falls back to the web
    // Plex URL Overseerr gave us.
    cache.set(key, { url: null, expiresAt: now + 60_000 });
    return null;
  }
}
