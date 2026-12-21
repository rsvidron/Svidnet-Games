"use server";

import { getUser } from "@/lib/supabase/server";
import { tmdbSearchMulti, type TmdbMultiResult } from "@/lib/tmdb";
import { getMediaStatuses, type MediaStatus } from "@/lib/overseerr";

export type MultiSearchResult =
  | {
      ok: true;
      items: TmdbMultiResult[];
      // Keyed `${media_type}:${tmdb_id}` so the dropdown can look up each
      // title's Plex availability without threading Overseerr state through
      // every component.
      plexStatuses: Record<string, MediaStatus>;
    }
  | { ok: false; error: string };

export async function searchAll(query: string): Promise<MultiSearchResult> {
  const user = await getUser();
  if (!user) return { ok: false, error: "Not signed in." };
  try {
    const items = await tmdbSearchMulti(query);
    const titles = items.filter(
      (i) => i.media_type === "movie" || i.media_type === "tv"
    ) as Extract<TmdbMultiResult, { media_type: "movie" | "tv" }>[];
    const statuses = await getMediaStatuses(
      titles.map((t) => ({
        tmdbId: Number(t.tmdb_id),
        mediaType: t.media_type,
      }))
    );
    const plexStatuses: Record<string, MediaStatus> = {};
    for (const [key, info] of statuses) {
      if (info) plexStatuses[key] = info.status;
    }
    return { ok: true, items, plexStatuses };
  } catch (e) {
    return {
      ok: false,
      error: e instanceof Error ? e.message : "Search failed.",
    };
  }
}
