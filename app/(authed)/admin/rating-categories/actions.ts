"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient, getUser } from "@/lib/supabase/server";

export type ActionResult = { ok: true } | { ok: false; error: string };

async function assertAdmin() {
  const user = await getUser();
  if (!user) return { ok: false as const, error: "Not signed in." };
  const supabase = await createClient();
  const { data } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();
  if (data?.role !== "admin") {
    return { ok: false as const, error: "Admins only." };
  }
  return { ok: true as const };
}

function slugify(name: string) {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

const CreateSchema = z.object({
  name: z.string().min(1).max(60).trim(),
});

export async function createCategory(
  input: z.infer<typeof CreateSchema>
): Promise<ActionResult> {
  const check = await assertAdmin();
  if (!check.ok) return check;
  const parsed = CreateSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Invalid input." };

  const supabase = await createClient();

  // Sort order = max + 1 so new categories land at the bottom.
  const { data: last } = await supabase
    .from("rating_categories")
    .select("sort_order")
    .order("sort_order", { ascending: false })
    .limit(1)
    .maybeSingle();

  const slug = slugify(parsed.data.name);
  if (!slug) return { ok: false, error: "Name becomes empty when slugified." };

  const { error } = await supabase.from("rating_categories").insert({
    name: parsed.data.name,
    slug,
    sort_order: (last?.sort_order ?? 0) + 1,
  });
  if (error) return { ok: false, error: error.message };

  revalidatePath("/admin/rating-categories");
  revalidatePath("/movies/library");
  return { ok: true };
}

const UpdateSchema = z.object({
  id: z.string().uuid(),
  name: z.string().min(1).max(60).trim(),
  is_active: z.boolean(),
});

export async function updateCategory(
  input: z.infer<typeof UpdateSchema>
): Promise<ActionResult> {
  const check = await assertAdmin();
  if (!check.ok) return check;
  const parsed = UpdateSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Invalid input." };

  const supabase = await createClient();
  const { error } = await supabase
    .from("rating_categories")
    .update({
      name: parsed.data.name,
      is_active: parsed.data.is_active,
    })
    .eq("id", parsed.data.id);
  if (error) return { ok: false, error: error.message };

  revalidatePath("/admin/rating-categories");
  revalidatePath("/movies/library");
  return { ok: true };
}

export async function deleteCategory(id: string): Promise<ActionResult> {
  const check = await assertAdmin();
  if (!check.ok) return check;
  const supabase = await createClient();
  const { error } = await supabase
    .from("rating_categories")
    .delete()
    .eq("id", id);
  if (error) return { ok: false, error: error.message };

  revalidatePath("/admin/rating-categories");
  revalidatePath("/movies/library");
  return { ok: true };
}

export async function moveCategory(
  id: string,
  direction: "up" | "down"
): Promise<ActionResult> {
  const check = await assertAdmin();
  if (!check.ok) return check;

  const supabase = await createClient();
  const { data: all } = await supabase
    .from("rating_categories")
    .select("id, sort_order")
    .order("sort_order", { ascending: true });
  if (!all) return { ok: false, error: "Load failed." };

  const idx = all.findIndex((c) => c.id === id);
  if (idx < 0) return { ok: false, error: "Not found." };
  const swapIdx = direction === "up" ? idx - 1 : idx + 1;
  if (swapIdx < 0 || swapIdx >= all.length) return { ok: true };

  const a = all[idx];
  const b = all[swapIdx];

  // Not unique-constrained so we can swap directly.
  await supabase
    .from("rating_categories")
    .update({ sort_order: b.sort_order })
    .eq("id", a.id);
  await supabase
    .from("rating_categories")
    .update({ sort_order: a.sort_order })
    .eq("id", b.id);

  revalidatePath("/admin/rating-categories");
  revalidatePath("/movies/library");
  return { ok: true };
}
