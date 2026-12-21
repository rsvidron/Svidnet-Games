// Server-only client for Overseerr (https://overseerr.dev/).
// We use Overseerr as the single source of truth for Plex availability:
// Overseerr already syncs with Plex / Radarr / Sonarr and knows the
// availability status per TMDB id, so we don't need to query Plex directly.

import "server-only";

export type MediaStatus =
  | "UNKNOWN"
  | "PENDING"
  | "PROCESSING"
  | "PARTIALLY_AVAILABLE"
  | "AVAILABLE";

export type MediaInfo = {
  status: MediaStatus;
  // Overseerr-built Plex web URL to this exact item on your server, when it
  // knows the Plex metadata. May be undefined for UNKNOWN items.
  plexUrl?: string;
  requestsCount: number;
  mediaType: "movie" | "tv";
  tmdbId: number;
};

type CacheEntry = { value: MediaInfo; expiresAt: number };
const TTL_MS = 30_000;
const cache = new Map<string, CacheEntry>();

function keyFor(tmdbId: number, mediaType: "movie" | "tv"): string {
  return `${mediaType}:${tmdbId}`;
}

function config() {
  const url = process.env.OVERSEERR_URL;
  const apiKey = process.env.OVERSEERR_API_KEY;
  if (!url || !apiKey) {
    throw new Error("OVERSEERR_URL and OVERSEERR_API_KEY must be set.");
  }
  return { url: url.replace(/\/$/, ""), apiKey };
}

export function overseerrConfigured(): boolean {
  return Boolean(process.env.OVERSEERR_URL && process.env.OVERSEERR_API_KEY);
}

async function overseerrFetch(
  path: string,
  init?: RequestInit
): Promise<Response> {
  const { url, apiKey } = config();
  return fetch(`${url}${path}`, {
    ...init,
    headers: {
      "X-Api-Key": apiKey,
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
    cache: "no-store",
  });
}

// Fetch availability for one title. Returns null on 404 (not found on TMDB)
// and swallows transient errors into UNKNOWN so pages never blow up because
// Overseerr is unreachable.
export async function getMediaStatus(
  tmdbId: number,
  mediaType: "movie" | "tv"
): Promise<MediaInfo | null> {
  const key = keyFor(tmdbId, mediaType);
  const now = Date.now();
  const hit = cache.get(key);
  if (hit && hit.expiresAt > now) return hit.value;

  try {
    const res = await overseerrFetch(`/api/v1/${mediaType}/${tmdbId}`);
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`Overseerr ${res.status}`);

    const data = (await res.json()) as {
      mediaInfo?: {
        status?: number;
        plexUrl?: string;
      };
      requests?: unknown[];
    };

    const status = numericStatusToName(data.mediaInfo?.status);
    const info: MediaInfo = {
      status,
      plexUrl: data.mediaInfo?.plexUrl,
      requestsCount: data.requests?.length ?? 0,
      mediaType,
      tmdbId,
    };
    cache.set(key, { value: info, expiresAt: now + TTL_MS });
    return info;
  } catch {
    // Treat failure as UNKNOWN so UI renders a Request button rather than
    // breaking the whole page.
    const fallback: MediaInfo = {
      status: "UNKNOWN",
      requestsCount: 0,
      mediaType,
      tmdbId,
    };
    // Short cache so we retry soon after a transient failure.
    cache.set(key, { value: fallback, expiresAt: now + 5_000 });
    return fallback;
  }
}

// Convenience: batch-lookup. Overseerr has no batch endpoint, so this
// just parallelizes individual calls. Dedupes by (type, id).
export async function getMediaStatuses(
  ids: { tmdbId: number; mediaType: "movie" | "tv" }[]
): Promise<Map<string, MediaInfo | null>> {
  const uniq = new Map<string, { tmdbId: number; mediaType: "movie" | "tv" }>();
  for (const i of ids) uniq.set(keyFor(i.tmdbId, i.mediaType), i);

  const entries = await Promise.all(
    Array.from(uniq.entries()).map(async ([key, i]) => {
      const info = await getMediaStatus(i.tmdbId, i.mediaType);
      return [key, info] as const;
    })
  );
  return new Map(entries);
}

export type CreateRequestInput = {
  tmdbId: number;
  mediaType: "movie" | "tv";
  // For TV: which seasons to request. Empty = "all".
  seasons?: number[];
  note?: string;
};

export type CreateRequestResult =
  | { ok: true; id: number }
  | { ok: false; error: string };

export async function createRequest(
  input: CreateRequestInput
): Promise<CreateRequestResult> {
  const body: Record<string, unknown> = {
    mediaId: input.tmdbId,
    mediaType: input.mediaType,
  };
  if (input.mediaType === "tv") {
    body.seasons = input.seasons && input.seasons.length > 0
      ? input.seasons
      : "all";
  }

  try {
    const res = await overseerrFetch("/api/v1/request", {
      method: "POST",
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      return { ok: false, error: friendlyError(res.status, text) };
    }
    const data = (await res.json()) as { id?: number };
    // Invalidate cache for this title so the UI reflects the new state.
    cache.delete(keyFor(input.tmdbId, input.mediaType));
    return { ok: true, id: data.id ?? 0 };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Overseerr unreachable.",
    };
  }
}

// A thin view of a recently-touched Overseerr media item — enough to render
// a poster tile with a hover time. Pair with tmdbGetTitleLite to fill in
// titles / posters, which Overseerr's /media endpoint doesn't carry.
export type RecentMediaRef = {
  tmdbId: number;
  mediaType: "movie" | "tv";
  status: MediaStatus;
  // Set on recently-added rows: when Overseerr saw the item land in Plex.
  mediaAddedAt?: string;
  // Set on recently-requested rows: when the request was created and by whom.
  requestedAt?: string;
  requestedByName?: string | null;
};

// Overseerr media items that are AVAILABLE, newest-on-Plex first.
export async function getRecentlyAddedMedia(
  limit = 8
): Promise<RecentMediaRef[]> {
  if (!overseerrConfigured()) return [];
  try {
    const res = await overseerrFetch(
      `/api/v1/media?filter=available&sort=mediaAdded&take=${limit}`
    );
    if (!res.ok) return [];
    const data = (await res.json()) as {
      results?: Array<{
        tmdbId?: number;
        mediaType?: "movie" | "tv";
        status?: number;
        mediaAddedAt?: string | null;
      }>;
    };
    return (data.results ?? [])
      .filter((r) => r.tmdbId && (r.mediaType === "movie" || r.mediaType === "tv"))
      .map((r) => ({
        tmdbId: r.tmdbId!,
        mediaType: r.mediaType!,
        status: numericStatusToName(r.status),
        mediaAddedAt: r.mediaAddedAt ?? undefined,
      }));
  } catch {
    return [];
  }
}

// Overseerr requests that are NOT yet available — pending approval or
// still processing through Radarr/Sonarr — newest-requested first.
export async function getRecentlyRequested(
  limit = 8
): Promise<RecentMediaRef[]> {
  if (!overseerrConfigured()) return [];
  try {
    // Pending + processing are the two states that mean "requested, not
    // yet on Plex". Fetch each and merge; Overseerr has no OR filter.
    const [pendingRes, processingRes] = await Promise.all([
      overseerrFetch(
        `/api/v1/request?filter=pending&sort=added&take=${limit}`
      ),
      overseerrFetch(
        `/api/v1/request?filter=processing&sort=added&take=${limit}`
      ),
    ]);
    type ReqRow = {
      createdAt?: string;
      requestedBy?: {
        displayName?: string | null;
        username?: string | null;
        email?: string | null;
      } | null;
      media?: {
        tmdbId?: number;
        mediaType?: "movie" | "tv";
        status?: number;
      } | null;
    };
    const rows: ReqRow[] = [];
    for (const r of [pendingRes, processingRes]) {
      if (!r.ok) continue;
      const body = (await r.json()) as { results?: ReqRow[] };
      rows.push(...(body.results ?? []));
    }
    // Dedupe on tmdbId+mediaType (a single title can have both a 1080p and
    // a 4K request); keep the newest request.
    const byKey = new Map<string, ReqRow>();
    for (const r of rows) {
      if (!r.media?.tmdbId || !r.media?.mediaType) continue;
      const key = `${r.media.mediaType}:${r.media.tmdbId}`;
      const prev = byKey.get(key);
      if (
        !prev ||
        new Date(r.createdAt ?? 0).getTime() >
          new Date(prev.createdAt ?? 0).getTime()
      ) {
        byKey.set(key, r);
      }
    }
    return Array.from(byKey.values())
      .sort(
        (a, b) =>
          new Date(b.createdAt ?? 0).getTime() -
          new Date(a.createdAt ?? 0).getTime()
      )
      .slice(0, limit)
      .map((r) => ({
        tmdbId: r.media!.tmdbId!,
        mediaType: r.media!.mediaType!,
        status: numericStatusToName(r.media!.status),
        requestedAt: r.createdAt,
        requestedByName:
          r.requestedBy?.displayName ||
          r.requestedBy?.username ||
          (r.requestedBy?.email ? r.requestedBy.email.split("@")[0] : null),
      }));
  } catch {
    return [];
  }
}

function numericStatusToName(n: number | undefined): MediaStatus {
  switch (n) {
    case 2:
      return "PENDING";
    case 3:
      return "PROCESSING";
    case 4:
      return "PARTIALLY_AVAILABLE";
    case 5:
      return "AVAILABLE";
    default:
      return "UNKNOWN";
  }
}

function friendlyError(status: number, text: string): string {
  if (status === 409) return "Already requested.";
  if (status === 403) return "This account can't request from Overseerr.";
  if (status === 404) return "Not found on TMDB.";
  // Try to pull a useful message from an Overseerr JSON error payload.
  try {
    const parsed = JSON.parse(text) as { message?: string };
    if (parsed.message) return parsed.message;
  } catch {
    /* ignore */
  }
  return `Overseerr returned ${status}.`;
}
