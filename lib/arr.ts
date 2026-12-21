// Shared server-only client for Radarr v3 and Sonarr v3. They expose
// near-identical "release search" + "grab" endpoints under /api/v3/release,
// so one client with a `service: "radarr" | "sonarr"` switch keeps things
// simple.
//
// We only use this for the manual-release-picker power-user feature. Normal
// requests still go through Overseerr, which hands off to Radarr/Sonarr on
// its own.

import "server-only";

export type ArrService = "radarr" | "sonarr";

export type ReleaseRow = {
  guid: string;
  indexerId: number;
  indexer: string;
  title: string;
  protocol: "torrent" | "usenet" | "unknown";
  size: number;
  seeders: number | null;
  leechers: number | null;
  ageHours: number | null;
  qualityName: string;
  qualityWeight: number;
  languageNames: string[];
  releaseGroup: string | null;
  // Radarr/Sonarr score the release against your quality profile; higher is
  // better. We sort by this descending by default.
  customFormatScore: number;
  approved: boolean;
  rejections: string[];
};

export type RadarrMovieLite = {
  id: number;
  title: string;
  year: number | null;
  tmdbId: number;
};

export type SonarrSeriesLite = {
  id: number;
  title: string;
  tvdbId: number | null;
  tmdbId: number | null;
  seasons: { seasonNumber: number }[];
};

function config(service: ArrService) {
  const url =
    service === "radarr"
      ? process.env.RADARR_URL
      : process.env.SONARR_URL;
  const apiKey =
    service === "radarr"
      ? process.env.RADARR_API_KEY
      : process.env.SONARR_API_KEY;
  if (!url || !apiKey) {
    throw new Error(
      `${service.toUpperCase()}_URL and ${service.toUpperCase()}_API_KEY must be set.`
    );
  }
  return { url: url.replace(/\/$/, ""), apiKey };
}

export function arrConfigured(service: ArrService): boolean {
  if (service === "radarr") {
    return Boolean(process.env.RADARR_URL && process.env.RADARR_API_KEY);
  }
  return Boolean(process.env.SONARR_URL && process.env.SONARR_API_KEY);
}

async function arrFetch(
  service: ArrService,
  path: string,
  init?: RequestInit
): Promise<Response> {
  const { url, apiKey } = config(service);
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

export async function getRadarrMovieByTmdb(
  tmdbId: number
): Promise<RadarrMovieLite | null> {
  // /api/v3/movie?tmdbId= returns an array of library movies with that
  // TMDB id (0 or 1 result). This is the only way to be sure the movie
  // is actually in Radarr's library, which is required before we can
  // run a release search against it.
  const res = await arrFetch("radarr", `/api/v3/movie?tmdbId=${tmdbId}`);
  if (!res.ok) return null;
  const data = (await res.json()) as Array<{
    id?: number;
    title?: string;
    year?: number | null;
    tmdbId?: number;
  }>;
  const match = data.find((m) => m.id && m.id > 0);
  if (!match) return null;
  return {
    id: match.id!,
    title: match.title ?? "",
    year: match.year ?? null,
    tmdbId: match.tmdbId ?? tmdbId,
  };
}

export async function getSonarrSeriesByTmdb(
  tmdbId: number
): Promise<SonarrSeriesLite | null> {
  // Sonarr indexes natively by tvdbId. The safest cross-reference is to
  // fetch the entire library (/api/v3/series) and match by tmdbId, since
  // the lookup endpoint doesn't necessarily carry the library id back.
  // For a personal server this list is small (hundreds at most).
  const res = await arrFetch("sonarr", `/api/v3/series`);
  if (!res.ok) return null;
  const data = (await res.json()) as Array<{
    id?: number;
    title?: string;
    tvdbId?: number | null;
    tmdbId?: number | null;
    seasons?: { seasonNumber: number }[];
  }>;
  const match = data.find(
    (s) => s.id && s.id > 0 && (s.tmdbId === tmdbId)
  );
  if (!match) return null;
  return {
    id: match.id!,
    title: match.title ?? "",
    tvdbId: match.tvdbId ?? null,
    tmdbId: match.tmdbId ?? tmdbId,
    seasons: match.seasons ?? [],
  };
}

// Interactive release search. For TV, seasonNumber selects which season's
// releases to search; omit for a top-level series search (rare, usually
// not what you want).
export async function searchReleases(input: {
  service: ArrService;
  itemId: number;
  seasonNumber?: number;
}): Promise<ReleaseRow[]> {
  const params = new URLSearchParams();
  if (input.service === "radarr") {
    params.set("movieId", String(input.itemId));
  } else {
    params.set("seriesId", String(input.itemId));
    if (typeof input.seasonNumber === "number") {
      params.set("seasonNumber", String(input.seasonNumber));
    }
  }

  const res = await arrFetch(
    input.service,
    `/api/v3/release?${params.toString()}`
  );
  if (!res.ok) return [];
  const data = (await res.json()) as Array<Record<string, unknown>>;

  return data.map((r) => normalizeRelease(r));
}

export type GrabResult =
  | { ok: true }
  | { ok: false; error: string };

export async function grabRelease(input: {
  service: ArrService;
  guid: string;
  indexerId: number;
}): Promise<GrabResult> {
  try {
    const res = await arrFetch(input.service, `/api/v3/release`, {
      method: "POST",
      body: JSON.stringify({
        guid: input.guid,
        indexerId: input.indexerId,
      }),
    });
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      return { ok: false, error: `Grab failed (${res.status}): ${text || res.statusText}` };
    }
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Unreachable.",
    };
  }
}

function normalizeRelease(r: Record<string, unknown>): ReleaseRow {
  const quality = (r.quality as { quality?: { name?: string; weight?: number } } | undefined)?.quality;
  const languages = (r.languages as Array<{ name?: string }> | undefined) ?? [];
  const rejections = (r.rejections as string[] | undefined) ?? [];

  return {
    guid: String(r.guid ?? ""),
    indexerId: Number(r.indexerId ?? 0),
    indexer: String(r.indexer ?? ""),
    title: String(r.title ?? ""),
    protocol: (r.protocol as "torrent" | "usenet" | undefined) ?? "unknown",
    size: Number(r.size ?? 0),
    seeders: typeof r.seeders === "number" ? r.seeders : null,
    leechers: typeof r.leechers === "number" ? r.leechers : null,
    ageHours: typeof r.ageHours === "number" ? r.ageHours : null,
    qualityName: quality?.name ?? "Unknown",
    qualityWeight: quality?.weight ?? 0,
    languageNames: languages.map((l) => l.name ?? "").filter(Boolean),
    releaseGroup: (r.releaseGroup as string | null | undefined) ?? null,
    customFormatScore: Number(r.customFormatScore ?? 0),
    approved: !(rejections.length > 0),
    rejections,
  };
}
