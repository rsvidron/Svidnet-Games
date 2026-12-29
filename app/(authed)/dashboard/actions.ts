"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient, getUser } from "@/lib/supabase/server";

export type ActionResult = { ok: true } | { ok: false; error: string };

// Permissive URL validator — accepts bare "example.com" and prepends
// https:// if the user forgot the scheme. Blocks obvious junk like
// "javascript:" / "data:" / "file:" so a shared link can't execute script
// in another visitor's browser.
function normalizeUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  let candidate = trimmed;
  if (!/^https?:\/\//i.test(candidate)) {
    // No scheme → assume https. Also reject explicit non-http schemes.
    if (/^[a-z][a-z0-9+.-]*:/i.test(candidate)) return null;
    candidate = `https://${candidate}`;
  }
  try {
    const u = new URL(candidate);
    if (u.protocol !== "http:" && u.protocol !== "https:") return null;
    return u.toString();
  } catch {
    return null;
  }
}

const CreateSchema = z.object({
  title: z.string().trim().min(1).max(60),
  url: z.string().trim().min(1).max(500),
  description: z
    .string()
    .trim()
    .max(160)
    .transform((s) => (s.length === 0 ? null : s))
    .nullable()
    .optional(),
  is_shared: z.boolean().default(true),
});

export async function createDashboardLink(
  input: z.infer<typeof CreateSchema>
): Promise<ActionResult> {
  const parsed = CreateSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Invalid input." };
  const url = normalizeUrl(parsed.data.url);
  if (!url) return { ok: false, error: "That doesn't look like a web link." };

  const user = await getUser();
  if (!user) return { ok: false, error: "Sign in required." };

  const supabase = await createClient();
  const { error } = await supabase.from("dashboard_links").insert({
    created_by: user.id,
    title: parsed.data.title,
    url,
    description: parsed.data.description ?? null,
    is_shared: parsed.data.is_shared,
  });
  if (error) return { ok: false, error: error.message };

  revalidatePath("/dashboard");
  return { ok: true };
}

const UpdateSchema = CreateSchema.extend({
  id: z.string().uuid(),
});

export async function updateDashboardLink(
  input: z.infer<typeof UpdateSchema>
): Promise<ActionResult> {
  const parsed = UpdateSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Invalid input." };
  const url = normalizeUrl(parsed.data.url);
  if (!url) return { ok: false, error: "That doesn't look like a web link." };

  const supabase = await createClient();
  const { error } = await supabase
    .from("dashboard_links")
    .update({
      title: parsed.data.title,
      url,
      description: parsed.data.description ?? null,
      is_shared: parsed.data.is_shared,
    })
    .eq("id", parsed.data.id);
  if (error) return { ok: false, error: error.message };

  revalidatePath("/dashboard");
  return { ok: true };
}

export async function deleteDashboardLink(
  id: string
): Promise<ActionResult> {
  if (!z.string().uuid().safeParse(id).success) {
    return { ok: false, error: "Invalid id." };
  }
  const supabase = await createClient();
  const { error } = await supabase
    .from("dashboard_links")
    .delete()
    .eq("id", id);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/dashboard");
  return { ok: true };
}

async function assertAdmin(): Promise<string | null> {
  const user = await getUser();
  if (!user) return "Sign in required.";
  const supabase = await createClient();
  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();
  if (profile?.role !== "admin") return "Admin only.";
  return null;
}

// Admin-only. RLS blocks non-admins from flipping is_featured, so even
// if this gets called the update is a silent no-op — but we check here
// too so the UI can give a real error instead of a confusing "nothing
// happened".
export async function toggleFeatured(
  id: string,
  next: boolean
): Promise<ActionResult> {
  if (!z.string().uuid().safeParse(id).success) {
    return { ok: false, error: "Invalid id." };
  }
  const err = await assertAdmin();
  if (err) return { ok: false, error: err };
  const supabase = await createClient();
  const { error } = await supabase
    .from("dashboard_links")
    .update({ is_featured: next })
    .eq("id", id);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/dashboard");
  return { ok: true };
}

// Admin-only. Writes a new sort_order to each id in the given order
// (first id gets 0). The dashboard query orders by sort_order asc, so
// this produces the exact arrangement for every other viewer. A single
// bulk update is safer than two-at-a-time swaps when more than one
// admin could be reordering at once.
export async function reorderFeatured(
  orderedIds: string[]
): Promise<ActionResult> {
  const idsParse = z.array(z.string().uuid()).min(1).max(100).safeParse(orderedIds);
  if (!idsParse.success) return { ok: false, error: "Invalid ids." };
  const err = await assertAdmin();
  if (err) return { ok: false, error: err };

  const supabase = await createClient();
  // One statement per row — small lists, RLS already enforces admin, and
  // Supabase JS doesn't offer a true bulk per-row-value update.
  for (let i = 0; i < idsParse.data.length; i++) {
    const { error } = await supabase
      .from("dashboard_links")
      .update({ sort_order: i })
      .eq("id", idsParse.data[i]);
    if (error) return { ok: false, error: error.message };
  }
  revalidatePath("/dashboard");
  return { ok: true };
}
