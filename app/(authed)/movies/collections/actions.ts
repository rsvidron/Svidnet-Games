"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient, getUser } from "@/lib/supabase/server";

const TitleSchema = z.string().trim().min(1, "Title is required.").max(80);
const DescriptionSchema = z
  .string()
  .trim()
  .max(500)
  .optional()
  .transform((v) => (v && v.length > 0 ? v : null));

export type ActionResult = { ok: true } | { ok: false; error: string };
export type CreateResult =
  | { ok: true; id: string }
  | { ok: false; error: string };

// ── Create a brand-new empty list (collection) ────────────────────────────

export async function createList(formData: FormData): Promise<void> {
  const user = await getUser();
  if (!user) throw new Error("Not signed in.");

  const titleParsed = TitleSchema.safeParse(formData.get("title"));
  if (!titleParsed.success) {
    // Server action hooked to a form posts back; redirect with error.
    redirect("/movies/collections/new?error=title");
  }
  const descParsed = DescriptionSchema.safeParse(
    (formData.get("description") as string | null) ?? undefined
  );
  if (!descParsed.success) {
    redirect("/movies/collections/new?error=description");
  }
  const isPublic = formData.get("is_public") === "on";

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("collections")
    .insert({
      title: titleParsed.data,
      description: descParsed.data,
      is_public: isPublic,
      is_active: false, // user lists don't show on the admin gallery
      created_by: user.id,
    })
    .select("id")
    .single();
  if (error || !data) {
    throw new Error(`Create failed: ${error?.message ?? "unknown"}`);
  }

  revalidatePath("/movies");
  revalidatePath("/movies/collections");
  redirect(`/movies/collections/${data.id}`);
}

// ── Update list metadata ────────────────────────────────────────────────

const UpdateSchema = z.object({
  id: z.string().uuid(),
  title: TitleSchema,
  description: DescriptionSchema,
  is_public: z.boolean().default(false),
});

export async function updateList(formData: FormData): Promise<void> {
  const user = await getUser();
  if (!user) throw new Error("Not signed in.");

  const parsed = UpdateSchema.safeParse({
    id: formData.get("id"),
    title: formData.get("title"),
    description: formData.get("description") ?? undefined,
    is_public: formData.get("is_public") === "on",
  });
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid input.");
  }

  const supabase = await createClient();
  // User-level update only touches personal lists — admin-curated
  // gallery collections (is_active=true) are edited from /admin.
  const { error } = await supabase
    .from("collections")
    .update({
      title: parsed.data.title,
      description: parsed.data.description,
      is_public: parsed.data.is_public,
    })
    .eq("id", parsed.data.id)
    .eq("created_by", user.id)
    .eq("is_active", false);
  if (error) throw new Error(`Update failed: ${error.message}`);

  revalidatePath(`/movies/collections/${parsed.data.id}`);
  revalidatePath("/movies");
  revalidatePath("/movies/collections");
}

// ── Delete a list (owner only) ──────────────────────────────────────────

export async function deleteList(id: string): Promise<ActionResult> {
  const user = await getUser();
  if (!user) return { ok: false, error: "Not signed in." };

  const supabase = await createClient();
  const { error } = await supabase
    .from("collections")
    .delete()
    .eq("id", id)
    .eq("created_by", user.id)
    .eq("is_active", false);
  if (error) return { ok: false, error: `Delete failed: ${error.message}` };

  revalidatePath("/movies");
  revalidatePath("/movies/collections");
  return { ok: true };
}

// ── Add a TMDB title to a list ──────────────────────────────────────────

const AddItemSchema = z.object({
  collection_id: z.string().uuid(),
  tmdb_id: z.string().min(1),
  media_type: z.enum(["movie", "tv"]),
  title: z.string().min(1),
  poster_path: z.string().nullable().optional(),
  release_year: z.string().nullable().optional(),
  overview: z.string().nullable().optional(),
});

export async function addItemToList(
  input: z.infer<typeof AddItemSchema>
): Promise<ActionResult> {
  const user = await getUser();
  if (!user) return { ok: false, error: "Not signed in." };

  const parsed = AddItemSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid." };
  }

  const supabase = await createClient();

  // Confirm this is a personal list the viewer owns. RLS would also
  // block, but friendlier error here. Admin-curated collections
  // (is_active=true) are off-limits to the user Add-to-list flow.
  const { data: col } = await supabase
    .from("collections")
    .select("id, created_by, is_active")
    .eq("id", parsed.data.collection_id)
    .maybeSingle();
  if (!col) return { ok: false, error: "List not found." };
  if (col.created_by !== user.id) {
    return { ok: false, error: "You don't own this list." };
  }
  if (col.is_active) {
    return {
      ok: false,
      error: "Admin collections are edited from the admin area.",
    };
  }

  // Figure out next sort_order.
  const { data: maxRow } = await supabase
    .from("collection_items")
    .select("sort_order")
    .eq("collection_id", parsed.data.collection_id)
    .order("sort_order", { ascending: false })
    .limit(1)
    .maybeSingle();
  const nextOrder = (maxRow?.sort_order ?? 0) + 1;

  const { error } = await supabase.from("collection_items").insert({
    collection_id: parsed.data.collection_id,
    sort_order: nextOrder,
    tmdb_id: parsed.data.tmdb_id,
    media_type: parsed.data.media_type,
    title: parsed.data.title,
    poster_path: parsed.data.poster_path ?? null,
    release_year: parsed.data.release_year ?? null,
    overview: parsed.data.overview ?? null,
  });
  if (error) {
    // Duplicate violates the unique (collection_id, tmdb_id, media_type) index.
    if (error.code === "23505") {
      return { ok: false, error: "Already in this list." };
    }
    return { ok: false, error: `Add failed: ${error.message}` };
  }

  revalidatePath(`/movies/collections/${parsed.data.collection_id}`);
  revalidatePath(`/movies/title/${parsed.data.media_type}/${parsed.data.tmdb_id}`);
  revalidatePath("/movies");
  return { ok: true };
}

// ── Remove an item from a list ──────────────────────────────────────────

export async function removeItemFromList(
  itemId: string
): Promise<ActionResult> {
  const user = await getUser();
  if (!user) return { ok: false, error: "Not signed in." };

  const supabase = await createClient();

  // Find the item + its parent so we can enforce ownership + revalidate.
  const { data: item } = await supabase
    .from("collection_items")
    .select("id, collection_id, media_type, tmdb_id")
    .eq("id", itemId)
    .maybeSingle();
  if (!item) return { ok: false, error: "Item not found." };
  const { data: parent } = await supabase
    .from("collections")
    .select("created_by, is_active")
    .eq("id", item.collection_id)
    .maybeSingle();
  if (!parent || parent.created_by !== user.id) {
    return { ok: false, error: "You don't own this list." };
  }
  if (parent.is_active) {
    return {
      ok: false,
      error: "Admin collections are edited from the admin area.",
    };
  }

  const { error } = await supabase
    .from("collection_items")
    .delete()
    .eq("id", itemId);
  if (error) return { ok: false, error: `Remove failed: ${error.message}` };

  revalidatePath(`/movies/collections/${item.collection_id}`);
  revalidatePath(`/movies/title/${item.media_type}/${item.tmdb_id}`);
  revalidatePath("/movies");
  return { ok: true };
}
