"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient, getUser } from "@/lib/supabase/server";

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
