// Thin wrapper over the TMDB search endpoint. Server-only; requires
// TMDB_API_KEY in the environment (v3 key — the one the dashboard calls
// "API Read Access Token" is v4 and uses a different header).

export type TmdbResult = {
  tmdb_id: string;
  media_type: "movie" | "tv";
  title: string;
  poster_path: string | null;
  release_year: string | null;
  overview: string | null;
};

type RawMulti = {
  results?: Array<{
    id: number;
    media_type: string;
    title?: string;
    name?: string;
    poster_path: string | null;
    release_date?: string;
    first_air_date?: string;
    overview?: string;
    popularity?: number;
  }>;
};

export async function tmdbSearch(query: string): Promise<TmdbResult[]> {
  const key = process.env.TMDB_API_KEY;
  if (!key) {
    throw new Error("TMDB_API_KEY is not set on the server.");
  }
  const q = query.trim();
  if (!q) return [];

  const url =
    "https://api.themoviedb.org/3/search/multi?" +
    new URLSearchParams({
      query: q,
      include_adult: "false",
      language: "en-US",
      page: "1",
      api_key: key,
    }).toString();

  const r = await fetch(url, {
    headers: { Accept: "application/json" },
    // Short revalidate; a popular query won't change minute to minute.
    next: { revalidate: 60 },
  });
  if (!r.ok) {
    throw new Error(`TMDB search failed (${r.status}).`);
  }
  const data: RawMulti = await r.json();

  return (data.results ?? [])
    .filter((row) => row.media_type === "movie" || row.media_type === "tv")
    .map<TmdbResult>((row) => {
      const title = row.title ?? row.name ?? "Untitled";
      const date = row.release_date ?? row.first_air_date ?? "";
      const year = date ? date.slice(0, 4) : null;
      return {
        tmdb_id: String(row.id),
        media_type: row.media_type as "movie" | "tv",
        title,
        poster_path: row.poster_path,
        release_year: year,
        overview: row.overview ?? null,
      };
    })
    .slice(0, 10);
}

// ── TMDB Collections (franchises) ────────────────────────────────────────

export type TmdbCollectionSummary = {
  id: number;
  name: string;
  overview: string | null;
  poster_path: string | null;
  backdrop_path: string | null;
};

export type TmdbCollectionDetail = TmdbCollectionSummary & {
  parts: Array<{
    tmdb_id: string;
    media_type: "movie";
    title: string;
    poster_path: string | null;
    release_year: string | null;
    overview: string | null;
    release_date: string | null;
  }>;
};

export async function tmdbSearchCollections(
  query: string
): Promise<TmdbCollectionSummary[]> {
  const key = process.env.TMDB_API_KEY;
  if (!key) throw new Error("TMDB_API_KEY is not set on the server.");
  const q = query.trim();
  if (!q) return [];

  const url =
    "https://api.themoviedb.org/3/search/collection?" +
    new URLSearchParams({
      query: q,
      language: "en-US",
      page: "1",
      api_key: key,
    }).toString();

  const r = await fetch(url, {
    headers: { Accept: "application/json" },
    next: { revalidate: 60 },
  });
  if (!r.ok) throw new Error(`TMDB collection search failed (${r.status}).`);
  const data = (await r.json()) as {
    results?: Array<{
      id: number;
      name: string;
      overview?: string;
      poster_path: string | null;
      backdrop_path: string | null;
    }>;
  };
  return (data.results ?? []).slice(0, 10).map((c) => ({
    id: c.id,
    name: c.name,
    overview: c.overview ?? null,
    poster_path: c.poster_path,
    backdrop_path: c.backdrop_path,
  }));
}

export async function tmdbGetCollection(
  id: string | number
): Promise<TmdbCollectionDetail> {
  const key = process.env.TMDB_API_KEY;
  if (!key) throw new Error("TMDB_API_KEY is not set on the server.");

  const url =
    `https://api.themoviedb.org/3/collection/${encodeURIComponent(String(id))}?` +
    new URLSearchParams({ language: "en-US", api_key: key }).toString();

  const r = await fetch(url, {
    headers: { Accept: "application/json" },
    next: { revalidate: 300 },
  });
  if (!r.ok) throw new Error(`TMDB collection fetch failed (${r.status}).`);
  const data = (await r.json()) as {
    id: number;
    name: string;
    overview: string | null;
    poster_path: string | null;
    backdrop_path: string | null;
    parts?: Array<{
      id: number;
      title: string;
      poster_path: string | null;
      release_date?: string;
      overview?: string;
    }>;
  };

  const parts = (data.parts ?? [])
    .sort((a, b) =>
      (a.release_date ?? "9999").localeCompare(b.release_date ?? "9999")
    )
    .map((p) => ({
      tmdb_id: String(p.id),
      media_type: "movie" as const,
      title: p.title,
      poster_path: p.poster_path,
      release_year: p.release_date ? p.release_date.slice(0, 4) : null,
      overview: p.overview ?? null,
      release_date: p.release_date ?? null,
    }));

  return {
    id: data.id,
    name: data.name,
    overview: data.overview,
    poster_path: data.poster_path,
    backdrop_path: data.backdrop_path,
    parts,
  };
}

