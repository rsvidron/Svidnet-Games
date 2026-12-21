"use server";

import { revalidatePath } from "next/cache";
import { createClient, getUser } from "@/lib/supabase/server";

// One-off seed for the six MCU phase collections. Each phase is its own
// admin-curated collection, in release order. Mirrors the shape of the
// overall MCU collection so the "Collections to rank" grid shows all
// seven. Removed in a follow-up commit after it runs.

const PHASES: { title: string; ids: number[] }[] = [
  {
    title: "Marvel Cinematic Universe Phase 1",
    ids: [
      1726,   // Iron Man
      1724,   // The Incredible Hulk
      10138,  // Iron Man 2
      10195,  // Thor
      1771,   // Captain America: The First Avenger
      24428,  // The Avengers
    ],
  },
  {
    title: "Marvel Cinematic Universe Phase 2",
    ids: [
      68721,  // Iron Man 3
      76338,  // Thor: The Dark World
      100402, // Captain America: The Winter Soldier
      118340, // Guardians of the Galaxy
      99861,  // Avengers: Age of Ultron
      102899, // Ant-Man
    ],
  },
  {
    title: "Marvel Cinematic Universe Phase 3",
    ids: [
      271110, // Captain America: Civil War
      284052, // Doctor Strange
      283995, // Guardians of the Galaxy Vol. 2
      315635, // Spider-Man: Homecoming
      284053, // Thor: Ragnarok
      284054, // Black Panther
      299536, // Avengers: Infinity War
      363088, // Ant-Man and the Wasp
      299537, // Captain Marvel
      299534, // Avengers: Endgame
      429617, // Spider-Man: Far From Home
    ],
  },
  {
    title: "Marvel Cinematic Universe Phase 4",
    ids: [
      497698, // Black Widow
      566525, // Shang-Chi and the Legend of the Ten Rings
      524434, // Eternals
      634649, // Spider-Man: No Way Home
      453395, // Doctor Strange in the Multiverse of Madness
      616037, // Thor: Love and Thunder
      505642, // Black Panther: Wakanda Forever
    ],
  },
  {
    title: "Marvel Cinematic Universe Phase 5",
    ids: [
      640146, // Ant-Man and the Wasp: Quantumania
      447365, // Guardians of the Galaxy Vol. 3
      609681, // The Marvels
      533535, // Deadpool & Wolverine
      822119, // Captain America: Brave New World
      986056, // Thunderbolts
    ],
  },
  {
    title: "Marvel Cinematic Universe Phase 6",
    ids: [
      617126, // The Fantastic Four: First Steps
      1035259,// Spider-Man: Brand New Day
      1003596,// Avengers: Doomsday
    ],
  },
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

export type SeedResult =
  | { ok: true; created: { title: string; id: string; count: number }[] }
  | { ok: false; error: string };

export async function seedMcuPhases(): Promise<SeedResult> {
  const user = await getUser();
  if (!user) return { ok: false, error: "Not signed in." };

  const supabase = await createClient();
  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();
  if (profile?.role !== "admin") return { ok: false, error: "Admin only." };

  // Deduplicate TMDB lookups across phases (no overlap today, but future
  // reshuffles or an "Avengers Saga" phase could share titles).
  const uniqueIds = Array.from(new Set(PHASES.flatMap((p) => p.ids)));
  const movies = await Promise.all(uniqueIds.map(fetchMovie));
  const byId = new Map<number, TmdbMovie>();
  const missing: number[] = [];
  uniqueIds.forEach((id, i) => {
    if (movies[i]) byId.set(id, movies[i]!);
    else missing.push(id);
  });
  if (missing.length > 0) {
    return {
      ok: false,
      error: `TMDB lookup failed for ids: ${missing.join(", ")}`,
    };
  }

  const created: { title: string; id: string; count: number }[] = [];

  for (const phase of PHASES) {
    const firstMovie = byId.get(phase.ids[0]!);
    const cover = firstMovie?.poster_path ?? null;

    const { data: col, error } = await supabase
      .from("collections")
      .insert({
        title: phase.title,
        description: `${phase.title}, in release order.`,
        cover_poster: cover,
        created_by: user.id,
        is_active: true,
      })
      .select("id")
      .single();
    if (error || !col) {
      return {
        ok: false,
        error: `Failed on "${phase.title}": ${error?.message ?? "unknown"}`,
      };
    }

    const rows = phase.ids.map((id, i) => {
      const m = byId.get(id)!;
      return {
        collection_id: col.id,
        sort_order: i,
        tmdb_id: String(id),
        media_type: "movie" as const,
        title: m.title ?? "Untitled",
        poster_path: m.poster_path,
        release_year: m.release_date ? m.release_date.slice(0, 4) : null,
        overview: m.overview ?? null,
      };
    });

    const { error: itemsErr } = await supabase
      .from("collection_items")
      .insert(rows);
    if (itemsErr) {
      return {
        ok: false,
        error: `"${phase.title}" created but items failed: ${itemsErr.message}`,
      };
    }

    created.push({ title: phase.title, id: col.id, count: rows.length });
  }

  revalidatePath("/admin/collections");
  revalidatePath("/movies");
  return { ok: true, created };
}
