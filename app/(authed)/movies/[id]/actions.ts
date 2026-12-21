"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient, getUser } from "@/lib/supabase/server";
import { tmdbSearch, type TmdbResult } from "@/lib/tmdb";

const UpdateListSchema = z.object({
  list_id: z.string().uuid(),
  title: z.string().min(1).max(200),
  description: z.string().max(2000).optional().nullable(),
  is_public: z.boolean(),
});

export type UpdateListInput = z.infer<typeof UpdateListSchema>;
export type ActionResult = { ok: true } | { ok: false; error: string };

async function assertOwner(listId: string) {
  const user = await getUser();
  if (!user) return { user: null, ok: false as const };
  const supabase = await createClient();
  const { data: list } = await supabase
    .from("ranked_lists")
    .select("user_id")
    .eq("id", listId)
    .single();
  if (!list) return { user, ok: false as const };
  return {
    user,
    ok: list.user_id === user.id,
  };
}

export async function updateList(
  input: UpdateListInput
): Promise<ActionResult> {
  const parsed = UpdateListSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Invalid input." };
  }
  const data = parsed.data;

  const auth = await assertOwner(data.list_id);
  if (!auth.user) return { ok: false, error: "Not signed in." };
  if (!auth.ok) return { ok: false, error: "Not your list." };

  const supabase = await createClient();
  const { error } = await supabase
    .from("ranked_lists")
    .update({
      title: data.title,
      description: data.description || null,
      is_public: data.is_public,
    })
    .eq("id", data.list_id);
  if (error) return { ok: false, error: error.message };

  revalidatePath(`/movies/${data.list_id}`);
  revalidatePath("/movies");
  return { ok: true };
}

export async function deleteList(listId: string): Promise<ActionResult> {
  const auth = await assertOwner(listId);
  if (!auth.user) return { ok: false, error: "Not signed in." };
  if (!auth.ok) return { ok: false, error: "Not your list." };

  const supabase = await createClient();
  const { error } = await supabase
    .from("ranked_lists")
    .delete()
    .eq("id", listId);
  if (error) return { ok: false, error: error.message };

  revalidatePath("/movies");
  redirect("/movies");
}

// ── TMDB search (owner-only) ──────────────────────────────────────────────

export type SearchResult =
  | { ok: true; items: TmdbResult[] }
  | { ok: false; error: string };

export async function searchTmdb(query: string): Promise<SearchResult> {
  const user = await getUser();
  if (!user) return { ok: false, error: "Not signed in." };
  try {
    const items = await tmdbSearch(query);
    return { ok: true, items };
  } catch (e) {
    return {
      ok: false,
      error: e instanceof Error ? e.message : "Search failed.",
    };
  }
}

// ── Items ────────────────────────────────────────────────────────────────

const ItemPayloadSchema = z.object({
  list_id: z.string().uuid(),
  tmdb_id: z.string().min(1),
  media_type: z.enum(["movie", "tv"]),
  title: z.string().min(1),
  poster_path: z.string().nullable(),
  release_year: z.string().nullable(),
  overview: z.string().nullable(),
});

export type AddItemInput = z.infer<typeof ItemPayloadSchema>;

export async function addItem(input: AddItemInput): Promise<ActionResult> {
  const parsed = ItemPayloadSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Invalid item." };
  const data = parsed.data;

  const auth = await assertOwner(data.list_id);
  if (!auth.user) return { ok: false, error: "Not signed in." };
  if (!auth.ok) return { ok: false, error: "Not your list." };

  const supabase = await createClient();

  // Dupe guard: same tmdb_id + media_type in this list.
  const { data: existing } = await supabase
    .from("ranked_list_items")
    .select("id")
    .eq("list_id", data.list_id)
    .eq("tmdb_id", data.tmdb_id)
    .eq("media_type", data.media_type)
    .maybeSingle();
  if (existing) return { ok: false, error: "Already on this list." };

  // Next rank = max(rank) + 1
  const { data: ranks } = await supabase
    .from("ranked_list_items")
    .select("rank")
    .eq("list_id", data.list_id)
    .order("rank", { ascending: false })
    .limit(1);
  const nextRank = (ranks?.[0]?.rank ?? 0) + 1;

  const { error } = await supabase.from("ranked_list_items").insert({
    list_id: data.list_id,
    rank: nextRank,
    tmdb_id: data.tmdb_id,
    media_type: data.media_type,
    title: data.title,
    poster_path: data.poster_path,
    release_year: data.release_year,
    overview: data.overview,
  });
  if (error) return { ok: false, error: error.message };

  // Bump list's updated_at so it sorts to top of /movies.
  await supabase
    .from("ranked_lists")
    .update({ updated_at: new Date().toISOString() })
    .eq("id", data.list_id);

  revalidatePath(`/movies/${data.list_id}`);
  revalidatePath("/movies");
  return { ok: true };
}

export async function removeItem(itemId: string): Promise<ActionResult> {
  const user = await getUser();
  if (!user) return { ok: false, error: "Not signed in." };

  const supabase = await createClient();

  const { data: item } = await supabase
    .from("ranked_list_items")
    .select("list_id")
    .eq("id", itemId)
    .single();
  if (!item) return { ok: false, error: "Item not found." };

  const auth = await assertOwner(item.list_id);
  if (!auth.ok) return { ok: false, error: "Not your list." };

  const { error } = await supabase
    .from("ranked_list_items")
    .delete()
    .eq("id", itemId);
  if (error) return { ok: false, error: error.message };

  revalidatePath(`/movies/${item.list_id}`);
  revalidatePath("/movies");
  return { ok: true };
}

// Reorder the entire list in one shot: the client sends the new ordered
// item id sequence, and we reassign ranks 1..N. Two passes because of the
// unique(list_id, rank) constraint: pass 1 moves every row to a negative
// temp rank, pass 2 lays down the final ranks.
const ReorderSchema = z.object({
  list_id: z.string().uuid(),
  item_ids: z.array(z.string().uuid()).min(1).max(500),
});

export async function reorderListItems(
  input: z.infer<typeof ReorderSchema>
): Promise<ActionResult> {
  const parsed = ReorderSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Invalid input." };
  const { list_id, item_ids } = parsed.data;

  const auth = await assertOwner(list_id);
  if (!auth.user) return { ok: false, error: "Not signed in." };
  if (!auth.ok) return { ok: false, error: "Not your list." };

  const supabase = await createClient();

  // Guard: ids must all belong to this list, and the request must cover
  // every item (no partial reorders — otherwise rank collisions).
  const { data: existing } = await supabase
    .from("ranked_list_items")
    .select("id")
    .eq("list_id", list_id);
  const existingIds = new Set((existing ?? []).map((r) => r.id));
  if (existingIds.size !== item_ids.length) {
    return { ok: false, error: "Reorder must cover every item on the list." };
  }
  for (const id of item_ids) {
    if (!existingIds.has(id)) {
      return { ok: false, error: "Unknown item id in reorder." };
    }
  }

  // Pass 1: park every row at a negative temp rank. Use -(i+1) so each
  // row still has a unique rank after this pass.
  for (let i = 0; i < item_ids.length; i++) {
    const { error } = await supabase
      .from("ranked_list_items")
      .update({ rank: -(i + 1) })
      .eq("id", item_ids[i]);
    if (error) return { ok: false, error: error.message };
  }

  // Pass 2: assign real ranks 1..N.
  for (let i = 0; i < item_ids.length; i++) {
    const { error } = await supabase
      .from("ranked_list_items")
      .update({ rank: i + 1 })
      .eq("id", item_ids[i]);
    if (error) return { ok: false, error: error.message };
  }

  revalidatePath(`/movies/${list_id}`);
  revalidatePath("/movies");
  return { ok: true };
}

// Move an item up (direction = "up") or down. Swaps ranks with the
// adjacent item. Uses a temp sentinel rank to sidestep the
// unique(list_id, rank) constraint.
export async function moveItem(
  itemId: string,
  direction: "up" | "down"
): Promise<ActionResult> {
  const user = await getUser();
  if (!user) return { ok: false, error: "Not signed in." };

  const supabase = await createClient();

  const { data: me } = await supabase
    .from("ranked_list_items")
    .select("id, list_id, rank")
    .eq("id", itemId)
    .single();
  if (!me) return { ok: false, error: "Item not found." };

  const auth = await assertOwner(me.list_id);
  if (!auth.ok) return { ok: false, error: "Not your list." };

  // Find the neighbor in the chosen direction.
  const query = supabase
    .from("ranked_list_items")
    .select("id, rank")
    .eq("list_id", me.list_id);
  const { data: neighbors } =
    direction === "up"
      ? await query.lt("rank", me.rank).order("rank", { ascending: false }).limit(1)
      : await query.gt("rank", me.rank).order("rank", { ascending: true }).limit(1);

  const neighbor = neighbors?.[0];
  if (!neighbor) return { ok: true }; // already at end

  // 3-step swap. temp rank must be unused — negative is safe (CHECK allows it
  // since schema has no range constraint).
  const TEMP = -1;
  const { error: e1 } = await supabase
    .from("ranked_list_items")
    .update({ rank: TEMP })
    .eq("id", me.id);
  if (e1) return { ok: false, error: e1.message };

  const { error: e2 } = await supabase
    .from("ranked_list_items")
    .update({ rank: me.rank })
    .eq("id", neighbor.id);
  if (e2) return { ok: false, error: e2.message };

  const { error: e3 } = await supabase
    .from("ranked_list_items")
    .update({ rank: neighbor.rank })
    .eq("id", me.id);
  if (e3) return { ok: false, error: e3.message };

  revalidatePath(`/movies/${me.list_id}`);
  return { ok: true };
}
