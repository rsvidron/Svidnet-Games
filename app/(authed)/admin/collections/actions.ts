"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient, getUser } from "@/lib/supabase/server";
import {
  tmdbGetCollection,
  tmdbSearchCollections,
  tmdbSearch,
  type TmdbCollectionSummary,
  type TmdbResult,
} from "@/lib/tmdb";

async function assertAdmin() {
  const user = await getUser();
  if (!user) return { user: null, isAdmin: false };
  const supabase = await createClient();
  const { data } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();
  return { user, isAdmin: data?.role === "admin" };
}

export type ActionResult = { ok: true } | { ok: false; error: string };

// ── Search / preview ─────────────────────────────────────────────────────

export type CollectionSearchResult =
  | { ok: true; items: TmdbCollectionSummary[] }
  | { ok: false; error: string };

export async function searchCollections(
  query: string
): Promise<CollectionSearchResult> {
  const { isAdmin } = await assertAdmin();
  if (!isAdmin) return { ok: false, error: "Admin only." };
  try {
    const items = await tmdbSearchCollections(query);
    return { ok: true, items };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Failed." };
  }
}

export type MediaSearchResult =
  | { ok: true; items: TmdbResult[] }
  | { ok: false; error: string };

export async function searchMedia(query: string): Promise<MediaSearchResult> {
  const { isAdmin } = await assertAdmin();
  if (!isAdmin) return { ok: false, error: "Admin only." };
  try {
    const items = await tmdbSearch(query);
    return { ok: true, items };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Failed." };
  }
}

// ── Create ───────────────────────────────────────────────────────────────

export async function createCollectionFromTmdb(
  tmdbCollectionId: string
): Promise<ActionResult> {
  const { user, isAdmin } = await assertAdmin();
  if (!user) return { ok: false, error: "Not signed in." };
  if (!isAdmin) return { ok: false, error: "Admin only." };

  let detail;
  try {
    detail = await tmdbGetCollection(tmdbCollectionId);
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Failed." };
  }

  const supabase = await createClient();
  const { data: col, error } = await supabase
    .from("collections")
    .insert({
      title: detail.name,
      description: detail.overview,
      cover_poster: detail.poster_path,
      tmdb_collection_id: String(detail.id),
      created_by: user.id,
      is_active: true,
    })
    .select("id")
    .single();
  if (error || !col) {
    return { ok: false, error: error?.message ?? "Failed to create." };
  }

  if (detail.parts.length > 0) {
    const rows = detail.parts.map((p, i) => ({
      collection_id: col.id,
      sort_order: i,
      tmdb_id: p.tmdb_id,
      media_type: p.media_type,
      title: p.title,
      poster_path: p.poster_path,
      release_year: p.release_year,
      overview: p.overview,
    }));
    const { error: itemsErr } = await supabase
      .from("collection_items")
      .insert(rows);
    if (itemsErr) {
      // Collection exists but items failed; keep it so the admin can retry.
      revalidatePath("/admin/collections");
      return {
        ok: false,
        error: `Collection created but items failed: ${itemsErr.message}`,
      };
    }
  }

  revalidatePath("/admin/collections");
  revalidatePath("/movies");
  redirect(`/admin/collections/${col.id}`);
}

const CreateBlankSchema = z.object({
  title: z.string().min(1).max(200),
  description: z.string().max(2000).optional().nullable(),
});

export async function createBlankCollection(
  input: z.infer<typeof CreateBlankSchema>
): Promise<ActionResult> {
  const { user, isAdmin } = await assertAdmin();
  if (!user) return { ok: false, error: "Not signed in." };
  if (!isAdmin) return { ok: false, error: "Admin only." };

  const parsed = CreateBlankSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Invalid input." };
  const data = parsed.data;

  const supabase = await createClient();
  const { data: col, error } = await supabase
    .from("collections")
    .insert({
      title: data.title,
      description: data.description || null,
      created_by: user.id,
      is_active: true,
    })
    .select("id")
    .single();
  if (error || !col) return { ok: false, error: error?.message ?? "Failed." };

  revalidatePath("/admin/collections");
  revalidatePath("/movies");
  redirect(`/admin/collections/${col.id}`);
}

// ── Update / delete ──────────────────────────────────────────────────────

const UpdateCollectionSchema = z.object({
  id: z.string().uuid(),
  title: z.string().min(1).max(200),
  description: z.string().max(2000).optional().nullable(),
  cover_poster: z.string().max(500).optional().nullable(),
  is_active: z.boolean(),
  is_featured: z.boolean(),
});

export async function updateCollection(
  input: z.infer<typeof UpdateCollectionSchema>
): Promise<ActionResult> {
  const { isAdmin } = await assertAdmin();
  if (!isAdmin) return { ok: false, error: "Admin only." };
  const parsed = UpdateCollectionSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Invalid input." };
  const data = parsed.data;

  const supabase = await createClient();
  const { error } = await supabase
    .from("collections")
    .update({
      title: data.title,
      description: data.description || null,
      cover_poster: data.cover_poster || null,
      is_active: data.is_active,
      is_featured: data.is_featured,
    })
    .eq("id", data.id);
  if (error) return { ok: false, error: error.message };

  revalidatePath(`/admin/collections/${data.id}`);
  revalidatePath("/admin/collections");
  revalidatePath("/movies");
  return { ok: true };
}

export async function deleteCollection(id: string): Promise<ActionResult> {
  const { isAdmin } = await assertAdmin();
  if (!isAdmin) return { ok: false, error: "Admin only." };

  const supabase = await createClient();
  const { error } = await supabase.from("collections").delete().eq("id", id);
  if (error) return { ok: false, error: error.message };

  revalidatePath("/admin/collections");
  revalidatePath("/movies");
  redirect("/admin/collections");
}

// ── Items ────────────────────────────────────────────────────────────────

const AddItemSchema = z.object({
  collection_id: z.string().uuid(),
  tmdb_id: z.string().min(1),
  media_type: z.enum(["movie", "tv"]),
  title: z.string().min(1),
  poster_path: z.string().nullable(),
  release_year: z.string().nullable(),
  overview: z.string().nullable(),
});

export async function addCollectionItem(
  input: z.infer<typeof AddItemSchema>
): Promise<ActionResult> {
  const { isAdmin } = await assertAdmin();
  if (!isAdmin) return { ok: false, error: "Admin only." };
  const parsed = AddItemSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Invalid item." };
  const data = parsed.data;

  const supabase = await createClient();

  // Duplicate guard
  const { data: existing } = await supabase
    .from("collection_items")
    .select("id")
    .eq("collection_id", data.collection_id)
    .eq("tmdb_id", data.tmdb_id)
    .eq("media_type", data.media_type)
    .maybeSingle();
  if (existing) return { ok: false, error: "Already in this collection." };

  // Next sort_order
  const { data: last } = await supabase
    .from("collection_items")
    .select("sort_order")
    .eq("collection_id", data.collection_id)
    .order("sort_order", { ascending: false })
    .limit(1);
  const nextOrder = (last?.[0]?.sort_order ?? -1) + 1;

  const { error } = await supabase.from("collection_items").insert({
    collection_id: data.collection_id,
    sort_order: nextOrder,
    tmdb_id: data.tmdb_id,
    media_type: data.media_type,
    title: data.title,
    poster_path: data.poster_path,
    release_year: data.release_year,
    overview: data.overview,
  });
  if (error) return { ok: false, error: error.message };

  // Bump collection updated_at, and backfill the cover poster if the
  // collection doesn't have one yet — blank collections start with
  // no poster and the /movies tile falls back to the fallback icon,
  // which looks broken. First item added wins; a later admin edit
  // can still override.
  const { data: collectionRow } = await supabase
    .from("collections")
    .select("cover_poster")
    .eq("id", data.collection_id)
    .single();
  const patch: { updated_at: string; cover_poster?: string | null } = {
    updated_at: new Date().toISOString(),
  };
  if (!collectionRow?.cover_poster && data.poster_path) {
    patch.cover_poster = data.poster_path;
  }
  await supabase.from("collections").update(patch).eq("id", data.collection_id);

  revalidatePath(`/admin/collections/${data.collection_id}`);
  revalidatePath("/movies");
  return { ok: true };
}

export async function removeCollectionItem(
  itemId: string
): Promise<ActionResult> {
  const { isAdmin } = await assertAdmin();
  if (!isAdmin) return { ok: false, error: "Admin only." };

  const supabase = await createClient();
  const { data: item } = await supabase
    .from("collection_items")
    .select("collection_id")
    .eq("id", itemId)
    .single();
  if (!item) return { ok: false, error: "Item not found." };

  const { error } = await supabase
    .from("collection_items")
    .delete()
    .eq("id", itemId);
  if (error) return { ok: false, error: error.message };

  revalidatePath(`/admin/collections/${item.collection_id}`);
  return { ok: true };
}
