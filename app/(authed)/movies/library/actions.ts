"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient, getUser } from "@/lib/supabase/server";
import { tmdbSearch, type TmdbResult } from "@/lib/tmdb";
import { getMediaStatuses, type MediaStatus } from "@/lib/overseerr";
import { STATUSES } from "./constants";

export type ActionResult = { ok: true } | { ok: false; error: string };

export type SearchResult =
  | {
      ok: true;
      items: TmdbResult[];
      plexStatuses: Record<string, MediaStatus>;
    }
  | { ok: false; error: string };

export async function searchTmdb(query: string): Promise<SearchResult> {
  const user = await getUser();
  if (!user) return { ok: false, error: "Not signed in." };
  try {
    const items = await tmdbSearch(query);
    const statuses = await getMediaStatuses(
      items.map((t) => ({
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
    return { ok: false, error: e instanceof Error ? e.message : "Search failed." };
  }
}

const AddSchema = z.object({
  tmdb_id: z.string().min(1),
  media_type: z.enum(["movie", "tv"]),
  title: z.string().min(1),
  poster_path: z.string().nullable(),
  release_year: z.string().nullable(),
  overview: z.string().nullable(),
  status: z.enum(STATUSES).default("watchlist"),
});

export async function addReview(
  input: z.infer<typeof AddSchema>
): Promise<ActionResult> {
  const user = await getUser();
  if (!user) return { ok: false, error: "Not signed in." };
  const parsed = AddSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Invalid input." };
  const data = parsed.data;

  const supabase = await createClient();

  // Upsert on (user_id, tmdb_id, media_type) — if already there, no-op
  // so an accidental re-add from search doesn't wipe the existing status.
  const { data: existing } = await supabase
    .from("media_reviews")
    .select("id")
    .eq("user_id", user.id)
    .eq("tmdb_id", data.tmdb_id)
    .eq("media_type", data.media_type)
    .maybeSingle();
  if (existing) return { ok: false, error: "Already in your library." };

  const { error } = await supabase.from("media_reviews").insert({
    user_id: user.id,
    tmdb_id: data.tmdb_id,
    media_type: data.media_type,
    title: data.title,
    poster_path: data.poster_path,
    release_year: data.release_year,
    overview: data.overview,
    status: data.status,
  });
  if (error) return { ok: false, error: error.message };

  revalidatePath("/movies/library");
  revalidatePath("/movies");
  return { ok: true };
}

const UpdateSchema = z.object({
  id: z.string().uuid(),
  status: z.enum(STATUSES),
  rating: z.number().int().min(1).max(10).nullable(),
  review_text: z.string().max(2000).nullable(),
  // Per-category 1–5 scores. Null means "clear this category's score".
  categoryScores: z
    .array(
      z.object({
        category_id: z.string().uuid(),
        score: z.number().int().min(1).max(5).nullable(),
      })
    )
    .optional(),
});

export async function updateReview(
  input: z.infer<typeof UpdateSchema>
): Promise<ActionResult> {
  const user = await getUser();
  if (!user) return { ok: false, error: "Not signed in." };
  const parsed = UpdateSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Invalid input." };
  const data = parsed.data;

  const supabase = await createClient();
  const { error } = await supabase
    .from("media_reviews")
    .update({
      status: data.status,
      // Rating is only meaningful when watched; blank it otherwise.
      rating: data.status === "watched" ? data.rating : null,
      review_text: data.review_text || null,
    })
    .eq("id", data.id)
    .eq("user_id", user.id);
  if (error) return { ok: false, error: error.message };

  // Category scores are only kept when watched; wipe them if not.
  if (data.status !== "watched") {
    await supabase
      .from("review_category_scores")
      .delete()
      .eq("review_id", data.id);
  } else if (data.categoryScores) {
    for (const cs of data.categoryScores) {
      if (cs.score === null) {
        await supabase
          .from("review_category_scores")
          .delete()
          .eq("review_id", data.id)
          .eq("category_id", cs.category_id);
      } else {
        await supabase.from("review_category_scores").upsert(
          {
            review_id: data.id,
            category_id: cs.category_id,
            score: cs.score,
          },
          { onConflict: "review_id,category_id" }
        );
      }
    }
  }

  revalidatePath("/movies/library");
  revalidatePath("/movies");
  return { ok: true };
}

export async function deleteReview(id: string): Promise<ActionResult> {
  const user = await getUser();
  if (!user) return { ok: false, error: "Not signed in." };
  const supabase = await createClient();
  const { error } = await supabase
    .from("media_reviews")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id);
  if (error) return { ok: false, error: error.message };

  revalidatePath("/movies/library");
  revalidatePath("/movies");
  return { ok: true };
}
