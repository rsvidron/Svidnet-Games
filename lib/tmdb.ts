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

// Multi search also returns people. For the hub's universal search we want
// one list that mixes films, shows and people — this is TmdbResult plus a
// third shape for persons, as a discriminated union on media_type.
export type TmdbMultiPersonResult = {
  tmdb_id: string;
  media_type: "person";
  name: string;
  profile_path: string | null;
  known_for_department: string | null;
  known_for_titles: string[];
};
export type TmdbMultiResult = TmdbResult | TmdbMultiPersonResult;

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

type RawMultiAll = {
  results?: Array<{
    id: number;
    media_type: string;
    // movie/tv
    title?: string;
    name?: string;
    poster_path?: string | null;
    release_date?: string;
    first_air_date?: string;
    overview?: string;
    popularity?: number;
    // person
    profile_path?: string | null;
    known_for_department?: string;
    known_for?: Array<{ title?: string; name?: string }>;
  }>;
};

// Universal multi-search: movies, TV shows and people in one dropdown.
// Ordered by TMDB's popularity so the results you'd expect come first.
export async function tmdbSearchMulti(
  query: string
): Promise<TmdbMultiResult[]> {
  const key = process.env.TMDB_API_KEY;
  if (!key) throw new Error("TMDB_API_KEY is not set on the server.");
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
    next: { revalidate: 60 },
  });
  if (!r.ok) throw new Error(`TMDB multi search failed (${r.status}).`);
  const data: RawMultiAll = await r.json();

  return (data.results ?? [])
    .filter(
      (row) =>
        row.media_type === "movie" ||
        row.media_type === "tv" ||
        row.media_type === "person"
    )
    .map<TmdbMultiResult | null>((row) => {
      if (row.media_type === "person") {
        return {
          tmdb_id: String(row.id),
          media_type: "person",
          name: row.name ?? "Unknown",
          profile_path: row.profile_path ?? null,
          known_for_department: row.known_for_department ?? null,
          known_for_titles: (row.known_for ?? [])
            .map((k) => k.title ?? k.name ?? "")
            .filter(Boolean)
            .slice(0, 3),
        };
      }
      const title = row.title ?? row.name ?? "Untitled";
      const date = row.release_date ?? row.first_air_date ?? "";
      const year = date ? date.slice(0, 4) : null;
      return {
        tmdb_id: String(row.id),
        media_type: row.media_type as "movie" | "tv",
        title,
        poster_path: row.poster_path ?? null,
        release_year: year,
        overview: row.overview ?? null,
      };
    })
    .filter((x): x is TmdbMultiResult => x !== null)
    .slice(0, 12);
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

// ── TMDB title detail (movie or TV) ──────────────────────────────────────

export type TmdbCastMember = {
  id: number;
  name: string;
  character: string | null;
  profile_path: string | null;
  order: number;
};

export type TmdbCrewMember = {
  id: number;
  name: string;
  job: string;
  department: string;
  profile_path: string | null;
};

export type TmdbTitleDetail = {
  tmdb_id: string;
  media_type: "movie" | "tv";
  title: string;
  original_title: string | null;
  tagline: string | null;
  overview: string | null;
  poster_path: string | null;
  backdrop_path: string | null;
  release_date: string | null;
  release_year: string | null;
  runtime_minutes: number | null;
  genres: string[];
  imdb_id: string | null;
  homepage: string | null;
  vote_average: number | null;
  vote_count: number | null;
  cast: TmdbCastMember[];
  directors: TmdbCrewMember[];
  writers: TmdbCrewMember[];
  trailer_youtube_key: string | null;
  collection_id: number | null;
  collection_name: string | null;
};

export async function tmdbGetTitle(
  mediaType: "movie" | "tv",
  id: string | number
): Promise<TmdbTitleDetail> {
  const key = process.env.TMDB_API_KEY;
  if (!key) throw new Error("TMDB_API_KEY is not set on the server.");

  const url =
    `https://api.themoviedb.org/3/${mediaType}/${encodeURIComponent(String(id))}?` +
    new URLSearchParams({
      language: "en-US",
      append_to_response: "credits,videos,external_ids",
      api_key: key,
    }).toString();

  const r = await fetch(url, {
    headers: { Accept: "application/json" },
    next: { revalidate: 3600 },
  });
  if (!r.ok) throw new Error(`TMDB ${mediaType} fetch failed (${r.status}).`);

  const data = (await r.json()) as {
    id: number;
    title?: string; // movie
    original_title?: string;
    name?: string; // tv
    original_name?: string;
    tagline?: string;
    overview?: string;
    poster_path: string | null;
    backdrop_path: string | null;
    release_date?: string;
    first_air_date?: string;
    runtime?: number; // movie
    episode_run_time?: number[]; // tv
    genres?: Array<{ id: number; name: string }>;
    external_ids?: { imdb_id?: string | null };
    imdb_id?: string | null; // movie detail also exposes it top-level
    homepage?: string | null;
    vote_average?: number | null;
    vote_count?: number | null;
    belongs_to_collection?: { id: number; name: string } | null;
    credits?: {
      cast?: Array<{
        id: number;
        name: string;
        character?: string;
        profile_path: string | null;
        order?: number;
      }>;
      crew?: Array<{
        id: number;
        name: string;
        job: string;
        department: string;
        profile_path: string | null;
      }>;
    };
    videos?: {
      results?: Array<{
        site: string;
        type: string;
        key: string;
        official?: boolean;
      }>;
    };
  };

  const title = mediaType === "movie" ? data.title : data.name;
  const originalTitle =
    mediaType === "movie" ? data.original_title : data.original_name;
  const releaseDate =
    mediaType === "movie" ? data.release_date : data.first_air_date;
  const runtime =
    mediaType === "movie"
      ? data.runtime ?? null
      : data.episode_run_time && data.episode_run_time[0]
        ? data.episode_run_time[0]
        : null;

  const cast = (data.credits?.cast ?? [])
    .sort((a, b) => (a.order ?? 999) - (b.order ?? 999))
    .slice(0, 12)
    .map<TmdbCastMember>((c) => ({
      id: c.id,
      name: c.name,
      character: c.character ?? null,
      profile_path: c.profile_path,
      order: c.order ?? 999,
    }));

  const crew = data.credits?.crew ?? [];
  const directors = crew
    .filter((c) => c.job === "Director")
    .map<TmdbCrewMember>((c) => ({
      id: c.id,
      name: c.name,
      job: c.job,
      department: c.department,
      profile_path: c.profile_path,
    }));
  const writers = crew
    .filter(
      (c) =>
        c.department === "Writing" &&
        ["Writer", "Screenplay", "Story"].includes(c.job)
    )
    .map<TmdbCrewMember>((c) => ({
      id: c.id,
      name: c.name,
      job: c.job,
      department: c.department,
      profile_path: c.profile_path,
    }));

  // Prefer an official YouTube trailer; fall back to the first YouTube trailer.
  const videos = data.videos?.results ?? [];
  const yt = videos.filter((v) => v.site === "YouTube" && v.type === "Trailer");
  const trailer = yt.find((v) => v.official) ?? yt[0] ?? null;

  return {
    tmdb_id: String(data.id),
    media_type: mediaType,
    title: title ?? "Untitled",
    original_title:
      originalTitle && originalTitle !== title ? originalTitle : null,
    tagline: data.tagline || null,
    overview: data.overview ?? null,
    poster_path: data.poster_path,
    backdrop_path: data.backdrop_path,
    release_date: releaseDate ?? null,
    release_year: releaseDate ? releaseDate.slice(0, 4) : null,
    runtime_minutes: runtime ?? null,
    genres: (data.genres ?? []).map((g) => g.name),
    imdb_id: data.external_ids?.imdb_id ?? data.imdb_id ?? null,
    homepage: data.homepage ?? null,
    vote_average: data.vote_average ?? null,
    vote_count: data.vote_count ?? null,
    cast,
    directors,
    writers,
    trailer_youtube_key: trailer?.key ?? null,
    collection_id: data.belongs_to_collection?.id ?? null,
    collection_name: data.belongs_to_collection?.name ?? null,
  };
}

// ── Lightweight bulk lookup for sidebar widgets ─────────────────────────

export type TmdbTitleLite = {
  tmdb_id: string;
  media_type: "movie" | "tv";
  title: string;
  poster_path: string | null;
  release_year: string | null;
};

// Strip-down of tmdbGetTitle for places that only need to show a poster +
// name — no credits, no videos, no external ids, fewer JSON bytes. Cached
// for an hour like tmdbGetTitle. Swallows errors into null so a widget
// doesn't blow up a page when one lookup misbehaves.
export async function tmdbGetTitleLite(
  mediaType: "movie" | "tv",
  id: string | number
): Promise<TmdbTitleLite | null> {
  const key = process.env.TMDB_API_KEY;
  if (!key) return null;
  try {
    const url =
      `https://api.themoviedb.org/3/${mediaType}/${encodeURIComponent(String(id))}?` +
      new URLSearchParams({ language: "en-US", api_key: key }).toString();
    const r = await fetch(url, {
      headers: { Accept: "application/json" },
      next: { revalidate: 3600 },
    });
    if (!r.ok) return null;
    const d = (await r.json()) as {
      id: number;
      title?: string;
      name?: string;
      poster_path: string | null;
      release_date?: string;
      first_air_date?: string;
    };
    const dateStr = mediaType === "movie" ? d.release_date : d.first_air_date;
    return {
      tmdb_id: String(d.id),
      media_type: mediaType,
      title: d.title ?? d.name ?? "Untitled",
      poster_path: d.poster_path,
      release_year: dateStr ? dateStr.slice(0, 4) : null,
    };
  } catch {
    return null;
  }
}

// ── TMDB people (actors, directors, etc.) ────────────────────────────────

export type TmdbPersonResult = {
  id: number;
  name: string;
  profile_path: string | null;
  known_for_department: string | null;
  known_for_titles: string[]; // display strings for the search result card
};

export async function tmdbSearchPeople(
  query: string
): Promise<TmdbPersonResult[]> {
  const key = process.env.TMDB_API_KEY;
  if (!key) throw new Error("TMDB_API_KEY is not set on the server.");
  const q = query.trim();
  if (!q) return [];

  const url =
    "https://api.themoviedb.org/3/search/person?" +
    new URLSearchParams({
      query: q,
      language: "en-US",
      include_adult: "false",
      page: "1",
      api_key: key,
    }).toString();

  const r = await fetch(url, {
    headers: { Accept: "application/json" },
    next: { revalidate: 60 },
  });
  if (!r.ok) throw new Error(`TMDB person search failed (${r.status}).`);
  const data = (await r.json()) as {
    results?: Array<{
      id: number;
      name: string;
      profile_path: string | null;
      known_for_department?: string;
      known_for?: Array<{ title?: string; name?: string }>;
    }>;
  };
  return (data.results ?? []).slice(0, 15).map<TmdbPersonResult>((p) => ({
    id: p.id,
    name: p.name,
    profile_path: p.profile_path,
    known_for_department: p.known_for_department ?? null,
    known_for_titles: (p.known_for ?? [])
      .map((k) => k.title ?? k.name ?? "")
      .filter(Boolean)
      .slice(0, 3),
  }));
}

export type TmdbPersonCredit = {
  tmdb_id: string;
  media_type: "movie" | "tv";
  title: string;
  poster_path: string | null;
  release_year: string | null;
  job_or_character: string | null;
  sort_date: string; // for ordering, empty string sorts last
};

export type TmdbPersonDetail = {
  id: number;
  name: string;
  biography: string | null;
  birthday: string | null;
  deathday: string | null;
  place_of_birth: string | null;
  profile_path: string | null;
  known_for_department: string | null;
  imdb_id: string | null;
  homepage: string | null;
  // Grouped credits for display: by "department" we care about
  acting: TmdbPersonCredit[];
  directing: TmdbPersonCredit[];
  writing: TmdbPersonCredit[];
  producing: TmdbPersonCredit[];
};

export async function tmdbGetPerson(
  id: string | number
): Promise<TmdbPersonDetail> {
  const key = process.env.TMDB_API_KEY;
  if (!key) throw new Error("TMDB_API_KEY is not set on the server.");

  const url =
    `https://api.themoviedb.org/3/person/${encodeURIComponent(String(id))}?` +
    new URLSearchParams({
      language: "en-US",
      append_to_response: "combined_credits,external_ids",
      api_key: key,
    }).toString();

  const r = await fetch(url, {
    headers: { Accept: "application/json" },
    next: { revalidate: 3600 },
  });
  if (!r.ok) throw new Error(`TMDB person fetch failed (${r.status}).`);
  const data = (await r.json()) as {
    id: number;
    name: string;
    biography?: string;
    birthday?: string | null;
    deathday?: string | null;
    place_of_birth?: string | null;
    profile_path: string | null;
    known_for_department?: string | null;
    imdb_id?: string | null;
    homepage?: string | null;
    external_ids?: { imdb_id?: string | null };
    combined_credits?: {
      cast?: Array<{
        id: number;
        media_type: "movie" | "tv";
        title?: string;
        name?: string;
        character?: string;
        poster_path: string | null;
        release_date?: string;
        first_air_date?: string;
      }>;
      crew?: Array<{
        id: number;
        media_type: "movie" | "tv";
        title?: string;
        name?: string;
        job?: string;
        department?: string;
        poster_path: string | null;
        release_date?: string;
        first_air_date?: string;
      }>;
    };
  };

  const toCredit = (
    item: {
      id: number;
      media_type: "movie" | "tv";
      title?: string;
      name?: string;
      poster_path: string | null;
      release_date?: string;
      first_air_date?: string;
    },
    jobOrCharacter: string | null
  ): TmdbPersonCredit => {
    const date = item.release_date ?? item.first_air_date ?? "";
    return {
      tmdb_id: String(item.id),
      media_type: item.media_type,
      title: item.title ?? item.name ?? "Untitled",
      poster_path: item.poster_path,
      release_year: date ? date.slice(0, 4) : null,
      job_or_character: jobOrCharacter,
      sort_date: date,
    };
  };

  // Credits dedupe: the same title can appear more than once if a person had
  // multiple roles. For display we keep the first (highest-signal) occurrence
  // per (media_type, id) in each group.
  const dedupe = (rows: TmdbPersonCredit[]) => {
    const seen = new Set<string>();
    const out: TmdbPersonCredit[] = [];
    for (const r of rows) {
      const k = `${r.media_type}:${r.tmdb_id}`;
      if (seen.has(k)) continue;
      seen.add(k);
      out.push(r);
    }
    return out;
  };

  const sortByDateDesc = (a: TmdbPersonCredit, b: TmdbPersonCredit) =>
    (b.sort_date || "0").localeCompare(a.sort_date || "0");

  const acting = dedupe(
    (data.combined_credits?.cast ?? []).map((c) =>
      toCredit(c, c.character ?? null)
    )
  ).sort(sortByDateDesc);

  const crew = data.combined_credits?.crew ?? [];
  const directing = dedupe(
    crew.filter((c) => c.job === "Director").map((c) => toCredit(c, c.job ?? null))
  ).sort(sortByDateDesc);
  const writing = dedupe(
    crew
      .filter(
        (c) =>
          c.department === "Writing" &&
          ["Writer", "Screenplay", "Story"].includes(c.job ?? "")
      )
      .map((c) => toCredit(c, c.job ?? null))
  ).sort(sortByDateDesc);
  const producing = dedupe(
    crew
      .filter((c) => c.department === "Production" && c.job === "Producer")
      .map((c) => toCredit(c, c.job ?? null))
  ).sort(sortByDateDesc);

  return {
    id: data.id,
    name: data.name,
    biography: data.biography || null,
    birthday: data.birthday ?? null,
    deathday: data.deathday ?? null,
    place_of_birth: data.place_of_birth ?? null,
    profile_path: data.profile_path,
    known_for_department: data.known_for_department ?? null,
    imdb_id: data.external_ids?.imdb_id ?? data.imdb_id ?? null,
    homepage: data.homepage || null,
    acting,
    directing,
    writing,
    producing,
  };
}
