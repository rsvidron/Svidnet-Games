"use server";

import { getUser } from "@/lib/supabase/server";
import { tmdbSearchMulti, type TmdbMultiResult } from "@/lib/tmdb";

export type MultiSearchResult =
  | { ok: true; items: TmdbMultiResult[] }
  | { ok: false; error: string };

export async function searchAll(query: string): Promise<MultiSearchResult> {
  const user = await getUser();
  if (!user) return { ok: false, error: "Not signed in." };
  try {
    const items = await tmdbSearchMulti(query);
    return { ok: true, items };
  } catch (e) {
    return {
      ok: false,
      error: e instanceof Error ? e.message : "Search failed.",
    };
  }
}
