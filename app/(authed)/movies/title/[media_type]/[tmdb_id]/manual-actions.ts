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
import { createRequest } from "@/lib/overseerr";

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
    let movie = await getRadarrMovieByTmdb(parsed.data.tmdb_id);
    if (!movie) {
      // Not in Radarr yet — add it via Overseerr (which hands off to
      // Radarr with the configured defaults), then poll until Radarr
      // reports it.
      const add = await createRequest({
        tmdbId: parsed.data.tmdb_id,
        mediaType: "movie",
      });
      if (!add.ok) {
        return {
          ok: false,
          error: `Couldn't add to Radarr: ${add.error}`,
          needsAdd: true,
        };
      }
      movie = await pollRadarrForTmdb(parsed.data.tmdb_id);
      if (!movie) {
        return {
          ok: false,
          error:
            "Added to Overseerr but Radarr hasn't picked it up yet. Try Pick release again in a few seconds.",
          needsAdd: true,
        };
      }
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
  let series = await getSonarrSeriesByTmdb(parsed.data.tmdb_id);
  if (!series) {
    const add = await createRequest({
      tmdbId: parsed.data.tmdb_id,
      mediaType: "tv",
    });
    if (!add.ok) {
      return {
        ok: false,
        error: `Couldn't add to Sonarr: ${add.error}`,
        needsAdd: true,
      };
    }
    series = await pollSonarrForTmdb(parsed.data.tmdb_id);
    if (!series) {
      return {
        ok: false,
        error:
          "Added to Overseerr but Sonarr hasn't picked it up yet. Try Pick release again in a few seconds.",
        needsAdd: true,
      };
    }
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

// Overseerr submits the request to Radarr/Sonarr asynchronously, so there's
// a short window where Overseerr knows about the item but Radarr/Sonarr
// don't yet. Poll for up to ~12s at 1.5s intervals.
const POLL_INTERVAL_MS = 1500;
const POLL_MAX_ATTEMPTS = 8;

async function pollRadarrForTmdb(tmdbId: number) {
  for (let i = 0; i < POLL_MAX_ATTEMPTS; i++) {
    const m = await getRadarrMovieByTmdb(tmdbId);
    if (m) return m;
    await new Promise((r) => setTimeout(r, POLL_INTERVAL_MS));
  }
  return null;
}

async function pollSonarrForTmdb(tmdbId: number) {
  for (let i = 0; i < POLL_MAX_ATTEMPTS; i++) {
    const s = await getSonarrSeriesByTmdb(tmdbId);
    if (s) return s;
    await new Promise((r) => setTimeout(r, POLL_INTERVAL_MS));
  }
  return null;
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
