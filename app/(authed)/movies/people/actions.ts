"use server";

import { getUser } from "@/lib/supabase/server";
import { tmdbSearchPeople, type TmdbPersonResult } from "@/lib/tmdb";

export type SearchPeopleResult =
  | { ok: true; items: TmdbPersonResult[] }
  | { ok: false; error: string };

export async function searchPeople(query: string): Promise<SearchPeopleResult> {
  const user = await getUser();
  if (!user) return { ok: false, error: "Not signed in." };
  try {
    const items = await tmdbSearchPeople(query);
    return { ok: true, items };
  } catch (e) {
    return {
      ok: false,
      error: e instanceof Error ? e.message : "Search failed.",
    };
  }
}
