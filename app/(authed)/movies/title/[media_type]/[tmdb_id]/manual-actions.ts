"use server";

import { z } from "zod";
import { createClient, getUser } from "@/lib/supabase/server";
import {
  searchReleases,
  grabRelease,
  getRadarrMovieByTmdb,
  getSonarrSeriesByTmdb,
  type ReleaseRow,
} from "@/lib/arr";

async function requireManualSearch() {
  const user = await getUser();
  if (!user) return { ok: false as const, error: "Sign in first." };
  const supabase = await createClient();
  const { data: profile } = await supabase
    .from("profiles")
    .select("can_manual_search")
    .eq("id", user.id)
    .single();
  if (!profile?.can_manual_search) {
    return {
      ok: false as const,
      error: "You don't have permission to pick releases.",
    };
  }
  return { ok: true as const };
}

export type SearchResult =
  | {
      ok: true;
      service: "radarr" | "sonarr";
      itemId: number;
      seasonNumber?: number;
      releases: ReleaseRow[];
      // For TV: the seasons available to pick from.
      seasons?: number[];
    }
  | { ok: false; error: string; needsAdd?: boolean };

const SearchSchema = z.object({
  tmdb_id: z.number().int().positive(),
  media_type: z.enum(["movie", "tv"]),
  season_number: z.number().int().min(0).optional(),
});

export async function searchForReleases(
  input: z.infer<typeof SearchSchema>
): Promise<SearchResult> {
  const gate = await requireManualSearch();
  if (!gate.ok) return gate;

  const parsed = SearchSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Bad request." };

  if (parsed.data.media_type === "movie") {
    const movie = await getRadarrMovieByTmdb(parsed.data.tmdb_id);
    if (!movie) {
      // Fetch a sample of what Radarr actually has so we can report whether
      // the library is reachable and which tmdbIds live in it near this one.
      const diag = await radarrDiagnostic(parsed.data.tmdb_id);
      return {
        ok: false,
        error: `Not in Radarr library. ${diag}`,
        needsAdd: true,
      };
    }
    const releases = await searchReleases({
      service: "radarr",
      itemId: movie.id,
    });
    return {
      ok: true,
      service: "radarr",
      itemId: movie.id,
      releases: sortReleases(releases),
    };
  }

  // TV
  const series = await getSonarrSeriesByTmdb(parsed.data.tmdb_id);
  if (!series) {
    return {
      ok: false,
      error:
        "Not in Sonarr yet. Request it first (that adds it), then try again.",
      needsAdd: true,
    };
  }
  const seasons = series.seasons
    .map((s) => s.seasonNumber)
    .filter((n) => n > 0)
    .sort((a, b) => a - b);

  // Default to the latest season when none specified.
  const seasonNumber =
    typeof parsed.data.season_number === "number"
      ? parsed.data.season_number
      : (seasons[seasons.length - 1] ?? 1);

  const releases = await searchReleases({
    service: "sonarr",
    itemId: series.id,
    seasonNumber,
  });
  return {
    ok: true,
    service: "sonarr",
    itemId: series.id,
    seasonNumber,
    seasons,
    releases: sortReleases(releases),
  };
}

const GrabSchema = z.object({
  service: z.enum(["radarr", "sonarr"]),
  guid: z.string().min(1),
  indexer_id: z.number().int().nonnegative(),
});

export async function grabReleaseAction(
  input: z.infer<typeof GrabSchema>
): Promise<{ ok: true } | { ok: false; error: string }> {
  const gate = await requireManualSearch();
  if (!gate.ok) return gate;

  const parsed = GrabSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Bad request." };

  return grabRelease({
    service: parsed.data.service,
    guid: parsed.data.guid,
    indexerId: parsed.data.indexer_id,
  });
}

// Fetch a small sample of Radarr's library so a "not found" error tells us
// what's actually there. Temporary; will remove once we confirm the lookup
// path works end-to-end.
async function radarrDiagnostic(targetTmdbId: number): Promise<string> {
  const url = process.env.RADARR_URL;
  const apiKey = process.env.RADARR_API_KEY;
  if (!url || !apiKey) return "Radarr env missing.";
  try {
    const res = await fetch(`${url.replace(/\/$/, "")}/api/v3/movie`, {
      headers: { "X-Api-Key": apiKey },
      cache: "no-store",
    });
    if (!res.ok) return `Library fetch HTTP ${res.status}.`;
    const all = (await res.json()) as Array<{ tmdbId?: number; title?: string }>;
    const match = all.find((m) => m.tmdbId === targetTmdbId);
    if (match) return `Library has it (tmdbId ${targetTmdbId}, "${match.title}") but the filter missed it.`;
    const near = all.filter((m) => m.tmdbId && Math.abs(m.tmdbId - targetTmdbId) < 500);
    return `Library size ${all.length}; no row with tmdbId ${targetTmdbId}. Nearby ids: ${near
      .slice(0, 3)
      .map((m) => `${m.tmdbId}`)
      .join(", ") || "none"}.`;
  } catch (err) {
    return `Diag failed: ${err instanceof Error ? err.message : String(err)}`;
  }
}

function sortReleases(rows: ReleaseRow[]): ReleaseRow[] {
  // Approved first, then by customFormatScore desc, then seeders desc.
  return [...rows].sort((a, b) => {
    if (a.approved !== b.approved) return a.approved ? -1 : 1;
    if (a.customFormatScore !== b.customFormatScore) {
      return b.customFormatScore - a.customFormatScore;
    }
    const as = a.seeders ?? -1;
    const bs = b.seeders ?? -1;
    return bs - as;
  });
}
