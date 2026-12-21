"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient, getUser } from "@/lib/supabase/server";

// One-off seed for the Marvel Cinematic Universe collection, in release
// order. Will be removed after the collection exists; leaving it in-tree
// after that is pointless and this page has no reason to exist long-term.

const IDS = [
  // Phase 1
  1726, 1724, 10138, 10195, 1771, 24428,
  // Phase 2
  68721, 76338, 100402, 118340, 99861, 102899,
  // Phase 3
  271110, 284052, 283995, 315635, 284053, 284054, 299536, 363088, 299537, 299534, 429617,
  // Phase 4
  497698, 566525, 524434, 634649, 453395, 616037, 505642,
  // Phase 5
  640146, 447365, 609681, 533535, 822119, 986056,
  // Phase 6
  617126, 1035259, 1003596,
];

type TmdbMovie = {
  id: number;
  title?: string;
  poster_path: string | null;
  release_date?: string;
  overview?: string;
};

async function fetchMovie(id: number): Promise<TmdbMovie | null> {
  const key = process.env.TMDB_API_KEY;
  if (!key) return null;
  const url = `https://api.themoviedb.org/3/movie/${id}?api_key=${key}&language=en-US`;
  const r = await fetch(url, { cache: "no-store" });
  if (!r.ok) return null;
  return (await r.json()) as TmdbMovie;
}

export async function seedMcuCollection(): Promise<
  { ok: true; id: string } | { ok: false; error: string }
> {
  const user = await getUser();
  if (!user) return { ok: false, error: "Not signed in." };

  const supabase = await createClient();
  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();
  if (profile?.role !== "admin") return { ok: false, error: "Admin only." };

  // Fetch everything in parallel so the whole seed takes ~1 TMDB round-trip.
  const movies = await Promise.all(IDS.map(fetchMovie));
  const missing = IDS.filter((_, i) => !movies[i]);
  if (missing.length > 0) {
    return {
      ok: false,
      error: `TMDB lookup failed for ids: ${missing.join(", ")}`,
    };
  }

  // Pick a cover: the first movie's poster (Iron Man).
  const cover = movies[0]!.poster_path ?? null;

  const { data: col, error } = await supabase
    .from("collections")
    .insert({
      title: "Marvel Cinematic Universe",
      description:
        "Every MCU theatrical release in order, from Iron Man through the upcoming Avengers: Doomsday.",
      cover_poster: cover,
      created_by: user.id,
      is_active: true,
    })
    .select("id")
    .single();
  if (error || !col) {
    return { ok: false, error: error?.message ?? "Failed to create collection." };
  }

  const rows = movies.map((m, i) => ({
    collection_id: col.id,
    sort_order: i,
    tmdb_id: String(m!.id),
    media_type: "movie" as const,
    title: m!.title ?? "Untitled",
    poster_path: m!.poster_path,
    release_year: m!.release_date ? m!.release_date.slice(0, 4) : null,
    overview: m!.overview ?? null,
  }));

  const { error: itemsErr } = await supabase
    .from("collection_items")
    .insert(rows);
  if (itemsErr) {
    return {
      ok: false,
      error: `Collection created but items failed: ${itemsErr.message}`,
    };
  }

  revalidatePath("/admin/collections");
  revalidatePath("/movies");
  redirect(`/admin/collections/${col.id}`);
}
