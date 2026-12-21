"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient, getUser } from "@/lib/supabase/server";

export type StartRankingResult =
  | { ok: true; list_id: string; created: boolean }
  | { ok: false; error: string };

/**
 * Create a personal ranked_list for this user, seeded with all of the
 * collection's items in sort_order. If the user already has one for this
 * collection, return that instead (idempotent).
 */
export async function startRanking(
  collectionId: string
): Promise<StartRankingResult> {
  const user = await getUser();
  if (!user) return { ok: false, error: "Not signed in." };

  const supabase = await createClient();

  // Already ranked?
  const { data: existing } = await supabase
    .from("ranked_lists")
    .select("id")
    .eq("collection_id", collectionId)
    .eq("user_id", user.id)
    .maybeSingle();
  if (existing) {
    return { ok: true, list_id: existing.id, created: false };
  }

  const { data: col } = await supabase
    .from("collections")
    .select("id, title, description")
    .eq("id", collectionId)
    .single();
  if (!col) return { ok: false, error: "Collection not found." };

  const { data: items } = await supabase
    .from("collection_items")
    .select("sort_order, tmdb_id, media_type, title, poster_path, release_year, overview")
    .eq("collection_id", collectionId)
    .order("sort_order", { ascending: true });

  if (!items || items.length === 0) {
    return {
      ok: false,
      error: "This collection has no titles yet — nothing to rank.",
    };
  }

  const { data: list, error: listErr } = await supabase
    .from("ranked_lists")
    .insert({
      user_id: user.id,
      title: col.title,
      description: col.description,
      is_public: true,
      collection_id: collectionId,
    })
    .select("id")
    .single();
  if (listErr || !list) {
    return {
      ok: false,
      error: listErr?.message ?? "Failed to start ranking.",
    };
  }

  const rows = items.map((item, i) => ({
    list_id: list.id,
    rank: i + 1,
    tmdb_id: item.tmdb_id,
    media_type: item.media_type,
    title: item.title,
    poster_path: item.poster_path,
    release_year: item.release_year,
    overview: item.overview,
  }));
  const { error: itemsErr } = await supabase
    .from("ranked_list_items")
    .insert(rows);
  if (itemsErr) {
    // Roll back the list so the user can retry cleanly.
    await supabase.from("ranked_lists").delete().eq("id", list.id);
    return { ok: false, error: `Failed to seed titles: ${itemsErr.message}` };
  }

  revalidatePath(`/movies/collections/${collectionId}`);
  revalidatePath("/movies");
  redirect(`/movies/${list.id}`);
}
